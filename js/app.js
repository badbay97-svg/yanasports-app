// Point de départ de l'application : chargement des données, navigation entre écrans.

import * as T from './temps.js';
import { construireModele, telechargerTout, lireMemoire, ecrireMemoire } from './donnees.js';
import { h, definirFavoris } from './composants.js';
import { lireFavoris, basculerFavori } from './favoris.js';
import { vueAccueil, vueSports, vueSport, vueBientot, vueIntrouvable } from './vues.js';
import { vueMatch, vueEquipe, texteMatch, adresseMatch } from './vues-match.js';

const etat = { modele: null, paquet: null, horsLigne: false, chargement: false, favoris: lireFavoris() };
definirFavoris(etat.favoris);

// Pour les tests : index.html?aujourdhui=2026-12-08T15:00 fait comme si on était ce jour-là (heure de Guyane).
const forcer = new URLSearchParams(location.search).get('aujourdhui');
if (forcer && T.lireDateGuyane(forcer)) T.forcerMaintenant(T.lireDateGuyane(forcer));

// Taille du texte choisie (enregistrée sur l'appareil)
try { const t = localStorage.getItem('yanasports-taille'); if (t) document.documentElement.dataset.taille = t; } catch { /* rien */ }

const $ = id => document.getElementById(id);

// ── Navigation ─────────────────────────────
function lireRoute() {
  const brut = decodeURI(location.hash.replace(/^#/, '')) || '/';
  const [chemin, qs] = brut.split('?');
  return { parties: chemin.split('/').filter(Boolean), params: new URLSearchParams(qs || '') };
}

const VUES = {
  '': vueAccueil,
  sports: vueSports,
  sport: vueSport,
  match: vueMatch,
  equipe: vueEquipe,
  actus: () => vueBientot('Actus', 'actus', 5),
  ailleurs: () => vueBientot('Ailleurs', 'ailleurs', 5),
  sportif: () => vueBientot('Fiche sportif', 'ailleurs', 5, '#/ailleurs'),
  plus: () => vueBientot('Plus', 'plus', 5),
};

function afficher({ nouvellePage = false, focus = null } = {}) {
  const route = lireRoute();
  if (!etat.modele) return;
  const fabrique = VUES[route.parties[0] || ''] || vueIntrouvable;
  let vue;
  try { vue = fabrique(etat.modele, etat, route); }
  catch (err) { console.error(err); vue = { titre: 'Erreur', contenu: h`<p class="vide">Un problème empêche d’afficher cette page.</p>` }; }

  const defilement = window.scrollY;
  $('titre').textContent = vue.titre;
  document.title = vue.titre === 'Yanasports' ? 'Yanasports' : `${vue.titre} · Yanasports`;
  const retour = $('retour');
  retour.hidden = !vue.retour;
  if (vue.retour) retour.href = vue.retour;
  $('contenu').innerHTML = String(vue.contenu);
  document.querySelectorAll('.onglets a').forEach(a => {
    if (a.dataset.onglet === vue.onglet) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  if (nouvellePage) { window.scrollTo(0, 0); $('titre').focus({ preventScroll: true }); }
  else window.scrollTo(0, defilement);
  if (focus) { const el = document.querySelector(focus); if (el) el.focus({ preventScroll: true }); }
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

// ── Message passager ───────────────────────
let minuterieAnnonce;
function annoncer(texte) {
  const a = $('annonce');
  a.textContent = texte;
  clearTimeout(minuterieAnnonce);
  minuterieAnnonce = setTimeout(() => { a.textContent = ''; }, 4000);
}

// ── Partager un match ──────────────────────
async function partager(m) {
  const texte = texteMatch(m), url = adresseMatch(m);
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
    const suivie = basculerFavori(id);
    etat.favoris = lireFavoris();
    definirFavoris(etat.favoris);
    afficher({ focus: `[data-action="favori"][data-equipe="${CSS.escape(id)}"]` });
    annoncer(suivie ? `${eq ? eq.nom : 'Équipe'} ajoutée à vos équipes.` : `${eq ? eq.nom : 'Équipe'} retirée de vos équipes.`);
  } else if (cible.dataset.action === 'partager') {
    const m = etat.modele.matchsParId.get(cible.dataset.match);
    if (m) partager(m);
  }
});

// ── Bandeau d'état (hors ligne…) ────────────
function majBandeau() {
  const b = $('bandeau');
  if (etat.horsLigne && etat.paquet) {
    b.hidden = false;
    b.innerHTML = String(h`Pas de connexion : vous consultez les données enregistrées ${T.quandRelatif(new Date(etat.paquet.date))}.
      <button class="bouton secondaire" type="button" id="reessayer">Réessayer</button>`);
    $('reessayer').onclick = () => rafraichir();
  } else b.hidden = true;
}

// ── Données ────────────────────────────────
function utiliser(paquet) {
  etat.paquet = paquet;
  etat.modele = construireModele(paquet.textes);
  if (etat.modele.alertes.length) console.warn('Alertes sur les données :', etat.modele.alertes);
}

async function rafraichir() {
  if (etat.chargement) return;
  etat.chargement = true;
  try {
    const paquet = await telechargerTout();
    const change = !etat.paquet || JSON.stringify(paquet.textes) !== JSON.stringify(etat.paquet.textes);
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
