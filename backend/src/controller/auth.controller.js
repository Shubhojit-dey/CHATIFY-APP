import crypto from "crypto";
import { generateToken } from "../lib/utils.js";
import User from "../models/User.js";
import Message from "../models/Message.js";
import Group from "../models/Group.js";
import FriendRequest from "../models/FriendRequest.js";
import bcrypt from "bcryptjs";
import "dotenv/config";
import { sendWelcomeEmail } from "../emails/emailHandler.js";
import cloudinary from "../lib/cloudinary.js";
import { getReceiverSocketId, io } from "../lib/socket.js";

const getClientUrl = () => process.env.CLIENT_URL || "http://localhost:5173";
const getBackendUrl = () =>
  process.env.BACKEND_URL || `http://localhost:${process.env.PORT || 3000}`;

const formatUserResponse = (user) => ({
  _id: user._id,
  username: user.username,
  email: user.email,
  profilePicture: user.profilePicture,
  hasPassword: Boolean(user.password),
});

const extractCloudinaryPublicId = (url) => {
  if (!url || typeof url !== "string" || !url.includes("res.cloudinary.com")) {
    return null;
  }

  try {
    const uploadMarker = "/upload/";
    const uploadIndex = url.indexOf(uploadMarker);
    if (uploadIndex === -1) return null;

    let pathAfterUpload = url.slice(uploadIndex + uploadMarker.length);
    const versionMatch = pathAfterUpload.match(/(?:^|\/)v\d+\/(.+)$/);
    if (versionMatch) {
      pathAfterUpload = versionMatch[1];
    }

    const lastDotIndex = pathAfterUpload.lastIndexOf(".");
    if (lastDotIndex !== -1) {
      pathAfterUpload = pathAfterUpload.slice(0, lastDotIndex);
    }

    return pathAfterUpload || null;
  } catch {
    return null;
  }
};

