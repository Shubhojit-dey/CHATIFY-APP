import { Server } from "socket.io";
import http from "http";
import express from "express";
import "dotenv/config";
import { socketAuthMiddleware } from "../middleware/socket.auth.middleware.js";
import Group from "../models/Group.js";
import User from "../models/User.js";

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

export function getReceiverSocketId(userId) {
  return userSocketMap[userId];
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
    const userGroups = await Group.find({ members: userId }).select("_id").lean();
    userGroups.forEach((group) => {
      socket.join(`group:${group._id.toString()}`);
    });
  } catch (error) {
    console.error("Error joining user group rooms:", error);
  }

  await broadcastOnlineUsers();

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
    await broadcastOnlineUsers();
  });
});

export { io, app, server };