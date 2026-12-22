// Mémoire hors-ligne de la carte ski Verbier 4 Vallées.
// Garde sur ce PC les fichiers déjà téléchargés (bibliothèques 3D, relief, bâtiments, photos swisstopo)
// pour que la carte s'ouvre vite les fois suivantes. Les fichiers de la carte elle-même (Verbier.html…)
// ne sont pas concernés : leurs mises à jour s'affichent toujours tout de suite.
const VERSION = "ski4v-tuiles-v1";
const HOTES = [
  "cdn.jsdelivr.net", "cdnjs.cloudflare.com",          // bibliothèques (Cesium, MapLibre, Leaflet)
  "wmts.geo.admin.ch", "3d.geo.admin.ch",              // swisstopo : photos, cartes, relief, bâtiments
  "tiles.openfreemap.org", "s3.amazonaws.com",         // mode 3D simple : bâtiments et relief
  "gibs.earthdata.nasa.gov", "server.arcgisonline.com" // images satellite d'hiver et vue satellite
];

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys())             // anciennes versions de la mémoire
    if ((k.startsWith("ski4v-tuiles-") && k !== VERSION) || (k.startsWith("ski4v-appli-") && k !== APPLI)) await caches.delete(k);
  await self.clients.claim();
})()));

const APPLI = "ski4v-appli-v1";   // l'application elle-même (page, icônes, neige Sentinel-2)

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url);
  if (u.origin === self.location.origin) {
    // Fichiers de l'application : réseau d'abord (les mises à jour arrivent tout de suite),
    // copie gardée sur l'appareil si pas de réseau (sur les pistes)
    e.respondWith((async () => {
      const c = await caches.open(APPLI);
      try {
        const rep = await fetch(r);
        if (rep.ok) c.put(r, rep.clone()).catch(() => {});
        return rep;
      } catch (err) {
        const deja = await c.match(r, { ignoreSearch: true });
        if (deja) return deja;
        throw err;
      }
    })());
    return;
  }
  if (!HOTES.some(h => u.hostname === h || u.hostname.endsWith("." + h))) return;
  e.respondWith((async () => {
    const c = await caches.open(VERSION);
    const deja = await c.match(r, { ignoreVary: true });
    if (deja) return deja;                         // déjà sur le PC : instantané
    const rep = await fetch(r);
    // on ne garde que les réponses lisibles (pas les réponses « opaques », qui prennent beaucoup de place)
    // les photos brutes servant au calcul de l'image d'hiver ne sont pas gardées en double (le résultat calculé l'est)
    if (rep.ok && rep.type !== "opaque" && !u.search.includes("ski4v=calcul")) c.put(r, rep.clone()).catch(() => {});
    return rep;
  })());
});
