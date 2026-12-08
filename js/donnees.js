// Chargement des onglets de la feuille, mémoire hors ligne, et mise en forme des données.

import { CONFIG } from './config.js';
import { csvEnObjets, entetesCSV } from './csv.js';
import { lireDateUTC, lireDateGuyane } from './temps.js';
import { POINTS_PAR_DEFAUT } from './classement.js';

export const ONGLETS = ['Sports', 'Competitions', 'Equipes', 'Alias', 'Lieux', 'Matchs',
  'Classements', 'Actus', 'Sportifs', 'Rencontres', 'Sources'];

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
  Equipes: { id_equipe: 'id', nom_officiel: 'nom', sport: 'sport_id', ville: 'commune', id_lieu: 'lieu_id' },
  Alias: { id_equipe: 'equipe_id', source: 'commentaire' },
  Lieux: { id_lieu: 'id', ville: 'commune' },
  Matchs: { tour_journee: 'journee', id_lieu: 'lieu_id', competition: 'competition_nom' },
  Classements: { competition: 'competition_nom' },
  Actus: { date_publication: 'date_utc', source: 'media', sport: 'sport_id' },
  Sportifs: { id_sportif: 'id', sport: 'sport_id', club_actuel: 'club', competition: 'championnat', derniere_maj: 'maj_utc' },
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
  forfait:    { texte: 'Forfait',    style: 'info' },
  remis:      { texte: 'Remis',      style: 'alerte' },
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

function adresse(onglet) {
  if (modeDemo()) return { url: `donnees/${onglet}.csv`, feuille: false };
  if (CONFIG.sources && CONFIG.sources[onglet]) return { url: CONFIG.sources[onglet], feuille: false };
  if (CONFIG.feuille && CONFIG.feuille.id) {
    const nom = (CONFIG.feuille.onglets && CONFIG.feuille.onglets[onglet]) || onglet;
    return { feuille: true, url: `https://docs.google.com/spreadsheets/d/${encodeURIComponent(CONFIG.feuille.id)}/gviz/tq?tqx=out:csv&headers=1&sheet=${encodeURIComponent(nom)}` };
  }
  return { url: `donnees/${onglet}.csv`, feuille: false };
}

// Télécharge tous les onglets. Lève une erreur si la connexion échoue.
// Un onglet absent de la feuille est simplement considéré comme vide (liste « manquants »).
export async function telechargerTout() {
  const textes = {}, manquants = [];
  await Promise.all(ONGLETS.map(async onglet => {
    const { url, feuille } = adresse(onglet);
    const r = await fetch(url, { cache: 'no-store' });
    if (!r.ok) {
      if (!feuille && r.status === 404) { textes[onglet] = ''; manquants.push(onglet); return; }
      throw new Error(`${onglet} : erreur ${r.status}`);
    }
    const type = r.headers.get('content-type') || '';
    if (feuille && type.includes('html')) throw new Error('La feuille n’est plus partagée : réglez le partage sur « Tous les utilisateurs disposant du lien ».');
    const texte = await r.text();
    if (feuille && !ongletReconnu(onglet, texte)) { textes[onglet] = ''; manquants.push(onglet); return; }
    textes[onglet] = texte;
  }));
  return { textes, manquants, date: new Date().toISOString() };
}

// Mémoire sur l'appareil (pour le hors-ligne). Une mémoire séparée pour la démonstration.
const cleMemoire = () => `yanasports-donnees-v2${modeDemo() ? '-demo' : ''}`;
export function lireMemoire() {
  try { return JSON.parse(localStorage.getItem(cleMemoire())); } catch { return null; }
}
export function ecrireMemoire(paquet) {
  try { localStorage.setItem(cleMemoire(), JSON.stringify(paquet)); } catch { /* mémoire pleine : tant pis */ }
}

