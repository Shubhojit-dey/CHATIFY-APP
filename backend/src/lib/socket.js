import { Server } from "socket.io";
import http from "http";
import express from "express";
import "dotenv/config";
import { socketAuthMiddleware } from "../middleware/socket.auth.middleware.js";
import Group from "../models/Group.js";
import User from "../models/User.js";
import Message from "../models/Message.js";

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: [process.env.CLIENT_URL || "http://localhost:5173"],
    credentials: true,
  },
});

io.use(socketAuthMiddleware);

const userSocketMap = {};
const userActiveChatMap = {}; // { [userId]: { chatUserId: string | null, groupId: string | null } }

export function getReceiverSocketId(userId) {
  return userSocketMap[userId];
}

export function isUserViewingChat(userId, { chatUserId = null, groupId = null } = {}) {
  const userIdStr = userId ? String(userId) : "";
  if (!userIdStr || !userSocketMap[userIdStr]) return false;

  const active = userActiveChatMap[userIdStr];
  if (!active) return false;

  if (chatUserId && active.chatUserId === String(chatUserId)) return true;
  if (groupId && active.groupId === String(groupId)) return true;

  return false;
}

export async function broadcastOnlineUsers() {
  const activeIds = Object.keys(userSocketMap);
  if (activeIds.length === 0) return;

  try {
    const activeUsers = await User.find({ _id: { $in: activeIds } })
      .select("friends blockedUsers")
      .lean();

    const userRelationsMap = new Map();
    for (const u of activeUsers) {
      userRelationsMap.set(u._id.toString(), {
        friends: new Set((u.friends || []).map((id) => id.toString())),
        blocked: new Set((u.blockedUsers || []).map((id) => id.toString())),
      });
    }

    for (const userId of activeIds) {
      const socketId = userSocketMap[userId];
      if (!socketId) continue;

      const myRelations = userRelationsMap.get(userId);
      if (!myRelations) {
        io.to(socketId).emit("getOnlineUsers", []);
        continue;
      }

      const visibleOnlineUsers = activeIds.filter((otherId) => {
        if (otherId === userId) return false;
        if (!myRelations.friends.has(otherId)) return false;
        if (myRelations.blocked.has(otherId)) return false;

        const otherRelations = userRelationsMap.get(otherId);
        if (otherRelations && otherRelations.blocked.has(userId)) return false;

        return true;
      });

      io.to(socketId).emit("getOnlineUsers", visibleOnlineUsers);
    }
  } catch (error) {
    console.error("Error broadcasting filtered online users:", error);
  }
}

io.on("connection", async (socket) => {
  console.log("A user connected:", socket.user.username);

  const userId = socket.userId;
  userSocketMap[userId] = socket.id;

  try {
    const now = new Date();
    const [userGroups, undeliveredMessages] = await Promise.all([
      Group.find({ members: userId }).select("_id").lean(),
      Message.find({
        groupId: null,
        receiverId: userId,
        isDelivered: false,
      })
        .select("senderId")
        .lean(),
      User.findByIdAndUpdate(userId, { lastSeen: now }),
    ]);

    userGroups.forEach((group) => {
      socket.join(`group:${group._id.toString()}`);
    });

    if (undeliveredMessages.length > 0) {
      await Message.updateMany(
        { groupId: null, receiverId: userId, isDelivered: false },
        { $set: { isDelivered: true, deliveredAt: now } }
      );

      const distinctSenders = [
        ...new Set(undeliveredMessages.map((m) => m.senderId.toString())),
      ];
      for (const senderId of distinctSenders) {
        const senderSocketId = getReceiverSocketId(senderId);
        if (senderSocketId) {
          io.to(senderSocketId).emit("messagesDelivered", {
            byUserId: userId,
            deliveredAt: now.toISOString(),
          });
        }
      }
    }
  } catch (error) {
    console.error("Error during socket connection setup:", error);
  }

  await broadcastOnlineUsers();

  socket.on("setActiveChat", ({ chatUserId, groupId } = {}) => {
    userActiveChatMap[userId] = {
      chatUserId: chatUserId ? String(chatUserId) : null,
      groupId: groupId ? String(groupId) : null,
    };
  });

  socket.on("typing", ({ receiverId }) => {
    const receiverSocketId = getReceiverSocketId(receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("userTyping", { senderId: userId });
    }
  });

  socket.on("stopTyping", ({ receiverId }) => {
    const receiverSocketId = getReceiverSocketId(receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit("userStopTyping", { senderId: userId });
    }
  });

  socket.on("groupTyping", ({ groupId }) => {
    if (!groupId) return;
    socket.to(`group:${groupId}`).emit("groupUserTyping", {
      groupId,
      senderId: userId,
      senderName: socket.user.username,
    });
  });

  socket.on("groupStopTyping", ({ groupId }) => {
    if (!groupId) return;
    socket.to(`group:${groupId}`).emit("groupUserStopTyping", {
      groupId,
      senderId: userId,
    });
  });

  socket.on("disconnect", async () => {
    console.log("A user disconnected:", socket.user.username);
    delete userSocketMap[userId];
    delete userActiveChatMap[userId];

    const lastSeenTime = new Date();
    try {
      const disconnectedUser = await User.findByIdAndUpdate(
        userId,
        { lastSeen: lastSeenTime },
        { returnDocument: "after" }
      )
        .select("friends blockedUsers")
        .lean();

      await broadcastOnlineUsers();

      if (disconnectedUser) {
        const friendIds = (disconnectedUser.friends || []).map((id) => id.toString());
        const myBlocked = new Set(
          (disconnectedUser.blockedUsers || []).map((id) => id.toString())
        );

        const eligibleFriendIds = friendIds.filter(
          (fid) => !myBlocked.has(fid) && Boolean(getReceiverSocketId(fid))
        );

        if (eligibleFriendIds.length > 0) {
          const onlineFriends = await User.find({
            _id: { $in: eligibleFriendIds },
            blockedUsers: { $ne: userId },
          })
            .select("_id")
            .lean();

          for (const friend of onlineFriends) {
            const friendSocketId = getReceiverSocketId(friend._id.toString());
            if (friendSocketId) {
              io.to(friendSocketId).emit("userLastSeenUpdated", {
                userId,
                lastSeen: lastSeenTime.toISOString(),
              });
            }
          }
        }
      }
    } catch (error) {
      console.error("Error updating lastSeen on disconnect:", error);
      await broadcastOnlineUsers();
    }
  });
});

export { io, app, server };