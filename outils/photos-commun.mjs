// Fonctions de l'outil preparer-photos.mjs qui n'ont pas besoin de sharp (testées par tests/photos.test.mjs).

import { FORMATS, PLEIN, LARGEURS_PLEIN, idPhoto, SPORTS_PHOTO, cadre, pointDansFormat } from '../js/photos.js';
import { positionZoom } from '../js/cadrage.js';

export { FORMATS, PLEIN, idPhoto, cadre };
export const EXTENSIONS = /\.(jpe?g|png|webp|tiff?|avif|heic|heif)$/i;

// Le logo de l'association n'est pas une photo : jamais dans le catalogue ni dans photos/web/.
// (« yanasports-logo.png », même écrit « yanasports-logo.png.png » par Windows)
export const estLogo = chemin => /^yanasports-logo\b/i.test(String(chemin || '').split('/').pop());

// Poids maximum des fichiers produits (Ko) : bandeau 16:9 en 1200 px et vignettes carrées
export const POIDS_MAX_KO = { '16x9-1200': 120, '4x5-1080': 160, '1x1-480': 40, '1x1-160': 40, 'plein-1200': 130, 'plein-480': 40 };
// Une photo de moins de 1200 px de large est « petite » : jamais utilisée en grand format (16:9)
export const LARGEUR_MIN_GRAND = 1200;

// Sous-dossiers de photos/originaux/ : ce que la photo représente, et ses usages par défaut.
// Une photo rangée ailleurs (à la racine, ou dans un dossier au nom d'un sport) sert de décor.
export const DOSSIERS = {
  sportifs: { rattachement: 'sportif', usages: ['fiche'] },
  equipes: { rattachement: 'equipe', usages: ['equipe'] },
  evenements: { rattachement: 'evenement', usages: ['banniere'] },
  actus: { rattachement: 'actu', usages: ['vignette'] },
};

