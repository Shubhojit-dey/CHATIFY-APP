import { axiosInstance } from "./axios";

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export async function subscribeToPushNotifications() {
  if (!isPushSupported()) {
    throw new Error("Push notifications are not supported on this browser.");
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error("Notification permission was denied.");
  }

  const registration = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;

  const { data } = await axiosInstance.get("/notifications/vapid-public-key");
  if (!data?.publicKey) {
    throw new Error("Server VAPID public key is missing.");
  }

  const applicationServerKey = urlBase64ToUint8Array(data.publicKey);
  let subscription = await registration.pushManager.getSubscription();

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey,
    });
  }

  await axiosInstance.post("/notifications/subscribe", {
    subscription: subscription.toJSON(),
  });

  return subscription;
}

export async function syncExistingPushSubscription() {
  if (!isPushSupported() || Notification.permission !== "granted") return false;

  try {
    const registration = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;

    const { data } = await axiosInstance.get("/notifications/vapid-public-key");
    if (!data?.publicKey) return false;

    const applicationServerKey = urlBase64ToUint8Array(data.publicKey);
    let subscription = await registration.pushManager.getSubscription();

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
    }

    await axiosInstance.post("/notifications/subscribe", {
      subscription: subscription.toJSON(),
    });
    return true;
  } catch (error) {
    console.error("Silent push sync failed:", error);
    return false;
  }
}

export async function unsubscribeFromPushNotifications() {
  if (!isPushSupported()) return;

  try {
    const registration = await navigator.serviceWorker.getRegistration("/sw.js");
    if (!registration) return;

    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      const endpoint = subscription.endpoint;
      await subscription.unsubscribe();
      await axiosInstance.post("/notifications/unsubscribe", { endpoint });
    }
  } catch (error) {
    console.error("Unsubscribe push error:", error);
  }
}

export async function sendTestPushNotification() {
  const { data } = await axiosInstance.post("/notifications/test");
  return data;
}