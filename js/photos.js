// Photos de l'association : uniquement les fichiers déposés dans photos/ et préparés par
// outils/preparer-photos.mjs (WebP recadrés, métadonnées et position GPS retirées).
// Aucune photo n'est prise sur Internet : une adresse « https://… » écrite dans la feuille est ignorée.
//
// Règles de cohérence (étape 3) :
// - trois formats seulement : 16:9, 4:5, 1:1 ;
// - une photo « petite » ou « floue » n'est jamais utilisée en 16:9 (grand format) ;
// - une photo « sombre » n'est jamais utilisée dans un bandeau avec du texte dessus (option texteDessus) ;
// - jamais la même photo deux fois sur un même écran ;
// - photo de décor : toujours du sport concerné, choisie sans hasard (même sport, même jour → même photo),
//   avec une rotation chaque jour ; sans photo exploitable : motif de la charte ;
// - jamais de photo de décor sur une fiche nominative (sportif) ni sur la page d'une équipe ;
// - « © nom » seulement si la colonne credit_photo de la feuille est remplie.

import { h } from './html.js';
import { numeroJour } from './temps.js';

// Formats préparés par l'outil, et largeurs produites (jamais agrandies au-delà de l'original)
export const FORMATS = {
  '16x9': { ratio: 16 / 9, largeurs: [1200, 640], usage: 'bandeau d’événement, bandes de sport et d’équipe, états vides, Plus' },
  '4x5': { ratio: 4 / 5, largeurs: [640], usage: 'fiche d’un sportif' },
  '1x1': { ratio: 1, largeurs: [480, 160], usage: 'tuiles des sports, « À la une », vignettes' },
};
// Valeurs possibles de « sport » dans photos/catalogue.json
export const SPORTS_PHOTO = ['football', 'futsal', 'basketball', 'handball', 'volleyball', 'aikido', 'athletisme', 'autre', 'inconnu'];
const NOMS_SPORT = { football: 'football', futsal: 'futsal', basketball: 'basket', handball: 'handball', volleyball: 'volley', aikido: 'aïkido', athletisme: 'athlétisme' };
const NOMS_PLAN = { action: 'Action de jeu', groupe: 'Photo de groupe', public: 'Public', lieu: 'Salle ou terrain', portrait: 'Portrait' };

