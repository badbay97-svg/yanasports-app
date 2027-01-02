// Chargement des onglets de la feuille, mémoire hors ligne, et mise en forme des données.

import { csvEnObjets, entetesCSV } from './csv.js';
import { lireDateUTC, lireDateGuyane, lireJourCle } from './temps.js';
import { POINTS_PAR_DEFAUT } from './classement.js';
import { idPhoto, estAdresseWeb } from './photos.js';
import { lecteurDeNoms, reunirClubs } from './clubs.js';

export const ONGLETS = ['Sports', 'Competitions', 'Equipes', 'Alias', 'Lieux', 'Matchs',
  'Classements', 'Actus', 'Sportifs', 'Rencontres', 'Sources', 'Evenements'];

// Sports utilisés si l'onglet Sports est absent ou vide
export const SPORTS_PAR_DEFAUT = [
  { id: 'football', nom: 'Football', emoji: '⚽', type: 'equipe', ordre: 1 },
  { id: 'basketball', nom: 'Basketball', emoji: '🏀', type: 'equipe', ordre: 2 },
  { id: 'handball', nom: 'Handball', emoji: '🤾', type: 'equipe', ordre: 3 },
  { id: 'volleyball', nom: 'Volley-ball', emoji: '🏐', type: 'equipe', ordre: 4 },
  { id: 'futsal', nom: 'Futsal', emoji: '🥅', type: 'equipe', ordre: 5 },
  { id: 'athletisme', nom: 'Athlétisme', emoji: '🏃', type: 'individuel', ordre: 6 },
];

// Autres noms de colonnes acceptés (ceux de la feuille de l'association → noms internes)
const AUTRES_NOMS = {
  Competitions: { sport: 'sport_id' },
  Equipes: { id_equipe: 'id', nom_officiel: 'nom', sport: 'sport_id', ville: 'commune', id_lieu: 'lieu_id', logo_url: 'logo' },
  Alias: { id_equipe: 'equipe_id', source: 'commentaire' },
  Lieux: { id_lieu: 'id', ville: 'commune' },
  Matchs: { tour_journee: 'journee', id_lieu: 'lieu_id', competition: 'competition_nom' },
  Classements: { competition: 'competition_nom' },
  Actus: { date_publication: 'date_utc', source: 'media', sport: 'sport_id' },
  Sportifs: { id_sportif: 'id', sport: 'sport_id', club_actuel: 'club', competition: 'championnat', derniere_maj: 'maj_utc',
    prochain_heure: 'prochain_heure_guyane', adversaire: 'prochain_adversaire', lien_du_direct: 'lien_direct' },
  Rencontres: { sport: 'sport_id' },
};

// Colonnes indispensables pour reconnaître un onglet (une au moins par groupe).
// Sert à repérer un onglet absent : Google renvoie alors le premier onglet à sa place.
const SIGNATURES = {
  Sports: [['id'], ['nom']],
  Competitions: [['nom'], ['sport_id', 'sport']],
  Equipes: [['id', 'id_equipe'], ['nom', 'nom_officiel']],
  Alias: [['alias']],
  Lieux: [['id', 'id_lieu'], ['nom']],
  Matchs: [['domicile'], ['exterieur']],
  Classements: [['rang'], ['points']],
  Actus: [['titre'], ['url']],
  Sportifs: [['nom'], ['pays', 'club', 'club_actuel']],
  Rencontres: [['nom'], ['date_utc', 'date']],
  Evenements: [['titre'], ['a_la_une', 'date_debut', 'date_texte']],
  Sources: [['id'], ['nom']],
};
export function ongletReconnu(onglet, texte) {
  const cols = entetesCSV(texte);
  return (SIGNATURES[onglet] || []).every(groupe => groupe.some(c => cols.includes(c)));
}

// ── Statuts de match ────────────────────────────────────────
export const STATUTS = {
  a_venir:    { texte: 'À venir',    style: 'neutre' },
  en_cours:   { texte: 'En cours',   style: 'direct' },
  termine:    { texte: 'Terminé',    style: 'fini' },
  reporte:    { texte: 'Reporté',    style: 'alerte' },
  annule:     { texte: 'Annulé',     style: 'alerte' },
  non_joue:   { texte: 'Non joué',   style: 'alerte' },
  forfait:    { texte: 'Forfait',    style: 'info' },
  remis:      { texte: 'Remis',      style: 'alerte' },
  a_rejouer:  { texte: 'À rejouer',  style: 'alerte' },
  interrompu: { texte: 'Interrompu', style: 'alerte' },
};

