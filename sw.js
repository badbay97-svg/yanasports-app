// Yanasports — service worker : l'application s'ouvre même sans connexion.
// Règle : on demande d'abord au réseau (toujours la dernière version),
// et si le réseau ne répond pas, on sert la copie enregistrée sur le téléphone.
// Seuls les fichiers de l'application sont concernés : les données de la feuille
// sont gardées par l'application elle-même (bandeau « Données du … »).
// Les photos (photos/web/) sont gardées dès qu'elles ont été vues : elles restent visibles hors connexion.
// v6 (décembre 2026) : photos plus visibles (voile local, cadrage, choix des photos par emplacement).
// v8 : logos des clubs, source « Yanasports ».
// v9 : logo de l'application sans fond blanc.
// v12 : logos de clubs (138 équipes).
// v13 : cadrage des photos réglable (config/photos-cadrage.json), bandes de sport, affiches de la semaine, vignettes.
// v14 : noms des équipes sans numéro (config/clubs.json), page d'un club.
// v15 : photos recadrées depuis les originaux, logos reçus le 20 décembre, première actu (config/actus.json).
// v16 : Régional 1, encart sur les points retiré (le barème est écrit sous le tableau).
// v17 : équipes en forfait général retirées (config/sources.json, equipes_retirees).
// v18 : lieux des matchs (config/lieux.json).
// v19 : lieu de chaque match lu dans la feuille (colonne lieu) ; config/lieux.json garde les adresses.
// v20 : classements alignés sur les classements officiels (football en 3-1-0, points retirés).
// v21 : recherche (js/recherche.js), noms « masculine / féminine », matchs reportés (config/corrections.json).

const CACHE = 'yanasports-v35';
// Logos des clubs (logos/) : même règle, réseau d'abord ; chaque logo affiché une fois reste
// disponible hors connexion. Un logo jamais vu ni joignable : l'image échoue et les initiales s'affichent.
const COQUILLE = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/affiches.js', 'js/app.js', 'js/audit.js', 'js/classement.js', 'js/clubs.js', 'js/composants.js', 'js/config.js', 'js/controle.js', 'js/csv.js',
  'js/cadrage.js', 'js/donnees.js', 'js/evenement.js', 'js/favoris.js', 'js/html.js', 'js/photos.js', 'js/pictos.js', 'js/recherche.js', 'js/temps.js',
  'js/vues.js', 'js/vues-match.js', 'js/vues-plus.js', 'js/vues-verification.js',
  'config/sources.json', 'config/regles-classement.json', 'config/calendriers-attendus.json',
  'config/evenements.json', 'config/zones-classement.json', 'config/photos-choix.json', 'config/photos-cadrage.json', 'config/contact.json', 'config/clubs.json', 'config/actus.json', 'config/lieux.json', 'config/corrections.json', 'photos/catalogue.json', 'logos/logos.json',
  'fonts/barlow-condensed-700-latin.woff2',
  'charte/logo-80.webp', 'charte/logo-160.webp',
  'apple-touch-icon.png', 'icons/icone-180.png', 'icons/icone-192.png', 'icons/icone-512.png', 'icons/icone-masquable-512.png',
  'icons/favicon-32.png', 'icons/favicon-48.png',
];

self.addEventListener('install', ev => {
  ev.waitUntil(caches.open(CACHE).then(c => c.addAll(COQUILLE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', ev => {
  ev.waitUntil(caches.keys()
    .then(cles => Promise.all(cles.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', ev => {
  const req = ev.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // Page de test des photos (exemples/) : jamais gardée sur le téléphone
  if (new URL(req.url).pathname.includes('/exemples/')) return;
  ev.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const rep = await fetch(req);
      if (rep.ok) cache.put(req, rep.clone());
      return rep;
    } catch (err) {
      const copie = await cache.match(req, { ignoreSearch: true })
        || (req.mode === 'navigate' ? await cache.match('index.html') : null);
      if (copie) return copie;
      throw err;
    }
  })());
});
