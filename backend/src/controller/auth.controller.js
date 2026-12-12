import { generateToken } from "../lib/utils.js";
import User from "../models/User.js";
import Message from "../models/Message.js";
import FriendRequest from "../models/FriendRequest.js";
import bcrypt from "bcryptjs";
import "dotenv/config";
import { sendWelcomeEmail } from "../emails/emailHandler.js";
import cloudinary from "../lib/cloudinary.js";
import { getReceiverSocketId, io } from "../lib/socket.js";

// Helper to extract Cloudinary public_id from a full secure_url
const extractCloudinaryPublicId = (url) => {
  if (!url || typeof url !== "string" || !url.includes("res.cloudinary.com")) {
    return null;
  }

  try {
    const uploadMarker = "/upload/";
    const uploadIndex = url.indexOf(uploadMarker);
    if (uploadIndex === -1) return null;

    let pathAfterUpload = url.slice(uploadIndex + uploadMarker.length);
    // Strip version folder such as "v1797019322/"
    pathAfterUpload = pathAfterUpload.replace(/^v\d+\//, "");

    // Strip file extension (.png, .jpg, .webp, .webm, etc.)
    const lastDotIndex = pathAfterUpload.lastIndexOf(".");
    if (lastDotIndex !== -1) {
      pathAfterUpload = pathAfterUpload.slice(0, lastDotIndex);
    }

    return pathAfterUpload || null;
  } catch {
    return null;
  }
};

export const signup = async (req, res) => {
  const { fullName, email, password } = req.body;

  try {
    if (!fullName || !email || !password) {
      return res.status(400).json({
        message: "All fields are required",
      });
    }

    const cleanEmail = email.trim().toLowerCase();

    if (password.length < 6) {
      return res.status(400).json({
        message: "Password must be at least 6 characters long",
      });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({
        message: "Invalid email format",
      });
    }

    const user = await User.findOne({
      email: cleanEmail,
    });

    if (user) {
      return res.status(400).json({
        message: "Email already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = new User({
      username: fullName.trim(),
      email: cleanEmail,
      password: hashedPassword,
    });

    generateToken(newUser._id, res);

    const savedUser = await newUser.save();

    res.status(201).json({
      _id: savedUser._id,
      username: savedUser.username,
      email: savedUser.email,
      profilePicture: savedUser.profilePicture,
    });

    try {
      await sendWelcomeEmail(
        savedUser.email,
        savedUser.username,
        process.env.CLIENT_URL
      );
    } catch (error) {
      console.error("Error sending welcome email:", error);
    }
  } catch (error) {
    console.error("Error in signup:", error);

    res.status(500).json({
      message: "Internal server error",
    });
  }
};

export const login = async (req, res) => {
  const { email, password } = req.body;

  try {
    const cleanEmail = email?.trim().toLowerCase();
    const user = await User.findOne({ email: cleanEmail });

    if (!user) {
      return res.status(400).json({
        message: "Invalid email or password",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({
        message: "Invalid email or password",
      });
    }

    generateToken(user._id, res);

    res.status(200).json({
      _id: user._id,
      username: user.username,
      email: user.email,
      profilePicture: user.profilePicture,
    });
  } catch (error) {
    console.error("Error in login:", error);
    res.status(500).json({
      message: "Internal server error",
    });
  }
};

export const logout = (req, res) => {
  res.cookie("token", "", {
    httpOnly: true,
    expires: new Date(0),
  });

  res.status(200).json({
    message: "Logged out successfully",
  });
};

export const checkAuth = (req, res) => {
  res.status(200).json({ user: req.user });
};

export const updateProfile = async (req, res) => {
  const { profilePicture } = req.body;

  try {
    if (!profilePicture) {
      return res.status(400).json({
        message: "Profile picture is required",
      });
    }

    const userID = req.user._id;
    const existingUser = await User.findById(userID).select("profilePicture");

    const uploadResponse = await cloudinary.uploader.upload(profilePicture);

    // Delete previous profile picture from Cloudinary if one existed
    const oldPublicId = extractCloudinaryPublicId(existingUser?.profilePicture);
    if (oldPublicId) {
      await cloudinary.uploader
        .destroy(oldPublicId, { resource_type: "image" })
        .catch((err) => console.error("Failed to remove old avatar:", err));
    }

    const updatedUser = await User.findByIdAndUpdate(
      userID,
      { profilePicture: uploadResponse.secure_url },
      { returnDocument: "after" }
    ).select("-password");

    io.emit("userProfileUpdated", {
      userId: updatedUser._id.toString(),
      username: updatedUser.username,
      email: updatedUser.email,
      profilePicture: updatedUser.profilePicture,
    });

    res.status(200).json({
      message: "Profile picture updated successfully",
      profilePicture: uploadResponse.secure_url,
    });
  } catch (error) {
    console.error("Error in updateProfile:", error);
    res.status(500).json({
      message: error.message || "Internal server error",
    });
  }
};

export const updateUserDetails = async (req, res) => {
  const { username, email, password } = req.body;

  try {
    const userID = req.user._id;

    if (!username || !username.trim()) {
      return res.status(400).json({
        message: "Name is required",
      });
    }

    if (!email || !email.trim()) {
      return res.status(400).json({
        message: "Email is required",
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(cleanEmail)) {
      return res.status(400).json({
        message: "Invalid email format",
      });
    }

    // Ensure no other account is using the new email
    const emailTaken = await User.findOne({
      email: cleanEmail,
      _id: { $ne: userID },
    });

    if (emailTaken) {
      return res.status(400).json({
        message: "Email is already in use by another account",
      });
    }

    const updateFields = {
      username: username.trim(),
      email: cleanEmail,
    };

    if (password && password.trim().length > 0) {
      if (password.trim().length < 6) {
        return res.status(400).json({
          message: "New password must be at least 6 characters long",
        });
      }
      updateFields.password = await bcrypt.hash(password.trim(), 10);
    }

    const updatedUser = await User.findByIdAndUpdate(
      userID,
      { $set: updateFields },
      { returnDocument: "after" }
    ).select("-password");

    io.emit("userProfileUpdated", {
      userId: updatedUser._id.toString(),
      username: updatedUser.username,
      email: updatedUser.email,
      profilePicture: updatedUser.profilePicture,
    });

    return res.status(200).json({
      message: "User details updated successfully",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Error in updateUserDetails:", error);
    return res.status(500).json({
      message: error.message || "Internal server error",
    });
  }
};

export const deleteAccount = async (req, res) => {
  const { password } = req.body;

  try {
    const userID = req.user._id;
    const userIdStr = userID.toString();

    if (!password) {
      return res.status(400).json({
        message: "Password is required to delete your account",
      });
    }

    const user = await User.findById(userID);
    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(400).json({
        message: "Incorrect password. Account deletion cancelled.",
      });
    }

    // 1. Gather all Cloudinary assets belonging to this user and their conversations
    const cloudinaryTasks = [];

    const avatarPublicId = extractCloudinaryPublicId(user.profilePicture);
    if (avatarPublicId) {
      cloudinaryTasks.push(
        cloudinary.uploader.destroy(avatarPublicId, { resource_type: "image" })
      );
    }

    const userMessages = await Message.find({
      $or: [{ senderId: userID }, { receiverId: userID }],
    }).select("_id image audio");

    const deletedMessageIds = userMessages.map((msg) => msg._id);

    for (const msg of userMessages) {
      if (msg.image) {
        const imgPublicId = extractCloudinaryPublicId(msg.image);
        if (imgPublicId) {
          cloudinaryTasks.push(
            cloudinary.uploader.destroy(imgPublicId, { resource_type: "image" })
          );
        }
      }

      if (msg.audio) {
        const audioPublicId = extractCloudinaryPublicId(msg.audio);
        if (audioPublicId) {
          cloudinaryTasks.push(
            cloudinary.uploader.destroy(audioPublicId, { resource_type: "video" })
          );
        }
      }
    }

    if (cloudinaryTasks.length > 0) {
      await Promise.allSettled(cloudinaryTasks);
    }

    // 2. Clean up all MongoDB collections referencing this user
    if (deletedMessageIds.length > 0) {
      await Message.updateMany(
        { replyTo: { $in: deletedMessageIds } },
        { $set: { replyTo: null } }
      );
    }

    await Promise.all([
      Message.deleteMany({
        $or: [{ senderId: userID }, { receiverId: userID }],
      }),
      Message.updateMany(
        {},
        {
          $pull: {
            reactions: { userId: userID },
            deletedFor: userID,
          },
        }
      ),
      FriendRequest.deleteMany({
        $or: [{ senderId: userID }, { receiverId: userID }],
      }),
      User.updateMany(
        {},
        {
          $pull: {
            friends: userID,
            blockedUsers: userID,
          },
        }
      ),
    ]);

    // 3. Delete the user document itself
    await User.findByIdAndDelete(userID);

    // 4. Notify all connected clients and disconnect the deleted user's socket
    io.emit("userAccountDeleted", { userId: userIdStr });

    const userSocketId = getReceiverSocketId(userIdStr);
    if (userSocketId) {
      const userSocket = io.sockets.sockets.get(userSocketId);
      if (userSocket) {
        userSocket.disconnect(true);
      }
    }

    // 5. Clear authentication cookie
    res.cookie("token", "", {
      httpOnly: true,
      expires: new Date(0),
    });

    return res.status(200).json({
      message: "Account and all associated data deleted permanently",
    });
  } catch (error) {
    console.error("Error in deleteAccount:", error);
    return res.status(500).json({
      message: error.message || "Internal server error",
    });
  }
};