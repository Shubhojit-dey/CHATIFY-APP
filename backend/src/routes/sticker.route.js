import express from "express";
import {
  getMyCustomStickers,
  uploadCustomSticker,
  deleteCustomSticker,
  searchOnlineStickers,
} from "../controller/sticker.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";

const router = express.Router();

router.use(protectRoute);

router.get("/my", getMyCustomStickers);
router.post("/custom", uploadCustomSticker);
router.delete("/custom/:stickerId", deleteCustomSticker);
router.get("/search", searchOnlineStickers);

export default router;