// Point de départ de l'application : chargement des données, navigation entre écrans.

import * as T from './temps.js';
import { CONFIG } from './config.js';
import { construireModele, telechargerTout, lireMemoire, ecrireMemoire, modeDemo } from './donnees.js';
import { h, definirFavoris } from './composants.js';
import { lireFavoris, basculerFavori, basculerClub, mettreAJourFavoris } from './favoris.js';
import { definirCatalogue, definirChoix, nouvelEcran, limiterPhotosVisibles } from './photos.js';
import { vueAccueil, vueSports, vueSport, vueIntrouvable } from './vues.js';

const etat = { modele: null, paquet: null, horsLigne: false, chargement: false, favoris: lireFavoris(), installation: null };
definirFavoris(etat.favoris);

// Pour les tests : index.html?aujourdhui=2026-12-08T15:00 fait comme si on était ce jour-là (heure de Guyane).
const forcer = new URLSearchParams(location.search).get('aujourdhui');
if (forcer && T.lireDateGuyane(forcer)) T.forcerMaintenant(T.lireDateGuyane(forcer));

// Taille du texte choisie (enregistrée sur l'appareil)
try { const t = localStorage.getItem('yanasports-taille'); if (t) document.documentElement.dataset.taille = t; } catch { /* rien */ }

const $ = id => document.getElementById(id);
const champ = $('champ-recherche');

