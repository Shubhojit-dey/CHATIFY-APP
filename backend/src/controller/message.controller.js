import Message from "../models/Message.js";
import User from "../models/User.js";
import cloudinary from "../lib/cloudinary.js";
import { getReceiverSocketId, io } from "../lib/socket.js";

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
      { senderId: userToChatId, receiverId: myId, isRead: false },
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
// 4. MARK MESSAGES AS READ
// ============================================
export const markMessagesAsRead = async (req, res) => {
  try {
    const myId = req.user._id;
    const { id: senderId } = req.params;

    await Message.updateMany(
      { senderId, receiverId: myId, isRead: false },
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
// 5. REACT TO A MESSAGE (TOGGLE EMOJI)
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

    const isParticipant =
      message.senderId.toString() === myId || message.receiverId.toString() === myId;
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

    const otherUserId =
      message.senderId.toString() === myId
        ? message.receiverId.toString()
        : message.senderId.toString();

    const otherSocketId = getReceiverSocketId(otherUserId);
    if (otherSocketId) {
      io.to(otherSocketId).emit("messageReaction", {
        messageId: message._id.toString(),
        reactions: message.reactions,
      });
    }

    return res.status(200).json({
      messageId: message._id.toString(),
      reactions: message.reactions,
    });
  } catch (error) {
    console.error("Error reacting to message:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};

// ============================================
// 6. DELETE MESSAGE ("me" OR "everyone")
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

    const isSender = message.senderId.toString() === myId;
    const isReceiver = message.receiverId.toString() === myId;

    if (!isSender && !isReceiver) {
      return res.status(403).json({ error: "Unauthorized" });
    }

    if (deleteType === "everyone") {
      if (!isSender) {
        return res.status(403).json({
          error: "Only the sender can delete a message for everyone",
        });
      }

      message.isDeletedForEveryone = true;
      message.text = "";
      message.image = "";
      message.audio = "";
      message.audioDuration = 0;
      message.reactions = [];
      await message.save();

      const receiverSocketId = getReceiverSocketId(message.receiverId.toString());
      if (receiverSocketId) {
        io.to(receiverSocketId).emit("messageDeleted", {
          messageId: message._id.toString(),
          deleteType: "everyone",
        });
      }

      return res.status(200).json({
        messageId: message._id.toString(),
        deleteType: "everyone",
      });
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
// 7. GET CHAT PARTNERS (ACCEPTED FRIENDS & EXISTING THREADS)
// ============================================
export const getChatPartners = async (req, res) => {
  try {
    const loggedInUserId = req.user._id;

    const [currentUser, messages] = await Promise.all([
      User.findById(loggedInUserId).select("friends"),
      Message.find({
        $or: [{ senderId: loggedInUserId }, { receiverId: loggedInUserId }],
        deletedFor: { $ne: loggedInUserId },
      }),
    ]);

    const messagePartnerIds = messages.map((msg) => {
      const senderId = msg.senderId.toString();
      const receiverId = msg.receiverId.toString();
      const currentUserId = loggedInUserId.toString();
      return senderId === currentUserId ? receiverId : senderId;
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

    return res.status(200).json({
      chatPartners,
    });
  } catch (error) {
    console.error("Error fetching chat partners:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};