/* ONTORS Messenger background push handler. Keep this file at the site root. */
const parsePushPayload = (event) => {
  if (!event.data) return {};
  try {
    let value = event.data.json();
    // Some push providers wrap the application payload in data/payload.
    for (let depth = 0; depth < 2; depth += 1) {
      if (typeof value === "string") {
        try { value = JSON.parse(value); } catch { return { body: value }; }
      }
      if (!value || typeof value !== "object" || Array.isArray(value)) return {};
      const nested = value.payload ?? (typeof value.data === "string" ? value.data : null);
      if (!nested) return value;
      value = nested;
    }
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
  } catch {
    const raw = event.data.text() || "";
    try {
      const value = JSON.parse(raw);
      return value && typeof value === "object" && !Array.isArray(value) ? value : {};
    } catch {
      // Never expose a serialized internal event/payload as notification text.
      return { body: raw && !raw.trim().startsWith("{") ? raw : "You have a new notification." };
    }
  }
};

self.addEventListener("push", (event) => {
  event.waitUntil((async () => {
    const payload = parsePushPayload(event);
    const notification = payload.notification && typeof payload.notification === "object"
      ? payload.notification
      : payload;
    const call = notification.type === "call" || notification.call === true ||
      String(notification.tag || "").startsWith("ontors-call-");
    const title = String(notification.title || (call ? "Incoming call · ONTORS Messenger" : "ONTORS Messenger"));
    const body = String(notification.body || (call ? "Someone is calling you." : "You have a new message."));
    const data = notification.data && typeof notification.data === "object" ? notification.data : {};
    const options = {
      body,
      icon: notification.icon || "/ontors-messenger-logo.png",
      badge: notification.badge || "/ontors-messenger-logo.png",
      image: notification.image || undefined,
      tag: notification.tag || "ontors-message",
      renotify: true,
      requireInteraction: Boolean(notification.requireInteraction || call),
      silent: Boolean(notification.silent),
      timestamp: notification.timestamp ? new Date(notification.timestamp).getTime() : Date.now(),
      data: {
        url: data.url || notification.url || "/",
        conversationId: data.conversationId || notification.conversationId || null,
        messageId: data.messageId || null,
        call: Boolean(call),
      },
      vibrate: notification.silent ? [] : (call ? [250, 100, 250, 100, 400] : [120, 60, 120]),
      actions: [{ action: "open", title: call ? "Open call" : "Open chat" }]
    };
    await self.registration.showNotification(title, options);
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil((async () => {
    const clientsList = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clientsList) {
      if (client.url.startsWith(self.location.origin) && "focus" in client) {
        await client.focus();
        client.postMessage({
          type: "ONTORS_NOTIFICATION_CLICK",
          conversationId: event.notification.data?.conversationId || null,
          call: Boolean(event.notification.data?.call),
        });
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});

self.addEventListener("notificationclose", () => {});
