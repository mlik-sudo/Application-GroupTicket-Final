/* Garde l'app sur le téléphone. Tout vient de la copie ; une nouvelle version s'installe à côté et attend l'accord de la personne.
   Liste et numéro écrits par outils/version.mjs. */
const COPIE = "risonatore-app-5b460bd31c", FICHIERS = ["app.mjs","bassin/bassin.mjs","bassin/eau.mjs","bassin/lib/BufferGeometryUtils.js","bassin/lib/GLTFLoader.js","bassin/lib/SkeletonUtils.js","bassin/lib/three.module.min.js","bassin/plantes.mjs","bassin/poissons.mjs","bassin/reserve.mjs","bassin/son.mjs","bassin/vignettes/cle-anemone.webp","bassin/vignettes/cle-etoile.webp","bassin/vignettes/clupea-harengus.webp","bassin/vignettes/dicentrarchus-labrax.webp","bassin/vignettes/gadus-morhua.webp","bassin/vignettes/huso-huso.webp","bassin/vignettes/koi-asagi.webp","bassin/vignettes/koi-kohaku.webp","bassin/vignettes/koi-sanke.webp","bassin/vignettes/raja-clavata.webp","bassin/vignettes/salmo-salar.webp","bassin/vignettes/salvelinus-alpinus.webp","bassin/vignettes/scomber-scombrus.webp","bassin/vignettes/sebastes-banc.webp","bassin/vignettes/sebastes-norvegicus.webp","bassin/vignettes/shishamo.webp","bassin/vue.mjs","icone-180.png","icone-192.png","icone-512.png","icones.mjs","./","lecture/lecteur.mjs","lecture/lire-master.mjs","lecture/lire-photo-complet.mjs","lecture/lire-photo.mjs","lecture/lire-preuve.mjs","lecture/moteur/ort.wasm.bundle.min.mjs","lecture/moteur/pdf.min.mjs","lecture/moteur/pdf.worker.min.mjs","lecture/ouvrier.mjs","lecture/pdf.mjs","lecture/vision.mjs","manifest.webmanifest","miroir/atelier.mjs","miroir/corps.mjs","miroir/ecran.mjs","miroir/images/n-chaleur.webp","miroir/images/n-colere.webp","miroir/images/n-fatigue.webp","miroir/images/n-fierte.webp","miroir/images/n-fluidite.webp","miroir/images/n-frustration.webp","miroir/images/n-serenite.webp","miroir/images/n-stress.webp","miroir/images/pigments.webp","miroir/miroir.css","miroir/peinture.mjs","miroir/reserve.mjs","noyau/bassin.mjs","noyau/bilan.mjs","noyau/dictee.mjs","noyau/historique.mjs","noyau/journee.mjs","noyau/miroir.mjs","noyau/mots.mjs","noyau/recherche.mjs","noyau/regles.mjs","noyau/verifier.mjs","police/instrument-sans-latin-wght-normal.woff2","reflets.webp","style.css","verif/ecran.mjs"];
const remplir = () => caches.open(COPIE).then(c => c.addAll(FICHIERS.map(f => new Request(f, { cache: "reload" }))));
self.addEventListener("install", e => e.waitUntil(remplir()));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith("risonatore-app-") && k !== COPIE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("message", e => {
  if (e.data === "prendre-la-suite") self.skipWaiting();
  if (e.data === "refaire") e.waitUntil(remplir().then(() => e.ports[0]?.postMessage(true), () => e.ports[0]?.postMessage(false))); // iOS peut vider les réserves
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  const cle = e.request.mode === "navigate" ? "./" : u.origin + u.pathname;
  e.respondWith(caches.open(COPIE).then(c => c.match(cle)).then(r => r || fetch(e.request)));
});
