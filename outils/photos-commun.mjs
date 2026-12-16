// Fonctions de l'outil preparer-photos.mjs qui n'ont pas besoin de sharp (testées par tests/photos.test.mjs).

import { FORMATS, idPhoto, SPORTS_PHOTO } from '../js/photos.js';

export { FORMATS, idPhoto };
export const EXTENSIONS = /\.(jpe?g|png|webp|tiff?|avif|heic|heif)$/i;

// Le logo de l'association n'est pas une photo : jamais dans le catalogue ni dans photos/web/.
// (« yanasports-logo.png », même écrit « yanasports-logo.png.png » par Windows)
export const estLogo = chemin => /^yanasports-logo\b/i.test(String(chemin || '').split('/').pop());

// Poids maximum des fichiers produits (Ko) : bandeau 16:9 en 1200 px et vignettes carrées
export const POIDS_MAX_KO = { '16x9-1200': 120, '1x1-480': 40, '1x1-160': 40 };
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
export function planDecoupes(id, largeur, hauteur, { qualite = 'ok' } = {}) {
  const plan = [];
  for (const [format, { ratio, largeurs }] of Object.entries(FORMATS)) {
    if (format === '16x9' && (qualite === 'petite' || qualite === 'floue')) continue;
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

// Cadre (zone gardée) au rapport voulu, centré sur le point d'intérêt (x, y en %), sans sortir de la photo.
export function cadre(largeur, hauteur, ratio, point = { x: 50, y: 50 }) {
  const cl = Math.min(largeur, Math.floor(hauteur * ratio));
  const ch = Math.min(hauteur, Math.round(cl / ratio));
  const cx = (Number.isFinite(+point.x) ? +point.x : 50) / 100 * largeur;
  const cy = (Number.isFinite(+point.y) ? +point.y : 50) / 100 * hauteur;
  const left = Math.round(Math.min(Math.max(cx - cl / 2, 0), largeur - cl));
  const top = Math.round(Math.min(Math.max(cy - ch / 2, 0), hauteur - ch));
  return { left, top, width: cl, height: ch };
}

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
      usages: Array.isArray(avant.usages) ? avant.usages : defaut.usages,
      rattachement: avant.rattachement !== undefined ? avant.rattachement : defaut.rattachement,
      alt: avant.alt || '',
      // Rattachements proposés d'après le NOM du fichier (jamais d'après un visage), à recopier dans la feuille
      equipe_suggeree: avant.equipe_suggeree || '',
      sportif_suggere: avant.sportif_suggere || '',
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
  + '« equipe_suggeree » et « sportif_suggere » (rattachement proposé d’après le nom du fichier : écrire le nom de la photo dans la colonne photo de Equipes ou Sportifs). '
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
