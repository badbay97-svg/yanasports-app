// Photos de l'association : seulement les fichiers de photos/ préparés par outils/preparer-photos.mjs.
// Aucune photo prise sur Internet. Règles (formats, qualité, voile local, cadrage, choix par emplacement,
// sportifs nommés) : photos/LISEZMOI.md et docs/PHOTOS-PLACEMENTS.md ; vérifiées par tests/photos*.test.mjs.

import { h, brut } from './html.js';
import { numeroJour } from './temps.js';

// Formats préparés par l'outil, et largeurs produites (jamais agrandies au-delà de l'original)
export const FORMATS = {
  '16x9': { ratio: 16 / 9, largeurs: [1200, 640], usage: 'bandeau d’événement, bandes de sport et d’équipe, états vides, Plus' },
  '4x5': { ratio: 4 / 5, largeurs: [640], usage: 'fiche d’un sportif' },
  '1x1': { ratio: 1, largeurs: [480, 160], usage: 'tuiles des sports, « À la une », vignettes' },
};
// Photo entière, réduite : sert au réglage du cadrage (page de réglage) et aux photos réglées à la main
export const PLEIN = 'plein';
export const LARGEURS_PLEIN = [1200, 480];
// Valeurs possibles de « sport » dans photos/catalogue.json
export const SPORTS_PHOTO = ['football', 'futsal', 'basketball', 'handball', 'volleyball', 'aikido', 'athletisme', 'escrime', 'boxe', 'autre', 'inconnu'];
const NOMS_SPORT = { football: 'football', futsal: 'futsal', basketball: 'basket', handball: 'handball', volleyball: 'volley', aikido: 'aïkido', athletisme: 'athlétisme' };
const NOMS_PLAN = { action: 'Action de jeu', groupe: 'Photo de groupe', public: 'Public', lieu: 'Salle ou terrain', portrait: 'Portrait' };

// ── Réglages à la main : config/photos-cadrage.json { "nom-de-la-photo": { "x": 50, "y": 20, "zoom": 1.2 } } ──
// x, y : point d'intérêt en % de la photo entière (remplace celui du catalogue) ; zoom : 1 = plein cadre, 3 au plus.
export const ZOOM_MAX = 3;
const nombreEntre = (v, min, max) => (v !== null && v !== '' && Number.isFinite(+v) ? Math.min(max, Math.max(min, +v)) : null);
const reglageDe = p => ({ x: nombreEntre(p?.point_interet?.x, 0, 100) ?? 50, y: nombreEntre(p?.point_interet?.y, 0, 100) ?? 50, zoom: nombreEntre(p?.zoom, 1, ZOOM_MAX) ?? 1 });
// Réglage avec lequel les images de photos/web/ ont été recadrées (écrit par l'outil ; sinon le point du catalogue)
const reglageCoupe = p => (p && p.recadrage ? reglageDe({ point_interet: p.recadrage, zoom: p.recadrage.zoom }) : reglageDe({ point_interet: p?.point_interet }));
const memeReglage = (a, b) => a.x === b.x && a.y === b.y && a.zoom === b.zoom;
// Catalogue + réglages à la main, avant tout calcul de cadrage. Un identifiant absent garde la valeur du catalogue.
export function fusionnerCadrage(catalogue, cadrage) {
  if (!catalogue || !catalogue.photos || !cadrage || typeof cadrage !== 'object') return catalogue;
  const photos = { ...catalogue.photos };
  for (const [id, c] of Object.entries(cadrage)) {
    const p = Object.hasOwn(photos, id) ? photos[id] : null;
    if (!p || !c || typeof c !== 'object') continue;
    const pi = p.point_interet || {};
    photos[id] = { ...p, recadrage: reglageCoupe(p),
      point_interet: { x: nombreEntre(c.x, 0, 100) ?? pi.x ?? 50, y: nombreEntre(c.y, 0, 100) ?? pi.y ?? 50 },
      zoom: nombreEntre(c.zoom, 1, ZOOM_MAX) ?? 1 };
  }
  return { ...catalogue, photos };
}