// Écrit un nom sans accents, majuscules ni ponctuation, pour comparer deux écritures.
// « A.S.L Sport » et « ASL SPORT » → « asl sport » ; « Éq. B » → « eq b ».
export function normaliser(texte) {
  const mots = String(texte || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  // Les lettres isolées qui se suivent (sigles « a s c ») sont recollées : « asc ».
  const sortie = [];
  for (const m of mots) {
    const precedent = sortie[sortie.length - 1];
    if (/^[a-z]$/.test(m) && precedent && precedent.colle) { precedent.texte += m; continue; }
    sortie.push({ texte: m, colle: /^[a-z]$/.test(m) });
  }
  return sortie.map(s => s.texte).join(' ');
}
const cleSimple = t => normaliser(t).replace(/ /g, '_');

export function lireStatut(texte) {
  const n = cleSimple(texte);
  if (!n) return 'a_venir';
  const variantes = { avenir: 'a_venir', prevu: 'a_venir', live: 'en_cours', fini: 'termine', arrete: 'interrompu' };
  const s = variantes[n] || n;
  return s in STATUTS ? s : null;
}

// Statut écrit avec des précisions : « terminé (TAB 4 - 5) », « forfait [dom:FORFAIT GÉNÉRAL] »,
// « terminé [ext:PÉNALITÉ] », « forfait [ext:PE] »…
// Écritures courtes acceptées dans la colonne sport
const SYNONYMES_SPORTS = { foot: 'football', basket: 'basketball', bb: 'basketball', hand: 'handball', hb: 'handball',
  volley: 'volleyball', vb: 'volleyball', athle: 'athletisme', athletisme: 'athletisme' };

export function analyserStatut(texte) {
  let principal = String(texte || '');
  let tab = null, motif = null;
  const mTab = /\(\s*t\.?a\.?b\.?\s*(\d+)\s*[-–:\/]\s*(\d+)\s*\)/i.exec(principal);
  if (mTab) { tab = [Number(mTab[1]), Number(mTab[2])]; principal = principal.replace(mTab[0], ' '); }
  const mMotif = /\[\s*([^:\]]+?)\s*:\s*([^\]]*)\]/.exec(principal);
  if (mMotif) {
    const c = cleSimple(mMotif[1]);
    const cote = ['dom', 'domicile', 'd', 'recevant'].includes(c) ? 'dom'
      : ['ext', 'exterieur', 'e', 'visiteur'].includes(c) ? 'ext' : c === 'les_deux' ? 'les_deux' : null;
    const n = cleSimple(mMotif[2]);
    const type = n.startsWith('forfait_general') ? 'forfait_general'
      : (n.startsWith('forfait') || n === 'fo' || n === 'ff') ? 'forfait'
      : (n.startsWith('penalite') || n === 'pe' || n === 'pen') ? 'penalite'
      : (n.startsWith('arrete') || n.startsWith('interrompu')) ? 'arrete'
      : n.startsWith('reporte') ? 'reporte' : 'autre';
    motif = { cote, type, texte: mMotif[2].trim() };
    principal = principal.replace(mMotif[0], ' ');
  }
  // Note entre crochets, sans côté : « à venir [score à vérifier] »
  const mNote = !motif && /\[\s*([^\]:]+?)\s*\]/.exec(principal);
  if (mNote) {
    motif = { cote: null, type: /verif/.test(cleSimple(mNote[1])) ? 'a_verifier' : 'note', texte: mNote[1].trim() };
    principal = principal.replace(mNote[0], ' ');
  }
  // Écriture simple, sans crochets : « forfait domicile », « forfait général extérieur », « double forfait »
  if (!motif) {
    const n = cleSimple(principal);
    const mSimple = /^forfait(_general)?_(domicile|dom|recevant|exterieur|ext|visiteur|les_deux)$/.exec(n);
    if (mSimple) {
      const cote = ['domicile', 'dom', 'recevant'].includes(mSimple[2]) ? 'dom' : mSimple[2] === 'les_deux' ? 'les_deux' : 'ext';
      motif = { cote, type: mSimple[1] ? 'forfait_general' : 'forfait', texte: mSimple[1] ? 'FORFAIT GÉNÉRAL' : 'FORFAIT' };
      principal = 'forfait';
    } else if (n === 'double_forfait' || n === 'forfait_double') {
      motif = { cote: 'les_deux', type: 'forfait', texte: 'FORFAIT' };
      principal = 'forfait';
    }
  }
  return { statut: lireStatut(principal.trim()), tab, motif };
}

// Catégorie d'une compétition ou d'une équipe : 'feminin', 'masculin' ou '' (non précisée)
export function lireCategorie(texte) {
  const n = normaliser(texte);
  if (/femin|dame|fille|^f$/.test(n)) return 'feminin';
  if (/mascul|homme|garcon|^m$/.test(n)) return 'masculin';
  return '';
}

const nombre = v => (v === undefined || String(v).trim() === '') ? null : Number(String(v).replace(',', '.'));
const oui = v => ['oui', 'o', 'x', '1', 'vrai', 'true', 'yes'].includes(normaliser(v));

