// Service worker de Mi maleta
// - Primero intenta descargar de internet (así siempre ves la última versión);
//   si no hay conexión usa la copia guardada.
// - Si cambias este archivo, sube el número de CACHE.
const CACHE = "equipaje-v11";
const FILES = ["./", "index.html", "estilos.css", "tema.js", "app.js", "lista.js", "app.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.startsWith("equipaje-") && k !== CACHE).map(k => caches.delete(k))
  )));
  self.clients.claim();
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  // Solo archivos de su propia carpeta (/maleta/): nunca guarda ni sirve los de otras apps del dominio.
  const url = new URL(req.url), carpeta = new URL("./", self.location).pathname;
  if (url.origin !== location.origin || !url.pathname.startsWith(carpeta)) return;
  e.respondWith(
    fetch(req, { cache: "no-store" })
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
        return res;
      })
      .catch(() => caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true }).then(r => r || c.match("index.html"))))
  );
});
