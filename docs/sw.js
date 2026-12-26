// Un ayudante que vive en el navegador: guarda una copia de la app y despierta el móvil cuando Jarvis llama.
const COPIA = "canx-jarvis-12";
const ARCHIVOS = ["./", "index.html", "manifest.webmanifest", "css/app.css", "css/oficina.css", "js/app.js", "js/cara.js", "js/letras.js", "js/luz.js", "js/mano.js", "js/micro.js", "js/oficina.js", "js/pc.js", "js/pixel.js", "js/qr.js", "js/tutorial.js", "js/voz.js", "fuentes/InterTight-latin.woff2", "iconos/icono-192.png", "iconos/icono-512.png", "sonidos/aviso.wav"];

self.addEventListener("install", (e) => { e.waitUntil(caches.open(COPIA).then((c) => c.addAll(ARCHIVOS.map((a) => new Request(a, { cache: "reload" }))))); self.skipWaiting(); });
self.addEventListener("activate", (e) => e.waitUntil((async () => { for (const n of await caches.keys()) if (n.startsWith("canx-jarvis") && n !== COPIA) await caches.delete(n); await self.clients.claim(); })()));

self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || /\/(api|pase)\//.test(u.pathname)) return;
  e.respondWith((async () => {
    const c = await caches.open(COPIA);
    try { const r = await fetch(e.request, { cache: "no-cache", signal: AbortSignal.timeout(4000) }); if (r.ok) c.put(e.request, r.clone()); return r; }
    catch { return (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode === "navigate" ? c.match("index.html") : Response.error()); }
  })());
});

self.addEventListener("push", (e) => {
  const d = e.data?.json() || {};
  e.waitUntil(self.registration.showNotification("jarvis te llama", { body: d.motivo || "Te necesita un momento", icon: "iconos/icono-192.png", badge: "iconos/marca-96.png", tag: "llamada", renotify: true, requireInteraction: true, vibrate: [300, 150, 300, 150, 300, 150, 600], data: d, actions: [{ action: "contestar", title: "contestar" }, { action: "colgar", title: "colgar" }] }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  if (e.action === "colgar") return;
  e.waitUntil((async () => {
    const [v] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    if (v) { await v.focus(); v.postMessage("contestar"); } else await self.clients.openWindow("./?contestar");
  })());
});
