import { createRequire } from "module";
import "dotenv/config";
import User from "../models/User.js";

const require = createRequire(import.meta.url);
const webpush = require("web-push");

const vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
const vapidSubject = process.env.VAPID_SUBJECT || "mailto:admin@chatify.app";

let isConfigured = false;

if (vapidPublicKey && vapidPrivateKey) {
  webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);
  isConfigured = true;
} else {
  console.warn("Web Push disabled: VAPID_PUBLIC_KEY or VAPID_PRIVATE_KEY missing in env.");
}

export const sendPushNotificationToUser = async (userId, payload) => {
  if (!isConfigured || !userId) return { sent: 0, total: 0 };

  try {
    const user = await User.findById(userId)
      .select("pushSubscriptions")
      .lean();

    const subscriptions = user?.pushSubscriptions || [];
    if (subscriptions.length === 0) return { sent: 0, total: 0 };

    const stringifiedPayload = JSON.stringify(payload);
    const expiredEndpoints = [];
    let sentCount = 0;

    const pushOptions = {
      TTL: 86400,
      urgency: "high",
    };

    await Promise.allSettled(
      subscriptions.map(async (sub) => {
        try {
          await webpush.sendNotification(sub, stringifiedPayload, pushOptions);
          sentCount += 1;
        } catch (err) {
          if (
            err.statusCode === 404 ||
            err.statusCode === 410 ||
            err.statusCode === 403
          ) {
            expiredEndpoints.push(sub.endpoint);
          } else {
            console.error("Web push send error:", err.statusCode || err.message);
          }
        }
      })
    );

    if (expiredEndpoints.length > 0) {
      await User.findByIdAndUpdate(userId, {
        $pull: {
          pushSubscriptions: { endpoint: { $in: expiredEndpoints } },
        },
      });
    }

    return { sent: sentCount, total: subscriptions.length };
  } catch (error) {
    console.error("Failed to dispatch push notification:", error);
    return { sent: 0, total: 0 };
  }
};