// ── Navigation ─────────────────────────────
function lireRoute() {
  const brut = decodeURI(location.hash.replace(/^#/, '')) || '/';
  const [chemin, qs] = brut.split('?');
  return { parties: chemin.split('/').filter(Boolean), params: new URLSearchParams(qs || '') };
}

// Pages chargées tout de suite (accueil, sports) ; les autres seulement à leur ouverture,
// pour que l'accueil reste léger. Le service worker les garde toutes pour le hors-ligne.
const VUES = {
  '': vueAccueil,
  sports: vueSports,
  sport: vueSport,
};
const A_LA_DEMANDE = {
  match: ['./vues-match.js', 'vueMatch'],
  equipe: ['./vues-match.js', 'vueEquipe'],
  club: ['./vues-match.js', 'vueClub'],
  actus: ['./vues-plus.js', 'vueActus'],
  ailleurs: ['./vues-plus.js', 'vueAilleurs'],
  sportif: ['./vues-plus.js', 'vueSportif'],
  plus: ['./vues-plus.js', 'vuePlus'],
  recherche: ['./recherche.js', 'vueRecherche'],
  'plus/verification': ['./vues-verification.js', 'vueVerification'],
};
const modules = {};
const chargerModule = chemin => modules[chemin] ? Promise.resolve(modules[chemin])
  : import(chemin).then(m => (modules[chemin] = m));
function fabriqueDe(route) {
  const nom = route.parties[0] || '';
  if (VUES[nom]) return VUES[nom];
  const demande = A_LA_DEMANDE[route.parties.slice(0, 2).join('/')] || A_LA_DEMANDE[nom];
  if (!demande) return vueIntrouvable;
  const [chemin, fonction] = demande;
  return modules[chemin] ? modules[chemin][fonction] : chargerModule(chemin).then(m => m[fonction]);
}

let numeroAffichage = 0;
async function afficher({ nouvellePage = false, focus = null } = {}) {
  const route = lireRoute();
  if (!etat.modele) return;
  const numero = ++numeroAffichage;
  let fabrique = fabriqueDe(route);
  if (fabrique instanceof Promise) {
    try { fabrique = await fabrique; }
    catch (err) {
      console.error(err);
      fabrique = () => ({ titre: 'Hors connexion', contenu: h`<p class="vide">Cette page n’a pas encore été enregistrée sur ce téléphone. Reconnectez-vous puis réessayez.</p>` });
    }
    if (numero !== numeroAffichage) return; // une autre page a été demandée entre-temps
  }
  let vue;
  nouvelEcran(T.cleJour(T.maintenant())); // photos : rotation du jour, jamais deux fois la même sur l'écran
  try { vue = fabrique(etat.modele, etat, route); }
  catch (err) { console.error(err); vue = { titre: 'Erreur', contenu: h`<p class="vide">Un problème empêche d’afficher cette page.</p>` }; }

  const defilement = window.scrollY;
  $('titre').textContent = vue.titre;
  $('entete').classList.toggle('accueil', !!vue.accueil);
  document.title = vue.titre === 'Yanasports' ? 'Yanasports' : `${vue.titre} · Yanasports`;
  const retour = $('retour');
  retour.hidden = !vue.retour;
  if (vue.retour) retour.href = vue.retour;
  $('contenu').innerHTML = String(vue.contenu);
  const recherche = route.parties[0] === 'recherche';
  $('barre-recherche').hidden = !recherche;
  $('loupe').hidden = recherche;
  if (recherche && document.activeElement !== champ) champ.value = route.params.get('q') || '';
  document.querySelectorAll('.onglets a').forEach(a => {
    if (a.dataset.onglet === vue.onglet) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  if (nouvellePage) { window.scrollTo(0, 0); if (document.activeElement !== champ) $('titre').focus({ preventScroll: true }); }
  else window.scrollTo(0, defilement);
  // Photos cadrées sur leur point d'intérêt à toutes les largeurs (chargé après l'affichage : l'image a déjà une bonne position)
  import('./cadrage.js').then(m => m.suivreCadrage($('contenu'))).catch(() => {});
  if (vue.accueil) limiterPhotosVisibles($('contenu'), 3); // pas plus de 3 photos visibles à l'ouverture
  if (CONFIG.mesureAudience.code) import('./audience.js').then(m => m.compter(route, vue.titre)).catch(() => {}); // visites, sans cookie
  if (focus) { const el = document.querySelector(focus); if (el) el.focus({ preventScroll: true }); }
}

// ── En-tête réduit quand on fait défiler ──
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([e]) => $('entete').classList.toggle('reduit', !e.isIntersecting)).observe($('sentinelle'));
}

// ── Bouton retour : revient à la page précédente de l'application ──
const historique = [location.hash];
window.addEventListener('hashchange', () => {
  if (historique.length > 1 && historique[historique.length - 2] === location.hash) historique.pop();
  else historique.push(location.hash);
  $('annonce').textContent = '';
  afficher({ nouvellePage: true });
});
$('retour').addEventListener('click', ev => {
  if (historique.length > 1) { ev.preventDefault(); history.back(); }
});

// ── Recherche (js/recherche.js) ────────────
// Le champ est pris tout de suite, pendant l'appui sur la loupe : sinon l'iPhone n'ouvre pas le clavier.
document.addEventListener('click', ev => {
  const lien = ev.target.closest('a[href^="#/recherche"]');
  if (!lien) return;
  const q = lien.getAttribute('href').split('?q=')[1];
  if (q) return champ.blur(); // exemple tout prêt : on montre les résultats, sans le clavier
  champ.value = '';
  $('barre-recherche').hidden = false;
  champ.focus({ preventScroll: true });
});
let minuterieRecherche;
champ.addEventListener('input', () => {
  clearTimeout(minuterieRecherche);
  minuterieRecherche = setTimeout(() => {
    if (lireRoute().parties[0] !== 'recherche') return;
    const q = champ.value.trim();
    history.replaceState(null, '', q ? `#/recherche?q=${encodeURIComponent(q)}` : '#/recherche');
    historique[historique.length - 1] = location.hash; // « retour » depuis un match : mêmes résultats
    window.scrollTo(0, 0);
    afficher();
  }, 150);
});
$('barre-recherche').addEventListener('submit', ev => { ev.preventDefault(); champ.blur(); });

// iPhone : barres décalées par le clavier (js/ecran.js)
champ.addEventListener('focus', () => import('./ecran.js').then(m => m.surveillerEcran(champ)).catch(() => {}), { once: true });

// ── Message passager ───────────────────────
let minuterieAnnonce;
function annoncer(texte) {
  const a = $('annonce');
  a.textContent = texte;
  clearTimeout(minuterieAnnonce);
  minuterieAnnonce = setTimeout(() => { a.textContent = ''; }, 4000);
}

// ── Partager (un match, une fiche) ─────────
async function partager(texte, url) {
  if (navigator.share) {
    try { await navigator.share({ title: 'Yanasports', text: texte, url }); } catch { /* partage annulé */ }
    return;
  }
  try { await navigator.clipboard.writeText(`${texte}\n${url}`); annoncer('Lien copié : collez-le dans un message.'); }
  catch { window.prompt('Copiez ce lien :', url); }
}

// ── Boutons des pages (délégation) ─────────
document.addEventListener('click', ev => {
  const cible = ev.target.closest('[data-action]');
  if (!cible || !etat.modele) return;
  if (cible.dataset.action === 'favori') {
    const id = cible.dataset.equipe;
    const eq = etat.modele.equipes.get(id);
    if (!eq) return;
    const suivie = basculerFavori(eq);
    etat.favoris = lireFavoris();
    definirFavoris(etat.favoris);
    afficher({ focus: `[data-action="favori"][data-equipe="${CSS.escape(id)}"]` });
    annoncer(suivie ? `${eq.nom} ajoutée à vos équipes.` : `${eq.nom} retirée de vos équipes.`);
  } else if (cible.dataset.action === 'favori-club') {
    const club = etat.modele.clubs.get(cible.dataset.club);
    if (!club) return;
    const suivi = basculerClub(club);
    etat.favoris = lireFavoris();
    definirFavoris(etat.favoris);
    afficher({ focus: `[data-action="favori-club"][data-club="${CSS.escape(club.id)}"]` });
    annoncer(suivi ? `${club.nom} : toutes les équipes du club sont suivies.` : `${club.nom} : le club n’est plus suivi.`);
  } else if (cible.dataset.action === 'partager') {
    const m = cible.dataset.match && etat.modele.matchsParId.get(cible.dataset.match);
    const s = cible.dataset.sportif && etat.modele.sportifs.find(x => x.id === cible.dataset.sportif);
    // Ces pages sont déjà chargées quand leur bouton Partager est visible
    const VM = modules['./vues-match.js'], VP = modules['./vues-plus.js'];
    if (m && VM) partager(VM.texteMatch(m), VM.adresseMatch(m));
    else if (s && VP) partager(VP.texteSportif(s), VP.adresseSportif(s));
  } else if (cible.dataset.action === 'taille') {
    choisirTaille(cible.dataset.taille);
    afficher({ focus: `[data-action="taille"][data-taille="${CSS.escape(cible.dataset.taille)}"]` });
    annoncer(`Taille du texte : ${cible.textContent.replace('✓', '').trim().toLowerCase()}.`);
  } else if (cible.dataset.action === 'effacer') {
    if (!window.confirm('Effacer les équipes suivies, la taille du texte et les données enregistrées sur ce téléphone ?')) return;
    effacerTout();
    afficher({ focus: '[data-action="effacer"]' });
    annoncer('Données effacées de ce téléphone.');
  } else if (cible.dataset.action === 'audience') {
    import('./audience.js').then(m => { m.basculerRefus(); afficher({ focus: '[data-action="audience"]' }); annoncer('Choix enregistré.'); });
  } else if (cible.dataset.action === 'installer') {
    const invite = etat.installation;
    if (!invite) return;
    invite.prompt();
    invite.userChoice.finally(() => { etat.installation = null; afficher(); });
  } else if (cible.dataset.action === 'aller') { // plus bas dans la même page
    const el = $(cible.dataset.cible);
    if (el) { el.scrollIntoView(); el.focus({ preventScroll: true }); }
  } else if (cible.dataset.action === 'recharger') {
    cible.disabled = true;
    rafraichir().then(() => {
      afficher({ focus: '[data-action="recharger"]' });
      annoncer(etat.horsLigne ? 'Pas de connexion : la feuille n’a pas pu être relue.' : 'Feuille relue.');
    });
  }
});

// ── Taille du texte, effacement ────────────
function choisirTaille(t) {
  const racine = document.documentElement;
  try {
    if (t === 'normal') { delete racine.dataset.taille; localStorage.removeItem('yanasports-taille'); }
    else { racine.dataset.taille = t; localStorage.setItem('yanasports-taille', t); }
  } catch { /* mémoire indisponible : le choix vaut pour cette visite */ }
}
function effacerTout() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('yanasports') && k !== 'yanasports-audience') localStorage.removeItem(k);
  } catch { /* rien */ }
  delete document.documentElement.dataset.taille;
  etat.favoris = lireFavoris();
  definirFavoris(etat.favoris);
}

