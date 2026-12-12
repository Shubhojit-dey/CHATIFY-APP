import express from "express";
import {
  getAllContacts,
  getMessagesByUserId,
  sendMessage,
  editMessage,
  togglePinMessage,
  getChatPartners,
  markMessagesAsRead,
  reactToMessage,
  deleteMessage,
} from "../controller/message.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";
import arcjetProtection from "../middleware/arcjet.middileware.js";

const router = express.Router();

router.use(arcjetProtection, protectRoute);

router.get("/contacts", getAllContacts);
router.get("/chats", getChatPartners);
router.get("/:id", getMessagesByUserId);

router.post("/send/:id", sendMessage);
router.put("/edit/:messageId", editMessage);
router.put("/pin/:messageId", togglePinMessage);
router.put("/read/:id", markMessagesAsRead);
router.post("/react/:messageId", reactToMessage);
router.delete("/:messageId", deleteMessage);

export default router;