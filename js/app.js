// Point de départ de l'application : chargement des données, navigation entre écrans.

import * as T from './temps.js';
import { construireModele, telechargerTout, lireMemoire, ecrireMemoire } from './donnees.js';
import { h } from './composants.js';
import { vueAccueil, vueSports, vueSport, vueBientot, vueIntrouvable } from './vues.js';

const etat = { modele: null, paquet: null, horsLigne: false, chargement: false };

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
  match: () => vueBientot('Fiche du match', 'sports', 4, '#/sports'),
  actus: () => vueBientot('Actus', 'actus', 5),
  ailleurs: () => vueBientot('Ailleurs', 'ailleurs', 5),
  sportif: () => vueBientot('Fiche sportif', 'ailleurs', 5, '#/ailleurs'),
  plus: () => vueBientot('Plus', 'plus', 5),
};

function afficher({ nouvellePage = false } = {}) {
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
}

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

window.addEventListener('hashchange', () => afficher({ nouvellePage: true }));
window.addEventListener('online', () => rafraichir());
window.addEventListener('offline', () => { etat.horsLigne = true; majBandeau(); });
// Mise à jour automatique toutes les 5 minutes quand l'application est ouverte
setInterval(() => { if (document.visibilityState === 'visible') rafraichir(); }, 5 * 60 * 1000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') rafraichir(); });
