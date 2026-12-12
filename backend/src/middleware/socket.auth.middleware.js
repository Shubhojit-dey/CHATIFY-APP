import jwt from "jsonwebtoken";
import User from "../models/User.js";
import "dotenv/config";

export const socketAuthMiddleware = async (socket, next) => {
  try {
    // Extract the HTTP-only JWT cookie from the handshake headers
    const cookies = socket.handshake.headers.cookie?.split(";") || [];
    const tokenCookie = cookies
      .map((cookie) => cookie.trim())
      .find((row) => row.startsWith("token="));
    const token = tokenCookie ? tokenCookie.split("=")[1] : null;

    if (!token) {
      console.log("Socket connection rejected: No token provided");
      return next(new Error("Unauthorized - No Token Provided"));
    }

    // Verify JWT
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded) {
      console.log("Socket connection rejected: Invalid token");
      return next(new Error("Unauthorized - Invalid Token"));
    }

    // Find user in database
    const user = await User.findById(decoded.userId).select("-password");
    if (!user) {
      console.log("Socket connection rejected: User not found");
      return next(new Error("User not found"));
    }

    // Attach user info to the socket instance
    socket.user = user;
    socket.userId = user._id.toString();

    console.log(`Socket authenticated for user: ${user.username} (${user._id})`);
    next();
  } catch (error) {
    console.log("Error in socket authentication:", error.message);
    next(new Error("Unauthorized - Authentication failed"));
  }
};