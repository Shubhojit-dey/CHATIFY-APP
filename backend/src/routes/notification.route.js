import express from "express";
import {
  getVapidPublicKey,
  subscribePush,
  unsubscribePush,
  sendTestNotification,
} from "../controller/notification.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";

const router = express.Router();

router.use(protectRoute);

router.get("/vapid-public-key", getVapidPublicKey);
router.post("/subscribe", subscribePush);
router.post("/unsubscribe", unsubscribePush);
router.post("/test", sendTestNotification);

export default router;