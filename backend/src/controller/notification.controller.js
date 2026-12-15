import User from "../models/User.js";
import { sendPushNotificationToUser } from "../lib/webPush.js";

export const getVapidPublicKey = (req, res) => {
  const publicKey = process.env.VAPID_PUBLIC_KEY || "";
  if (!publicKey) {
    return res.status(503).json({
      error: "Push notifications are not configured on the server yet",
    });
  }
  return res.status(200).json({ publicKey });
};

export const subscribePush = async (req, res) => {
  try {
    const { subscription } = req.body;
    const userId = req.user._id;

    if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) {
      return res.status(400).json({ error: "Invalid push subscription object" });
    }

    const cleanSub = {
      endpoint: subscription.endpoint,
      expirationTime: subscription.expirationTime || null,
      keys: {
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
      },
    };

    await User.findByIdAndUpdate(userId, {
      $pull: { pushSubscriptions: { endpoint: cleanSub.endpoint } },
    });

    await User.findByIdAndUpdate(userId, {
      $push: {
        pushSubscriptions: {
          $each: [cleanSub],
          $slice: -10,
        },
      },
    });

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Error saving push subscription:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

export const unsubscribePush = async (req, res) => {
  try {
    const { endpoint } = req.body;
    const userId = req.user._id;

    if (endpoint) {
      await User.findByIdAndUpdate(userId, {
        $pull: { pushSubscriptions: { endpoint } },
      });
    }

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error("Error removing push subscription:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
};

export const sendTestNotification = async (req, res) => {
  try {
    const userId = req.user._id;
    const result = await sendPushNotificationToUser(userId, {
      type: "new_message",
      title: "Chatify",
      body: "Push notifications are active on this device.",
      icon: "/App_logo.jpeg",
      tag: `test-${Date.now()}`,
      url: "/",
    });

    if (result.sent === 0) {
      return res.status(400).json({
        error: "No active push subscription found. Tap the bell icon to enable notifications.",
      });
    }

    return res.status(200).json({ success: true, sent: result.sent });
  } catch (error) {
    console.error("Error sending test notification:", error);
    return res.status(500).json({ error: "Failed to send test notification" });
  }
};