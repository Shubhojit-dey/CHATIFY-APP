import Group from "../models/Group.js";
import Message from "../models/Message.js";
import User from "../models/User.js";
import cloudinary from "../lib/cloudinary.js";
import { getReceiverSocketId, io } from "../lib/socket.js";
import { sendPushNotificationToUser } from "../lib/webPush.js";

const ALLOWED_STICKER_PREFIX = "https://cdn.jsdelivr.net/gh/twitter/twemoji@";

const sanitizeSticker = (sticker) => {
  if (typeof sticker !== "string") return "";
  const trimmed = sticker.trim();
  return trimmed.startsWith(ALLOWED_STICKER_PREFIX) ? trimmed : "";
};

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

const destroyMessageMedia = async (msg) => {
  const tasks = [];
  if (msg.image) {
    const imgId = extractCloudinaryPublicId(msg.image);
    if (imgId) {
      tasks.push(
        cloudinary.uploader.destroy(imgId, { resource_type: "image", invalidate: true })
      );
    }
  }
  if (msg.audio) {
    const audioId = extractCloudinaryPublicId(msg.audio);
    if (audioId) {
      tasks.push(
        cloudinary.uploader.destroy(audioId, { resource_type: "video", invalidate: true })
      );
    }
  }
  if (msg.fileUrl) {
    const fileId = extractCloudinaryPublicId(msg.fileUrl);
    if (fileId) {
      const resType = (msg.fileType || "").startsWith("video/") ? "video" : "raw";
      tasks.push(
        cloudinary.uploader.destroy(fileId, { resource_type: resType, invalidate: true })
      );
    }
  }
  if (tasks.length > 0) {
    await Promise.allSettled(tasks);
  }
};

const populateGroup = (query) =>
  query
    .populate("admin", "username email profilePicture")
    .populate("members", "username email profilePicture");

// ============================================
// 1. CREATE A NEW GROUP & JOIN MEMBERS TO SOCKET ROOM
// ============================================
export const createGroup = async (req, res) => {
  try {
    const { name, description, avatar, memberIds } = req.body;
    const adminId = req.user._id.toString();

    if (!name || !name.trim()) {
      return res.status(400).json({ error: "Group name is required" });
    }

    const rawMemberIds = Array.isArray(memberIds) ? memberIds.map(String) : [];
    const uniqueMemberIds = [...new Set([adminId, ...rawMemberIds])];

    if (uniqueMemberIds.length < 2) {
      return res.status(400).json({
        error: "Select at least one member to create a group",
      });
    }

    const validUsers = await User.find({ _id: { $in: uniqueMemberIds } }).select("_id");
    const validMemberIds = validUsers.map((u) => u._id);

    if (validMemberIds.length < 2) {
      return res.status(400).json({
        error: "At least two valid members are required",
      });
    }

    let avatarUrl = "";
    if (avatar) {
      const uploadRes = await cloudinary.uploader.upload(avatar);
      avatarUrl = uploadRes.secure_url;
    }

    const createdGroup = await Group.create({
      name: name.trim(),
      description: typeof description === "string" ? description.trim() : "",
      avatar: avatarUrl,
      admin: adminId,
      members: validMemberIds,
    });

    const populatedGroup = await populateGroup(Group.findById(createdGroup._id));
    const roomName = `group:${createdGroup._id.toString()}`;

    validMemberIds.forEach((memberId) => {
      const socketId = getReceiverSocketId(memberId.toString());
      if (socketId) {
        io.in(socketId).socketsJoin(roomName);
      }
    });

    const formattedGroup = {
      ...populatedGroup.toObject(),
      lastMessage: null,
      unreadCount: 0,
    };

    io.to(roomName).emit("groupCreated", formattedGroup);

    return res.status(201).json({
      group: formattedGroup,
    });
  } catch (error) {
    console.error("Error creating group:", error);
    return res.status(500).json({
      error: error.message || "Internal server error",
    });
  }
};

