import express from "express";
import {
  createGroup,
  getMyGroups,
  getGroupMessages,
  sendGroupMessage,
  markGroupMessagesAsRead,
  updateGroupInfo,
  addGroupMembers,
  removeGroupMember,
  leaveGroup,
  deleteGroup,
} from "../controller/group.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";
import arcjetProtection from "../middleware/arcjet.middileware.js";

const router = express.Router();

router.use(arcjetProtection, protectRoute);

router.get("/", getMyGroups);
router.post("/", createGroup);
router.get("/:groupId/messages", getGroupMessages);
router.post("/:groupId/messages", sendGroupMessage);
router.put("/:groupId/read", markGroupMessagesAsRead);
router.put("/:groupId", updateGroupInfo);
router.post("/:groupId/members", addGroupMembers);
router.delete("/:groupId/members/:memberId", removeGroupMember);
router.post("/:groupId/leave", leaveGroup);
router.delete("/:groupId", deleteGroup);

export default router;