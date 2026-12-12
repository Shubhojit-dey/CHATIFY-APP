import { Server } from "socket.io";
import http from "http";
import express from "express";
import "dotenv/config";
import { socketAuthMiddleware } from "../middleware/socket.auth.middleware.js";
import Group from "../models/Group.js";

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: [process.env.CLIENT_URL || "http://localhost:5173"],
    credentials: true,
  },
});

// Authenticate all incoming socket connections
io.use(socketAuthMiddleware);

// Store online users as { userId: socketId }
const userSocketMap = {};

export function getReceiverSocketId(userId) {
  return userSocketMap[userId];
}

io.on("connection", async (socket) => {
  console.log("A user connected:", socket.user.username);

  const userId = socket.userId;
  userSocketMap[userId] = socket.id;

  // Join all Socket.io rooms for groups this user belongs to
  try {
    const userGroups = await Group.find({ members: userId }).select("_id");
    userGroups.forEach((group) => {
      socket.join(`group:${group._id.toString()}`);
    });
  } catch (error) {
    console.error("Error joining user group rooms:", error);
  }

  // Broadcast updated list of online user IDs to all connected clients
  io.emit("getOnlineUsers", Object.keys(userSocketMap));

  // 1-on-1 live typing indicators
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

  // Group room typing indicators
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

  socket.on("disconnect", () => {
    console.log("A user disconnected:", socket.user.username);
    delete userSocketMap[userId];
    io.emit("getOnlineUsers", Object.keys(userSocketMap));
  });
});

export { io, app, server };