// Date « souple » : 2026-12-08T22:00:00Z, 2026-12-08, ou 08/12/2026
function lireDateSouple(texte) {
  const d = lireDateUTC(texte);
  if (d) return d;
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(String(texte || '').trim());
  return m ? lireDateUTC(`${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`) : null;
}
// Date sans heure (« 2026-12-15 ») : midi en Guyane, marquée « jour seul » pour l'affichage.
function lireJour(texte) {
  const t = String(texte || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return lireDateSouple(t);
  const d = lireDateGuyane(`${t}T12:00`);
  if (d) d.jourSeul = true;
  return d;
}
// Date + heure de Guyane (colonnes « date » et « heure_guyane ») → instant UTC
function lireDateEtHeureGuyane(date, heure) {
  let jour = String(date || '').trim();
  const fr = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(jour);
  if (fr) jour = `${fr[3]}-${fr[2].padStart(2, '0')}-${fr[1].padStart(2, '0')}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(jour)) return { date: null, heureInconnue: true };
  const h = /^(\d{1,2})\s*[:hH]\s*(\d{2})?/.exec(String(heure || '').trim());
  const hhmm = h ? `${h[1].padStart(2, '0')}:${h[2] || '00'}` : '12:00';
  return { date: lireDateGuyane(`${jour}T${hhmm}`), heureInconnue: !h };
}

// ── Téléchargement ──────────────────────────────────────────
// Mode démonstration (données fictives du dossier donnees/) : adresse ?demo
export const modeDemo = () => typeof location !== 'undefined' && new URLSearchParams(location.search).has('demo');

// Adresse de lecture « de secours » : la feuille entière, partagée par lien (onglet par onglet).
const adresseFeuille = (id, nom) =>
  `https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(nom)}`;

// Lit les fichiers de réglages config/sources.json et config/regles-classement.json.
export async function chargerReglages() {
  const lire = async f => { const r = await fetch(f, { cache: 'no-store' }); if (!r.ok) throw new Error(`${f} : erreur ${r.status}`); return r.json(); };
  // Fichiers facultatifs : l'application fonctionne sans eux
  const facultatif = f => lire(f).catch(() => ({}));
  // Photos : catalogue écrit par outils/preparer-photos.mjs (en démonstration : photos fictives de donnees/)
  // Choix des photos par emplacement : config/photos-choix.json (voir docs/PHOTOS-PLACEMENTS.md)
  // Cadrage réglé à la main : config/photos-cadrage.json (voir docs/CADRAGE-PHOTOS.md)
  // Actus publiées sans la feuille : config/actus.json (pas en démonstration)
  // Stades et salles (adresse, position) : config/lieux.json ; le lieu de chaque match est dans la feuille (pas en démonstration)
  // Noms des équipes et clubs : config/clubs.json (pas en démonstration ; voir docs/GUIDE-FEUILLE.md)
  // Contact (config/contact.json) : adresse de la phrase sur les logos (page Plus), cachée tant qu'elle est vide
  // Logos des clubs : logos/logos.json (identifiant de l'équipe → fichier), écrit par outils/preparer-logos.mjs
  const [sources, regles, attendus, evenements, zones, photos, photosChoix, photosCadrage, contact, clubs, actus, lieux, corrections, logos] = await Promise.all([lire('config/sources.json'), lire('config/regles-classement.json'),
    facultatif('config/calendriers-attendus.json'), facultatif('config/evenements.json'), facultatif('config/zones-classement.json'),
    facultatif(modeDemo() ? 'photos/demo/catalogue.json' : 'photos/catalogue.json'), facultatif('config/photos-choix.json'), facultatif('config/photos-cadrage.json'), facultatif('config/contact.json'),
    modeDemo() ? null : facultatif('config/clubs.json'),
    modeDemo() ? {} : facultatif('config/actus.json'),
    modeDemo() ? {} : facultatif('config/lieux.json'),
    modeDemo() ? {} : facultatif('config/corrections.json'),
    modeDemo() ? {} : facultatif('logos/logos.json')]);
  return { sources, regles, attendus, evenements, zones, photos, photosChoix, photosCadrage, contact, clubs, actus, lieux, corrections, logos };
}

// Lit un onglet.
// 1. Adresse publiée en CSV (config/sources.json), si elle existe.
// 2. Lecture de secours par la feuille partagée (config/sources.json › secours), y compris pour un
//    onglet SANS adresse publiée. Pour un onglet sans adresse, on lit d'abord sa seule ligne d'en-tête
//    (quelques octets) : si Google renvoie un autre onglet, l'onglet n'existe pas et on s'arrête là,
//    sans télécharger tout le premier onglet.
// Un onglet sans adresse publiée qui ne peut pas être lu est « absent » : l'application fonctionne sans lui.
// Un onglet AVEC adresse publiée qui ne répond pas (ni par la lecture de secours) arrête la mise à jour.
export async function lireOnglet(onglet, sources, lire = (url) => fetch(url, { cache: 'no-store' })) {
  if (modeDemo()) {
    const r = await lire(`donnees/${onglet}.csv`);
    if (r.status === 404) return { texte: '', absent: true, raison: 'absent' };
    if (!r.ok) throw new Error(`${onglet} : erreur ${r.status}`);
    return { texte: await r.text(), methode: 'demo' };
  }
  const publie = sources && sources.onglets && sources.onglets[onglet];
  const secours = sources && sources.secours;
  const nomSecours = secours && secours.feuille_id ? ((secours.noms_onglets && secours.noms_onglets[onglet]) || onglet) : null;
  const telecharger = async (url) => {
    const r = await lire(url);
    if (!r.ok) throw new Error(`erreur ${r.status}`);
    if ((r.headers.get('content-type') || '').includes('html')) throw new Error('la feuille n’est plus publiée ou partagée');
    const texte = await r.text();
    if (!ongletReconnu(onglet, texte)) { const e = new Error('colonnes non reconnues'); e.introuvable = true; throw e; }
    return texte;
  };
  if (!publie) {
    if (!nomSecours) return { texte: '', absent: true, raison: 'sans_adresse' };
    const base = adresseFeuille(secours.feuille_id, nomSecours);
    try {
      await telecharger(`${base}&tq=${encodeURIComponent('limit 0')}`); // en-tête seul
      return { texte: await telecharger(base), methode: 'secours' };
    } catch (err) {
      return { texte: '', absent: true, raison: err.introuvable ? 'introuvable' : err.message };
    }
  }
  let erreur;
  for (const url of [publie, nomSecours && adresseFeuille(secours.feuille_id, nomSecours)].filter(Boolean)) {
    try { return { texte: await telecharger(url), methode: url === publie ? 'publie' : 'secours' }; }
    catch (err) { erreur = err; }
  }
  throw new Error(`${onglet} : ${erreur.message}`);
}

// Télécharge les réglages et tous les onglets. Lève une erreur si la connexion échoue.
export async function telechargerTout() {
  const config = await chargerReglages();
  const textes = {}, manquants = [], methodes = {}, raisons = {};
  await Promise.all(ONGLETS.map(async onglet => {
    const { texte, absent, methode, raison } = await lireOnglet(onglet, config.sources);
    textes[onglet] = texte;
    if (absent) { manquants.push(onglet); raisons[onglet] = raison; } else methodes[onglet] = methode;
  }));
  manquants.sort((a, b) => ONGLETS.indexOf(a) - ONGLETS.indexOf(b));
  return { textes, manquants, methodes, raisons, config, date: new Date().toISOString() };
}

// Mémoire sur l'appareil (pour le hors-ligne). Une mémoire séparée pour la démonstration.
const cleMemoire = () => `yanasports-donnees-v3${modeDemo() ? '-demo' : ''}`;
export function lireMemoire() {
  try { return JSON.parse(localStorage.getItem(cleMemoire())); } catch { return null; }
}
export function ecrireMemoire(paquet) {
  try { localStorage.setItem(cleMemoire(), JSON.stringify(paquet)); } catch { /* mémoire pleine : tant pis */ }
}

// ── Construction du modèle ──────────────────────────────────
// À partir des textes CSV, construit des objets reliés entre eux
// et la liste des alertes (équipe inconnue, date illisible, etc.).
// options = { regles: contenu de config/regles-classement.json, sources: contenu de config/sources.json,
//   clubs: contenu de config/clubs.json (noms affichés et clubs), actus: contenu de config/actus.json,
//   lieux: contenu de config/lieux.json (adresse et position des stades et salles),
//   corrections: contenu de config/corrections.json (matchs reportés sans date, décidés par l'association) }
export function construireModele(textes, options = {}) {
  const t = {};
  const actusFichier = (options.actus && options.actus.actus) || [];
  for (const o of ONGLETS) {
    t[o] = csvEnObjets(textes[o] || '');
    // Actus du fichier : ajoutées à celles de la feuille, sauf si le même lien y est déjà
    if (o === 'Actus') t[o].push(...actusFichier.filter(a => !t[o].some(b => b.url === a.url)).map(a => ({ ...a })));
    const autres = AUTRES_NOMS[o] || {};
    for (const ligne of t[o]) for (const [ancien, nouveau] of Object.entries(autres)) {
      if (ancien in ligne && !(nouveau in ligne)) ligne[nouveau] = ligne[ancien];
    }
  }

  // Compétitions masquées (config/sources.json) : leurs lignes sont ignorées, la feuille n'est pas modifiée.
  const masquees = new Map(((options.sources && options.sources.competitions_masquees) || [])
    .filter(Boolean).map(nom => [normaliser(nom), { nom, lignes: 0 }]));
  if (masquees.size) {
    const estMasquee = ligne => {
      const x = masquees.get(normaliser(ligne.competition_nom || ligne.competition_id || ligne.nom || ''));
      if (x) x.lignes++;
      return !!x;
    };
    for (const o of ['Matchs', 'Classements', 'Rencontres']) t[o] = t[o].filter(l => !estMasquee(l));
    t.Competitions = t.Competitions.filter(c => !masquees.has(normaliser(c.nom || '')) && !masquees.has(normaliser(c.id || '')));
  }

  // Équipes retirées (forfait général) : matchs ignorés dans la compétition citée.
  const retirees = ((options.sources && options.sources.equipes_retirees) || []).map(r => ({ ...r, lignes: 0 }));
  if (retirees.length) {
    const estRetiree = (ligne, noms) => {
      const comp = normaliser(ligne.competition_nom || ligne.competition_id || '');
      const r = retirees.find(x => normaliser(x.competition) === comp && noms.some(n => normaliser(n) === normaliser(x.equipe)));
      if (r && noms.length === 2) r.lignes++;
      return !!r;
    };
    t.Matchs = t.Matchs.filter(l => !estRetiree(l, [l.domicile, l.exterieur]));
    t.Classements = t.Classements.filter(l => !estRetiree(l, [l.equipe]));
  }

  // Statuts et scores fournis par l'association (config/corrections.json) : seulement pour un match sans score, encore « à venir »
  // ou « forfait » sans équipe précisée.
  // Un score, un statut ou une nouvelle date saisis dans la feuille l'emportent toujours.
  // « ajouts » : matchs que la feuille n'a pas encore, mêmes colonnes qu'elle
  const cleMatch = l => [l.competition_nom || l.competition_id || l.competition, l.domicile, l.exterieur].map(normaliser).concat(String(l.date || '').trim()).join('|');
  const dejaLa = new Set(t.Matchs.flatMap(l => [cleMatch(l), cleMatch({ ...l, date: '' })]));
  for (const a of (options.corrections && options.corrections.ajouts) || []) {
    if (dejaLa.has(cleMatch(a))) continue;
    t.Matchs.push(Object.fromEntries(Object.entries({ ...a, competition_nom: a.competition, journee: a.tour_journee }).map(([k, v]) => [k, String(v ?? '')])));
  }
  const corrections = ((options.corrections && options.corrections.matchs) || []).map(c => ({ ...c, ligne: null }));
  if (corrections.length) {
    const cle = (comp, date, dom, ext) => [comp, dom, ext].map(normaliser).concat(String(date || '').trim()).join('|');
    const parCle = new Map(corrections.map(c => [cle(c.competition, c.date, c.domicile, c.exterieur), c]));
    for (const l of t.Matchs) {
      const c = parCle.get(cle(l.competition_nom || l.competition_id, l.date, l.domicile, l.exterieur));
      // Un match « reporté » ou « non joué » dans la feuille : corrigé seulement par un score ou une nouvelle date
      const suite = c && (c.nouvelle_date || Number.isInteger(c.score_dom));
      const ouvert = ['a_venir', 'forfait', ...(suite ? ['reporte', 'remis', 'non_joue', 'arrete'] : [])];
      if (!c || !ouvert.includes(cleSimple((l.statut || '').replace(/\[.*/, ''))) || l.score_dom || l.score_ext) continue;
      l.statut = c.statut; c.ligne = l._ligne;
      if (c.nouvelle_date) { l.date_prevue = l.date; l.date = c.nouvelle_date; }
      if (c.nouvelle_heure) l.heure_guyane = c.nouvelle_heure;
      if (c.nouveau_lieu) l.lieu = c.nouveau_lieu;
      if (Number.isInteger(c.score_dom) && Number.isInteger(c.score_ext)) { l.score_dom = String(c.score_dom); l.score_ext = String(c.score_ext); }
    }
  }

  const alertes = [];
  const alerter = (onglet, ligne, message, equipeInconnue = null) => alertes.push({ onglet, ligne, message, equipeInconnue });
  const parId = (liste) => new Map(liste.filter(x => x.id).map(x => [x.id, x]));

  // Colonne « photo » : le nom d'une photo préparée par outils/preparer-photos.mjs (ex. gold-cup-2025).
  // Une adresse web est refusée (aucune photo prise sur Internet) ; un nom inconnu du catalogue est signalé.
  const catalogue = options.photos && options.photos.photos ? options.photos : null;
  const lirePhoto = (ligne, onglet, quoi) => {
    const v = String(ligne.photo || '').trim();
    if (!v) return '';
    if (estAdresseWeb(v)) {
      alerter(onglet, ligne._ligne, `Photo de « ${quoi} » : une adresse web n’est pas utilisée. Déposez la photo dans photos/originaux/, lancez outils/preparer-photos.mjs, puis écrivez son nom (voir photos/LISEZMOI.md).`);
      return '';
    }
    if (catalogue && !catalogue.photos[idPhoto(v)]) {
      alerter(onglet, ligne._ligne, `Photo « ${v} » introuvable pour « ${quoi} » : vérifiez le nom dans donnees-a-coller/photos.csv, ou préparez-la avec outils/preparer-photos.mjs.`);
    }
    return v;
  };

  // Sources et lieux
  const sources = parId(t.Sources.map(s => ({ id: s.id, nom: s.nom || s.id, nomCourt: (s.nom_court || '').trim(), type: s.type, url: s.url })));
  const lieux = parId(t.Lieux.map(l => ({
    id: l.id, nom: l.nom, commune: l.commune, adresse: l.adresse,
    lat: nombre(l.latitude), lon: nombre(l.longitude),
  })));
  // Lieux de config/lieux.json : ils complètent l'onglet Lieux, sans jamais le remplacer
  const lieuxFichier = (options.lieux && options.lieux.lieux) || {};
  for (const [id, l] of Object.entries(lieuxFichier)) {
    if (!lieux.has(id)) lieux.set(id, { id, nom: l.nom, commune: l.commune, adresse: l.adresse, lat: nombre(l.latitude), lon: nombre(l.longitude) });
  }
  // Colonne « lieu » de Matchs : le nom du lieu, en toutes lettres. S'il est connu, la fiche ajoute adresse et carte ;
  // sinon le nom est affiché tel quel.
  const lieuxParNom = new Map([...lieux.values()].map(l => [normaliser(l.nom), l]));
  for (const [id, l] of Object.entries(lieuxFichier)) for (const n of l.autres_noms || []) {
    if (!lieuxParNom.has(normaliser(n))) lieuxParNom.set(normaliser(n), lieux.get(id));
  }
  const lieuEcrit = texte => { const v = (texte || '').trim(); return v ? (lieux.get(v) || lieuxParNom.get(normaliser(v)) || { id: '', nom: v, lat: null, lon: null }) : null; };

  // Sports (liste par défaut si l'onglet est vide)
  const lignesSports = t.Sports.filter(s => s.id).length ? t.Sports : SPORTS_PAR_DEFAUT;
  const sportsListe = lignesSports.filter(s => s.id && !(s.actif && !oui(s.actif)))
    .map(s => ({ id: s.id, nom: s.nom || s.id, emoji: s.emoji || '🏅', type: s.type || 'equipe', ordre: nombre(s.ordre) ?? 99 }))
    .sort((a, b) => a.ordre - b.ordre);
  const sports = parId(sportsListe);
  // « Football », « football », « Volley-ball » → identifiant du sport
  const sportDe = texte => {
    let n = normaliser(texte).replace(/ /g, '');
    n = SYNONYMES_SPORTS[n] || n;
    const s = sportsListe.find(x => normaliser(x.id).replace(/ /g, '') === n || normaliser(x.nom).replace(/ /g, '') === n);
    return s ? s.id : n;
  };

  // Compétitions et leurs règles de points.
  // Ordre de priorité : colonnes de l'onglet Competitions, puis config/regles-classement.json
  // (compétition, puis sport), puis valeurs par défaut du sport.
  const reglesJson = options.regles || {};
  const regleDe = (c, sportId) => {
    const defaut = POINTS_PAR_DEFAUT[sportId] || POINTS_PAR_DEFAUT.football;
    const cfg = { ...((reglesJson.sports || {})[sportId] || {}), ...((reglesJson.competitions || {})[c.nom] || {}) };
    const p = (col, cle, def) => nombre(c[col]) ?? (Number.isFinite(cfg[cle]) ? cfg[cle] : def);
    const forfait = p('pts_forfait', 'forfait_points', defaut.forfait);
    const departage = c.departage ? c.departage.split(/[;>|]/) : (Array.isArray(cfg.departage) ? cfg.departage : []);
    return {
      bareme: (c.bareme || cfg.bareme || defaut.bareme || 'standard').toLowerCase(),
      victoire: p('pts_victoire', 'victoire', defaut.victoire), nul: p('pts_nul', 'nul', defaut.nul),
      defaite: p('pts_defaite', 'defaite', defaut.defaite), forfait,
      penalite: p('pts_penalite', 'penalite_points', forfait),
      victoireCourte: p('pts_victoire_courte', 'victoire_courte', defaut.victoireCourte ?? defaut.victoire),
      defaiteCourte: p('pts_defaite_courte', 'defaite_courte', defaut.defaiteCourte ?? defaut.defaite),
      departage: departage.map(cleSimple).filter(Boolean),
      // Faut-il compter les forfaits ? (sinon : « à rejouer », non comptés)
      forfaitCompte: (c.forfait_compte ?? '') !== '' ? oui(c.forfait_compte) : (cfg.forfait_compte !== undefined ? !!cfg.forfait_compte : true),
      aConfirmer: Array.isArray(cfg.a_confirmer) ? cfg.a_confirmer : [],
      note: typeof cfg.note === 'string' ? cfg.note : '', noteBas: cfg.note_bas || '',
      // Points retirés et résultats repris du classement officiel (noms écrits comme dans la feuille)
      pointsRetires: new Map(), retires: cfg.points_retires || {}, retenus: Array.isArray(cfg.resultats_retenus) ? cfg.resultats_retenus : [],
    };
  };
  const competitionsListe = t.Competitions.filter(c => c.id || c.nom).map(c => {
    const sportId = sportDe(c.sport_id);
    if (!sports.has(sportId)) alerter('Competitions', c._ligne, `Sport inconnu « ${c.sport_id} » pour la compétition ${c.id || c.nom}.`);
    return {
      id: c.id || cleSimple(`${sportId} ${c.nom}`), sportId, nom: c.nom || c.id, nomCourt: c.nom_court || c.nom || c.id,
      saison: c.saison, type: c.type || (/coupe/i.test(c.nom) ? 'coupe' : 'championnat'),
      categorie: lireCategorie(c.categorie) || lireCategorie(c.nom),
      debut: lireDateSouple(c.debut), fin: lireDateSouple(c.fin),
      ordre: nombre(c.ordre) ?? 99, source: sources.get(c.source_id) || null,
      regle: regleDe(c, sportId), photo: lirePhoto(c, 'Competitions', c.nom || c.id),
    };
  }).sort((a, b) => a.ordre - b.ordre);
  // Noms affichés (config/sources.json › noms_competitions) : titre (complet), libelle (cartes), court (listes à défiler),
  // detail (nom développé, là où la place le permet : fiche du match, sous le titre de la compétition).
  // c.nom reste le nom de la feuille : c'est lui que citent les réglages et l'audit.
  const nommer = c => {
    const noms = (options.sources && options.sources.noms_competitions) || {}, [titre = c.nom, courtEcrit, detail = ''] = noms[c.nom] || [];
    const court = courtEcrit || (noms[c.nom] ? titre.replace(/ masculine$/, ' M').replace(/ féminine$/, ' F') : c.nomCourt);
    // Ordre des menus : celui de noms_competitions (masculin puis féminin, niveau par niveau) ; le reste ensuite.
    if (noms[c.nom] && !(c.ordre < 99)) c.ordre = Object.keys(noms).indexOf(c.nom) / 100 + 98;
    c.categorie = c.categorie || lireCategorie(titre);
    return Object.assign(c, { titre, libelle: noms[c.nom] ? titre : c.nomCourt, court, detail });
  };
  competitionsListe.forEach(nommer);
  const competitions = parId(competitionsListe);
  const compParNom = new Map();
  for (const c of competitionsListe) for (const n of [c.nom, c.nomCourt]) compParNom.set(`${c.sportId}|${normaliser(n)}`, c);
  // Compétition nommée dans Matchs mais absente de l'onglet Competitions : créée avec le barème du sport
  let ordreAuto = 100;
  const competitionParNom = (nom, sportId) => {
    const cle = `${sportId}|${normaliser(nom)}`;
    if (compParNom.has(cle)) return compParNom.get(cle);
    const c = {
      id: cleSimple(`${sportId} ${nom}`), sportId, nom, nomCourt: nom, saison: '',
      type: /coupe/i.test(nom) ? 'coupe' : 'championnat', categorie: lireCategorie(nom),
      debut: null, fin: null, ordre: ordreAuto++, source: null, regle: regleDe({ nom }, sportId), automatique: true,
    };
    nommer(c); competitionsListe.push(c); competitions.set(c.id, c); compParNom.set(cle, c);
    return c;
  };
  const trouverCompetition = (ligne, onglet) => {
    if (ligne.competition_id && competitions.has(ligne.competition_id)) return competitions.get(ligne.competition_id);
    const nom = ligne.competition_nom || ligne.competition_id;
    if (!nom) return null;
    const sportId = ligne.sport ? sportDe(ligne.sport) : null;
    if (sportId) return competitionParNom(nom, sportId);
    const memeNom = competitionsListe.filter(c => normaliser(c.nom) === normaliser(nom) || normaliser(c.nomCourt) === normaliser(nom));
    if (memeNom.length === 1) return memeNom[0];
    alerter(onglet, ligne._ligne, `Compétition « ${nom} » introuvable : ajoutez une colonne sport ou la compétition dans Competitions.`);
    return null;
  };

  // Équipes et index des noms (par sport et catégorie) : nom, nom court, identifiant et alias.
  // Logo : colonne logo_url de l'onglet Equipes, sinon logos/logos.json (options.logos)
  const logosListe = (options.logos && typeof options.logos === 'object') ? options.logos : {};
  const logoListe = id => (Object.hasOwn(logosListe, id) && typeof logosListe[id] === 'string') ? logosListe[id] : '';
  const equipes = parId(t.Equipes.filter(e => e.id).map(e => ({
    id: e.id, sportId: sportDe(e.sport_id), nom: e.nom || e.id, nomCourt: e.nom_court || e.nom || e.id,
    categorie: lireCategorie(e.categorie), commune: e.commune, lieu: lieux.get(e.lieu_id) || null, ligne: e._ligne,
    logo: (e.logo || '').trim() || logoListe(e.id), couleur: (e.couleur || '').trim(), clubEcrit: (e.club || '').trim(),
    photo: lirePhoto(e, 'Equipes', e.nom || e.id), creditPhoto: (e.credit_photo || '').trim(),
  })));
  const index = new Map(); // « sport|catégorie|nom normalisé » → équipe
  const indexer = (eq, texte, onglet, ligne) => {
    if (!normaliser(texte)) return;
    const cle = `${eq.sportId}|${eq.categorie || '*'}|${normaliser(texte)}`;
    const deja = index.get(cle);
    if (deja && deja.id !== eq.id) alerter(onglet, ligne, `Le nom « ${texte} » désigne deux équipes : ${deja.id} et ${eq.id}.`);
    else index.set(cle, eq);
  };
  for (const eq of equipes.values()) for (const n of [eq.id, eq.nom, eq.nomCourt]) indexer(eq, n, 'Equipes', eq.ligne);
  for (const a of t.Alias) {
    const eq = equipes.get(a.equipe_id);
    if (!eq) { alerter('Alias', a._ligne, `L’alias « ${a.alias} » pointe vers une équipe inconnue (${a.equipe_id}).`); continue; }
    indexer(eq, a.alias, 'Alias', a._ligne);
  }
  const trouverEquipe = (texte, sportId, categorie = '') => {
    const n = normaliser(texte);
    return index.get(`${sportId}|${categorie || 'masculin'}|${n}`) || index.get(`${sportId}|*|${n}`) || null;
  };
  // Équipe absente de l'onglet Equipes : créée à partir de son nom, pour que l'application
  // fonctionne sans cet onglet. Si l'onglet Equipes est rempli, elle est aussi signalée.
  const equipesListees = equipes.size > 0;
  // Écriture de la fédération → nom affiché (« BR KOUROU 3 » → « BR KOUROU » au futsal féminin)
  const configClubs = options.clubs && options.clubs.noms ? options.clubs : null;
  const lireNom = lecteurDeNoms(configClubs, normaliser);
  const equipeOuNouvelle = (ecriture, comp, onglet, ligne) => {
    if (!normaliser(ecriture)) return null;
    const { nom: texte, aClasser } = lireNom(ecriture, comp.sportId, comp.categorie);
    if (aClasser) alerter(onglet, ligne, `Nom numéroté « ${ecriture} » (${comp.nom}) : pas encore classé dans config/clubs.json (réserve, ou numéro à retirer ?).`);
    const trouvee = trouverEquipe(texte, comp.sportId, comp.categorie) || trouverEquipe(ecriture, comp.sportId, comp.categorie);
    if (trouvee) return trouvee;
    const categorie = comp.categorie || 'masculin';
    // Onglet Equipes rempli : on ne crée rien en silence, on signale.
    if (equipesListees) {
      alerter(onglet, ligne, `Équipe inconnue « ${texte} » (${comp.nom}). Ajoutez-la dans Equipes ou Alias.`,
        { nom: texte.trim(), competition: comp.nom, categorie: comp.categorie, sportId: comp.sportId });
      return null;
    }
    // Onglet Equipes vide : l'équipe est créée à partir de son nom (page d'équipe quand même).
    const eq = { id: `${comp.sportId}-${categorie === 'feminin' ? 'f' : 'm'}-${cleSimple(texte).replace(/_/g, '-')}`,
      sportId: comp.sportId, nom: texte.trim(), nomCourt: texte.trim(), categorie, automatique: true };
    const logo = logoListe(eq.id); if (logo) eq.logo = logo;
    equipes.set(eq.id, eq);
    index.set(`${eq.sportId}|${categorie}|${normaliser(texte)}`, eq);
    return eq;
  };

  // Source affichée par défaut, selon le sport (config/sources.json)
  const sourcesSport = new Map(Object.entries((options.sources && options.sources.sources_par_sport) || {})
    .filter(([, x]) => x && x.nom)
    .map(([sp, x]) => [sp, { id: `sport-${sp}`, nom: x.nom, nomCourt: x.nom_court || '', url: x.url, maj: lireJour(x.maj) }]));

  // Matchs
  const matchs = [];
  for (const m of t.Matchs) {
    const comp = trouverCompetition(m, 'Matchs');
    if (!comp) { if (m.competition_id) alerter('Matchs', m._ligne, `Compétition inconnue « ${m.competition_id} ».`); continue; }
    const cote = (texte) => ({ texte: (texte && lireNom(texte, comp.sportId, comp.categorie).nom) || 'À définir', equipe: equipeOuNouvelle(texte, comp, 'Matchs', m._ligne) });
    // Statut, avec ses précisions éventuelles
    const { statut: statutLu, tab, motif } = analyserStatut(m.statut);
    if (!statutLu) alerter('Matchs', m._ligne, `Statut inconnu « ${m.statut} ».`);
    let statut = statutLu || 'a_venir';
    const scoreDom = nombre(m.score_dom), scoreExt = nombre(m.score_ext);
    let forfait = ['dom', 'ext', 'les_deux'].includes(cleSimple(m.forfait)) ? cleSimple(m.forfait) : null;
    let penalite = null;
    if (motif && motif.cote) {
      if (motif.type === 'forfait' || motif.type === 'forfait_general') { forfait = forfait || motif.cote; statut = 'forfait'; }
      else if (motif.type === 'penalite') { if (statut === 'forfait') forfait = forfait || motif.cote; else penalite = motif.cote; }
      else if (motif.type === 'arrete' && statut === 'termine') statut = 'interrompu';
    }
    if (statut === 'forfait' && !forfait && Number.isFinite(scoreDom) && Number.isFinite(scoreExt) && scoreDom !== scoreExt) {
      forfait = scoreDom < scoreExt ? 'dom' : 'ext'; // l'équipe qui a 0 est celle qui a déclaré forfait
    }
    if (statut === 'forfait' && !forfait) alerter('Matchs', m._ligne, `Forfait sans précision de l’équipe (${m.domicile} – ${m.exterieur}) : écrivez « forfait domicile » ou « forfait extérieur ».`);
    // Règle « forfaits non comptés » : le match est classé « à rejouer » en attendant vérification
    let forfaitSignale = null;
    if (statut === 'forfait' && !comp.regle.forfaitCompte) { forfaitSignale = forfait || 'inconnu'; forfait = null; statut = 'a_rejouer'; }

    // Date : colonne date_utc, ou colonnes date + heure_guyane
    let date = lireDateUTC(m.date_utc), heureInconnue = false;
    if (!date && m.date) ({ date, heureInconnue } = lireDateEtHeureGuyane(m.date, m.heure_guyane ?? m.heure));
    // Jour pas encore fixé : « date_texte » (affiché) et « date_approx » (premier jour possible, pour le tri)
    if (!date && !m.date_texte) alerter('Matchs', m._ligne, `Date illisible « ${m.date_utc || m.date || ''} » (${m.domicile} – ${m.exterieur}).`);

    // Sans colonne id, on fabrique un identifiant stable : compétition + date + équipes (écriture de la feuille :
    // les liens de matchs déjà partagés ne changent pas quand un nom affiché change)
    const memeNom = (a, b) => normaliser(a) === normaliser(b);
    const retenu = comp.regle.retenus.find(r => r.date === m.date && memeNom(r.domicile, m.domicile) && memeNom(r.exterieur, m.exterieur));
    const id = m.id || cleSimple(`${comp.id} ${m.date_utc || m.date_prevue || m.date} ${m.domicile} ${m.exterieur}`).replace(/_/g, '-');
    matchs.push({
      feuille: { competition: m.competition_nom || m.competition_id, date: m.date_prevue || m.date, domicile: m.domicile, exterieur: m.exterieur }, // écriture d'origine (outils/a-relever.mjs)
      id, competition: comp, sport: sports.get(comp.sportId) || null,
      journee: m.journee, date, heureInconnue, dateTexte: date ? '' : m.date_texte || '', tri: date || lireJour(m.date_approx),
      domicile: cote(m.domicile), exterieur: cote(m.exterieur),
      lieu: lieux.get(m.lieu_id) || lieuEcrit(m.lieu),
      scoreDom, scoreExt,
      tabDom: nombre(m.tab_dom) ?? (tab ? tab[0] : null), tabExt: nombre(m.tab_ext) ?? (tab ? tab[1] : null),
      detail: m.detail, statut, forfait, penalite, forfaitSignale,
      retenu: retenu && statut === 'termine' ? { dom: retenu.dom, ext: retenu.ext, butsDom: retenu.buts_dom, butsExt: retenu.buts_ext } : null,
      motif: motif && ['forfait_general', 'penalite', 'arrete', 'a_verifier'].includes(motif.type) ? motif : null,
      source: sources.get(m.source_id) || comp.source || sourcesSport.get(comp.sportId) || null,
      maj: lireDateSouple(m.maj_utc || m.maj)
        || (!m.source_id && !comp.source && sourcesSport.has(comp.sportId) ? sourcesSport.get(comp.sportId).maj : null),
      commentaire: m.commentaire, _ligne: m._ligne, _scores: [m.score_dom, m.score_ext],
    });
  }

  // Points retirés : du nom écrit dans la feuille à l'équipe
  for (const m of t.Matchs) {
    const comp = trouverCompetition(m, 'Matchs');
    if (!comp) continue;
    for (const nom of [m.domicile, m.exterieur]) for (const [n, pts] of Object.entries(comp.regle.retires)) {
      if (normaliser(n) !== normaliser(nom)) continue;
      const eq = equipeOuNouvelle(nom, comp, 'Matchs', m._ligne);
      if (eq) comp.regle.pointsRetires.set(eq.id, pts);
    }
  }

  // Classements officiels (s'il y en a)
  const officiels = new Map();
  for (const c of t.Classements) {
    const comp = trouverCompetition(c, 'Classements');
    if (!comp) continue;
    const equipe = equipeOuNouvelle(c.equipe, comp, 'Classements', c._ligne);
    if (!officiels.has(comp.id)) officiels.set(comp.id, []);
    officiels.get(comp.id).push({
      texte: c.equipe, equipe, rang: nombre(c.rang), points: nombre(c.points), joues: nombre(c.joues),
      gagnes: nombre(c.gagnes), nuls: nombre(c.nuls), perdus: nombre(c.perdus),
      pour: nombre(c.pour), contre: nombre(c.contre), difference: nombre(c.diff ?? c.difference),
      source: sources.get(c.source_id) || comp.source, maj: lireDateSouple(c.maj_utc),
    });
  }
  for (const l of officiels.values()) l.sort((a, b) => (a.rang ?? 99) - (b.rang ?? 99));

  // Sport d'une actu ou d'une fiche : un sport hors des 6 de l'application (rugby, judo…)
  // est gardé tel qu'il est écrit.
  const sportOuTexte = texte => sports.get(sportDe(texte))
    || (texte && texte.trim() ? { id: cleSimple(texte), nom: texte.trim()[0].toUpperCase() + texte.trim().slice(1), emoji: '🏅' } : null);

  // Actus. Si la colonne statut_moderation existe, seules les actus validées sont affichées.
  const VALIDEE = ['valide', 'validee', 'publie', 'publiee', 'ok', 'oui', 'approuve', 'approuvee', 'accepte', 'acceptee'];
  const actus = t.Actus.filter(a => a.titre && a.url)
    .filter(a => !('statut_moderation' in a) || VALIDEE.includes(cleSimple(a.statut_moderation)))
    .filter(a => {
      if (/^https?:\/\//i.test(a.url.trim())) return true;
      alerter('Actus', a._ligne, `Lien illisible pour « ${a.titre} » : il doit commencer par https://`);
      return false;
    })
    .map(a => ({
      // Jour seul (« 2026-12-19 », « 19/12/2026 ») : jour de Guyane, pas la veille au soir
      id: a.id, date: lireDateEtHeureGuyane(a.date_utc).date || lireDateSouple(a.date_utc), titre: a.titre, media: a.media, url: a.url,
      sport: sportOuTexte(a.sport_id), aLaUne: oui(a.a_la_une),
      photo: lirePhoto(a, 'Actus', a.titre), creditPhoto: (a.credit_photo || '').trim(),
    })).sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0));

  // Prochain match d'un sportif : colonnes prochain_date (+ prochain_heure_guyane), prochain_adversaire, lien_direct
  const prochainMatch = s => {
    if (!s.prochain_date) return null;
    const { date, heureInconnue } = lireDateEtHeureGuyane(s.prochain_date, s.prochain_heure_guyane);
    if (!date) { alerter('Sportifs', s._ligne, `Date du prochain match illisible « ${s.prochain_date} » (${s.nom}).`); return null; }
    return { date, heureInconnue, adversaire: s.prochain_adversaire || '', competition: s.prochain_competition || '', lien: s.lien_direct || '' };
  };

  // Sportifs (page Ailleurs). Toutes les fiches de l'onglet sont affichées,
  // sauf celles dont la colonne statut dit « masqué », « brouillon »… (au choix de l'association).
  const MASQUE = /brouillon|masque|cache|retire|archive|non publie/;
  const sportifs = t.Sportifs.filter(s => s.nom)
    .filter(s => !s.statut || !MASQUE.test(normaliser(s.statut)))
    .map(s => ({
      id: s.id || cleSimple(`${s.prenom || ''} ${s.nom}`), nom: s.prenom ? `${s.prenom} ${s.nom}` : s.nom, nomFamille: s.nom,
      sport: sportOuTexte(s.sport_id),
      poste: s.poste,
      club: s.club, championnat: s.championnat, pays: s.pays, ville: s.ville,
      origine: s.commune_origine, presentation: s.presentation, lien: s.lien,
      aLaUne: oui(s.a_la_une), source: sources.get(s.source_id) || null, maj: lireDateSouple(s.maj_utc),
      prochain: prochainMatch(s),
      photo: lirePhoto(s, 'Sportifs', s.prenom ? `${s.prenom} ${s.nom}` : s.nom), creditPhoto: (s.credit_photo || '').trim(),
      _ligne: s._ligne,
    }))
    .sort((a, b) => a.nomFamille.localeCompare(b.nomFamille, 'fr', { sensitivity: 'base' }) || a.nom.localeCompare(b.nom, 'fr'));
  const sportifsVus = new Set();
  for (const s of sportifs) {
    if (sportifsVus.has(s.id)) alerter('Sportifs', s._ligne, `Deux fiches ont le même identifiant « ${s.id} » : seule la première s’ouvre.`);
    sportifsVus.add(s.id);
  }

  // Rencontres (épreuves sans score d'équipe : meetings d'athlétisme…)
  const rencontres = t.Rencontres.filter(r => r.nom).map(r => ({
    id: r.id, nom: r.nom, sport: sports.get(sportDe(r.sport_id)) || null,
    competition: competitions.get(r.competition_id) || null,
    date: lireDateUTC(r.date_utc) || (r.date ? lireDateEtHeureGuyane(r.date, r.heure_guyane).date : null),
    lieu: lieux.get(r.lieu_id) || null,
    statut: lireStatut(r.statut) || 'a_venir', resultats: r.resultats, lien: r.lien_resultats,
    source: sources.get(r.source_id) || null, maj: lireDateSouple(r.maj_utc),
  })).sort((a, b) => (a.date?.getTime() || 0) - (b.date?.getTime() || 0));

  // Événements (bandeau de l'accueil) : onglet Evenements ; s'il est absent ou vide, config/evenements.json
  // (tableau d'objets, mêmes colonnes). La ligne d'exemple du modèle (titre commençant par « EXEMPLE ») est ignorée.
  const EXEMPLE = /^\s*exemple\b/i;
  for (const e of t.Evenements) if (EXEMPLE.test(e.titre || '')) alerter('Evenements', e._ligne, 'Ligne d’exemple du modèle (titre « EXEMPLE… ») : ignorée, vous pouvez la supprimer.');
  const ongletEvenements = t.Evenements.filter(e => e.titre && !EXEMPLE.test(e.titre));
  const secoursEvenements = Array.isArray(options.evenements) ? options.evenements : ((options.evenements && options.evenements.evenements) || []);
  const lignesEvenements = ongletEvenements.length ? ongletEvenements
    : secoursEvenements.filter(e => e && e.titre && !EXEMPLE.test(e.titre)).map((e, i) => ({ ...e, _ligne: `config/evenements.json n° ${i + 1}` }));
  const jourCle = (texte, e, colonne) => {
    const v = String(texte || '').trim();
    if (!v) return null;
    const cle = lireJourCle(v);
    if (cle) return cle;
    alerter('Evenements', e._ligne, `Date illisible « ${v} » (colonne ${colonne}, ${e.titre}) : écrivez 2027-03-14 ou 14/03/2027.`);
    return null;
  };
  const evenements = lignesEvenements.filter(e => e.titre).map(e => {
    const debut = jourCle(e.date_debut, e, 'date_debut');
    let fin = jourCle(e.date_fin, e, 'date_fin');
    if (fin && debut && fin < debut) { alerter('Evenements', e._ligne, `La date de fin est avant la date de début (${e.titre}).`); fin = null; }
    return { titre: String(e.titre).trim(), sport: e.sport ? sportOuTexte(e.sport) : null, debut, fin: fin || debut,
      dateTexte: (e.date_texte || '').trim(), lieu: (e.lieu || '').trim(), lien: (e.lien || '').trim(),
      photo: lirePhoto(e, 'Evenements', e.titre), creditPhoto: (e.credit_photo || '').trim(), aLaUne: oui(e.a_la_une), _ligne: e._ligne };
  });

  const clubs = reunirClubs(equipes.values(), configClubs, normaliser, new Map(sportsListe.map((s, i) => [s.id, i])));

  // Date de la dernière mise à jour des données (la plus récente des colonnes maj_utc)
  let derniereMaj = null;
  for (const x of [...matchs, ...rencontres, ...sportifs, ...[...officiels.values()].flat()]) {
    if (x.maj && (!derniereMaj || x.maj > derniereMaj)) derniereMaj = x.maj;
  }

  // Index des matchs ; un identifiant en double est signalé
  const matchsParId = new Map();
  for (const m of matchs) {
    if (matchsParId.has(m.id)) alerter('Matchs', '?', `Match en double : ${m.domicile.texte} – ${m.exterieur.texte} (${m.id}).`);
    else matchsParId.set(m.id, m);
  }

  competitionsListe.sort((a, b) => a.ordre - b.ordre);
  return { sports: sportsListe, sportsParId: sports, competitions: competitionsListe, competitionsParId: competitions,
    competitionsMasquees: [...masquees.values()], equipesRetirees: retirees, corrections, equipes, equipesListees, lieux, sources, sourcesSport, clubs, anciensIds: (configClubs && configClubs.anciens_identifiants) || {}, matchs, matchsParId, officiels, actus, sportifs, rencontres, evenements, photos: catalogue, alertes, derniereMaj, trouverEquipe };
}