// « Gold Cup 2025.JPG » → « gold-cup-2025 » (le nom à écrire dans la colonne photo de la feuille)
export function idPhoto(texte) {
  return String(texte || '').trim()
    .replace(/^photos\/(originaux|web)\//i, '')
    .replace(/^.*\//, '')
    .replace(/\.(jpe?g|png|webp|tiff?|avif|heic|heif)$/i, '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

// Vrai si la cellule contient une adresse web (refusée : seules les photos du dossier photos/ comptent)
export const estAdresseWeb = texte => /^(https?:)?\/\/|^data:|^www\./i.test(String(texte || '').trim());

// Texte alternatif factuel : celui du catalogue, sinon « Action de jeu, basket — Pré-Nationale ».
// Jamais un nom de personne déduit de l'image (un nom ne vient que de la feuille, via « contexte »).
export function texteAlternatif(p, contexte = '') {
  if (p.alt) return String(p.alt).trim();
  const sport = NOMS_SPORT[p.sport];
  const plan = NOMS_PLAN[p.plan];
  const base = plan && sport ? `${plan}, ${sport}` : sport ? `Photo de ${sport}` : plan || 'Photo';
  return contexte ? `${base} — ${contexte}` : base;
}

// Photo prête à afficher, ou null. Seul le crédit de la feuille (colonne credit_photo) est affiché.
export function choisirPhoto(valeur, format, catalogue, { credit = '', contexte = '', texteDessus = false } = {}) {
  const v = String(valeur || '').trim();
  if (!v || estAdresseWeb(v) || !catalogue || !catalogue.photos) return null;
  const id = idPhoto(v);
  return preparer(id, catalogue.photos[id], format, { credit, contexte, texteDessus });
}
function preparer(id, p, format, { credit = '', contexte = '', texteDessus = false } = {}) {
  if (!p || !p.formats) return null;
  if (format === '16x9' && ['petite', 'floue'].includes(p.qualite)) return null;
  if (texteDessus && p.qualite === 'sombre') return null; // texte illisible sur une photo sombre
  const variantes = (p.formats[format] || [])
    .filter(x => x && /^photos\/[\w./-]+\.webp$/.test(x.fichier || '') && !x.fichier.includes('..') && x.largeur > 0 && x.hauteur > 0)
    .sort((a, b) => a.largeur - b.largeur);
  if (!variantes.length) return null;
  const grande = variantes[variantes.length - 1];
  return {
    id, src: grande.fichier, largeur: grande.largeur, hauteur: grande.hauteur,
    srcset: variantes.map(x => `${x.fichier} ${x.largeur}w`).join(', '),
    alt: texteAlternatif(p, contexte), credit: String(credit || '').trim(), sport: p.sport || 'inconnu',
  };
}

// Balise <img> : dimensions (pas de saut de mise en page), couleur de fond d'attente, chargement différé
// sauf l'image prioritaire (bandeau d'accueil), texte alternatif toujours présent.
export function imgPhoto(p, { classe = '', sizes = '100vw', prioritaire = false } = {}) {
  if (!p) return '';
  return h`<img class="photo${classe ? ` ${classe}` : ''}" src="${p.src}" srcset="${p.srcset}" sizes="${sizes}" width="${p.largeur}" height="${p.hauteur}" alt="${p.alt}" decoding="async" ${prioritaire ? h`fetchpriority="high"` : h`loading="lazy"`}>`;
}

// Crédit affiché sous la photo, seulement s'il vient de la colonne credit_photo
export const creditPhoto = (p, classe = 'credit-photo') => (p && p.credit ? h`<span class="${classe}">© ${p.credit}</span>` : '');

// ── Écran en cours : catalogue, jour, photos déjà montrées ──
let catalogueCourant = null;
let ecran = { jour: null, utilisees: new Set() };
export function definirCatalogue(c) { catalogueCourant = c && c.photos ? c : null; }
// À appeler avant de dessiner chaque écran (app.js) : remet à zéro les photos déjà montrées
export function nouvelEcran(jourCle) { ecran = { jour: jourCle || null, utilisees: new Set() }; }
const marquer = p => { if (p) ecran.utilisees.add(p.id); return p; };

// Photo d'une ligne de la feuille (colonnes photo et credit_photo) ; null si absente ou déjà sur l'écran
// options.texteDessus : bandeau avec du texte posé sur la photo (jamais une photo sombre)
export function photoDe(x, format, contexte = '', { texteDessus = false } = {}) {
  if (!x) return null;
  const p = choisirPhoto(x.photo, format, catalogueCourant, { credit: x.creditPhoto, contexte, texteDessus });
  return p && !ecran.utilisees.has(p.id) ? marquer(p) : null;
}

// Petit nombre stable tiré d'un texte (même emplacement → même décalage)
const empreinte = t => [...String(t)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

// Photo de décor : du sport demandé (ou de n'importe quel sport si sportId est vide),
// choisie par le jour et l'emplacement, jamais deux fois sur l'écran ; null → motif de la charte.
export function photoDecor(sportId, format, emplacement = '', contexte = '', { texteDessus = false } = {}) {
  if (!catalogueCourant) return null;
  const candidats = Object.entries(catalogueCourant.photos)
    .filter(([, p]) => Array.isArray(p.usages) && p.usages.includes('decor'))
    .filter(([, p]) => (sportId ? p.sport === sportId : true))
    .map(([id, p]) => preparer(id, p, format, { contexte, texteDessus }))
    .filter(Boolean)
    .sort((a, b) => a.id.localeCompare(b.id));
  if (!candidats.length) return null;
  const jour = numeroJour(ecran.jour) ?? 0;
  const depart = (jour + empreinte(emplacement)) % candidats.length;
  for (let k = 0; k < candidats.length; k++) {
    const p = candidats[(depart + k) % candidats.length];
    if (!ecran.utilisees.has(p.id)) return marquer(p);
  }
  return null;
}

// Photo de la ligne, sinon photo de décor du même sport
export const photoOuDecor = (x, format, sportId, emplacement, contexte = '', options = {}) =>
  photoDe(x, format, contexte, options) || photoDecor(sportId, format, emplacement, contexte, options);

// Accueil : au plus 3 photos visibles à l'ouverture. Sur un grand écran (tablette), les photos suivantes
// déjà à l'écran restent masquées (fond de la charte) jusqu'à ce que l'on fasse défiler la page.
// Les photos d'un même groupe (tuiles des sports) apparaissent ensemble : on n'en montre pas une seule sur six.
let arreterSuivi = null; // écouteur du dessin précédent de l'accueil
export function limiterPhotosVisibles(racine, max = 3, fenetre = globalThis.window) {
  if (arreterSuivi) arreterSuivi();
  arreterSuivi = null;
  if (!racine || !fenetre || fenetre.scrollY > 40) return [];
  const doc = racine.ownerDocument || fenetre.document;
  const barre = doc && doc.querySelector('.onglets');
  const bas = barre ? barre.getBoundingClientRect().top : fenetre.innerHeight;
  const visibles = [...racine.querySelectorAll('img.photo')].filter(img => {
    const r = img.getBoundingClientRect();
    return r.width > 0 && r.bottom > 0 && r.top < bas;
  });
  if (visibles.length <= max) return [];
  let coupe = max;
  const groupe = visibles[coupe].closest('[data-groupe-photos]');
  while (groupe && coupe > 0 && visibles[coupe - 1].closest('[data-groupe-photos]') === groupe) coupe--;
  const masquees = visibles.slice(coupe);
  masquees.forEach(img => img.classList.add('photo-differee'));
  const montrer = () => {
    if (fenetre.scrollY <= 40) return;
    masquees.forEach(img => img.classList.remove('photo-differee'));
    fenetre.removeEventListener('scroll', montrer);
  };
  fenetre.addEventListener('scroll', montrer, { passive: true });
  arreterSuivi = () => fenetre.removeEventListener('scroll', montrer);
  return masquees;
}