// ============================================
// 2. GET ALL GROUPS FOR LOGGED-IN USER
// ============================================
export const getMyGroups = async (req, res) => {
  try {
    const myId = req.user._id;

    const groups = await populateGroup(
      Group.find({ members: myId }).sort({ updatedAt: -1 })
    );

    const enrichedGroups = await Promise.all(
      groups.map(async (group) => {
        const [lastMessage, unreadCount] = await Promise.all([
          Message.findOne({
            groupId: group._id,
            deletedFor: { $ne: myId },
          })
            .sort({ createdAt: -1 })
            .populate("senderId", "username"),
          Message.countDocuments({
            groupId: group._id,
            senderId: { $ne: myId },
            readBy: { $ne: myId },
            deletedFor: { $ne: myId },
          }),
        ]);

        return {
          ...group.toObject(),
          lastMessage: lastMessage
            ? {
                _id: lastMessage._id,
                text: lastMessage.text,
                image: lastMessage.image,
                audio: lastMessage.audio,
                fileUrl: lastMessage.fileUrl,
                fileName: lastMessage.fileName,
                fileType: lastMessage.fileType,
                sticker: lastMessage.sticker,
                senderId: lastMessage.senderId?._id || lastMessage.senderId,
                senderName: lastMessage.senderId?.username || "Member",
                createdAt: lastMessage.createdAt,
                isDeletedForEveryone: Boolean(lastMessage.isDeletedForEveryone),
              }
            : null,
          unreadCount,
        };
      })
    );

    enrichedGroups.sort((a, b) => {
      const timeA = a.lastMessage
        ? new Date(a.lastMessage.createdAt).getTime()
        : new Date(a.createdAt).getTime();
      const timeB = b.lastMessage
        ? new Date(b.lastMessage.createdAt).getTime()
        : new Date(b.createdAt).getTime();
      return timeB - timeA;
    });

    return res.status(200).json({
      groups: enrichedGroups,
    });
  } catch (error) {
    console.error("Error fetching groups:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};

// ============================================
// 3. GET MESSAGES FOR A GROUP
// ============================================
export const getGroupMessages = async (req, res) => {
  try {
    const myId = req.user._id;
    const { groupId } = req.params;

    const group = await Group.findById(groupId).select("members");
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }

    const isMember = group.members.some((id) => id.toString() === myId.toString());
    if (!isMember) {
      return res.status(403).json({ error: "You are not a member of this group" });
    }

    const messages = await Message.find({
      groupId,
      deletedFor: { $ne: myId },
    })
      .populate("senderId", "username profilePicture")
      .populate({
        path: "replyTo",
        select:
          "text image audio fileUrl fileName fileType sticker senderId isDeletedForEveryone",
        populate: { path: "senderId", select: "username" },
      })
      .sort({ createdAt: 1 });

    await Message.updateMany(
      {
        groupId,
        senderId: { $ne: myId },
        readBy: { $ne: myId },
      },
      { $addToSet: { readBy: myId } }
    );

    return res.status(200).json({
      messages,
    });
  } catch (error) {
    console.error("Error fetching group messages:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};

// ============================================
// 4. SEND MESSAGE TO A GROUP ROOM
// ============================================
export const sendGroupMessage = async (req, res) => {
  try {
    const { groupId } = req.params;
    const { text, image, audio, audioDuration, file, sticker, replyTo } = req.body;
    const myId = req.user._id;

    const cleanSticker = sanitizeSticker(sticker);
    const trimmedText = typeof text === "string" ? text.trim() : "";

    if (!trimmedText && !image && !audio && !file?.data && !cleanSticker) {
      return res.status(400).json({ error: "Message cannot be empty" });
    }

    const group = await Group.findById(groupId).select("name avatar members");
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }

    const isMember = group.members.some((id) => id.toString() === myId.toString());
    if (!isMember) {
      return res.status(403).json({ error: "You are not a member of this group" });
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

    const newMessage = await Message.create({
      senderId: myId,
      groupId,
      text: trimmedText,
      image: imageUrl,
      audio: audioUrl,
      audioDuration: audioDuration || 0,
      fileUrl,
      fileName,
      fileType,
      fileSize,
      sticker: cleanSticker,
      replyTo: replyTo || null,
      readBy: [myId],
    });

    const populatedMessage = await Message.findById(newMessage._id)
      .populate("senderId", "username profilePicture")
      .populate({
        path: "replyTo",
        select:
          "text image audio fileUrl fileName fileType sticker senderId isDeletedForEveryone",
        populate: { path: "senderId", select: "username" },
      });

    const roomName = `group:${groupId}`;
    const senderSocketId = getReceiverSocketId(myId.toString());

    if (senderSocketId) {
      io.to(roomName).except(senderSocketId).emit("newGroupMessage", populatedMessage);
    } else {
      io.to(roomName).emit("newGroupMessage", populatedMessage);
    }

    const previewText = trimmedText
      ? trimmedText
      : cleanSticker
      ? "💟 Sent a sticker"
      : imageUrl
      ? "📷 Sent a photo"
      : audioUrl
      ? "🎤 Sent a voice message"
      : fileUrl
      ? `📎 ${fileName || "Sent a file"}`
      : "New group message";

    const otherMemberIds = group.members
      .map((id) => id.toString())
      .filter((id) => id !== myId.toString());

    otherMemberIds.forEach((memberId) => {
      sendPushNotificationToUser(memberId, {
        type: "group_message",
        title: `${group.name}`,
        body: `${req.user.username}: ${previewText}`,
        icon: group.avatar || req.user.profilePicture || "/avatar.png",
        tag: `group-${groupId}`,
        groupId,
        url: `/?group=${groupId}`,
      });
    });

    return res.status(201).json({
      message: populatedMessage,
    });
  } catch (error) {
    console.error("Error sending group message:", error);
    return res.status(500).json({
      error: error.message || "Internal server error",
    });
  }
};

// ============================================
// 5. MARK GROUP MESSAGES AS READ
// ============================================
export const markGroupMessagesAsRead = async (req, res) => {
  try {
    const myId = req.user._id;
    const { groupId } = req.params;

    await Message.updateMany(
      {
        groupId,
        senderId: { $ne: myId },
        readBy: { $ne: myId },
      },
      { $addToSet: { readBy: myId } }
    );

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Error marking group messages as read:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};

// ============================================
// 6. UPDATE GROUP DETAILS (ADMIN ONLY)
// ============================================
export const updateGroupInfo = async (req, res) => {
  try {
    const { groupId } = req.params;
    const { name, description, avatar } = req.body;
    const myId = req.user._id.toString();

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }

    if (group.admin.toString() !== myId) {
      return res.status(403).json({ error: "Only the group admin can edit group info" });
    }

    if (typeof name === "string" && name.trim()) {
      group.name = name.trim();
    }

    if (typeof description === "string") {
      group.description = description.trim();
    }

    if (avatar && avatar.startsWith("data:image")) {
      const oldAvatarId = extractCloudinaryPublicId(group.avatar);
      if (oldAvatarId) {
        await cloudinary.uploader
          .destroy(oldAvatarId, { resource_type: "image", invalidate: true })
          .catch(() => {});
      }
      const uploadRes = await cloudinary.uploader.upload(avatar);
      group.avatar = uploadRes.secure_url;
    }

    await group.save();
    const updatedGroup = await populateGroup(Group.findById(groupId));

    io.to(`group:${groupId}`).emit("groupUpdated", updatedGroup);

    return res.status(200).json({
      group: updatedGroup,
    });
  } catch (error) {
    console.error("Error updating group info:", error);
    return res.status(500).json({
      error: error.message || "Internal server error",
    });
  }
};

// ============================================
// 7. ADD MEMBERS TO GROUP (ADMIN ONLY)
// ============================================
export const addGroupMembers = async (req, res) => {
  try {
    const { groupId } = req.params;
    const { memberIds } = req.body;
    const myId = req.user._id.toString();

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }

    if (group.admin.toString() !== myId) {
      return res.status(403).json({ error: "Only the group admin can add members" });
    }

    if (!Array.isArray(memberIds) || memberIds.length === 0) {
      return res.status(400).json({ error: "Select at least one member to add" });
    }

    const validUsers = await User.find({ _id: { $in: memberIds } }).select("_id");
    const validIds = validUsers.map((u) => u._id);

    await Group.findByIdAndUpdate(groupId, {
      $addToSet: { members: { $each: validIds } },
    });

    const updatedGroup = await populateGroup(Group.findById(groupId));
    const roomName = `group:${groupId}`;

    validIds.forEach((id) => {
      const socketId = getReceiverSocketId(id.toString());
      if (socketId) {
        io.in(socketId).socketsJoin(roomName);
      }
    });

    io.to(roomName).emit("groupUpdated", updatedGroup);

    return res.status(200).json({
      group: updatedGroup,
    });
  } catch (error) {
    console.error("Error adding group members:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};

// ============================================
// 8. REMOVE A MEMBER FROM GROUP (ADMIN ONLY)
// ============================================
export const removeGroupMember = async (req, res) => {
  try {
    const { groupId, memberId } = req.params;
    const myId = req.user._id.toString();

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }

    if (group.admin.toString() !== myId) {
      return res.status(403).json({ error: "Only the group admin can remove members" });
    }

    if (memberId === group.admin.toString()) {
      return res.status(400).json({ error: "Group admin cannot be removed" });
    }

    await Group.findByIdAndUpdate(groupId, {
      $pull: { members: memberId },
    });

    const roomName = `group:${groupId}`;
    const removedSocketId = getReceiverSocketId(memberId);
    if (removedSocketId) {
      io.in(removedSocketId).socketsLeave(roomName);
      io.to(removedSocketId).emit("removedFromGroup", {
        groupId,
        groupName: group.name,
      });
    }

    const updatedGroup = await populateGroup(Group.findById(groupId));
    io.to(roomName).emit("groupUpdated", updatedGroup);

    return res.status(200).json({
      group: updatedGroup,
    });
  } catch (error) {
    console.error("Error removing group member:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};

// ============================================
// 9. LEAVE GROUP (TRANSFERS ADMIN OR DELETES EMPTY GROUP)
// ============================================
export const leaveGroup = async (req, res) => {
  try {
    const { groupId } = req.params;
    const myId = req.user._id.toString();

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }

    const remainingMembers = group.members.filter((id) => id.toString() !== myId);
    const roomName = `group:${groupId}`;
    const mySocketId = getReceiverSocketId(myId);

    if (mySocketId) {
      io.in(mySocketId).socketsLeave(roomName);
    }

    if (remainingMembers.length === 0) {
      const groupMessages = await Message.find({ groupId }).select("image audio fileUrl fileType");
      const avatarId = extractCloudinaryPublicId(group.avatar);
      if (avatarId) {
        await cloudinary.uploader
          .destroy(avatarId, { resource_type: "image", invalidate: true })
          .catch(() => {});
      }

      for (const msg of groupMessages) {
        await destroyMessageMedia(msg);
      }

      await Promise.all([
        Message.deleteMany({ groupId }),
        Group.findByIdAndDelete(groupId),
      ]);

      return res.status(200).json({ groupId, deleted: true });
    }

    group.members = remainingMembers;
    if (group.admin.toString() === myId) {
      group.admin = remainingMembers[0];
    }
    await group.save();

    const updatedGroup = await populateGroup(Group.findById(groupId));
    io.to(roomName).emit("groupUpdated", updatedGroup);

    return res.status(200).json({ groupId, left: true });
  } catch (error) {
    console.error("Error leaving group:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};

// ============================================
// 10. DELETE GROUP PERMANENTLY (ADMIN ONLY)
// ============================================
export const deleteGroup = async (req, res) => {
  try {
    const { groupId } = req.params;
    const myId = req.user._id.toString();

    const group = await Group.findById(groupId);
    if (!group) {
      return res.status(404).json({ error: "Group not found" });
    }

    if (group.admin.toString() !== myId) {
      return res.status(403).json({ error: "Only the group admin can delete this group" });
    }

    const groupMessages = await Message.find({ groupId }).select("image audio fileUrl fileType");

    const avatarId = extractCloudinaryPublicId(group.avatar);
    if (avatarId) {
      await cloudinary.uploader
        .destroy(avatarId, { resource_type: "image", invalidate: true })
        .catch(() => {});
    }

    for (const msg of groupMessages) {
      await destroyMessageMedia(msg);
    }

    const roomName = `group:${groupId}`;
    io.to(roomName).emit("groupDeleted", {
      groupId,
      groupName: group.name,
    });
    io.in(roomName).socketsLeave(roomName);

    await Promise.all([
      Message.deleteMany({ groupId }),
      Group.findByIdAndDelete(groupId),
    ]);

    return res.status(200).json({ groupId });
  } catch (error) {
    console.error("Error deleting group:", error);
    return res.status(500).json({
      error: "Internal server error",
    });
  }
};