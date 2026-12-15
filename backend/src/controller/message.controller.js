import Message from "../models/Message.js";
import Group from "../models/Group.js";
import User from "../models/User.js";
import cloudinary from "../lib/cloudinary.js";
import { getReceiverSocketId, io, isUserViewingChat } from "../lib/socket.js";
import { sendPushNotificationToUser } from "../lib/webPush.js";

const ALLOWED_STICKER_PATTERNS = [
  /^https:\/\/fonts\.gstatic\.com\/s\/e\/notoemoji\//,
  /^https:\/\/cdn\.jsdelivr\.net\/gh\/twitter\/twemoji@/,
  /^https:\/\/res\.cloudinary\.com\//,
  /^https:\/\/media\d*\.giphy\.com\//,
];

const sanitizeSticker = (sticker) => {
  if (typeof sticker !== "string") return "";
  const trimmed = sticker.trim();
  return ALLOWED_STICKER_PATTERNS.some((regex) => regex.test(trimmed))
    ? trimmed
    : "";
};

const verifyMessageParticipant = async (message, userIdStr) => {
  if (message.groupId) {
    const group = await Group.findById(message.groupId).select("members").lean();
    if (!group) return false;
    return group.members.some((id) => id.toString() === userIdStr);
  }
  return (
    message.senderId.toString() === userIdStr ||
    message.receiverId?.toString() === userIdStr
  );
};