// ── Bandeau d'état (hors ligne, feuille injoignable) ──
function majBandeau() {
  const b = $('bandeau');
  if (etat.horsLigne && etat.paquet) {
    const d = new Date(etat.paquet.date);
    const pourquoi = navigator.onLine === false ? 'Pas de connexion.' : 'La feuille ne répond pas.';
    b.hidden = false;
    b.innerHTML = String(h`<strong>Données du ${T.dateCourte(d)} à ${T.heure(d)}</strong> · ${pourquoi}
      <button class="bouton secondaire" type="button" id="reessayer">Réessayer</button>`);
    $('reessayer').onclick = () => rafraichir();
  } else b.hidden = true;
}

// ── Données ────────────────────────────────
function utiliser(paquet) {
  etat.paquet = paquet;
  const config = paquet.config || {};
  etat.modele = construireModele(paquet.textes, { regles: config.regles, sources: config.sources, evenements: config.evenements, photos: config.photos, logos: config.logos, clubs: config.clubs, actus: config.actus, lieux: config.lieux, corrections: config.corrections });
  etat.favoris = mettreAJourFavoris(etat.modele.anciensIds); // équipes renommées : toujours suivies
  definirFavoris(etat.favoris);
  etat.contact = config.contact || {};
  definirCatalogue(etat.modele.photos, modeDemo() ? null : config.photosCadrage); // réglages à la main : config/photos-cadrage.json
  definirChoix(modeDemo() ? null : config.photosChoix); // config/photos-choix.json (pas en démonstration)
  if (etat.modele.alertes.length) console.warn('Alertes sur les données :', etat.modele.alertes);
}