// Cadre au rapport voulu, centré sur le point d'intérêt (x, y en %), sans sortir de la photo (outil et application)
export function cadre(largeur, hauteur, ratio, point = { x: 50, y: 50 }, zoom = 1) {
  const cl = Math.floor(Math.min(largeur, Math.floor(hauteur * ratio)) / (zoom >= 1 ? zoom : 1));
  const ch = Math.min(hauteur, Math.round(cl / ratio));
  const cx = (Number.isFinite(+point.x) ? +point.x : 50) / 100 * largeur;
  const cy = (Number.isFinite(+point.y) ? +point.y : 50) / 100 * hauteur;
  const left = Math.round(Math.min(Math.max(cx - cl / 2, 0), largeur - cl));
  const top = Math.round(Math.min(Math.max(cy - ch / 2, 0), hauteur - ch));
  return { left, top, width: cl, height: ch };
}
// Position du point d'intérêt (en %) dans l'image recadrée d'un format (16x9, 4x5, 1x1)
export function pointDansFormat(p, format) {
  const pi = reglageDe(p), coupe = reglageCoupe(p);
  if (!p || !(p.largeur > 0) || !(p.hauteur > 0) || !FORMATS[format]) return { x: pi.x, y: pi.y };
  const c = cadre(p.largeur, p.hauteur, FORMATS[format].ratio, coupe, coupe.zoom);
  const borne = v => Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;
  return { x: borne(((+pi.x / 100) * p.largeur - c.left) / c.width * 100), y: borne(((+pi.y / 100) * p.hauteur - c.top) / c.height * 100) };
}
// Voile local (catalogue, mesuré) ; sans mesure : pire cas (photo toute blanche)
export const VOILE_DEFAUT = 0.76;
const VOILE_SUR = 0.7;
export const voileDe = p => (p && Number.isFinite(+p.voile) && +p.voile > 0 ? Math.round(+p.voile * 100) / 100 : VOILE_DEFAUT);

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
// format : « 16x9 », ou une liste par ordre de préférence ([« 16x9 », « 4x5 »]).
export function choisirPhoto(valeur, format, catalogue, { credit = '', contexte = '', texteDessus = false } = {}) {
  const v = String(valeur || '').trim();
  if (!v || estAdresseWeb(v) || !catalogue || !catalogue.photos) return null;
  const id = idPhoto(v);
  return preparerParmi(id, catalogue.photos[id], format, { credit, contexte, texteDessus });
}
function preparer(id, p, format, { credit = '', contexte = '', texteDessus = false } = {}) {
  if (!p || !p.formats) return null;
  if (format === '16x9' && ['petite', 'floue'].includes(p.qualite)) return null;
  if (texteDessus && p.qualite === 'sombre') return null; // texte illisible sur une photo sombre
  if (!(p.formats[format] || []).length) return null;
  // Réglage changé depuis le dernier passage de l'outil : la photo entière (« plein ») sert, cadrée à l'affichage.
  // Sans photo entière : l'image déjà recadrée est déplacée dans la limite de ce qu'elle contient.
  const reglage = reglageDe(p), coupe = reglageCoupe(p);
  const entiere = !memeReglage(reglage, coupe) && (p.formats[PLEIN] || []).length > 0;
  const variantes = p.formats[entiere ? PLEIN : format]
    .filter(x => x && /^photos\/[\w./-]+\.webp$/.test(x.fichier || '') && !x.fichier.includes('..') && x.largeur > 0 && x.hauteur > 0)
    .sort((a, b) => a.largeur - b.largeur);
  if (!variantes.length) return null;
  const grande = variantes[variantes.length - 1];
  return {
    id, format, src: grande.fichier, largeur: grande.largeur, hauteur: grande.hauteur,
    srcset: variantes.map(x => `${x.fichier} ${x.largeur}w`).join(', '),
    alt: texteAlternatif(p, contexte), credit: String(credit || '').trim(), sport: p.sport || 'inconnu',
    // Voile mesuré pour un autre cadrage : force suffisante pour une photo toute blanche
    voile: memeReglage(reglage, p.voile_mesure ? reglageDe({ point_interet: p.voile_mesure, zoom: p.voile_mesure.zoom }) : coupe) ? voileDe(p) : Math.max(voileDe(p), VOILE_SUR),
    pi: entiere ? { x: reglage.x, y: reglage.y } : pointDansFormat(p, format),
    zoom: Math.max(1, Math.round((entiere ? reglage.zoom : reglage.zoom / coupe.zoom) * 100) / 100),
  };
}
// Premier format disponible dans l'ordre demandé (« 16x9 », ou [« 16x9 », « 4x5 »] pour un bandeau)
function preparerParmi(id, p, formats, options) {
  for (const f of [].concat(formats)) { const r = preparer(id, p, f, options); if (r) return r; }
  return null;
}

// Balise <img> : dimensions, chargement différé (sauf bandeau d'accueil), alt (vide si décorative).
// cible : où placer le point d'intérêt dans le cadre, en % (js/cadrage.js ; par défaut : le point lui-même).
export function imgPhoto(p, { classe = '', sizes = '100vw', prioritaire = false, cible = null, decorative = false } = {}) {
  if (!p) return '';
  const pi = p.pi || { x: 50, y: 50 };
  const c = cible || { x: 50, y: 50 };
  return h`<img class="photo${classe ? ` ${classe}` : ''}" src="${p.src}" srcset="${p.srcset}" sizes="${sizes}" width="${p.largeur}" height="${p.hauteur}" alt="${decorative ? '' : p.alt}" decoding="async" ${prioritaire ? h`fetchpriority="high"` : h`loading="lazy"`} style="object-position:${pi.x}% ${pi.y}%" data-pi="${pi.x},${pi.y}" data-cible="${c.x},${c.y}"${p.zoom > 1 ? brut(` data-zoom="${p.zoom}"`) : ''}>`;
}
// Style du bloc qui porte la photo : force du voile local (variable CSS --voile)
export const styleVoile = p => (p ? brut(` style="--voile:${p.voile}"`) : '');

