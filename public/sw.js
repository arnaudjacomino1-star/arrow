// Service worker Arrow Athletics : reçoit les notifications push.
// Le push arrive sans contenu : on va chercher la dernière notification de la personne.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      let n = { title: "Arrow Athletics", body: "Tu as une nouvelle notification.", link: "/notifications", id: "arrow" };
      try {
        const res = await fetch("/api/notifications/latest", { credentials: "include", cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          if (data && data.title) n = data;
        }
      } catch (e) {}
      await self.registration.showNotification(n.title, {
        body: n.body || "",
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        tag: n.id,
        data: { url: n.id && n.id !== "arrow" ? "/notifications/" + n.id : n.link || "/notifications" },
      });
    })()
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/notifications";
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const c of all) {
        if ("focus" in c) {
          await c.navigate(url).catch(() => {});
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    })()
  );
});