async function rafraichir() {
  if (etat.chargement) return;
  etat.chargement = true;
  try {
    const paquet = await telechargerTout();
    const change = !etat.paquet || JSON.stringify([paquet.textes, paquet.config]) !== JSON.stringify([etat.paquet.textes, etat.paquet.config]);
    ecrireMemoire(paquet);
    etat.horsLigne = false;
    if (change) { utiliser(paquet); afficher(); }
    else etat.paquet = paquet;
  } catch (err) {
    console.warn('Mise à jour impossible :', err);
    etat.horsLigne = true;
    if (!etat.modele) {
      $('contenu').innerHTML = String(h`<p class="vide">Impossible de charger les données. Vérifiez votre connexion internet, puis réessayez.</p>
        <p><button class="bouton" type="button" id="reessayer-page">Réessayer</button></p>`);
      $('reessayer-page').onclick = () => rafraichir();
    }
  } finally {
    etat.chargement = false;
    majBandeau();
  }
}

// ── Démarrage ──────────────────────────────
const memoire = lireMemoire();
if (memoire && memoire.textes) { utiliser(memoire); afficher({ nouvellePage: true }); }
rafraichir();

window.addEventListener('online', () => rafraichir());
window.addEventListener('offline', () => { etat.horsLigne = true; majBandeau(); });
// Mise à jour automatique toutes les 5 minutes quand l'application est ouverte
setInterval(() => { if (document.visibilityState === 'visible') rafraichir(); }, 5 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') rafraichir(); });

// ── Installation sur l'écran d'accueil (Android / Chrome) ──
window.addEventListener('beforeinstallprompt', ev => {
  ev.preventDefault();
  etat.installation = ev;
  if (location.hash.startsWith('#/plus')) afficher();
});
window.addEventListener('appinstalled', () => { etat.installation = null; annoncer('Application installée.'); });

// ── Fonctionnement hors connexion (service worker) ──
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => {
    // Nouvelle version publiée : cherchée à l'ouverture et à chaque retour dans l'application (un téléphone la garde
    // ouverte des jours), puis page rechargée au même endroit. Pas de rechargement si on lit déjà depuis 15 s : au retour suivant.
    let retour = Date.now(), prete = false;
    const dejaLa = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!dejaLa) return; // première visite : rien à remplacer
      if (document.visibilityState !== 'visible' || Date.now() - retour < 15000) location.reload(); else prete = true;
    });
    document.addEventListener('visibilitychange', () => {
      if (prete) { location.reload(); return; }
      if (document.visibilityState !== 'visible') return;
      retour = Date.now();
      navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {});
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(err => console.warn('Mode hors connexion indisponible :', err));
  });
}
