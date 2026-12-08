// Chargement des onglets CSV, mémoire hors ligne, et mise en forme des données.

import { CONFIG } from './config.js';
import { csvEnObjets } from './csv.js';
import { lireDateUTC } from './temps.js';
import { POINTS_PAR_DEFAUT } from './classement.js';

export const ONGLETS = ['Sports', 'Competitions', 'Equipes', 'Alias', 'Lieux', 'Matchs',
  'Classements', 'Actus', 'Sportifs', 'Rencontres', 'Sources'];

const CLE_MEMOIRE = 'yanasports-donnees-v1';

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

// Écrit un texte sans accents, sans majuscules ni ponctuation : « Éq. B » → « eq b ».
export function normaliser(texte) {
  return String(texte || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function lireStatut(texte) {
  const n = normaliser(texte).replace(/ /g, '_');
  if (!n) return 'a_venir';
  const variantes = { avenir: 'a_venir', prevu: 'a_venir', live: 'en_cours', fini: 'termine' };
  const s = variantes[n] || n;
  return s in STATUTS ? s : null;
}

const nombre = v => (v === undefined || String(v).trim() === '') ? null : Number(String(v).replace(',', '.'));
const oui = v => ['oui', 'o', 'x', '1', 'vrai', 'true', 'yes'].includes(normaliser(v));

// ── Téléchargement ──────────────────────────────────────────
function adresse(onglet) {
  return (CONFIG.sources && CONFIG.sources[onglet]) || `donnees/${onglet}.csv`;
}

// Télécharge tous les onglets. Lève une erreur si un seul échoue.
export async function telechargerTout() {
  const textes = {};
  await Promise.all(ONGLETS.map(async onglet => {
    const r = await fetch(adresse(onglet), { cache: 'no-store' });
    if (!r.ok) throw new Error(`${onglet} : erreur ${r.status}`);
    textes[onglet] = await r.text();
  }));
  return { textes, date: new Date().toISOString() };
}

// Mémoire sur l'appareil (pour le hors-ligne).
export function lireMemoire() {
  try { return JSON.parse(localStorage.getItem(CLE_MEMOIRE)); } catch { return null; }
}
export function ecrireMemoire(paquet) {
  try { localStorage.setItem(CLE_MEMOIRE, JSON.stringify(paquet)); } catch { /* mémoire pleine : tant pis */ }
}

// ── Construction du modèle ──────────────────────────────────
// À partir des textes CSV, construit des objets reliés entre eux
// et la liste des alertes (équipe inconnue, date illisible, etc.).
export function construireModele(textes) {
  const t = {};
  for (const o of ONGLETS) t[o] = csvEnObjets(textes[o] || '');

  const alertes = [];
  const alerter = (onglet, ligne, message) => alertes.push({ onglet, ligne, message });
  const parId = (liste) => new Map(liste.filter(x => x.id).map(x => [x.id, x]));

  // Sources et lieux
  const sources = parId(t.Sources.map(s => ({ id: s.id, nom: s.nom || s.id, type: s.type, url: s.url })));
  const lieux = parId(t.Lieux.map(l => ({
    id: l.id, nom: l.nom, commune: l.commune, adresse: l.adresse,
    lat: nombre(l.latitude), lon: nombre(l.longitude),
  })));

  // Sports
  const sportsListe = t.Sports.filter(s => s.id && !(s.actif && !oui(s.actif)))
    .map(s => ({ id: s.id, nom: s.nom || s.id, emoji: s.emoji || '🏅', type: s.type || 'equipe', ordre: nombre(s.ordre) ?? 99 }))
    .sort((a, b) => a.ordre - b.ordre);
  const sports = parId(sportsListe);

  // Compétitions et leurs règles de points
  const competitionsListe = t.Competitions.filter(c => c.id).map(c => {
    const defaut = POINTS_PAR_DEFAUT[c.sport_id] || POINTS_PAR_DEFAUT.football;
    const p = (col, def) => nombre(c[col]) ?? def;
    if (!sports.has(c.sport_id)) alerter('Competitions', c._ligne, `Sport inconnu « ${c.sport_id} » pour la compétition ${c.id}.`);
    return {
      id: c.id, sportId: c.sport_id, nom: c.nom || c.id, nomCourt: c.nom_court || c.nom || c.id,
      saison: c.saison, type: c.type || 'championnat',
      debut: lireDateUTC(c.debut), fin: lireDateUTC(c.fin),
      ordre: nombre(c.ordre) ?? 99,
      source: sources.get(c.source_id) || null,
      regle: {
        bareme: (c.bareme || defaut.bareme || 'standard').toLowerCase(),
        victoire: p('pts_victoire', defaut.victoire), nul: p('pts_nul', defaut.nul),
        defaite: p('pts_defaite', defaut.defaite), forfait: p('pts_forfait', defaut.forfait),
        victoireCourte: p('pts_victoire_courte', defaut.victoireCourte ?? defaut.victoire),
        defaiteCourte: p('pts_defaite_courte', defaut.defaiteCourte ?? defaut.defaite),
        departage: (c.departage || '').split(/[;>|]/).map(x => normaliser(x).replace(/ /g, '_')).filter(Boolean),
      },
    };
  }).sort((a, b) => a.ordre - b.ordre);
  const competitions = parId(competitionsListe);

  // Équipes et index des noms (par sport) : nom, nom court, identifiant et alias.
  const equipes = parId(t.Equipes.filter(e => e.id).map(e => ({
    id: e.id, sportId: e.sport_id, nom: e.nom || e.id, nomCourt: e.nom_court || e.nom || e.id,
    commune: e.commune, lieu: lieux.get(e.lieu_id) || null,
  })));
  const index = new Map(); // « sport|nom normalisé » → équipe
  const indexer = (eq, texte, onglet, ligne) => {
    const cle = `${eq.sportId}|${normaliser(texte)}`;
    if (!normaliser(texte)) return;
    const deja = index.get(cle);
    if (deja && deja.id !== eq.id) alerter(onglet, ligne, `Le nom « ${texte} » désigne deux équipes : ${deja.id} et ${eq.id}.`);
    else index.set(cle, eq);
  };
  for (const eq of equipes.values()) for (const n of [eq.id, eq.nom, eq.nomCourt]) indexer(eq, n, 'Equipes', '?');
  for (const a of t.Alias) {
    const eq = equipes.get(a.equipe_id);
    if (!eq) { alerter('Alias', a._ligne, `L’alias « ${a.alias} » pointe vers une équipe inconnue (${a.equipe_id}).`); continue; }
    indexer(eq, a.alias, 'Alias', a._ligne);
  }
  const trouverEquipe = (texte, sportId) => index.get(`${sportId}|${normaliser(texte)}`) || null;

  // Matchs
  const matchs = [];
  for (const m of t.Matchs) {
    const comp = competitions.get(m.competition_id);
    if (!comp) { alerter('Matchs', m._ligne, `Compétition inconnue « ${m.competition_id} » (match ${m.id || '?'}).`); continue; }
    const cote = (texte) => {
      const equipe = trouverEquipe(texte, comp.sportId);
      if (!equipe && texte) alerter('Matchs', m._ligne, `Équipe inconnue « ${texte} » (match ${m.id}). Ajoutez-la dans Equipes ou Alias.`);
      return { texte: texte || 'À définir', equipe };
    };
    const statut = lireStatut(m.statut);
    if (!statut) alerter('Matchs', m._ligne, `Statut inconnu « ${m.statut} » (match ${m.id}).`);
    const date = lireDateUTC(m.date_utc);
    if (!date) alerter('Matchs', m._ligne, `Date illisible « ${m.date_utc} » (match ${m.id}).`);
    const forfait = normaliser(m.forfait).replace(/ /g, '_');
    // Sans colonne id, on fabrique un identifiant stable : compétition + date + équipes
    const id = m.id || normaliser(`${comp.id} ${m.date_utc} ${m.domicile} ${m.exterieur}`).replace(/ /g, '-');
    matchs.push({
      id, competition: comp, sport: sports.get(comp.sportId) || null,
      journee: m.journee, date,
      domicile: cote(m.domicile), exterieur: cote(m.exterieur),
      lieu: lieux.get(m.lieu_id) || null,
      scoreDom: nombre(m.score_dom), scoreExt: nombre(m.score_ext),
      tabDom: nombre(m.tab_dom), tabExt: nombre(m.tab_ext),
      detail: m.detail, statut: statut || 'a_venir',
      forfait: ['dom', 'ext', 'les_deux'].includes(forfait) ? forfait : null,
      source: sources.get(m.source_id) || comp.source,
      maj: lireDateUTC(m.maj_utc), commentaire: m.commentaire,
    });
  }

  // Classements officiels (s'il y en a)
  const officiels = new Map();
  for (const c of t.Classements) {
    const comp = competitions.get(c.competition_id);
    if (!comp) { alerter('Classements', c._ligne, `Compétition inconnue « ${c.competition_id} ».`); continue; }
    const equipe = trouverEquipe(c.equipe, comp.sportId);
    if (!equipe) alerter('Classements', c._ligne, `Équipe inconnue « ${c.equipe} » dans le classement ${comp.id}.`);
    if (!officiels.has(comp.id)) officiels.set(comp.id, []);
    officiels.get(comp.id).push({
      texte: c.equipe, equipe, rang: nombre(c.rang), points: nombre(c.points), joues: nombre(c.joues),
      gagnes: nombre(c.gagnes), nuls: nombre(c.nuls), perdus: nombre(c.perdus),
      pour: nombre(c.pour), contre: nombre(c.contre),
      source: sources.get(c.source_id) || comp.source, maj: lireDateUTC(c.maj_utc),
    });
  }
  for (const l of officiels.values()) l.sort((a, b) => (a.rang ?? 99) - (b.rang ?? 99));

  // Actus
  const actus = t.Actus.filter(a => a.titre && a.url).map(a => ({
    id: a.id, date: lireDateUTC(a.date_utc), titre: a.titre, media: a.media, url: a.url,
    sport: sports.get(a.sport_id) || null, aLaUne: oui(a.a_la_une),
  })).sort((a, b) => (b.date?.getTime() || 0) - (a.date?.getTime() || 0));

  // Sportifs (page Ailleurs)
  const sportifs = t.Sportifs.filter(s => s.nom).map(s => ({
    id: s.id, nom: s.nom, sport: sports.get(s.sport_id) || null, poste: s.poste,
    club: s.club, championnat: s.championnat, pays: s.pays, ville: s.ville,
    origine: s.commune_origine, presentation: s.presentation, lien: s.lien,
    aLaUne: oui(s.a_la_une), source: sources.get(s.source_id) || null, maj: lireDateUTC(s.maj_utc),
  }));

  // Rencontres (épreuves sans score d'équipe : meetings d'athlétisme…)
  const rencontres = t.Rencontres.filter(r => r.nom).map(r => ({
    id: r.id, nom: r.nom, sport: sports.get(r.sport_id) || null,
    competition: competitions.get(r.competition_id) || null,
    date: lireDateUTC(r.date_utc), lieu: lieux.get(r.lieu_id) || null,
    statut: lireStatut(r.statut) || 'a_venir', resultats: r.resultats, lien: r.lien_resultats,
    source: sources.get(r.source_id) || null, maj: lireDateUTC(r.maj_utc),
  })).sort((a, b) => (a.date?.getTime() || 0) - (b.date?.getTime() || 0));

  // Date de la dernière mise à jour des données (la plus récente des colonnes maj_utc)
  let derniereMaj = null;
  for (const x of [...matchs, ...rencontres, ...sportifs, ...[...officiels.values()].flat()]) {
    if (x.maj && (!derniereMaj || x.maj > derniereMaj)) derniereMaj = x.maj;
  }

  // Index des matchs ; un identifiant en double est signalé
  const matchsParId = new Map();
  for (const m of matchs) {
    if (matchsParId.has(m.id)) alerter('Matchs', '?', `Identifiant de match en double : ${m.id}.`);
    else matchsParId.set(m.id, m);
  }

  return { sports: sportsListe, sportsParId: sports, competitions: competitionsListe, competitionsParId: competitions,
    equipes, lieux, sources, matchs, matchsParId, officiels, actus, sportifs, rencontres, alertes, derniereMaj, trouverEquipe };
}