// ── Construction du modèle ──────────────────────────────────
// À partir des textes CSV, construit des objets reliés entre eux
// et la liste des alertes (équipe inconnue, date illisible, etc.).
export function construireModele(textes) {
  const t = {};
  for (const o of ONGLETS) {
    t[o] = csvEnObjets(textes[o] || '');
    const autres = AUTRES_NOMS[o] || {};
    for (const ligne of t[o]) for (const [ancien, nouveau] of Object.entries(autres)) {
      if (ancien in ligne && !(nouveau in ligne)) ligne[nouveau] = ligne[ancien];
    }
  }

  const alertes = [];
  const alerter = (onglet, ligne, message, equipeInconnue = null) => alertes.push({ onglet, ligne, message, equipeInconnue });
  const parId = (liste) => new Map(liste.filter(x => x.id).map(x => [x.id, x]));

  // Sources et lieux
  const sources = parId(t.Sources.map(s => ({ id: s.id, nom: s.nom || s.id, type: s.type, url: s.url })));
  const lieux = parId(t.Lieux.map(l => ({
    id: l.id, nom: l.nom, commune: l.commune, adresse: l.adresse,
    lat: nombre(l.latitude), lon: nombre(l.longitude),
  })));

  // Sports (liste par défaut si l'onglet est vide)
  const lignesSports = t.Sports.filter(s => s.id).length ? t.Sports : SPORTS_PAR_DEFAUT;
  const sportsListe = lignesSports.filter(s => s.id && !(s.actif && !oui(s.actif)))
    .map(s => ({ id: s.id, nom: s.nom || s.id, emoji: s.emoji || '🏅', type: s.type || 'equipe', ordre: nombre(s.ordre) ?? 99 }))
    .sort((a, b) => a.ordre - b.ordre);
  const sports = parId(sportsListe);
  // « Football », « football », « Volley-ball » → identifiant du sport
  const sportDe = texte => {
    const n = normaliser(texte).replace(/ /g, '');
    const s = sportsListe.find(x => normaliser(x.id).replace(/ /g, '') === n || normaliser(x.nom).replace(/ /g, '') === n);
    return s ? s.id : n;
  };

  // Compétitions et leurs règles de points
  const regleDe = (c, sportId) => {
    const defaut = POINTS_PAR_DEFAUT[sportId] || POINTS_PAR_DEFAUT.football;
    const p = (col, def) => nombre(c[col]) ?? def;
    const forfait = p('pts_forfait', defaut.forfait);
    return {
      bareme: (c.bareme || defaut.bareme || 'standard').toLowerCase(),
      victoire: p('pts_victoire', defaut.victoire), nul: p('pts_nul', defaut.nul),
      defaite: p('pts_defaite', defaut.defaite), forfait,
      penalite: p('pts_penalite', forfait),
      victoireCourte: p('pts_victoire_courte', defaut.victoireCourte ?? defaut.victoire),
      defaiteCourte: p('pts_defaite_courte', defaut.defaiteCourte ?? defaut.defaite),
      departage: (c.departage || '').split(/[;>|]/).map(cleSimple).filter(Boolean),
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
      regle: regleDe(c, sportId),
    };
  }).sort((a, b) => a.ordre - b.ordre);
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
      debut: null, fin: null, ordre: ordreAuto++, source: null, regle: regleDe({}, sportId), automatique: true,
    };
    competitionsListe.push(c); competitions.set(c.id, c); compParNom.set(cle, c);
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
  const equipes = parId(t.Equipes.filter(e => e.id).map(e => ({
    id: e.id, sportId: sportDe(e.sport_id), nom: e.nom || e.id, nomCourt: e.nom_court || e.nom || e.id,
    categorie: lireCategorie(e.categorie), commune: e.commune, lieu: lieux.get(e.lieu_id) || null, ligne: e._ligne,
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

  // Matchs
  const matchs = [];
  for (const m of t.Matchs) {
    const comp = trouverCompetition(m, 'Matchs');
    if (!comp) { if (m.competition_id) alerter('Matchs', m._ligne, `Compétition inconnue « ${m.competition_id} ».`); continue; }
    const cote = (texte) => {
      const equipe = trouverEquipe(texte, comp.sportId, comp.categorie);
      if (!equipe && texte) alerter('Matchs', m._ligne, `Équipe inconnue « ${texte} » (${comp.nom}). Ajoutez-la dans Equipes ou Alias.`,
        { nom: texte.trim(), competition: comp.nom, categorie: comp.categorie, sportId: comp.sportId });
      return { texte: texte || 'À définir', equipe };
    };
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

    // Date : colonne date_utc, ou colonnes date + heure_guyane
    let date = lireDateUTC(m.date_utc), heureInconnue = false;
    if (!date && m.date) ({ date, heureInconnue } = lireDateEtHeureGuyane(m.date, m.heure_guyane ?? m.heure));
    if (!date) alerter('Matchs', m._ligne, `Date illisible « ${m.date_utc || m.date || ''} » (${m.domicile} – ${m.exterieur}).`);

    // Sans colonne id, on fabrique un identifiant stable : compétition + date + équipes
    const id = m.id || cleSimple(`${comp.id} ${m.date_utc || m.date} ${m.domicile} ${m.exterieur}`).replace(/_/g, '-');
    matchs.push({
      id, competition: comp, sport: sports.get(comp.sportId) || null,
      journee: m.journee, date, heureInconnue,
      domicile: cote(m.domicile), exterieur: cote(m.exterieur),
      lieu: lieux.get(m.lieu_id) || null,
      scoreDom, scoreExt,
      tabDom: nombre(m.tab_dom) ?? (tab ? tab[0] : null), tabExt: nombre(m.tab_ext) ?? (tab ? tab[1] : null),
      detail: m.detail, statut, forfait, penalite,
      motif: motif && ['forfait_general', 'penalite', 'arrete'].includes(motif.type) ? motif : null,
      source: sources.get(m.source_id) || comp.source,
      maj: lireDateSouple(m.maj_utc || m.maj), commentaire: m.commentaire,
    });
  }

  // Classements officiels (s'il y en a)
  const officiels = new Map();
  for (const c of t.Classements) {
    const comp = trouverCompetition(c, 'Classements');
    if (!comp) continue;
    const equipe = trouverEquipe(c.equipe, comp.sportId, comp.categorie);
    if (!equipe) alerter('Classements', c._ligne, `Équipe inconnue « ${c.equipe} » dans le classement ${comp.nom}.`);
    if (!officiels.has(comp.id)) officiels.set(comp.id, []);
    officiels.get(comp.id).push({
      texte: c.equipe, equipe, rang: nombre(c.rang), points: nombre(c.points), joues: nombre(c.joues),
      gagnes: nombre(c.gagnes), nuls: nombre(c.nuls), perdus: nombre(c.perdus),
      pour: nombre(c.pour), contre: nombre(c.contre),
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
      id: a.id, date: lireDateSouple(a.date_utc), titre: a.titre, media: a.media, url: a.url,
      sport: sportOuTexte(a.sport_id), aLaUne: oui(a.a_la_une),
    })).sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0));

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

  return { sports: sportsListe, sportsParId: sports, competitions: competitionsListe, competitionsParId: competitions,
    equipes, lieux, sources, matchs, matchsParId, officiels, actus, sportifs, rencontres, alertes, derniereMaj, trouverEquipe };
}
