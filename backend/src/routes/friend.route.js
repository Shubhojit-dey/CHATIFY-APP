import express from "express";
import {
  getFriendOverview,
  sendFriendRequest,
  acceptFriendRequest,
  rejectFriendRequest,
  cancelFriendRequest,
  blockUser,
  unblockUser,
} from "../controller/friend.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";
import arcjetProtection from "../middleware/arcjet.middileware.js";

const router = express.Router();

router.use(arcjetProtection, protectRoute);

router.get("/overview", getFriendOverview);
router.post("/request/:receiverId", sendFriendRequest);
router.post("/accept/:requestId", acceptFriendRequest);
router.post("/reject/:requestId", rejectFriendRequest);
router.delete("/cancel/:requestId", cancelFriendRequest);
router.post("/block/:userId", blockUser);
router.post("/unblock/:userId", unblockUser);

export default router;