// ============================================
// 1. GET ALL CONTACTS EXCEPT LOGGED-IN USER
// ============================================
export const getAllContacts = async (req, res) => {
  try {
    const loggedInUserId = req.user._id;
    const myFriendSet = new Set(
      (req.user?.friends || []).map((id) => id.toString())
    );
    const myBlockedSet = new Set(
      (req.user?.blockedUsers || []).map((id) => id.toString())
    );

    const contacts = await User.find({
      _id: { $ne: loggedInUserId },
    })
      .select("-password -pushSubscriptions")
      .lean();

    const sanitizedContacts = contacts.map((contact) => {
      const contactIdStr = contact._id.toString();
      const theyBlockedMe = (contact.blockedUsers || []).some(
        (id) => id.toString() === loggedInUserId.toString()
      );
      const canSeeLastSeen =
        myFriendSet.has(contactIdStr) &&
        !myBlockedSet.has(contactIdStr) &&
        !theyBlockedMe;

      const resolvedLastSeen = canSeeLastSeen
        ? contact.lastSeen || contact.updatedAt || contact.createdAt || null
        : null;

      const cleanContact = { ...contact, lastSeen: resolvedLastSeen };
      delete cleanContact.blockedUsers;
      delete cleanContact.friends;
      return cleanContact;
    });

    return res.status(200).json({
      contacts: sanitizedContacts,
    });
  } catch (error) {
    console.error("Error fetching contacts:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};

// ============================================
// 2. GET MESSAGES BETWEEN TWO USERS
// ============================================
export const getMessagesByUserId = async (req, res) => {
  try {
    const myId = req.user._id;
    const { id: userToChatId } = req.params;
    const now = new Date();

    const [messages, unreadUpdate] = await Promise.all([
      Message.find({
        groupId: null,
        $or: [
          { senderId: myId, receiverId: userToChatId },
          { senderId: userToChatId, receiverId: myId },
        ],
        deletedFor: { $ne: myId },
      })
        .populate(
          "replyTo",
          "text image audio fileUrl fileName fileType sticker senderId isDeletedForEveryone"
        )
        .sort({ createdAt: 1 })
        .lean(),
      Message.updateMany(
        { groupId: null, senderId: userToChatId, receiverId: myId, isRead: false },
        { $set: { isRead: true, isDelivered: true, deliveredAt: now } }
      ),
    ]);

    if (unreadUpdate.modifiedCount > 0) {
      const senderSocketId = getReceiverSocketId(userToChatId);
      if (senderSocketId) {
        io.to(senderSocketId).emit("messagesRead", { byUserId: myId.toString() });
      }
    }

    return res.status(200).json({
      messages,
    });
  } catch (error) {
    console.error("Error fetching messages:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};

// ============================================
// 3. SEND A MESSAGE (TEXT, IMAGE, AUDIO, ANY FILE, STICKER)
// ============================================
export const sendMessage = async (req, res) => {
  try {
    const { id: userToChatId } = req.params;
    const { text, image, audio, audioDuration, file, sticker, replyTo } = req.body;
    const sender = req.user;
    const myId = sender._id;

    const cleanSticker = sanitizeSticker(sticker);
    const trimmedText = typeof text === "string" ? text.trim() : "";

    if (!trimmedText && !image && !audio && !file?.data && !cleanSticker) {
      return res.status(400).json({
        error: "Message cannot be empty",
      });
    }

    if (myId.toString() === userToChatId) {
      return res.status(400).json({
        error: "You cannot send a message to yourself",
      });
    }

    const isFriend = (sender.friends || []).some(
      (id) => id.toString() === userToChatId
    );
    if (!isFriend) {
      return res.status(403).json({
        error: "Send a connection request and wait for acceptance before messaging",
      });
    }

    const isBlockedBySender = (sender.blockedUsers || []).some(
      (id) => id.toString() === userToChatId
    );
    if (isBlockedBySender) {
      return res.status(403).json({
        error: "Cannot send messages while this conversation is blocked",
      });
    }

    const recipient = await User.findById(userToChatId)
      .select("blockedUsers")
      .lean();

    if (!recipient) {
      return res.status(404).json({
        error: "Recipient not found",
      });
    }

    const isBlockedByRecipient = (recipient.blockedUsers || []).some(
      (id) => id.toString() === myId.toString()
    );
    if (isBlockedByRecipient) {
      return res.status(403).json({
        error: "Cannot send messages while this conversation is blocked",
      });
    }

    let imageUrl = "";
    let audioUrl = "";
    let fileUrl = "";
    let fileName = "";
    let fileType = "";
    let fileSize = 0;

    if (image) {
      const uploadResponse = await cloudinary.uploader.upload(image);
      imageUrl = uploadResponse.secure_url;
    }

    if (audio) {
      const audioUpload = await cloudinary.uploader.upload(audio, {
        resource_type: "video",
      });
      audioUrl = audioUpload.secure_url;
    }

    if (file?.data) {
      const mime = file.type || "application/octet-stream";
      fileName = file.name || "attachment";
      fileType = mime;
      fileSize = Number(file.size) || 0;

      if (mime.startsWith("image/")) {
        const uploadResponse = await cloudinary.uploader.upload(file.data, {
          resource_type: "image",
        });
        imageUrl = uploadResponse.secure_url;
      } else if (mime.startsWith("video/")) {
        const uploadResponse = await cloudinary.uploader.upload(file.data, {
          resource_type: "video",
        });
        fileUrl = uploadResponse.secure_url;
      } else {
        const uploadResponse = await cloudinary.uploader.upload(file.data, {
          resource_type: "raw",
          use_filename: true,
          unique_filename: true,
        });
        fileUrl = uploadResponse.secure_url;
      }
    }

    const receiverSocketId = getReceiverSocketId(userToChatId);
    const isRecipientOnline = Boolean(receiverSocketId);

    const newMessage = await Message.create({
      senderId: myId,
      receiverId: userToChatId,
      text: trimmedText,
      image: imageUrl,
      audio: audioUrl,
      audioDuration: audioDuration || 0,
      fileUrl,
      fileName,
      fileType,
      fileSize,
      sticker: cleanSticker,
      isDelivered: isRecipientOnline,
      deliveredAt: isRecipientOnline ? new Date() : null,
      replyTo: replyTo || null,
    });

    if (replyTo) {
      await newMessage.populate(
        "replyTo",
        "text image audio fileUrl fileName fileType sticker senderId isDeletedForEveryone"
      );
    }

    if (receiverSocketId) {
      io.to(receiverSocketId).emit("newMessage", newMessage);
    }

    // Only send Web Push notification if recipient does NOT already have this chat open & visible
    const isRecipientViewingThisChat = isUserViewingChat(userToChatId, {
      chatUserId: myId.toString(),
    });

    if (!isRecipientViewingThisChat) {
      const unreadCount = await Message.countDocuments({
        groupId: null,
        senderId: myId,
        receiverId: userToChatId,
        isRead: false,
        deletedFor: { $ne: userToChatId },
      });

      const previewBody = trimmedText
        ? trimmedText
        : cleanSticker
        ? "Sent a sticker"
        : imageUrl
        ? "Sent a photo"
        : audioUrl
        ? "Sent a voice message"
        : fileUrl
        ? fileName || "Sent a file"
        : "New message";

      const notificationTitle =
        unreadCount > 1
          ? `${sender.username} (${unreadCount} new messages)`
          : sender.username;

      sendPushNotificationToUser(userToChatId, {
        type: "new_message",
        title: notificationTitle,
        body: previewBody,
        icon: sender.profilePicture || "/App_logo.jpeg",
        tag: `chat-${myId.toString()}`,
        senderId: myId.toString(),
        unreadCount,
        url: `/?chat=${myId.toString()}`,
      });
    }

    return res.status(201).json({
      message: newMessage,
    });
  } catch (error) {
    console.error("Error sending message:", error);
    return res.status(500).json({
      error: error.message || "Internal server error",
    });
  }
};

// ============================================
// 4. EDIT A SENT TEXT MESSAGE (1-ON-1 OR GROUP)
// ============================================
export const editMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { text } = req.body;
    const myId = req.user._id.toString();

    if (typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ error: "Edited message text cannot be empty" });
    }

    if (text.trim().length > 10000) {
      return res.status(400).json({ error: "Message exceeds 10000 characters" });
    }

    const message = await Message.findById(messageId);
    if (!message || message.isDeletedForEveryone) {
      return res.status(404).json({ error: "Message not found" });
    }

    if (message.senderId.toString() !== myId) {
      return res.status(403).json({ error: "You can only edit your own messages" });
    }

    const trimmedText = text.trim();
    if (message.text === trimmedText) {
      return res.status(200).json({
        messageId: message._id.toString(),
        text: message.text,
        isEdited: message.isEdited,
        editedAt: message.editedAt,
      });
    }

    message.text = trimmedText;
    message.isEdited = true;
    message.editedAt = new Date();
    await message.save();

    const payload = {
      messageId: message._id.toString(),
      groupId: message.groupId ? message.groupId.toString() : null,
      text: message.text,
      isEdited: true,
      editedAt: message.editedAt,
    };

    if (message.groupId) {
      io.to(`group:${message.groupId.toString()}`).emit("messageEdited", payload);
    } else if (message.receiverId) {
      const receiverSocketId = getReceiverSocketId(message.receiverId.toString());
      if (receiverSocketId) {
        io.to(receiverSocketId).emit("messageEdited", payload);
      }
    }

    return res.status(200).json(payload);
  } catch (error) {
    console.error("Error editing message:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};

// ============================================
// 5. PIN OR UNPIN A MESSAGE (1-ON-1 OR GROUP)
// ============================================
export const togglePinMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const myId = req.user._id.toString();

    const message = await Message.findById(messageId);
    if (!message || message.isDeletedForEveryone) {
      return res.status(404).json({ error: "Message not found" });
    }

    const isParticipant = await verifyMessageParticipant(message, myId);
    if (!isParticipant) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    const nextPinnedState = !message.isPinned;
    message.isPinned = nextPinnedState;
    message.pinnedBy = nextPinnedState ? req.user._id : null;
    message.pinnedAt = nextPinnedState ? new Date() : null;
    await message.save();

    const payload = {
      messageId: message._id.toString(),
      groupId: message.groupId ? message.groupId.toString() : null,
      isPinned: message.isPinned,
      pinnedBy: message.pinnedBy ? message.pinnedBy.toString() : null,
      pinnedAt: message.pinnedAt,
    };

    if (message.groupId) {
      io.to(`group:${message.groupId.toString()}`).emit("messagePinned", payload);
    } else {
      const otherUserId =
        message.senderId.toString() === myId
          ? message.receiverId.toString()
          : message.senderId.toString();

      const otherSocketId = getReceiverSocketId(otherUserId);
      if (otherSocketId) {
        io.to(otherSocketId).emit("messagePinned", payload);
      }
    }

    return res.status(200).json(payload);
  } catch (error) {
    console.error("Error pinning message:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};

// ============================================
// 6. MARK MESSAGES AS READ
// ============================================
export const markMessagesAsRead = async (req, res) => {
  try {
    const myId = req.user._id;
    const { id: senderId } = req.params;
    const now = new Date();

    await Message.updateMany(
      { groupId: null, senderId, receiverId: myId, isRead: false },
      { $set: { isRead: true, isDelivered: true, deliveredAt: now } }
    );

    const senderSocketId = getReceiverSocketId(senderId);
    if (senderSocketId) {
      io.to(senderSocketId).emit("messagesRead", { byUserId: myId.toString() });
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Error marking messages as read:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};

// ============================================
// 7. REACT TO A MESSAGE (1-ON-1 OR GROUP)
// ============================================
export const reactToMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { emoji } = req.body;
    const myId = req.user._id.toString();

    if (!emoji) {
      return res.status(400).json({ error: "Emoji is required" });
    }

    const message = await Message.findById(messageId);
    if (!message || message.isDeletedForEveryone) {
      return res.status(404).json({ error: "Message not found" });
    }

    const isParticipant = await verifyMessageParticipant(message, myId);
    if (!isParticipant) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    const existingIndex = message.reactions.findIndex(
      (r) => r.userId.toString() === myId
    );

    if (existingIndex > -1) {
      if (message.reactions[existingIndex].emoji === emoji) {
        message.reactions.splice(existingIndex, 1);
      } else {
        message.reactions[existingIndex].emoji = emoji;
      }
    } else {
      message.reactions.push({ userId: myId, emoji });
    }

    await message.save();

    const payload = {
      messageId: message._id.toString(),
      reactions: message.reactions,
    };

    if (message.groupId) {
      io.to(`group:${message.groupId.toString()}`).emit("messageReaction", payload);
    } else {
      const otherUserId =
        message.senderId.toString() === myId
          ? message.receiverId.toString()
          : message.senderId.toString();

      const otherSocketId = getReceiverSocketId(otherUserId);
      if (otherSocketId) {
        io.to(otherSocketId).emit("messageReaction", payload);
      }
    }

    return res.status(200).json(payload);
  } catch (error) {
    console.error("Error reacting to message:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};

// ============================================
// 8. DELETE MESSAGE ("me" OR "everyone")
// ============================================
export const deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const deleteType = req.query.type || "me";
    const myId = req.user._id.toString();

    const message = await Message.findById(messageId);
    if (!message) {
      return res.status(404).json({ error: "Message not found" });
    }

    const isParticipant = await verifyMessageParticipant(message, myId);
    if (!isParticipant) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    const isSender = message.senderId.toString() === myId;

    if (deleteType === "everyone") {
      if (!isSender) {
        return res.status(403).json({
          error: "Only the sender can delete a message for everyone",
        });
      }

      message.isDeletedForEveryone = true;
      message.isPinned = false;
      message.pinnedBy = null;
      message.pinnedAt = null;
      message.text = "";
      message.image = "";
      message.audio = "";
      message.audioDuration = 0;
      message.fileUrl = "";
      message.fileName = "";
      message.fileType = "";
      message.fileSize = 0;
      message.sticker = "";
      message.reactions = [];
      await message.save();

      const payload = {
        messageId: message._id.toString(),
        groupId: message.groupId ? message.groupId.toString() : null,
        deleteType: "everyone",
      };

      if (message.groupId) {
        io.to(`group:${message.groupId.toString()}`).emit("messageDeleted", payload);
      } else if (message.receiverId) {
        const receiverSocketId = getReceiverSocketId(message.receiverId.toString());
        if (receiverSocketId) {
          io.to(receiverSocketId).emit("messageDeleted", payload);
        }
      }

      return res.status(200).json(payload);
    }

    await Message.findByIdAndUpdate(messageId, {
      $addToSet: { deletedFor: myId },
    });

    return res.status(200).json({
      messageId: message._id.toString(),
      deleteType: "me",
    });
  } catch (error) {
    console.error("Error deleting message:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};

// ============================================
// 9. GET CHAT PARTNERS (WITH LAST MESSAGE PREVIEW, TICKS & LAST SEEN)
// ============================================
export const getChatPartners = async (req, res) => {
  try {
    const loggedInUserId = req.user._id;
    const myFriendSet = new Set(
      (req.user?.friends || []).map((id) => id.toString())
    );
    const myBlockedSet = new Set(
      (req.user?.blockedUsers || []).map((id) => id.toString())
    );

    const [lastMessagesAgg, unreadCountsAgg] = await Promise.all([
      Message.aggregate([
        {
          $match: {
            groupId: null,
            $or: [{ senderId: loggedInUserId }, { receiverId: loggedInUserId }],
            deletedFor: { $ne: loggedInUserId },
          },
        },
        { $sort: { createdAt: -1 } },
        {
          $group: {
            _id: {
              $cond: [
                { $eq: ["$senderId", loggedInUserId] },
                "$receiverId",
                "$senderId",
              ],
            },
            lastMessage: {
              $first: {
                _id: "$_id",
                text: "$text",
                image: "$image",
                audio: "$audio",
                fileUrl: "$fileUrl",
                fileName: "$fileName",
                fileType: "$fileType",
                sticker: "$sticker",
                senderId: "$senderId",
                createdAt: "$createdAt",
                isDelivered: "$isDelivered",
                isRead: "$isRead",
                isDeletedForEveryone: "$isDeletedForEveryone",
              },
            },
          },
        },
      ]),
      Message.aggregate([
        {
          $match: {
            groupId: null,
            receiverId: loggedInUserId,
            isRead: false,
            deletedFor: { $ne: loggedInUserId },
          },
        },
        {
          $group: {
            _id: "$senderId",
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const lastMessageMap = new Map(
      lastMessagesAgg.map((item) => [item._id.toString(), item.lastMessage])
    );
    const unreadCountMap = new Map(
      unreadCountsAgg.map((item) => [item._id.toString(), item.count])
    );

    const messagePartnerIds = lastMessagesAgg.map((item) => item._id.toString());
    const friendIds = [...myFriendSet];
    const uniquePartnerIds = [...new Set([...friendIds, ...messagePartnerIds])];

    if (uniquePartnerIds.length === 0) {
      return res.status(200).json({
        chatPartners: [],
      });
    }

    const chatPartners = await User.find({
      _id: { $in: uniquePartnerIds },
    })
      .select("-password -pushSubscriptions")
      .lean();

    const enrichedPartners = chatPartners.map((partner) => {
      const partnerIdStr = partner._id.toString();
      const rawLast = lastMessageMap.get(partnerIdStr) || null;
      const theyBlockedMe = (partner.blockedUsers || []).some(
        (id) => id.toString() === loggedInUserId.toString()
      );
      const canSeeLastSeen =
        myFriendSet.has(partnerIdStr) &&
        !myBlockedSet.has(partnerIdStr) &&
        !theyBlockedMe;

      const resolvedLastSeen = canSeeLastSeen
        ? partner.lastSeen ||
          rawLast?.createdAt ||
          partner.updatedAt ||
          partner.createdAt ||
          null
        : null;

      const cleanPartner = { ...partner, lastSeen: resolvedLastSeen };
      delete cleanPartner.blockedUsers;
      delete cleanPartner.friends;

      return {
        ...cleanPartner,
        lastMessage: rawLast
          ? {
              ...rawLast,
              isDelivered: Boolean(rawLast.isDelivered),
              isRead: Boolean(rawLast.isRead),
              isDeletedForEveryone: Boolean(rawLast.isDeletedForEveryone),
            }
          : null,
        unreadCount: unreadCountMap.get(partnerIdStr) || 0,
      };
    });

    enrichedPartners.sort((a, b) => {
      const timeA = a.lastMessage ? new Date(a.lastMessage.createdAt).getTime() : 0;
      const timeB = b.lastMessage ? new Date(b.lastMessage.createdAt).getTime() : 0;
      return timeB - timeA;
    });

    return res.status(200).json({
      chatPartners: enrichedPartners,
    });
  } catch (error) {
    console.error("Error fetching chat partners:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};