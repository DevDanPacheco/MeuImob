// Service Worker — MeuImob Push Notifications

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(clients.claim());
});

// ─── PUSH ─────────────────────────────────────────────────────────────────────

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload = { titulo: "MeuImob", corpo: "Você tem uma nova notificação.", link: "/feed", icon: "/icons/icon-192.png" };

  try {
    payload = { ...payload, ...event.data.json() };
  } catch {
    payload.corpo = event.data.text();
  }

  const options = {
    body: payload.corpo,
    icon: payload.icon || "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    vibrate: [100, 50, 100],
    data: { link: payload.link || "/feed" },
    actions: [{ action: "abrir", title: "Abrir" }],
  };

  event.waitUntil(
    self.registration.showNotification(payload.titulo, options)
  );
});

// ─── CLICK ────────────────────────────────────────────────────────────────────

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const link = event.notification.data?.link || "/feed";

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((clientList) => {
      // Foca em uma janela já aberta do app se possível
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && "focus" in client) {
          client.navigate(link);
          return client.focus();
        }
      }
      // Caso contrário, abre uma nova janela
      if (clients.openWindow) {
        return clients.openWindow(link);
      }
    })
  );
});
