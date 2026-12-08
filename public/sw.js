// Service worker Arrow Athletics : reçoit les notifications push.
// Le push arrive sans contenu : on va chercher la dernière notification de la personne.
const CACHE = "arrow-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  )
);

// ---------- Hors ligne ----------
// Fichiers de l'appli (_next/static, icônes) : d'abord le cache.
// Pages : d'abord le réseau, et si pas de réseau la dernière version vue.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth")) return;

  if (url.pathname.startsWith("/_next/static/") || /\.(png|svg|ico|webmanifest|woff2?)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          })
      )
    );
    return;
  }

  const isPage = req.mode === "navigate" || req.headers.get("RSC") === "1" || url.searchParams.has("_rsc");
  if (!isPage) return;
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && res.type === "basic") {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(async () => {
        const hit = await caches.match(req);
        if (hit) return hit;
        if (req.mode === "navigate") {
          return new Response(
            '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="background:#0b0614;color:#eee;font-family:sans-serif;padding:2rem;text-align:center"><h1>📴 Hors ligne</h1><p>Cette page n\'a pas encore été ouverte avec du réseau.</p><p>Les séances déjà ouvertes restent disponibles, et les séries notées seront envoyées au retour du réseau.</p><p><a style="color:#f97316" href="/seances">Mes séances</a></p></body>',
            { headers: { "Content-Type": "text/html; charset=utf-8" } }
          );
        }
        return Response.error();
      })
  );
});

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
