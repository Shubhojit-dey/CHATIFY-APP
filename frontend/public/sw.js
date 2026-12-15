self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = { title: "Chatify", body: event.data.text() };
  }

  const title = payload.title || "Chatify";
  const data = {
    type: payload.type || "new_message",
    url: payload.url || "/",
    senderId: payload.senderId || null,
    groupId: payload.groupId || null,
    requestId: payload.requestId || null,
  };

  const resolvedIcon =
    payload.icon && payload.icon !== "/avatar.png"
      ? payload.icon
      : "/App_logo.jpeg";

  const options = {
    body: payload.body || "You have a new notification",
    icon: resolvedIcon,
    badge: "/App_logo.jpeg",
    tag: payload.tag || "chatify-notification",
    renotify: true,
    silent: false,
    vibrate: [300, 100, 300, 100, 300],
    data,
  };

  if (data.type === "friend_request" && data.requestId) {
    options.actions = [
      { action: "accept", title: "Accept" },
      { action: "deny", title: "Deny" },
    ];
    options.requireInteraction = true;
  }

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clientList) => {
        const isAppVisibleAndFocused = clientList.some(
          (client) => client.focused && client.visibilityState === "visible"
        );
        if (isAppVisibleAndFocused) return;

        return self.registration.showNotification(title, options);
      })
  );
});

self.addEventListener("notificationclick", (event) => {
  const notification = event.notification;
  const action = event.action;
  const data = notification.data || {};

  notification.close();

  if (
    data.type === "friend_request" &&
    data.requestId &&
    (action === "accept" || action === "deny")
  ) {
    const endpoint =
      action === "accept"
        ? `/api/friends/accept/${data.requestId}`
        : `/api/friends/reject/${data.requestId}`;

    event.waitUntil(
      fetch(endpoint, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
      })
        .then((res) => {
          if (res.ok && action === "accept") {
            return self.registration.showNotification("Conversation Accepted", {
              body: "Tap to start chatting now",
              icon: "/App_logo.jpeg",
              badge: "/App_logo.jpeg",
              silent: false,
              data: { url: data.senderId ? `/?chat=${data.senderId}` : "/" },
            });
          }
        })
        .catch((err) => console.error("Push action request failed:", err))
    );
    return;
  }

  const targetUrl = new URL(data.url || "/", self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then(async (clientList) => {
        for (const client of clientList) {
          if ("focus" in client) {
            await client.focus();
            if ("navigate" in client) {
              try {
                await client.navigate(targetUrl);
                return;
              } catch {
                // Fallback to postMessage if navigate is restricted
              }
            }
            client.postMessage({
              type: "CHATIFY_NOTIFICATION_CLICK",
              data,
            });
            return;
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
      })
  );
});