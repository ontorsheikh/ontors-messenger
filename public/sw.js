/* ONTORS Messenger background push handler. Keep this file at the site root. */
self.addEventListener("push", (event) => {
  event.waitUntil((async () => {
    let payload = {};
    try { payload = event.data ? event.data.json() : {}; } catch { payload = { body: event.data?.text() || "" }; }
    const title = payload.title || "ONTORS Messenger";
    const options = {
      body: payload.body || "You have a new message.",
      icon: payload.icon || "/ontors-messenger-logo.png",
      badge: "/ontors-messenger-logo.png",
      image: payload.image || undefined,
      tag: payload.tag || "ontors-message",
      renotify: true,
      requireInteraction: Boolean(payload.requireInteraction),
      silent: Boolean(payload.silent),
      timestamp: payload.timestamp ? new Date(payload.timestamp).getTime() : Date.now(),
      data: { url: payload.data?.url || payload.url || "/", conversationId: payload.data?.conversationId || payload.conversationId || null, messageId: payload.data?.messageId || null },
      vibrate: payload.silent ? [] : [120, 60, 120],
      actions: [{ action: "open", title: "Open chat" }]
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
        client.postMessage({ type: "ONTORS_NOTIFICATION_CLICK", conversationId: event.notification.data?.conversationId || null });
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});

self.addEventListener("notificationclose", () => {});
