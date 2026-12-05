/* =====================================================================
   sw.js : garde une copie de l'application sur l'appareil.
   - Elle s'ouvre même sans connexion.
   - VERSION FIGÉE : la page vient toujours de cette copie. Une nouvelle
     version publiée en ligne est téléchargée, mais reste en attente
     jusqu'à ce que tu cliques sur « Mettre à jour » dans l'application.
     Une modification du code en ligne ne peut donc pas s'appliquer
     sans ton accord.
   Ne contient jamais tes données (elles restent dans le stockage de l'appareil).

   À chaque nouvelle version publiée, change VERSION (et VERSION_APP dans index.html).
   ===================================================================== */
const VERSION = "comptes-2026-12-05.6";
const FICHIERS = ["./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png"];

// Installation : on télécharge la nouvelle version, sans l'activer
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FICHIERS.map((f) => new Request(f, { cache: "reload" })))));
});

// Activation (première installation, ou après « Mettre à jour ») : on supprime les anciennes versions
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((noms) => Promise.all(noms.filter((n) => n !== VERSION).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// « Mettre à jour » cliqué dans l'application : la version en attente prend la main
self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "activer") self.skipWaiting();
});

// Toutes les demandes : d'abord la copie de cette version, Internet seulement si elle manque
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  const cible = req.mode === "navigate" ? "./index.html" : req;
  e.respondWith(
    caches.open(VERSION).then((c) => c.match(cible, { ignoreSearch: true }).then((r) => r || fetch(req)))
  );
});