// Crédit affiché sous la photo, seulement s'il vient de la colonne credit_photo
export const creditPhoto = (p, classe = 'credit-photo') => (p && p.credit ? h`<span class="${classe}">© ${p.credit}</span>` : '');

// ── Écran en cours : catalogue, jour, photos déjà montrées ──
let catalogueCourant = null;
let ecran = { jour: null, utilisees: new Set() };
export function definirCatalogue(c, cadrage = null) { catalogueCourant = c && c.photos ? fusionnerCadrage(c, cadrage) : null; }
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

// Photo de décor du sport (ou de tout sport si sportId est vide), même photo toute la journée, rotation
// chaque jour, jamais deux fois sur l'écran ; null → motif de la charte
export const photoDecor = (sportId, format, emplacement = '', contexte = '', { texteDessus = false } = {}) =>
  photoEmplacement('', [], format, sportId ? { sport: sportId } : {}, { contexte, texteDessus, emplacement });

// Photo de la ligne, sinon photo de décor du même sport
export const photoOuDecor = (x, format, sportId, emplacement, contexte = '', options = {}) =>
  photoDe(x, format, contexte, options) || photoDecor(sportId, format, emplacement, contexte, options);

// ── Choix par emplacement (config/photos-choix.json) : première photo admise de la liste ;
// liste vide : motif ; emplacement absent : choix automatique ──
let choix = null;
export function definirChoix(c) { choix = c && typeof c === 'object' ? c : null; }
export const choixCourant = () => choix;

export const estNominative = p => !!(p && String(p.sportif_suggere || '').trim());
// « … (id : handball-f-asc-ara-de-macouria) » → l'identifiant ; catégorie : catalogue, sinon « -f- » / « -m- »
export const equipeDe = p => ((/\(id\s*:\s*([\w-]+)\)/.exec(String((p && p.equipe_suggeree) || '')) || [])[1] || '');
export function categorieDe(p) {
  if (!p) return '';
  if (p.categorie === 'feminin' || p.categorie === 'masculin') return p.categorie;
  const m = /^[a-z]+-([fm])-/.exec(equipeDe(p));
  return m ? (m[1] === 'f' ? 'feminin' : 'masculin') : '';
}
const normaliserNom = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Une photo peut-elle servir ici ? lieu : { type, sport, categorie, equipe, sportif }
export function photoAdmise(p, lieu = {}) {
  if (!p) return false;
  // Un sport par photo ; jamais « autre » ou « inconnu » en décor de sport ; catégorie respectée
  if (lieu.sport && p.sport !== lieu.sport) return false;
  if (['tuile', 'bande', 'vide', 'evenement', 'match', 'affiche'].includes(lieu.type) && ['autre', 'inconnu'].includes(p.sport)) return false;
  if (lieu.categorie && categorieDe(p) && categorieDe(p) !== lieu.categorie) return false;
  // Équipe : ses photos seulement. Fiche : la personne seulement. Ailleurs : ni nominative, ni réservée aux fiches
  if (lieu.type === 'equipe') return equipeDe(p) === lieu.equipe;
  if (lieu.type === 'fiche') return estNominative(p) && normaliserNom(p.sportif_suggere) === normaliserNom(lieu.sportif);
  if (estNominative(p)) return false;
  if (Array.isArray(p.usages) && p.usages.length && p.usages.every(u => u === 'fiche' || u === 'vignette') && lieu.type !== 'vignette') return false;
  return true;
}

export function premiereAdmise(ids, formats, lieu, { contexte = '', texteDessus = false, credit = '', reprise = false } = {}) {
  if (!catalogueCourant || !Array.isArray(ids)) return null;
  for (const id of ids) {
    const brute = catalogueCourant.photos[id];
    if (!photoAdmise(brute, lieu) || (!reprise && ecran.utilisees.has(id))) continue;
    const p = preparerParmi(id, brute, formats, { contexte, texteDessus, credit });
    if (p) return marquer(p);
  }
  return null;
}

export function listeChoix(type, ...cles) {
  const t = choix && choix[type];
  if (!t || typeof t !== 'object') return undefined;
  for (const c of cles) if (c && Array.isArray(t[c])) return t[c];
  return undefined;
}

