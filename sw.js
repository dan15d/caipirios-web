// Service worker de Caipiriños: guarda la app (no los datos, de eso se encarga la caché
// de Firestore) para que abra sin cobertura, por ejemplo en el súper.
//
// - Archivos de la app: primero la red (así siempre llega la última versión) y, si no
//   responde en 3 s o no hay red, la copia guardada.
// - SDK de Firebase (URL con versión fija, nunca cambia): primero la copia guardada.
//
// Al cambiar la lista de archivos, sube VERSION para que se borre la caché anterior.
const VERSION = "caipi-v1";
const APP = [
  "./", "index.html", "styles.css", "manifest.webmanifest",
  "js/app.js", "js/config.js", "js/firebase.js", "js/store.js", "js/db.js", "js/logic.js", "js/ui.js",
  "js/dialogos.js", "js/views/inicio.js", "js/views/compra.js", "js/views/menu.js", "js/views/tareas.js", "js/views/maestros.js",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-180.png",
];
const SDK = "https://www.gstatic.com/firebasejs/13.4.0/";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(VERSION).then((cache) =>
      Promise.all([
        cache.addAll(APP),
        cache.addAll(["firebase-app.js", "firebase-auth.js", "firebase-firestore.js"].map((f) => SDK + f)).catch(() => {}),
      ]),
    ).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== VERSION).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

function conLimite(promesa, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("tiempo")), ms);
    promesa.then((r) => { clearTimeout(t); resolve(r); }, (e) => { clearTimeout(t); reject(e); });
  });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (url.href.startsWith(SDK)) {
    event.respondWith(
      caches.match(request).then((guardada) => guardada ?? fetch(request).then((resp) => {
        const copia = resp.clone();
        caches.open(VERSION).then((c) => c.put(request, copia));
        return resp;
      })),
    );
    return;
  }

  if (url.origin !== self.location.origin) return; // Firestore, Google… van directos

  // cache: "no-cache" → pregunta siempre al servidor si hay versión nueva (sin esto, la
  // caché del navegador podía servir un archivo viejo junto a otros nuevos)
  event.respondWith(
    conLimite(fetch(url.href, { cache: "no-cache", credentials: "same-origin" }), 3000)
      .then((resp) => {
        if (resp.ok) {
          const copia = resp.clone();
          caches.open(VERSION).then((c) => c.put(request, copia));
        }
        return resp;
      })
      .catch(async () => (await caches.match(request, { ignoreSearch: true })) ?? (await caches.match("index.html")) ?? Response.error()),
  );
});