const upsertOAuthUser = async ({ provider, providerId, email, name, picture }) => {
  const providerField = provider === "google" ? "googleId" : "facebookId";
  const cleanEmail = email ? email.trim().toLowerCase() : null;

  let user = await User.findOne({ [providerField]: providerId });
  if (user) {
    if (!user.profilePicture && picture) {
      user.profilePicture = picture;
      await user.save();
    }
    return user;
  }

  if (cleanEmail) {
    user = await User.findOne({ email: cleanEmail });
    if (user) {
      user[providerField] = providerId;
      if (!user.profilePicture && picture) {
        user.profilePicture = picture;
      }
      await user.save();
      return user;
    }
  }

  const fallbackEmail = `${provider}_${providerId}@oauth.chatify.local`;
  const newUser = await User.create({
    username: (name || "Chatify User").trim(),
    email: cleanEmail || fallbackEmail,
    [providerField]: providerId,
    profilePicture: picture || "",
  });

  if (cleanEmail) {
    sendWelcomeEmail(newUser.email, newUser.username, getClientUrl()).catch((err) =>
      console.error("Error sending OAuth welcome email:", err)
    );
  }

  return newUser;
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

    res.status(201).json(formatUserResponse(savedUser));

    try {
      await sendWelcomeEmail(
        savedUser.email,
        savedUser.username,
        getClientUrl()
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

    if (!user.password) {
      return res.status(400).json({
        message: "This account uses Google or Facebook sign-in. Please use social login.",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({
        message: "Invalid email or password",
      });
    }

    generateToken(user._id, res);

    res.status(200).json(formatUserResponse(user));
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

export const checkAuth = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    res.status(200).json({ user: formatUserResponse(user) });
  } catch (error) {
    console.error("Error in checkAuth:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// ============================================
// GOOGLE OAUTH 2.0
// ============================================
export const googleAuth = (req, res) => {
  const clientUrl = getClientUrl();
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    return res.redirect(
      `${clientUrl}/login?error=${encodeURIComponent("Google sign-in is not configured yet")}`
    );
  }

  const state = crypto.randomBytes(24).toString("hex");
  res.cookie("oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 10 * 60 * 1000,
  });

  const redirectUri = `${getBackendUrl()}/api/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    access_type: "offline",
    prompt: "select_account",
    state,
  });

  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
};

export const googleCallback = async (req, res) => {
  const clientUrl = getClientUrl();
  const { code, state, error } = req.query;
  const savedState = req.cookies?.oauth_state;

  res.clearCookie("oauth_state");

  if (error || !code || !state || state !== savedState) {
    return res.redirect(
      `${clientUrl}/login?error=${encodeURIComponent("Google sign-in was cancelled or failed")}`
    );
  }

  try {
    const redirectUri = `${getBackendUrl()}/api/auth/google/callback`;

    const tokenResponse = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    const tokenData = await tokenResponse.json();
    if (!tokenResponse.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || "Failed to obtain Google token");
    }

    const profileResponse = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    const profile = await profileResponse.json();
    if (!profileResponse.ok || !profile.sub) {
      throw new Error("Failed to fetch Google user profile");
    }

    const user = await upsertOAuthUser({
      provider: "google",
      providerId: profile.sub,
      email: profile.email,
      name: profile.name,
      picture: profile.picture,
    });

    generateToken(user._id, res);
    return res.redirect(`${clientUrl}/`);
  } catch (err) {
    console.error("Google OAuth callback error:", err);
    return res.redirect(
      `${clientUrl}/login?error=${encodeURIComponent("Google authentication failed")}`
    );
  }
};

// ============================================
// FACEBOOK OAUTH 2.0
// ============================================
export const facebookAuth = (req, res) => {
  const clientUrl = getClientUrl();
  if (!process.env.FACEBOOK_APP_ID || !process.env.FACEBOOK_APP_SECRET) {
    return res.redirect(
      `${clientUrl}/login?error=${encodeURIComponent("Facebook sign-in is not configured yet")}`
    );
  }

  const state = crypto.randomBytes(24).toString("hex");
  res.cookie("oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 10 * 60 * 1000,
  });

  const redirectUri = `${getBackendUrl()}/api/auth/facebook/callback`;
  const params = new URLSearchParams({
    client_id: process.env.FACEBOOK_APP_ID,
    redirect_uri: redirectUri,
    scope: "email,public_profile",
    response_type: "code",
    state,
  });

  return res.redirect(`https://www.facebook.com/v21.0/dialog/oauth?${params.toString()}`);
};

export const facebookCallback = async (req, res) => {
  const clientUrl = getClientUrl();
  const { code, state, error } = req.query;
  const savedState = req.cookies?.oauth_state;

  res.clearCookie("oauth_state");

  if (error || !code || !state || state !== savedState) {
    return res.redirect(
      `${clientUrl}/login?error=${encodeURIComponent("Facebook sign-in was cancelled or failed")}`
    );
  }

  try {
    const redirectUri = `${getBackendUrl()}/api/auth/facebook/callback`;

    const tokenParams = new URLSearchParams({
      client_id: process.env.FACEBOOK_APP_ID,
      client_secret: process.env.FACEBOOK_APP_SECRET,
      redirect_uri: redirectUri,
      code,
    });

    const tokenResponse = await fetch(
      `https://graph.facebook.com/v21.0/oauth/access_token?${tokenParams.toString()}`
    );

    const tokenData = await tokenResponse.json();
    if (!tokenResponse.ok || !tokenData.access_token) {
      throw new Error(tokenData.error?.message || "Failed to obtain Facebook token");
    }

    const profileParams = new URLSearchParams({
      fields: "id,name,email,picture.type(large)",
      access_token: tokenData.access_token,
    });

    const profileResponse = await fetch(
      `https://graph.facebook.com/me?${profileParams.toString()}`
    );

    const profile = await profileResponse.json();
    if (!profileResponse.ok || !profile.id) {
      throw new Error("Failed to fetch Facebook user profile");
    }

    const user = await upsertOAuthUser({
      provider: "facebook",
      providerId: profile.id,
      email: profile.email,
      name: profile.name,
      picture: profile.picture?.data?.url || "",
    });

    generateToken(user._id, res);
    return res.redirect(`${clientUrl}/`);
  } catch (err) {
    console.error("Facebook OAuth callback error:", err);
    return res.redirect(
      `${clientUrl}/login?error=${encodeURIComponent("Facebook authentication failed")}`
    );
  }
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

    const oldPublicId = extractCloudinaryPublicId(existingUser?.profilePicture);
    if (oldPublicId) {
      await cloudinary.uploader
        .destroy(oldPublicId, { resource_type: "image", invalidate: true })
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
    );

    io.emit("userProfileUpdated", {
      userId: updatedUser._id.toString(),
      username: updatedUser.username,
      email: updatedUser.email,
      profilePicture: updatedUser.profilePicture,
    });

    return res.status(200).json({
      message: "User details updated successfully",
      user: formatUserResponse(updatedUser),
    });
  } catch (error) {
    console.error("Error in updateUserDetails:", error);
    return res.status(500).json({
      message: error.message || "Internal server error",
    });
  }
};

export const deleteAccount = async (req, res) => {
  const { password, email } = req.body;

  try {
    const userID = req.user._id;
    const userIdStr = userID.toString();

    const user = await User.findById(userID);
    if (!user) {
      return res.status(404).json({
        message: "User not found",
      });
    }

    if (user.password) {
      if (!password) {
        return res.status(400).json({
          message: "Password is required to delete your account",
        });
      }

      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        return res.status(400).json({
          message: "Incorrect password. Account deletion cancelled.",
        });
      }
    } else {
      if (!email || email.trim().toLowerCase() !== user.email.toLowerCase()) {
        return res.status(400).json({
          message: "Email confirmation does not match your account.",
        });
      }
    }

    // 1. Gather all Cloudinary assets belonging to this user
    const cloudinaryTasks = [];

    const avatarPublicId = extractCloudinaryPublicId(user.profilePicture);
    if (avatarPublicId) {
      cloudinaryTasks.push(
        cloudinary.uploader.destroy(avatarPublicId, {
          resource_type: "image",
          invalidate: true,
        })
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
            cloudinary.uploader.destroy(imgPublicId, {
              resource_type: "image",
              invalidate: true,
            })
          );
        }
      }

      if (msg.audio) {
        const audioPublicId = extractCloudinaryPublicId(msg.audio);
        if (audioPublicId) {
          cloudinaryTasks.push(
            cloudinary.uploader.destroy(audioPublicId, {
              resource_type: "video",
              invalidate: true,
            })
          );
        }
      }
    }

    if (cloudinaryTasks.length > 0) {
      await Promise.allSettled(cloudinaryTasks);
    }

    // 2. Clean up groups the user belongs to
    const userGroups = await Group.find({ members: userID });
    for (const group of userGroups) {
      const remaining = group.members.filter((id) => id.toString() !== userIdStr);
      const roomName = `group:${group._id.toString()}`;

      if (remaining.length === 0) {
        const groupMsgs = await Message.find({ groupId: group._id }).select("image audio");
        const groupCleanup = [];
        const groupAvatarId = extractCloudinaryPublicId(group.avatar);
        if (groupAvatarId) {
          groupCleanup.push(
            cloudinary.uploader.destroy(groupAvatarId, {
              resource_type: "image",
              invalidate: true,
            })
          );
        }
        for (const gMsg of groupMsgs) {
          if (gMsg.image) {
            const imgId = extractCloudinaryPublicId(gMsg.image);
            if (imgId) {
              groupCleanup.push(
                cloudinary.uploader.destroy(imgId, {
                  resource_type: "image",
                  invalidate: true,
                })
              );
            }
          }
          if (gMsg.audio) {
            const audId = extractCloudinaryPublicId(gMsg.audio);
            if (audId) {
              groupCleanup.push(
                cloudinary.uploader.destroy(audId, {
                  resource_type: "video",
                  invalidate: true,
                })
              );
            }
          }
        }
        if (groupCleanup.length > 0) {
          await Promise.allSettled(groupCleanup);
        }
        await Promise.all([
          Message.deleteMany({ groupId: group._id }),
          Group.findByIdAndDelete(group._id),
        ]);
      } else {
        group.members = remaining;
        if (group.admin.toString() === userIdStr) {
          group.admin = remaining[0];
        }
        await group.save();
        const populated = await Group.findById(group._id)
          .populate("admin", "username email profilePicture")
          .populate("members", "username email profilePicture");
        io.to(roomName).emit("groupUpdated", populated);
      }
    }

    // 3. Clean up all MongoDB collections referencing this user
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
            readBy: userID,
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

    // 4. Delete the user document itself
    await User.findByIdAndDelete(userID);

    // 5. Sweep any orphaned direct messages or requests
    const remainingUserIds = await User.distinct("_id");
    const orphanedMessages = await Message.find({
      groupId: null,
      $or: [
        { senderId: { $nin: remainingUserIds } },
        { receiverId: { $nin: remainingUserIds } },
      ],
    }).select("_id image audio");

    if (orphanedMessages.length > 0) {
      const orphanCloudinaryTasks = [];
      for (const msg of orphanedMessages) {
        if (msg.image) {
          const imgPublicId = extractCloudinaryPublicId(msg.image);
          if (imgPublicId) {
            orphanCloudinaryTasks.push(
              cloudinary.uploader.destroy(imgPublicId, {
                resource_type: "image",
                invalidate: true,
              })
            );
          }
        }
        if (msg.audio) {
          const audioPublicId = extractCloudinaryPublicId(msg.audio);
          if (audioPublicId) {
            orphanCloudinaryTasks.push(
              cloudinary.uploader.destroy(audioPublicId, {
                resource_type: "video",
                invalidate: true,
              })
            );
          }
        }
      }

      if (orphanCloudinaryTasks.length > 0) {
        await Promise.allSettled(orphanCloudinaryTasks);
      }

      const orphanIds = orphanedMessages.map((m) => m._id);
      await Message.updateMany(
        { replyTo: { $in: orphanIds } },
        { $set: { replyTo: null } }
      );
      await Message.deleteMany({ _id: { $in: orphanIds } });
    }

    await FriendRequest.deleteMany({
      $or: [
        { senderId: { $nin: remainingUserIds } },
        { receiverId: { $nin: remainingUserIds } },
      ],
    });

    // 6. Notify all connected clients and disconnect the deleted user's socket
    io.emit("userAccountDeleted", { userId: userIdStr });

    const userSocketId = getReceiverSocketId(userIdStr);
    if (userSocketId) {
      const userSocket = io.sockets.sockets.get(userSocketId);
      if (userSocket) {
        userSocket.disconnect(true);
      }
    }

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