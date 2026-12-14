import User from "../models/User.js";
import FriendRequest from "../models/FriendRequest.js";
import { broadcastOnlineUsers, getReceiverSocketId, io } from "../lib/socket.js";
import { sendPushNotificationToUser } from "../lib/webPush.js";

// ============================================
// 1. GET FRIEND, BLOCK & REQUEST OVERVIEW
// ============================================
export const getFriendOverview = async (req, res) => {
  try {
    const myId = req.user._id;

    const currentUser = await User.findById(myId).select("friends blockedUsers");

    const usersBlockingMe = await User.find({
      blockedUsers: myId,
    }).select("_id");

    const incomingRequests = await FriendRequest.find({
      receiverId: myId,
      status: "pending",
    })
      .populate("senderId", "username email profilePicture")
      .sort({ createdAt: -1 });

    const outgoingRequests = await FriendRequest.find({
      senderId: myId,
      status: "pending",
    })
      .populate("receiverId", "username email profilePicture")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      friends: currentUser?.friends || [],
      blockedUsers: currentUser?.blockedUsers || [],
      blockedByUsers: usersBlockingMe.map((u) => u._id),
      incomingRequests,
      outgoingRequests,
    });
  } catch (error) {
    console.error("Error fetching friend overview:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ============================================
// 2. SEND CONVERSATION / FRIEND REQUEST
// ============================================
export const sendFriendRequest = async (req, res) => {
  try {
    const senderId = req.user._id.toString();
    const { receiverId } = req.params;

    if (senderId === receiverId) {
      return res.status(400).json({ error: "You cannot send a request to yourself" });
    }

    const [sender, receiver] = await Promise.all([
      User.findById(senderId),
      User.findById(receiverId),
    ]);

    if (!receiver) {
      return res.status(404).json({ error: "User not found" });
    }

    const isBlockedBySender = sender.blockedUsers.some(
      (id) => id.toString() === receiverId
    );
    const isBlockedByReceiver = receiver.blockedUsers.some(
      (id) => id.toString() === senderId
    );

    if (isBlockedBySender || isBlockedByReceiver) {
      return res.status(403).json({
        error: "Cannot send a conversation request to a blocked user",
      });
    }

    const alreadyFriends = sender.friends.some((id) => id.toString() === receiverId);
    if (alreadyFriends) {
      return res.status(400).json({ error: "You can already chat with this user" });
    }

    const existingPending = await FriendRequest.findOne({
      $or: [
        { senderId, receiverId, status: "pending" },
        { senderId: receiverId, receiverId: senderId, status: "pending" },
      ],
    });

    if (existingPending) {
      return res.status(400).json({
        error: "A conversation request is already pending between you two",
      });
    }

    await FriendRequest.deleteMany({
      $or: [
        { senderId, receiverId, status: "rejected" },
        { senderId: receiverId, receiverId: senderId, status: "rejected" },
      ],
    });

    const newRequest = await FriendRequest.create({
      senderId,
      receiverId,
      status: "pending",
    });

    const populatedRequest = await FriendRequest.findById(newRequest._id)
      .populate("senderId", "username email profilePicture")
      .populate("receiverId", "username email profilePicture");

    const receiverSocketId = getReceiverSocketId(receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("newFriendRequest", populatedRequest);
    }

    sendPushNotificationToUser(receiverId, {
      type: "friend_request",
      title: "New Chat Request",
      body: `${sender.username} wants to communicate with you`,
      icon: sender.profilePicture || "/avatar.png",
      tag: `friend-req-${newRequest._id.toString()}`,
      requestId: newRequest._id.toString(),
      senderId,
      url: "/?tab=requests",
    });

    return res.status(201).json({
      request: populatedRequest,
    });
  } catch (error) {
    console.error("Error sending friend request:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ============================================
// 3. ACCEPT CONVERSATION / FRIEND REQUEST
// ============================================
export const acceptFriendRequest = async (req, res) => {
  try {
    const myId = req.user._id.toString();
    const { requestId } = req.params;

    const request = await FriendRequest.findById(requestId);
    if (!request || request.status !== "pending") {
      return res.status(404).json({ error: "Pending request not found" });
    }

    if (request.receiverId.toString() !== myId) {
      return res.status(403).json({ error: "Not authorized to accept this request" });
    }

    const senderId = request.senderId.toString();

    request.status = "accepted";
    await request.save();

    await Promise.all([
      User.findByIdAndUpdate(myId, { $addToSet: { friends: senderId } }),
      User.findByIdAndUpdate(senderId, { $addToSet: { friends: myId } }),
    ]);

    const acceptedByUser = await User.findById(myId).select(
      "username email profilePicture"
    );

    const senderSocketId = getReceiverSocketId(senderId);
    if (senderSocketId) {
      io.to(senderSocketId).emit("friendRequestAccepted", {
        requestId: request._id.toString(),
        user: acceptedByUser,
      });
    }

    await broadcastOnlineUsers();

    sendPushNotificationToUser(senderId, {
      type: "request_accepted",
      title: "Request Accepted",
      body: `${acceptedByUser.username} accepted your conversation request!`,
      icon: acceptedByUser.profilePicture || "/avatar.png",
      tag: `req-accepted-${myId}`,
      senderId: myId,
      url: `/?chat=${myId}`,
    });

    return res.status(200).json({
      requestId: request._id.toString(),
      friendId: senderId,
    });
  } catch (error) {
    console.error("Error accepting friend request:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ============================================
// 4. REJECT / DENY CONVERSATION REQUEST
// ============================================
export const rejectFriendRequest = async (req, res) => {
  try {
    const myId = req.user._id.toString();
    const { requestId } = req.params;

    const request = await FriendRequest.findById(requestId);
    if (!request || request.status !== "pending") {
      return res.status(404).json({ error: "Pending request not found" });
    }

    if (request.receiverId.toString() !== myId) {
      return res.status(403).json({ error: "Not authorized to decline this request" });
    }

    const senderId = request.senderId.toString();

    request.status = "rejected";
    await request.save();

    const rejectedByUser = await User.findById(myId).select("username");

    const senderSocketId = getReceiverSocketId(senderId);
    if (senderSocketId) {
      io.to(senderSocketId).emit("friendRequestRejected", {
        requestId: request._id.toString(),
        byUserId: myId,
        byUsername: rejectedByUser?.username || "User",
      });
    }

    return res.status(200).json({
      requestId: request._id.toString(),
    });
  } catch (error) {
    console.error("Error rejecting friend request:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ============================================
// 5. CANCEL OUTGOING CONVERSATION REQUEST
// ============================================
export const cancelFriendRequest = async (req, res) => {
  try {
    const myId = req.user._id.toString();
    const { requestId } = req.params;

    const request = await FriendRequest.findById(requestId);
    if (!request || request.status !== "pending") {
      return res.status(404).json({ error: "Pending request not found" });
    }

    if (request.senderId.toString() !== myId) {
      return res.status(403).json({ error: "Not authorized to cancel this request" });
    }

    const receiverId = request.receiverId.toString();
    await FriendRequest.findByIdAndDelete(requestId);

    const receiverSocketId = getReceiverSocketId(receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("friendRequestCancelled", {
        requestId: request._id.toString(),
      });
    }

    return res.status(200).json({
      requestId: request._id.toString(),
    });
  } catch (error) {
    console.error("Error canceling friend request:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ============================================
// 6. BLOCK USER
// ============================================
export const blockUser = async (req, res) => {
  try {
    const myId = req.user._id.toString();
    const { userId } = req.params;

    if (myId === userId) {
      return res.status(400).json({ error: "You cannot block yourself" });
    }

    const targetUser = await User.findById(userId);
    if (!targetUser) {
      return res.status(404).json({ error: "User not found" });
    }

    await User.findByIdAndUpdate(myId, {
      $addToSet: { blockedUsers: userId },
    });

    await FriendRequest.deleteMany({
      $or: [
        { senderId: myId, receiverId: userId, status: "pending" },
        { senderId: userId, receiverId: myId, status: "pending" },
      ],
    });

    const targetSocketId = getReceiverSocketId(userId);
    if (targetSocketId) {
      io.to(targetSocketId).emit("blockStatusUpdated", {
        byUserId: myId,
        isBlocked: true,
      });
    }

    await broadcastOnlineUsers();

    return res.status(200).json({
      blockedUserId: userId,
    });
  } catch (error) {
    console.error("Error blocking user:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

// ============================================
// 7. UNBLOCK USER
// ============================================
export const unblockUser = async (req, res) => {
  try {
    const myId = req.user._id.toString();
    const { userId } = req.params;

    await User.findByIdAndUpdate(myId, {
      $pull: { blockedUsers: userId },
    });

    const targetSocketId = getReceiverSocketId(userId);
    if (targetSocketId) {
      io.to(targetSocketId).emit("blockStatusUpdated", {
        byUserId: myId,
        isBlocked: false,
      });
    }

    await broadcastOnlineUsers();

    return res.status(200).json({
      unblockedUserId: userId,
    });
  } catch (error) {
    console.error("Error unblocking user:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};