// Sport d'après le NOM du dossier ou du fichier (jamais d'après le contenu de l'image)
const MOTS_SPORT = [
  [/\bfutsal\b/, 'futsal'], [/\b(football|foot)\b/, 'football'], [/\b(basketball|basket)\b/, 'basketball'],
  [/\b(handball|hand)\b/, 'handball'], [/\b(volleyball|volley)\b/, 'volleyball'], [/\b(aikido)\b/, 'aikido'],
  [/\b(athletisme|athle)\b/, 'athletisme'],
];
export function sportDuNom(chemin) {
  const t = String(chemin || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ');
  for (const [re, sport] of MOTS_SPORT) if (re.test(t)) return sport;
  return 'inconnu';
}

// Découpes à produire pour une photo de largeur × hauteur (déjà redressée).
// Pour chaque format : le plus grand cadre au bon rapport qui tient dans la photo ;
// une largeur plus grande que ce cadre est ramenée à sa taille (jamais d'agrandissement).
// Photo petite ou floue : pas de format 16:9 (jamais en grand).
// Photo choisie pour un bandeau (usage « banniere ») : le 4:5 existe aussi en 1080 px (net sur les grands téléphones).
export function planDecoupes(id, largeur, hauteur, { qualite = 'ok', banniere = false } = {}) {
  const plan = [];
  for (const [format, { ratio, largeurs: base }] of Object.entries(FORMATS)) {
    if (format === '16x9' && (qualite === 'petite' || qualite === 'floue')) continue;
    const largeurs = format === '4x5' && banniere ? [1080, ...base] : base;
    const maxLargeur = Math.min(largeur, Math.floor(hauteur * ratio));
    const vues = new Set();
    for (const cible of largeurs) {
      const l = Math.min(cible, maxLargeur);
      const hh = Math.round(l / ratio);
      if (l < 16 || hh < 16 || vues.has(l)) continue;
      vues.add(l);
      plan.push({ format, largeur: l, hauteur: hh, cible, nom: `${id}-${format}-${l}.webp`, poidsMax: POIDS_MAX_KO[`${format}-${cible}`] || null });
    }
  }
  return plan;
}

// Photo entière, sans recadrage (réglage du cadrage à la main) : 1200 et 480 px de large, jamais agrandie
export function planPleins(id, largeur, hauteur) {
  return [...new Set(LARGEURS_PLEIN.map(l => Math.min(l, largeur)))]
    .map(l => ({ format: PLEIN, largeur: l, hauteur: Math.round(l * hauteur / largeur), nom: `${id}-${PLEIN}-${l}.webp`, poidsMax: POIDS_MAX_KO[`${PLEIN}-${l}`] || 130 }));
}

// cadre() : voir js/photos.js (même calcul dans l'outil et dans l'application)

export const orientationDe = (l, hh) => (l > hh * 1.05 ? 'paysage' : hh > l * 1.05 ? 'portrait' : 'carre');

// Lecture minimale des métadonnées EXIF (auteur, copyright, présence d'une position GPS, orientation).
// Accepte un fichier JPEG entier ou le bloc EXIF donné par sharp (« Exif\0\0… »). null si rien.
export function lireExif(buf) {
  if (!buf || buf.length < 14) return null;
  const b = Buffer.from(buf);
  let debut = -1;
  if (b[0] === 0xff && b[1] === 0xd8) {
    // JPEG : chercher le segment APP1 « Exif »
    let i = 2;
    while (i + 4 < b.length && b[i] === 0xff) {
      const marque = b[i + 1], taille = b.readUInt16BE(i + 2);
      if (marque === 0xe1 && b.toString('latin1', i + 4, i + 10) === 'Exif\0\0') { debut = i + 10; break; }
      if (marque === 0xda) break;
      i += 2 + taille;
    }
  } else if (b.toString('latin1', 0, 6) === 'Exif\0\0') debut = 6;
  else if (b.toString('latin1', 0, 2) === 'II' || b.toString('latin1', 0, 2) === 'MM') debut = 0;
  if (debut < 0) return null;
  const le = b.toString('latin1', debut, debut + 2) === 'II';
  const u16 = o => (le ? b.readUInt16LE(o) : b.readUInt16BE(o));
  const u32 = o => (le ? b.readUInt32LE(o) : b.readUInt32BE(o));
  try {
    if (u16(debut + 2) !== 42) return null;
    const ifd = debut + u32(debut + 4);
    const n = u16(ifd);
    const res = { auteur: '', copyright: '', gps: false, orientation: 1 };
    for (let k = 0; k < n; k++) {
      const e = ifd + 2 + k * 12;
      const tag = u16(e), type = u16(e + 2), nb = u32(e + 4);
      const texte = () => {
        const o = nb <= 4 ? e + 8 : debut + u32(e + 8);
        return b.toString('latin1', o, o + nb).split('\0').filter(Boolean).join(' / ').trim();
      };
      if (tag === 0x013b && type === 2) res.auteur = texte();
      else if (tag === 0x8298 && type === 2) res.copyright = texte();
      else if (tag === 0x8825) res.gps = true;
      else if (tag === 0x0112) res.orientation = u16(e + 8);
    }
    return res;
  } catch { return null; }
}

// Valeurs par défaut d'une nouvelle photo, d'après son dossier et son nom.
export function valeursParDefaut(chemin) {
  const dossier = chemin.includes('/') ? chemin.split('/')[0].toLowerCase() : '';
  const d = DOSSIERS[dossier];
  const sport = sportDuNom(chemin);
  return {
    sport, plan: '', point_interet: { x: 50, y: 50 },
    // Une photo rattachée (sportif, équipe…) ne sert pas de décor ; une photo de décor doit avoir un sport connu
    usages: d ? [...d.usages] : (sport !== 'inconnu' ? ['decor'] : []),
    rattachement: d ? { type: d.rattachement, id: idPhoto(chemin.split('/').pop()) } : null,
    alt: '',
  };
}

// Nouveau catalogue : les mesures (dimensions, fichiers, poids) sont recalculées ;
// ce qui a été écrit à la main (sport, plan, point d'intérêt, usages, texte alternatif, qualité floue/sombre) est gardé.
export function fusionnerCatalogue(ancien, entrees) {
  const photos = { ...((ancien && ancien.photos) || {}) };
  for (const e of entrees) {
    const avant = photos[e.id] || {};
    const defaut = valeursParDefaut(e.original);
    const garde = (cle) => (avant[cle] !== undefined && avant[cle] !== '' ? avant[cle] : (e[cle] ?? defaut[cle]));
    let qualite = e.qualiteMesuree || 'ok';
    if (qualite !== 'petite' && ['floue', 'sombre'].includes(avant.qualite)) qualite = avant.qualite;
    photos[e.id] = {
      original: e.original, largeur: e.largeur, hauteur: e.hauteur, orientation: orientationDe(e.largeur, e.hauteur),
      sport: avant.sport && avant.sport !== 'inconnu' ? avant.sport : defaut.sport,
      plan: garde('plan'), point_interet: garde('point_interet'), qualite,
      // Réglage utilisé pour ce recadrage (config/photos-cadrage.json), s'il y en a un
      ...(e.recadrage ? { recadrage: e.recadrage } : {}),
      usages: Array.isArray(avant.usages) ? avant.usages : defaut.usages,
      rattachement: avant.rattachement !== undefined ? avant.rattachement : defaut.rattachement,
      alt: avant.alt || '',
      // Rattachements proposés d'après le NOM du fichier (jamais d'après un visage), à recopier dans la feuille
      equipe_suggeree: avant.equipe_suggeree || '',
      sportif_suggere: avant.sportif_suggere || '',
      // Catégorie (masculin, feminin) si elle ne se déduit pas de l'équipe suggérée ; écrite à la main
      ...(avant.categorie ? { categorie: avant.categorie } : {}),
      ...(avant.fond_nuit ? { fond_nuit: true } : {}), // visage bien éclairé sur fond noir : jamais « sombre »
      // Voile local derrière le texte, mesuré sur les images produites (voir voileNecessaire)
      ...(e.voile !== undefined ? { voile: e.voile, luminance_texte: e.luminance_texte, ...(e.voile_mesure ? { voile_mesure: e.voile_mesure } : {}) }
        : avant.voile !== undefined ? { voile: avant.voile, luminance_texte: avant.luminance_texte, ...(avant.voile_mesure ? { voile_mesure: avant.voile_mesure } : {}) } : {}),
      // Découpe (fond retiré) faite par outils/detourer-photos.mjs, gardée telle quelle
      ...(avant.decoupe ? { decoupe: avant.decoupe, decoupe_depuis: avant.decoupe_depuis, ...(avant.decoupe_large ? { decoupe_large: avant.decoupe_large } : {}) } : {}),
      poids_ko: e.poids_ko ?? null,
      formats: e.formats,
    };
  }
  const tri = Object.fromEntries(Object.keys(photos).sort().map(k => [k, photos[k]]));
  return { _aide: AIDE_CATALOGUE, _sports: SPORTS_PHOTO, photos: tri };
}

export const AIDE_CATALOGUE = 'Fichier écrit par outils/preparer-photos.mjs. À modifier à la main, puis relancer l’outil : '
  + '« sport » (sport visible), « plan » (portrait, action, groupe, public, lieu), '
  + '« point_interet » (x et y en % : centre de ce qu’il faut garder au recadrage, visages et ballon compris), '
  + '« qualite » (ok, petite, floue, sombre : floue ou petite = jamais en grand), '
  + '« usages » (decor pour servir de décor du sport ; fiche, equipe, banniere, vignette sinon), '
  + '« alt » (description factuelle, ex. « Match de basket, Pré-Nationale » ; jamais un nom deviné d’après un visage), '
  + '« equipe_suggeree » et « sportif_suggere » (rattachement proposé d’après le nom du fichier : écrire le nom de la photo dans la colonne photo de Equipes ou Sportifs ; une photo avec un sportif_suggere n’apparaît que sur sa fiche et sur la page de son équipe), '
  + '« categorie » (masculin ou feminin, si l’équipe suggérée ne le dit pas), '
  + '« voile » et « luminance_texte » (mesurés par l’outil : force du voile vert nuit derrière le texte, de 0,15 pour une photo sombre à 0,7 et plus pour une photo très claire), '
  + '« decoupe » (sportif détouré par outils/detourer-photos.mjs). '
  + 'Le crédit ne s’écrit pas ici mais dans la colonne credit_photo de la feuille.';

// donnees-a-coller/photos.csv : une ligne par photo, à recopier dans la feuille
const champ = v => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
export const COLONNES_CSV = ['fichier_original', 'photo', 'usage', 'equipe_suggeree', 'sportif_suggere', 'dimensions', 'poids_ko', 'credit_suggere', 'remarque'];
export function csvPhotos(lignes) {
  return [COLONNES_CSV.join(','), ...lignes.map(l => COLONNES_CSV.map(c => champ(l[c] ?? '')).join(','))].join('\n') + '\n';
}

// Usage en clair pour photos.csv
export function texteUsage(p) {
  const r = p.rattachement;
  if (r && r.type === 'sportif') return `fiche du sportif : écrire « ${idPhotoDe(p)} » dans Sportifs › photo`;
  if (r && r.type === 'equipe') return `page d’équipe : écrire « ${idPhotoDe(p)} » dans Equipes › photo`;
  if (r && r.type === 'evenement') return `bandeau d’événement : écrire « ${idPhotoDe(p)} » dans Evenements › photo`;
  if (r && r.type === 'actu') return `article : écrire « ${idPhotoDe(p)} » dans Actus › photo`;
  if ((p.usages || []).includes('decor')) return p.sport && p.sport !== 'inconnu' ? `décor ${p.sport} (automatique)` : 'décor (automatique)';
  return 'à préciser (sport et usages dans photos/catalogue.json)';
}
const idPhotoDe = p => idPhoto(String(p.original || '').split('/').pop());

// Crédit suggéré : uniquement ce que le fichier dit lui-même (auteur ou copyright), sinon vide. Jamais affiché.
export const creditSuggere = exif => (exif ? (exif.auteur || exif.copyright || '') : '');

// Commandes pour convertir un HEIC que sharp ne sait pas lire
export const conversionHeic = f => `macOS : sips -s format jpeg "${f}" --out "${f.replace(/\.hei[cf]$/i, '.jpg')}"  ·  `
  + `Windows/Linux (ImageMagick) : magick "${f}" "${f.replace(/\.hei[cf]$/i, '.jpg')}"`;

// ── Voile local derrière le texte posé sur une photo ──
// Le texte (blanc) occupe le bas des bandeaux et des tuiles. On mesure la luminosité de cette zone
// (percentile 95 : ses parties les plus claires, pas la moyenne), puis on calcule le voile vert nuit
// juste nécessaire pour que le texte blanc garde un contraste d'au moins 4,5:1 (norme WCAG AA).
// Zone mesurée : de 40 % de la hauteur jusqu'en bas (le texte n'occupe que les 42 % du bas, mais le cadrage
// sur le point d'intérêt peut faire monter ou descendre l'image : la mesure couvre ce déplacement).
export const ZONE_TEXTE_HAUT = 0.4;
export const VOILE_MIN = 0.15;
export const VOILE_MAX_HABITUEL = 0.7; // au-delà, seulement si le contraste l'exige (photo très claire)
export const CONTRASTE_TEXTE = 4.5;
const VERT_NUIT = [11, 46, 23];
const lineaire = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
// Luminance relative (0 = noir, 1 = blanc) d'une couleur sRGB 0–255
export const luminance = (r, g, b) => 0.2126 * lineaire(r) + 0.7152 * lineaire(g) + 0.0722 * lineaire(b);
// Gris sRGB (0–255) de luminance Y
export function grisDeLuminance(y) {
  const c = y <= 0.03928 / 12.92 ? y * 12.92 : 1.055 * y ** (1 / 2.4) - 0.055;
  return Math.max(0, Math.min(255, c * 255));
}
// Luminance du fond obtenu en posant le voile vert nuit (opacité alpha) sur une zone de luminance Y
export function luminanceVoilee(y, alpha) {
  const g = grisDeLuminance(y);
  return luminance(...VERT_NUIT.map(v => alpha * v + (1 - alpha) * g));
}
export const contrasteBlanc = yFond => 1.05 / (yFond + 0.05);
// Textes posés sur le voile : blanc (titres, dates) et jaune #fffc2b (compte à rebours)
export const TEXTES_SUR_PHOTO = { blanc: luminance(255, 255, 255), jaune: luminance(255, 252, 43) };
export const contrasteSur = (yTexte, yFond) => (Math.max(yTexte, yFond) + 0.05) / (Math.min(yTexte, yFond) + 0.05);
// Voile juste nécessaire pour le blanc ET le jaune (arrondi au 0,05 supérieur, petite marge), au moins VOILE_MIN
export function voileNecessaire(yP95) {
  for (let a = VOILE_MIN; a <= 1.0001; a += 0.01) {
    const fond = luminanceVoilee(yP95, a);
    if (Object.values(TEXTES_SUR_PHOTO).every(t => contrasteSur(t, fond) >= CONTRASTE_TEXTE + 0.05)) return Math.min(1, Math.ceil((a - 1e-9) * 20) / 20);
  }
  return 1;
}
// Percentile p (0–100) d'une liste de valeurs
export function percentile(valeurs, p) {
  if (!valeurs.length) return 0;
  const t = Float64Array.from(valeurs).sort();
  return t[Math.min(t.length - 1, Math.max(0, Math.ceil((p / 100) * t.length) - 1))];
}
// Où commence le texte dans l'image recadrée (0 à 1), selon le cadrage : bandeaux de 188 et 300 px, tuiles de 130 px,
// affiches de 236 px, à toutes les largeurs. Le voile plein couvre les 42 % du bas (55 % au plus dans un bandeau).
const CADRES_TEXTE = {
  '16x9': [[360, 188], [704, 188], [360, 300], [704, 300]], '4x5': [[360, 188], [704, 188], [360, 300], [704, 300], [192, 236]],
  '1x1': [[163, 130], [220, 130]],
};
export function debutZoneTexte(p, format) {
  const v = (p.formats[format] || [])[0];
  if (!v) return ZONE_TEXTE_HAUT;
  const pi = pointDansFormat(p, format);
  return Math.min(ZONE_TEXTE_HAUT, ...CADRES_TEXTE[format].map(([lc, hc]) => {
    const echelle = Math.max(lc / v.largeur, hc / v.hauteur), reste = v.hauteur * echelle - hc;
    const pos = positionZoom(v.largeur, v.hauteur, lc, hc, pi, { x: 50, y: 30 });
    return Math.max(0, (Math.max(0, reste) * pos.y / 100 + 0.5 * hc) / (v.hauteur * echelle));
  }));
}
// Pixels RGB(A) bruts → luminance au percentile 95 de la zone de texte
export function luminanceZoneTexte(data, largeur, hauteur, canaux, haut = ZONE_TEXTE_HAUT) {
  const debut = Math.floor(hauteur * haut);
  const vals = [];
  for (let y = debut; y < hauteur; y++) {
    for (let x = 0; x < largeur; x++) {
      const i = (y * largeur + x) * canaux;
      vals.push(luminance(data[i], data[i + 1], data[i + 2]));
    }
  }
  return percentile(vals, 95);
}
