// Fonctions communes des outils de logos (preparer-logos.mjs, collecter-logos.mjs), sans dépendance :
// noms de fichiers, rapprochement des noms, vrai type d'un fichier, nettoyage des SVG, fichiers CSV.
// Testées par tests/logos.test.mjs. Rien ici n'est utilisé par l'application elle-même.

// ── CSV (virgule, guillemets doublés) ──
const champ = v => (/[",\n\r]/.test(String(v ?? '')) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ''));
export function ecrireCsv(colonnes, lignes) {
  return [colonnes.join(','), ...lignes.map(l => colonnes.map(c => champ(l[c])).join(','))].join('\n') + '\n';
}
export function lireCsv(texte) {
  const lignes = [];
  let ligne = [], val = '', guill = false;
  const t = String(texte || '').replace(/^﻿/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (guill) {
      if (c === '"' && t[i + 1] === '"') { val += '"'; i++; } else if (c === '"') guill = false; else val += c;
    } else if (c === '"') guill = true;
    else if (c === ',') { ligne.push(val); val = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      ligne.push(val); val = '';
      if (ligne.some(x => x !== '')) lignes.push(ligne);
      ligne = [];
    } else val += c;
  }
  if (val !== '' || ligne.length) { ligne.push(val); if (ligne.some(x => x !== '')) lignes.push(ligne); }
  if (!lignes.length) return [];
  const entetes = lignes[0].map(x => x.trim());
  return lignes.slice(1).map(l => Object.fromEntries(entetes.map((e, i) => [e, (l[i] ?? '').trim()])));
}

// ── Noms ──
const sansAccents = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
// « ASC Le Géldar de Kourou » → « asc-le-geldar-de-kourou »
export const slug = t => sansAccents(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// Mots qui ne disent rien du club (« logo », « blason », sigles de forme juridique, petits mots)
export const MOTS_PARASITES = new Set(['logo', 'logos', 'blason', 'embleme', 'ecusson', 'officiel', 'fc', 'as', 'asc', 'a', 's', 'c',
  'f', 'us', 'sc', 'cs', 'club', 'de', 'du', 'des', 'la', 'le', 'les', 'l', 'd', 'et', 'png', 'jpg', 'jpeg', 'webp', 'svg', 'hd', 'final', 'v2']);
// Mots de sport : servent à choisir entre deux sections d'un même club, pas à reconnaître le club
export const MOTS_SPORT = {
  football: ['football', 'foot', 'fff'], futsal: ['futsal'], basketball: ['basketball', 'basket', 'bb', 'ffbb'],
  handball: ['handball', 'hand', 'hb', 'hbc'], volleyball: ['volleyball', 'volley', 'vb', 'vbc'],
};
const TOUS_MOTS_SPORT = new Set(Object.values(MOTS_SPORT).flat());

// Nom de club ou de fichier → liste de mots significatifs.
// Les sigles à points (« A.S.C. ») sont recollés avant d'être écartés ; « 88 » ou « 2 » sont gardés (Matoury 88, Matoury 2).
export function motsNom(texte) {
  const t = sansAccents(texte).toLowerCase()
    .replace(/\.(png|jpe?g|webp|svg|gif)$/i, '')
    .replace(/\b([a-z])\.(?=[a-z]\b\.?)/g, '$1') // a.s.c. → asc
    .replace(/[._\-'’()]+/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ');
  return t.split(/\s+/).filter(Boolean).filter(m => !MOTS_PARASITES.has(m));
}
export const cleNom = texte => motsNom(texte).filter(m => !TOUS_MOTS_SPORT.has(m)).join(' ');
export const sportsCites = texte => Object.entries(MOTS_SPORT).filter(([, ms]) => motsNom(texte).some(m => ms.includes(m))).map(([s]) => s);

// Ressemblance de deux listes de mots : part des mots communs (0 à 1)
function ressemblance(a, b) {
  if (!a.length || !b.length) return 0;
  const A = new Set(a), B = new Set(b);
  const communs = [...A].filter(m => B.has(m)).length;
  return communs / Math.max(A.size, B.size);
}

// Rapprochement d'un fichier déposé en vrac avec les équipes attendues.
// equipes : [{ id, nom, nomCourt, sport, alias: [] }]
// Résultat : { etat: 'certain' | 'douteux' | 'ambigu' | 'aucun', equipes: [ids], candidats: [{ id, score }] }
// - certain : le nom du fichier est exactement l'identifiant, ou le nom (court, complet, alias) d'un seul club
//   dans un seul sport (les équipes masculine et féminine de ce club reçoivent le même logo) ;
// - ambigu : plusieurs clubs ou plusieurs sports portent exactement ce nom (le mot de sport du fichier peut trancher) ;
// - douteux : ressemblance partielle seulement (jamais appliqué, à vérifier par l'association).
export const SEUIL_DOUTEUX = 0.5;
export function rapprocher(fichier, equipes) {
  const base = String(fichier || '').split('/').pop().replace(/\.(png|jpe?g|webp|svg|gif)$/i, '');
  const parId = equipes.find(e => e.id === slug(base));
  if (parId) return { etat: 'certain', equipes: [parId.id], candidats: [{ id: parId.id, score: 1 }] };
  const cle = cleNom(base);
  const sports = sportsCites(base);
  if (!cle) return { etat: 'aucun', equipes: [], candidats: [] };
  const mots = cle.split(' ');
  const candidats = [];
  for (const e of equipes) {
    const noms = [e.nom, e.nomCourt, ...(e.alias || [])].filter(Boolean);
    let score = 0, exact = false;
    for (const n of noms) {
      const c = cleNom(n);
      if (!c) continue;
      if (c === cle) exact = true;
      score = Math.max(score, ressemblance(mots, c.split(' ')));
    }
    if (exact) score = 1;
    if (score >= SEUIL_DOUTEUX) candidats.push({ id: e.id, sport: e.sport, cle: cleNom(e.nom), score: Math.round(score * 100) / 100, exact });
  }
  candidats.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  let exacts = candidats.filter(c => c.exact);
  if (sports.length) {
    const memeSport = exacts.filter(c => sports.includes(c.sport));
    if (memeSport.length) exacts = memeSport;
  }
  const resume = candidats.map(({ id, score }) => ({ id, score }));
  if (exacts.length) {
    const clubs = new Set(exacts.map(c => `${c.sport}|${c.cle}`));
    if (clubs.size === 1) return { etat: 'certain', equipes: exacts.map(c => c.id), candidats: resume };
    return { etat: 'ambigu', equipes: [], candidats: resume };
  }
  if (candidats.length) return { etat: 'douteux', equipes: [], candidats: resume };
  return { etat: 'aucun', equipes: [], candidats: [] };
}

// ── Vrai type d'un fichier, d'après ses premiers octets (jamais d'après l'extension) ──
export function typeReel(buf) {
  const b = Buffer.from(buf || []);
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.length >= 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  const debut = b.subarray(0, 1024).toString('utf8').replace(/^﻿/, '').trimStart();
  if (/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(debut)) return 'svg';
  return null;
}
export const POIDS_MAX_ORIGINAL = 2 * 1024 * 1024; // 2 Mo
export const LARGEUR_MIN = 128;

// ── Nettoyage d'un SVG : renvoie le SVG sans danger, ou null s'il est refusé ──
// Refusé : script, gestionnaire d'événement (onload…), javascript:, foreignObject, entités (DOCTYPE),
// image ou lien externe, feuille de style qui charge un fichier, animation qui change un lien.
// Retiré : commentaires, métadonnées, instructions <?…?>.
export function nettoyerSvg(texte) {
  let s = String(texte || '').replace(/^﻿/, '');
  if (!/<svg[\s>]/i.test(s)) return null;
  if (/<!DOCTYPE|<!ENTITY/i.test(s)) return null;
  if (/<script|<foreignObject|<iframe|<embed|<object|<handler|<listener/i.test(s)) return null;
  if (/\son[a-z]+\s*=/i.test(s)) return null;
  if (/javascript:|vbscript:|data:text\/html/i.test(s)) return null;
  if (/@import|url\(\s*['"]?\s*(https?:|\/\/)/i.test(s)) return null;
  if (/<(set|animate)\b[^>]*attributeName\s*=\s*["']?(xlink:)?href/i.test(s)) return null;
  // Liens et images : seulement internes (#id) ou images intégrées (data:image/png|jpeg|webp)
  for (const [, valeur] of s.matchAll(/(?:xlink:)?href\s*=\s*["']([^"']*)["']/gi)) {
    if (!(valeur.startsWith('#') || /^data:image\/(png|jpe?g|webp);base64,/i.test(valeur))) return null;
  }
  if (/<a[\s>]/i.test(s)) return null;
  s = s.replace(/<\?(?!xml)[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<metadata[\s\S]*?<\/metadata>/gi, '');
  return s.trim() + '\n';
}

// ── Refus (planche de contrôle) ──
// refus.csv : equipe,refus  (equipe = identifiant ; refus = « refus », « oui » ou « x »)
export function lireRefus(texte) {
  return new Set(lireCsv(texte).filter(l => /^(refus|oui|x|1)$/i.test(l.refus || '')).map(l => l.equipe).filter(Boolean));
}

// Initiales d'une équipe (même règle que la pastille de l'application, js/composants.js)
export function initiales(nom) {
  const mots = sansAccents(nom).toUpperCase()
    .replace(/\b(FC|F\.C\.|AS|A\.S\.|ASC|A\.S\.C\.|US|U\.S\.|SC|CS|AC|ES|JS|CLUB|DE|DU|DES|LA|LE|LES)\b/g, ' ')
    .replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  if (!mots.length) return String(nom || '?').trim().slice(0, 2).toUpperCase() || '?';
  if (mots.length === 1) return mots[0].slice(0, 2);
  return mots[0][0] + mots[1][0];
}

// Équipes de démonstration (dossier donnees/) : jamais dans la liste des logos attendus
export const estEquipeDemo = e => /\(exemple\)|^Équipe [A-Z]$|^Éq\. [A-Z]$/i.test(e.nom || '') || /^(fb|bb|hb|vb|fs)-[a-z]$/.test(e.id || '');