const USAGES_AUTO = { equipes: ['equipe', 'decor'], fiches: ['fiche'], vignettes: ['decor', 'vignette'] };
const LIEU = { evenements: 'evenement', tuiles: 'tuile', bandes: 'bande', equipes: 'equipe', fiches: 'fiche', pages: 'page', vides: 'vide', vignettes: 'vignette' };
export function photoEmplacement(type, cles, formats, lieu, { contexte = '', texteDessus = false, auto = true, emplacement = '', chaqueJour = false } = {}) {
  let liste = listeChoix(type, ...[].concat(cles));
  const l = { type: LIEU[type] || type, ...lieu };
  // chaqueJour : une photo différente de la liste chaque jour (page d'une équipe, bande d'un sport)
  if (liste && chaqueJour && catalogueCourant) {
    liste = liste.filter(id => photoAdmise(catalogueCourant.photos[id], l) && !(choix.hors_tour || []).includes(id));
    const d = liste.length ? (numeroJour(ecran.jour) ?? 0) % liste.length : 0;
    liste = [...liste.slice(d), ...liste.slice(0, d)];
  }
  if (liste) return premiereAdmise(liste, formats, l, { contexte, texteDessus });
  if (!auto || !catalogueCourant) return null;
  // Automatique (mêmes règles) : photos admises, rotation du jour
  const usages = USAGES_AUTO[type] || ['decor'];
  const ids = Object.entries(catalogueCourant.photos).filter(([, p]) => (p.usages || []).some(u => usages.includes(u)) && photoAdmise(p, l)
    && preparerParmi('', p, formats, { texteDessus })).map(([id]) => id).sort();
  const depart = ids.length ? ((numeroJour(ecran.jour) ?? 0) + empreinte(emplacement || type)) % ids.length : 0;
  return premiereAdmise([...ids.slice(depart), ...ids.slice(0, depart)], formats, l, { contexte, texteDessus });
}

// Découpe de joueurs qui déborde de la bande de titre : photos de plusieurs joueurs seulement, handball et futsal
// (décisions de Miky, 21 et 23 décembre 2026). Liste : config/photos-choix.json « decoupes ».
// decoupe_large [largeur, hauteur] : montage plus large que haut, montré sur toute la largeur, titre dessous.
export const SPORTS_DECOUPE = ['handball', 'futsal'];
export function photoDecoupe(sportId, categorie = '') {
  if (!SPORTS_DECOUPE.includes(sportId) || !catalogueCourant) return null;
  for (const id of listeChoix('decoupes', sportId) || []) {
    const p = catalogueCourant.photos[id];
    if (!p || p.plan !== 'groupe' || !/^photos\/web\/decoupes\/[\w-]+\.webp$/.test(p.decoupe || '')) continue;
    if (ecran.utilisees.has(id) || !photoAdmise(p, { type: 'bande', sport: sportId, categorie })) continue;
    return marquer({ id, src: p.decoupe, alt: texteAlternatif(p), large: Array.isArray(p.decoupe_large) ? p.decoupe_large : null });
  }
  return null;
}

// Événement ou match de la sélection de Guyane
const contient = (texte, motifs) => { const t = normaliserNom(texte); return (motifs || []).some(m => t.includes(normaliserNom(m))); };
export function estSelectionGuyane(objet) {
  const s = choix && choix.selection_guyane;
  if (!s || !objet) return false;
  if (objet.titre !== undefined) { // événement
    if (objet.sport && s.sport && objet.sport.id !== s.sport) return false;
    return contient(objet.titre, s.evenement_si_titre_contient) && !contient(objet.titre, s.evenement_sauf_si_titre_contient);
  }
  const noms = [objet.domicile, objet.exterieur].map(c => c && (c.equipe ? c.equipe.nom : c.texte));
  return noms.some(n => (s.match_si_equipe || []).map(normaliserNom).includes(normaliserNom(n)) || /^selection\b/.test(normaliserNom(n)));
}

// Bandeau d'un événement : feuille, sinon photo de la sélection, sinon « evenements », sinon décor du sport
export function photoEvenement(e, formats = ['16x9', '4x5']) {
  if (!e) return null;
  const sport = e.sport ? e.sport.id : null;
  const opts = { contexte: e.titre, texteDessus: true };
  const deLaFeuille = photoDe(e, formats, e.titre, { texteDessus: true });
  if (deLaFeuille) return deLaFeuille;
  if (estSelectionGuyane(e)) {
    const p = premiereAdmise([choix.selection_guyane.photo], formats, { type: 'evenement', sport }, opts);
    if (p) return p;
  }
  return photoEmplacement('evenements', [e.titre, sport], formats, { sport }, { ...opts, emplacement: 'banniere' });
}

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
