import Message from "../models/Message.js";
import Group from "../models/Group.js";
import User from "../models/User.js";
import cloudinary from "../lib/cloudinary.js";
import { getReceiverSocketId, io } from "../lib/socket.js";

const verifyMessageParticipant = async (message, userIdStr) => {
  if (message.groupId) {
    const group = await Group.findById(message.groupId).select("members");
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

    const contacts = await User.find({
      _id: { $ne: loggedInUserId },
    }).select("-password");

    return res.status(200).json({
      contacts,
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

    const messages = await Message.find({
      groupId: null,
      $or: [
        { senderId: myId, receiverId: userToChatId },
        { senderId: userToChatId, receiverId: myId },
      ],
      deletedFor: { $ne: myId },
    })
      .populate("replyTo", "text image audio senderId isDeletedForEveryone")
      .sort({ createdAt: 1 });

    // Mark unread messages from this sender as read
    const unreadUpdate = await Message.updateMany(
      { groupId: null, senderId: userToChatId, receiverId: myId, isRead: false },
      { $set: { isRead: true } }
    );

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
// 3. SEND A MESSAGE (REQUIRES ACCEPTED FRIEND & NOT BLOCKED)
// ============================================
export const sendMessage = async (req, res) => {
  try {
    const { id: userToChatId } = req.params;
    const { text, image, audio, audioDuration, replyTo } = req.body;
    const myId = req.user._id;

    if ((typeof text !== "string" || !text.trim()) && !image && !audio) {
      return res.status(400).json({
        error: "Message cannot be empty",
      });
    }

    if (myId.toString() === userToChatId) {
      return res.status(400).json({
        error: "You cannot send a message to yourself",
      });
    }

    const [sender, recipient] = await Promise.all([
      User.findById(myId),
      User.findById(userToChatId),
    ]);

    if (!recipient) {
      return res.status(404).json({
        error: "Recipient not found",
      });
    }

    // Enforce block check
    const isBlockedBySender = sender.blockedUsers.some(
      (id) => id.toString() === userToChatId
    );
    const isBlockedByRecipient = recipient.blockedUsers.some(
      (id) => id.toString() === myId.toString()
    );

    if (isBlockedBySender || isBlockedByRecipient) {
      return res.status(403).json({
        error: "Cannot send messages while this conversation is blocked",
      });
    }

    // Enforce accepted conversation request check
    const isFriend = sender.friends.some((id) => id.toString() === userToChatId);
    if (!isFriend) {
      return res.status(403).json({
        error: "Send a conversation request and wait for acceptance before messaging",
      });
    }

    let imageUrl = "";
    let audioUrl = "";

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

    const newMessage = await Message.create({
      senderId: myId,
      receiverId: userToChatId,
      text: typeof text === "string" ? text.trim() : "",
      image: imageUrl,
      audio: audioUrl,
      audioDuration: audioDuration || 0,
      replyTo: replyTo || null,
    });

    const populatedMessage = await Message.findById(newMessage._id).populate(
      "replyTo",
      "text image audio senderId isDeletedForEveryone"
    );

    const receiverSocketId = getReceiverSocketId(userToChatId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("newMessage", populatedMessage);
    }

    return res.status(201).json({
      message: populatedMessage,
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

    if (text.trim().length > 2000) {
      return res.status(400).json({ error: "Message exceeds 2000 characters" });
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

    await Message.updateMany(
      { groupId: null, senderId, receiverId: myId, isRead: false },
      { $set: { isRead: true } }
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
// 9. GET CHAT PARTNERS (WITH LAST MESSAGE PREVIEW & UNREAD COUNT)
// ============================================
export const getChatPartners = async (req, res) => {
  try {
    const loggedInUserId = req.user._id;
    const currentUserIdStr = loggedInUserId.toString();

    const [currentUser, messages] = await Promise.all([
      User.findById(loggedInUserId).select("friends"),
      Message.find({
        groupId: null,
        $or: [{ senderId: loggedInUserId }, { receiverId: loggedInUserId }],
        deletedFor: { $ne: loggedInUserId },
      }).sort({ createdAt: -1 }),
    ]);

    const messagePartnerIds = messages.map((msg) => {
      const senderId = msg.senderId.toString();
      const receiverId = msg.receiverId.toString();
      return senderId === currentUserIdStr ? receiverId : senderId;
    });

    const friendIds = (currentUser?.friends || []).map((id) => id.toString());

    const uniquePartnerIds = [...new Set([...friendIds, ...messagePartnerIds])];

    if (uniquePartnerIds.length === 0) {
      return res.status(200).json({
        chatPartners: [],
      });
    }

    const chatPartners = await User.find({
      _id: { $in: uniquePartnerIds },
    }).select("-password");

    const enrichedPartners = await Promise.all(
      chatPartners.map(async (partner) => {
        const partnerIdStr = partner._id.toString();

        const lastMessage = messages.find(
          (msg) =>
            msg.senderId.toString() === partnerIdStr ||
            msg.receiverId.toString() === partnerIdStr
        );

        const unreadCount = await Message.countDocuments({
          groupId: null,
          senderId: partner._id,
          receiverId: loggedInUserId,
          isRead: false,
          deletedFor: { $ne: loggedInUserId },
        });

        return {
          ...partner.toObject(),
          lastMessage: lastMessage
            ? {
                _id: lastMessage._id,
                text: lastMessage.text,
                image: lastMessage.image,
                audio: lastMessage.audio,
                senderId: lastMessage.senderId,
                createdAt: lastMessage.createdAt,
                isRead: Boolean(lastMessage.isRead),
                isDeletedForEveryone: Boolean(lastMessage.isDeletedForEveryone),
              }
            : null,
          unreadCount,
        };
      })
    );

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