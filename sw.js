/* =====================================================================
   sw.js : permet à l'application de s'ouvrir même sans connexion.
   Il ne garde que les fichiers de l'application (jamais tes données,
   qui restent dans le stockage de l'appareil).

   À chaque nouvelle version de index.html, augmente VERSION (v1 -> v2…)
   pour que les appareils remplacent l'ancienne copie.
   ===================================================================== */
const VERSION = "comptes-v1";
const FICHIERS = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];

// Installation : on met les fichiers de l'application de côté
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

// Activation : on supprime les anciennes versions
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((noms) => Promise.all(noms.filter((n) => n !== VERSION).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// Ouverture de la page : on prend la version en ligne si possible (mises à jour),
// sinon la copie gardée de côté (hors connexion)
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((rep) => {
          const copie = rep.clone();
          caches.open(VERSION).then((c) => c.put("./index.html", copie));
          return rep;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }
  e.respondWith(caches.match(req).then((r) => r || fetch(req)));
});
