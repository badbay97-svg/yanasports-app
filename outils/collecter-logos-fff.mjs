#!/usr/bin/env node
// Collecte des logos officiels des clubs de football et de futsal sur le site des épreuves de la FFF.
//
//   node outils/collecter-logos-fff.mjs --test          une seule requête (sonde le blocage ; la première fois : « Agouado »)
//   node outils/collecter-logos-fff.mjs --max 10        une série de 10 requêtes au plus
//   node outils/collecter-logos-fff.mjs --reprendre     reprend là où la série précédente s'est arrêtée (--max 20 par défaut)
//   Option : --sans-attente  en cas de blocage, s'arrête tout de suite au lieu d'attendre 15 puis 60 minutes.
//
// Méthode : pour chaque club (équipes « 2 », « 3 », « 4 » regroupées avec leur club), le champ « Nom du club »
// du site est interrogé (https://epreuves.fff.fr/api/data/clubs?nom=<TEXTE>&ligue_cgNo=137, Ligue de Guyane).
// Si un seul club correspond sans doute possible, son logo est téléchargé tel quel depuis
// https://cdn-transverse.azureedge.net/phlogos/BC<clCod>.jpg et copié pour chaque équipe du club dans
// logos/originaux/<id_equipe>.jpg. Sinon : logos/a-verifier-fff.csv (plusieurs candidats ou nom proche) ou
// logos/introuvables-fff.csv (aucun résultat). Les choix faits à la main dans logos/choix-fff.csv sont appliqués.
//
// Politesse (règles de l'association) :
// - une requête à la fois, pause aléatoire de 6 à 10 s entre deux requêtes, de 30 à 60 s toutes les 10 requêtes ;
// - 120 requêtes au plus vers epreuves.fff.fr pour toute la collecte (toutes séries confondues),
//   et un seul téléchargement de logo par club ;
// - robots.txt lu avant toute requête à l'API (relu une fois par jour) : si /api/ est interdit, arrêt ;
// - User-Agent honnête, Accept: application/json, aucun autre en-tête ; aucun contournement ;
// - réponse 403 ou 429 (ou page « indisponible » au lieu du JSON) : arrêt de la série, attente de 15 min,
//   une seule requête de test ; si elle passe, reprise avec des pauses doublées ; sinon attente de 60 min,
//   une seule requête de test ; au troisième échec, arrêt et heure conseillée pour réessayer (24 h plus tard) ;
// - chaque réponse de l'API est gardée dans logos/cache-fff/ : une recherche déjà faite n'est jamais refaite ;
// - progression dans logos/progression-fff.json ; journal horodaté dans logos/COLLECTE-FFF.md.
// Aucun logo n'est modifié : le fichier est enregistré octet pour octet.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { lireCsv, ecrireCsv, typeReel } from './logos-commun.mjs';

export const API = 'https://epreuves.fff.fr/api/data/clubs';
export const LIGUE_GUYANE = '137';
export const ROBOTS = 'https://epreuves.fff.fr/robots.txt';
export const urlRecherche = texte => `${API}?nom=${encodeURIComponent(texte)}&ligue_cgNo=${LIGUE_GUYANE}`;
export const urlLogo = clCod => `https://cdn-transverse.azureedge.net/phlogos/BC${clCod}.jpg`;
export const BUDGET_FFF = 120;
export const PAUSE_MS = [6000, 10000];
export const PAUSE_LONGUE_MS = [30000, 60000];
export const PAUSE_LONGUE_TOUTES = 10;
export const ATTENTES_BLOCAGE_MIN = [15, 60]; // après le 1er puis le 2e échec ; au 3e : arrêt
export const DELAI_APRES_ARRET_H = 24;
export const TAILLE_MIN_LOGO = 1024;
export const MAX_DEFAUT = 20;
export const COLONNES_SOURCES = ['equipe', 'fichier', 'page', 'image', 'date', 'source', 'nom_officiel', 'clCod'];
export const SOURCE_FFF = 'FFF (epreuves.fff.fr)';

// ── Textes de recherche, du plus fiable au plus large (clé = identifiant de l'équipe sans sport, catégorie ni numéro)
// alias : autres noms connus du club, acceptés pour la comparaison.
export const RECHERCHES = {
  'aask': { textes: ['AASK'] },
  'afc-cayenne': { textes: ['AFC Cayenne'] },
  'aj-de-balata': { textes: ['Balata'] },
  'aom': { textes: ['AOM'] },
  'as-des-vampires': { textes: ['Vampires'] },
  'as-et-matoury': { textes: ['Etoile Matoury', 'Matoury'], alias: ['AS Etoile Matoury', 'AS Etoile de Matoury'] },
  'as-golden-stars': { textes: ['Golden'] },
  'as-grand-santi': { textes: ['Grand Santi', 'Santi'], alias: ['ASU Grand Santi'] },
  'as-joyeuse-montjoly': { textes: ['Joyeuse'] },
  'as-mortin': { textes: ['Mortin'] },
  'as-saint-laurent': { textes: ['Saint Laurent', 'Laurent'] },
  'as-toto-noto': { textes: ['Toto'] },
  'asc-316': { textes: ['316'] },
  'asc-agouado': { textes: ['Agouado'] },
  'asc-arc-en-ciel': { textes: ['Arc en Ciel', 'Arc'], alias: ['ASC Arc en Ciel'] },
  'asc-armire': { textes: ['Armire'] },
  'asc-karib': { textes: ['Karib'] },
  'asc-koute-mo': { textes: ['Koute'] },
  'asc-lcm': { textes: ['LCM'] },
  'asc-phoenix': { textes: ['Phoenix'] },
  'asc-pyitonon': { textes: ['Pyitonon'] },
  'asc-remire': { textes: ['Remire'] },
  'ascfk': { textes: ['ASCFK'] },
  'ascjq': { textes: ['ASCJQ'] },
  'asco': { textes: ['ASCO'] },
  'ascs-cogneau': { textes: ['Cogneau'] },
  'ascs-maripasoula': { textes: ['Maripasoula'] },
  'asl-sport-guyanais': { textes: ['Sport Guyanais', 'ASL'] },
  'association-alawone': { textes: ['Alawone'] },
  'br-kourou': { textes: ['BR Kourou', 'Kourou'] },
  'celtic-sa': { textes: ['Celtic'] },
  'cosma-foot': { textes: ['Cosma'] },
  'csc-de-cayenne': { textes: ['CSC'] , alias: ['CSC Cayenne'] },
  'dialyz-team': { textes: ['Dialyz'] },
  'dynamo-de-soula': { textes: ['Dynamo'] },
  'e-filante-iracoubo': { textes: ['Filante', 'Iracoubo'], alias: ['Etoile Filante Iracoubo', 'Etoile Filante d Iracoubo'] },
  'ej-balate': { textes: ['Balate'] },
  'fc-charvein': { textes: ['Charvein'] },
  'fc-family': { textes: ['Family'] },
  'fc-oyapock': { textes: ['Oyapock'] },
  'fc-soula': { textes: ['FC Soula', 'Soula'] },
  'fenix-fc': { textes: ['Fenix'] },
  'le-geldar-de-kourou': { textes: ['Geldar'], alias: ['ASC Le Geldar de Kourou', 'Geldar Kourou'] },
  'legacy-sc': { textes: ['Legacy'] },
  'loya-fc': { textes: ['Loya FC', 'Loya'] },
  'loyola-oc': { textes: ['Loyola'], alias: ['Loyola Olympique Club'] },
  'montjoly-fc': { textes: ['Montjoly Futsal', 'Montjoly'], alias: ['Montjoly FC', 'Montjoly Futsal Club'] },
  'nst51-futsal': { textes: ['NST51', 'NST'] },
  'olympique-de-cayenne': { textes: ['Olympique de Cayenne', 'Olympique'] },
  'rc-maroni': { textes: ['Maroni'] },
  'regina-ac': { textes: ['Regina'] },
  'ruban-noir': { textes: ['Ruban'] },
  'sc-kourou': { textes: ['SC Kourou', 'Kourou'] },
  'us-macouria': { textes: ['Macouria'] },
  'us-matoury': { textes: ['US Matoury', 'Matoury'] },
  'us-sinnamary': { textes: ['Sinnamary'] },
  'us-st-elie': { textes: ['Elie'], alias: ['US Saint Elie'] },
  'yana-sport-elite': { textes: ['Yana'] },
  'zenith': { textes: ['Zenith', 'Piratsky'] },
};

// ── Noms ──
const sansAccents = t => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '');
// Sigles de forme écartés pour la comparaison (« AS », « ASC », « US », « FC »…) et petits mots
export const SIGLES = new Set(['as', 'asc', 'ascs', 'asl', 'asu', 'us', 'fc', 'sc', 'ac', 'afc']);
const PETITS_MOTS = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'l', 'd', 'et']);
// Mots en minuscules, sans accents ni ponctuation ; « A.S.C. » → « asc », « St » → « saint »
export function mots(t) {
  return sansAccents(t).toLowerCase()
    .replace(/\b([a-z])\.(?=[a-z]\b\.?)/g, '$1').replace(/\b([a-z])\.(?=\s|$)/g, '$1')
    .replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean)
    .map(m => (m === 'st' ? 'saint' : m === 'ste' ? 'sainte' : m));
}
// Forme de comparaison : sans sigles de forme ni petits mots
export const normaliser = t => mots(t).filter(m => !SIGLES.has(m) && !PETITS_MOTS.has(m)).join(' ');
// Forme complète : sigles gardés (seuls les petits mots sont retirés)
export const normaliserComplet = t => mots(t).filter(m => !PETITS_MOTS.has(m)).join(' ');
const siglesDe = t => new Set(mots(t).filter(m => SIGLES.has(m)));
// Deux noms désignent-ils sans doute le même club ? Même forme normalisée, et pas de sigles contradictoires
// (« US Matoury » ≠ « AS Matoury » : si les deux noms ont un sigle, ce doivent être les mêmes).
export function memeNom(a, b) {
  const na = normaliser(a);
  if (!na || na !== normaliser(b)) return false;
  const [sa, sb] = [siglesDe(a), siglesDe(b)];
  if (sa.size && sb.size) return sa.size === sb.size && [...sa].every(s => sb.has(s));
  return true;
}
const sansNumero = t => String(t ?? '').trim().replace(/\s+[2-9]$/, '');

// ── Clubs à chercher : lignes football et futsal de logos/ATTENDUS.csv, regroupées par club ──
export const cleClub = id => String(id).replace(/^(football|futsal)-[mf]-/, '').replace(/-[2-9]$/, '');
export function construireClubs(lignes, recherches = RECHERCHES) {
  const clubs = new Map();
  for (const l of lignes) {
    const sport = sansAccents(l.sport).toLowerCase();
    if (sport !== 'football' && sport !== 'futsal') continue;
    const id = l.id_equipe;
    const cle = cleClub(id);
    if (!clubs.has(cle)) clubs.set(cle, { cle, noms: new Set(), equipes: [], textes: [] });
    const c = clubs.get(cle);
    c.equipes.push({ id, nom: l.equipe || l.nom_officiel || '' });
    for (const n of [l.equipe, l.nom_officiel, l.nom_court]) if (n) c.noms.add(sansNumero(n));
  }
  for (const c of clubs.values()) {
    const r = recherches[c.cle];
    for (const a of r?.alias || []) c.noms.add(a);
    // Sans texte prévu : le nom sans sigle, chaque mot avec une majuscule initiale, sans accent
    c.textes = r?.textes?.length ? [...r.textes]
      : [...new Set([...c.noms].map(n => normaliser(n).replace(/\b[a-z]/g, x => x.toUpperCase())).filter(Boolean))].slice(0, 3);
    c.noms = [...c.noms];
    c.equipes.sort((a, b) => a.id.localeCompare(b.id));
  }
  return [...clubs.values()].sort((a, b) => a.cle.localeCompare(b.cle));
}

// ── Lecture de la réponse de l'API ──
export function candidatsDe(json) {
  const liste = Array.isArray(json) ? json : (json?.['hydra:member'] || json?.member || []);
  return liste.filter(c => c && c.nom && c.clCod != null)
    .map(c => ({ nom: String(c.nom).trim(), clNo: c.clNo != null ? String(c.clNo) : '', clCod: String(c.clCod).trim() }));
}

// ── Association d'un club avec les résultats ──
// sur : un seul résultat au nom identique après normalisation (sigles compatibles),
//       ou, parmi plusieurs résultats, un seul au nom strictement identique sigles compris ;
// a-verifier : un ou plusieurs résultats, rien de sûr ; introuvable : aucun résultat.
export function associer(club, candidats) {
  const uniques = [...new Map(candidats.map(c => [c.clCod, c])).values()];
  if (!uniques.length) return { statut: 'introuvable', candidats: [] };
  if (uniques.length === 1 && club.noms.some(n => memeNom(n, uniques[0].nom))) return { statut: 'sur', choisi: uniques[0], candidats: uniques };
  if (uniques.length > 1) {
    const exacts = uniques.filter(c => club.noms.some(n => normaliserComplet(n) && normaliserComplet(n) === normaliserComplet(c.nom)));
    if (exacts.length === 1) return { statut: 'sur', choisi: exacts[0], candidats: uniques };
  }
  return { statut: 'a-verifier', candidats: uniques };
}

// ── robots.txt : le chemin est-il permis pour notre robot ? (groupe le plus précis, règle la plus longue) ──
export function robotsPermet(texte, agent, chemin) {
  const groupes = [];
  let g = null, dansAgents = false;
  for (const brute of String(texte || '').split(/\r?\n/)) {
    const ligne = brute.replace(/#.*/, '').trim();
    const m = ligne.match(/^([a-z-]+)\s*:\s*(.*)$/i);
    if (!m) continue;
    const [cle, val] = [m[1].toLowerCase(), m[2].trim()];
    if (cle === 'user-agent') {
      if (!dansAgents) { g = { agents: [], regles: [] }; groupes.push(g); }
      g.agents.push(val.toLowerCase()); dansAgents = true;
    } else if (g && (cle === 'allow' || cle === 'disallow')) { dansAgents = false; g.regles.push({ permis: cle === 'allow', motif: val }); }
    else dansAgents = false;
  }
  const a = agent.toLowerCase();
  const propres = groupes.filter(x => x.agents.some(n => n !== '*' && a.includes(n)));
  const regles = (propres.length ? propres : groupes.filter(x => x.agents.includes('*'))).flatMap(x => x.regles);
  const correspond = motif => {
    if (!motif) return false;
    const re = new RegExp('^' + motif.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
    return re.test(chemin);
  };
  let meilleure = null;
  for (const r of regles) if (correspond(r.motif) && (!meilleure || r.motif.length > meilleure.motif.length || (r.motif.length === meilleure.motif.length && r.permis))) meilleure = r;
  return meilleure ? meilleure.permis : true;
}

// ── Heure lisible (Guyane et Paris) ──
export function heure(d) {
  const f = tz => new Intl.DateTimeFormat('fr-FR', { timeZone: tz, dateStyle: 'short', timeStyle: 'short' }).format(d);
  return `${f('America/Cayenne')} (Guyane) / ${f('Europe/Paris')} (Paris)`;
}
const nomCache = texte => sansAccents(texte).replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'vide';

export class Blocage extends Error {
  constructor(raison) { super(raison); this.raison = raison; }
}

// ── Moteur de collecte (sans accès direct au disque ni au réseau : tout est fourni, pour les tests) ──
// o : { clubs, etat, fetch, attendre(ms), alea(), maintenant(), userAgent, max, test, sansAttente,
//       cache: { lire(texte), ecrire(texte, donnees) }, fichiers: { existe(nom), ecrire(nom, buf) }, choix: Map(cle → clCod|'aucun'),
//       journal(texte), sauver() }
export async function collecter(o) {
  const { etat, clubs } = o;
  etat.clubs ||= {}; etat.requetes ||= { fff: 0, cdn: 0 }; etat.blocage ||= { echecs: 0, facteur: 1 };
  const limite = () => (o.test ? 1 : o.max);
  const serie = { requetes: 0, depuisLongue: 0, erreursReseau: 0, plafond: limite() };
  const log = t => o.journal(t);

  // Une requête, avec pauses, budget et détection du blocage
  async function demander(url, { accept, hote }) {
    if (hote === 'fff' && etat.requetes.fff >= BUDGET_FFF) throw new Error(`budget de ${BUDGET_FFF} requêtes vers epreuves.fff.fr atteint`);
    if (serie.requetes >= serie.plafond) throw new Error('FIN_SERIE');
    if (serie.requetes > 0) {
      const f = etat.blocage.facteur || 1;
      const longue = serie.depuisLongue >= PAUSE_LONGUE_TOUTES;
      const [a, b] = longue ? PAUSE_LONGUE_MS : PAUSE_MS;
      const ms = Math.round((a + o.alea() * (b - a)) * f);
      if (longue) { log(`pause longue de ${Math.round(ms / 1000)} s`); serie.depuisLongue = 0; }
      await o.attendre(ms);
    }
    serie.requetes++; serie.depuisLongue++; etat.requetes[hote]++;
    let r;
    try {
      r = await o.fetch(url, { headers: { 'User-Agent': o.userAgent, Accept: accept }, redirect: 'follow', signal: AbortSignal.timeout(30000) });
    } catch (e) {
      serie.erreursReseau++;
      log(`erreur réseau sur ${url} : ${e.cause?.code || e.message}`);
      if (serie.erreursReseau >= 3) throw new Error('3 erreurs réseau de suite : série arrêtée (connexion ?)');
      return null;
    }
    serie.erreursReseau = 0;
    if (r.status === 403 || r.status === 429) throw new Blocage(`${r.status} sur ${url}`);
    return r;
  }

  // Une recherche dans l'API (ou dans le cache)
  async function rechercher(texte) {
    const enCache = o.cache.lire(texte);
    if (enCache) return { candidats: candidatsDe(enCache.donnees), cache: true };
    const url = urlRecherche(texte);
    const r = await demander(url, { accept: 'application/json', hote: 'fff' });
    if (!r) return null;
    const type = r.headers.get('content-type') || '';
    if (r.status === 404) { o.cache.ecrire(texte, { url, date: o.maintenant().toISOString(), statut: 404, donnees: [] }); return { candidats: [] }; }
    if (r.status !== 200) { log(`réponse ${r.status} pour « ${texte} » : ignorée, à refaire`); return null; }
    const corps = await r.text();
    let json;
    try { json = JSON.parse(corps); } catch { json = null; }
    // Une page HTML au lieu du JSON = page « momentanément indisponible » de la protection anti-robot
    if (!json || !/json/i.test(type)) throw new Blocage(`page non JSON (${type || 'type inconnu'}) pour « ${texte} »`);
    o.cache.ecrire(texte, { url, date: o.maintenant().toISOString(), statut: 200, donnees: json });
    const candidats = candidatsDe(json);
    log(`recherche « ${texte} » : ${candidats.length} résultat(s)${candidats.length ? ' — ' + candidats.slice(0, 6).map(c => `${c.nom} (${c.clCod})`).join(' ; ') : ''}`);
    return { candidats };
  }

  // Le logo d'un club, une seule fois par club, copié pour chacune de ses équipes
  async function telecharger(club, choisi) {
    const e = etat.clubs[club.cle];
    const manquantes = club.equipes.filter(q => !o.fichiers.existe(q.id));
    if (!manquantes.length) { e.logo = 'present'; return; }
    if (e.logo_tente) return; // un seul téléchargement par club
    const url = urlLogo(choisi.clCod);
    const r = await demander(url, { accept: 'image/*', hote: 'cdn' });
    if (!r) return;
    e.logo_tente = true;
    const type = r.headers.get('content-type') || '';
    const buf = Buffer.from(await r.arrayBuffer());
    const vrai = typeReel(buf);
    const refus = r.status !== 200 ? `réponse ${r.status}` : !/^image\//i.test(type) ? `type « ${type} » (pas une image)`
      : buf.length <= TAILLE_MIN_LOGO ? `fichier trop petit (${buf.length} octets)` : !vrai || vrai === 'svg' ? 'contenu qui n’est pas une image JPG, PNG ou WebP' : '';
    if (refus) { e.logo = `échec : ${refus}`; log(`logo de ${club.cle} (${url}) refusé : ${refus}`); return; }
    const ext = vrai;
    e.logo = 'telecharge'; e.url_logo = url; e.empreinte = crypto.createHash('sha256').update(buf).digest('hex');
    e.date_logo = o.maintenant().toISOString(); e.fichiers = [];
    for (const q of manquantes) { const nom = `${q.id}.${ext}`; o.fichiers.ecrire(nom, buf); e.fichiers.push(nom); }
    log(`logo de ${club.cle} enregistré (${Math.round(buf.length / 1024)} Ko) : ${e.fichiers.join(', ')}`);
  }

  async function traiterClub(club) {
    const e = (etat.clubs[club.cle] ||= { statut: 'a-faire', recherches: {} });
    e.equipes = club.equipes.map(q => q.id);
    const choix = o.choix?.get(club.cle);
    if (choix && e.statut !== 'choisi') {
      if (choix === 'aucun') { e.statut = 'introuvable'; e.raison = 'aucun club retenu (choix-fff.csv)'; e.date = o.maintenant().toISOString(); return; }
      const candidat = (e.candidats || []).find(c => c.clCod === choix);
      Object.assign(e, { statut: 'choisi', clCod: choix, nom_fff: candidat?.nom || '', date: o.maintenant().toISOString() });
      log(`${club.cle} : club choisi à la main (choix-fff.csv), clCod ${choix}`);
    }
    if (e.statut === 'a-faire') {
      let tous = [];
      for (const texte of club.textes) {
        const res = await rechercher(texte);
        if (!res) { e.recherches[texte] = null; return; }
        e.recherches[texte] = res.candidats.length;
        tous = tous.concat(res.candidats);
        if (res.candidats.length) break; // le texte suivant est plus large : il n'aiderait pas
      }
      const a = associer(club, tous);
      e.candidats = a.candidats; e.date = o.maintenant().toISOString();
      if (a.statut === 'sur') Object.assign(e, { statut: 'sur', clCod: a.choisi.clCod, nom_fff: a.choisi.nom });
      else if (a.statut === 'introuvable' && club.textes.every(t => e.recherches[t] === 0)) Object.assign(e, { statut: 'introuvable', raison: `aucun résultat pour ${club.textes.map(t => `« ${t} »`).join(', ')}` });
      else if (a.statut === 'a-verifier') Object.assign(e, { statut: 'a-verifier', raison: a.candidats.length > 1 ? `${a.candidats.length} clubs possibles` : 'un résultat, nom différent' });
      log(`${club.cle} : ${e.statut}${e.clCod ? ` (clCod ${e.clCod}, « ${e.nom_fff} »)` : ''}`);
      o.sauver();
    }
    if ((e.statut === 'sur' || e.statut === 'choisi') && e.logo !== 'telecharge' && !o.test) {
      await telecharger(club, { clCod: e.clCod, nom: e.nom_fff });
      o.sauver();
    }
  }

  // Ordre : le test vise d'abord ASC Agouado (résultat connu : clCod 548358)
  const ordre = o.test ? [...clubs].sort((a, b) => (b.cle === 'asc-agouado') - (a.cle === 'asc-agouado')) : clubs;
  const aFaire = () => ordre.filter(c => {
    const e = etat.clubs[c.cle];
    if (o.choix?.has(c.cle) && e?.statut !== 'choisi' && !String(e?.raison || '').includes('choix-fff')) return true;
    if (!e || e.statut === 'a-faire') return true;
    return !o.test && (e.statut === 'sur' || e.statut === 'choisi') && e.logo !== 'telecharge' && !e.logo_tente;
  });

  let arret = '';
  for (const club of aFaire()) {
    try {
      await traiterClub(club);
      if (o.test) { arret = 'test'; break; }
    } catch (err) {
      if (err.message === 'FIN_SERIE') { arret = `série de ${limite()} requête(s) terminée`; break; }
      if (!(err instanceof Blocage)) { arret = err.message; break; }
      // ── Blocage (règle 3) ──
      etat.blocage.echecs++;
      etat.blocage.dernier = o.maintenant().toISOString();
      etat.blocage.historique = [...(etat.blocage.historique || []), { date: etat.blocage.dernier, raison: err.raison }];
      log(`BLOCAGE : ${err.raison} — échec n° ${etat.blocage.echecs}`);
      o.sauver();
      const reprise = await apresBlocage(club);
      if (!reprise) { arret = etat.blocage.arret ? 'blocage : arrêt après 3 échecs' : 'blocage : en attente'; break; }
    }
  }

  // Après un 403/429 : attente, puis une seule requête de test (la même recherche ou le même logo)
  async function apresBlocage(club) {
    while (true) {
      const n = etat.blocage.echecs;
      if (n > ATTENTES_BLOCAGE_MIN.length) {
        etat.blocage.arret = true;
        etat.blocage.reessayer_apres = new Date(new Date(etat.blocage.dernier).getTime() + DELAI_APRES_ARRET_H * 3600000).toISOString();
        log(`arrêt après ${n} échecs. Réessayer pas avant ${heure(new Date(etat.blocage.reessayer_apres))}.`);
        o.sauver();
        return false;
      }
      const minutes = ATTENTES_BLOCAGE_MIN[n - 1];
      etat.blocage.prochain_essai = new Date(o.maintenant().getTime() + minutes * 60000).toISOString();
      o.sauver();
      if (o.sansAttente || o.test) { log(`prochaine requête de test permise après ${heure(new Date(etat.blocage.prochain_essai))} (commande : --reprendre)`); return false; }
      log(`attente de ${minutes} min avant une seule requête de test`);
      await o.attendre(minutes * 60000);
      // Une seule requête permise pour ce test
      const avant = { requetes: serie.requetes, plafond: serie.plafond };
      Object.assign(serie, { requetes: 0, plafond: 1, depuisLongue: 0 });
      try {
        await traiterClub(club);
        return reprise();
      } catch (err) {
        if (err.message === 'FIN_SERIE') return reprise();
        if (!(err instanceof Blocage)) throw err;
        etat.blocage.echecs++;
        etat.blocage.dernier = o.maintenant().toISOString();
        etat.blocage.historique.push({ date: etat.blocage.dernier, raison: err.raison });
        log(`requête de test refusée : ${err.raison} — échec n° ${etat.blocage.echecs}`);
        o.sauver();
      } finally { Object.assign(serie, { requetes: avant.requetes + 1, plafond: avant.plafond }); }
    }
  }
  function reprise() {
    etat.blocage.facteur = 2; etat.blocage.prochain_essai = null;
    log('requête de test acceptée : reprise avec des pauses doublées');
    o.sauver();
    return true;
  }

  // Logos identiques pour plusieurs clubs : image par défaut du site, pas un vrai logo → à vérifier
  const parEmpreinte = new Map();
  for (const [cle, e] of Object.entries(etat.clubs)) if (e.empreinte) (parEmpreinte.get(e.empreinte) || parEmpreinte.set(e.empreinte, []).get(e.empreinte)).push(cle);
  const generiques = [...parEmpreinte.values()].filter(l => l.length > 1).flat();
  for (const cle of generiques) {
    const e = etat.clubs[cle];
    if (e.logo !== 'telecharge') continue;
    for (const f of e.fichiers || []) o.fichiers.supprimer?.(f);
    Object.assign(e, { logo: 'échec : même image que pour d’autres clubs (image par défaut du site ?)', fichiers: [], statut_avant: e.statut, statut: 'a-verifier', raison: 'logo identique à celui d’autres clubs' });
    log(`${cle} : image identique à celle d’autres clubs, retirée`);
  }
  o.sauver();
  return { arret, requetes: serie.requetes };
}

// ── Fichiers de sortie ──
export function lignesSources(clubs, etat, anciennes = []) {
  const nos = new Set(clubs.flatMap(c => c.equipes.map(q => q.id)));
  const lignes = anciennes.filter(l => !(nos.has(l.equipe) && l.source === SOURCE_FFF));
  for (const c of clubs) {
    const e = etat.clubs?.[c.cle];
    if (e?.logo !== 'telecharge') continue;
    for (const f of e.fichiers || []) {
      const id = f.replace(/\.[^.]+$/, '');
      const q = c.equipes.find(x => x.id === id);
      if (!q || lignes.some(l => l.equipe === id)) continue;
      lignes.push({ equipe: id, fichier: f, page: urlRecherche(Object.keys(e.recherches || {}).find(t => e.recherches[t] > 0) || c.textes[0]),
        image: e.url_logo, date: (e.date_logo || '').slice(0, 10), source: SOURCE_FFF, nom_officiel: q.nom, clCod: e.clCod });
    }
  }
  return lignes.sort((a, b) => a.equipe.localeCompare(b.equipe));
}
export function lignesAVerifier(clubs, etat) {
  return clubs.filter(c => etat.clubs?.[c.cle]?.statut === 'a-verifier').map(c => {
    const e = etat.clubs[c.cle];
    return { club: c.cle, equipes: c.equipes.map(q => q.id).join(' ; '), noms_attendus: c.noms.join(' ; '), raison: e.raison || '',
      recherches: Object.keys(e.recherches || {}).join(' ; '), candidats: (e.candidats || []).map(x => `${x.nom} (clCod ${x.clCod})`).join(' ; ') };
  });
}
export function lignesIntrouvables(clubs, etat) {
  return clubs.filter(c => etat.clubs?.[c.cle]?.statut === 'introuvable').map(c => {
    const e = etat.clubs[c.cle];
    return { club: c.cle, equipes: c.equipes.map(q => q.id).join(' ; '), noms_attendus: c.noms.join(' ; '), recherches: Object.keys(e.recherches || {}).join(' ; '), raison: e.raison || '' };
  });
}

// ── Programme principal ──
async function principal() {
  const ICI = path.dirname(fileURLToPath(import.meta.url));
  const R = (...p) => path.join(ICI, '..', ...p);
  const args = process.argv.slice(2);
  const opt = n => args.includes(n);
  const val = (n, d) => { const i = args.indexOf(n); return i >= 0 && args[i + 1] ? args[i + 1] : d; };
  const test = opt('--test'), reprendre = opt('--reprendre'), sansAttente = opt('--sans-attente');
  const max = Math.max(1, Math.min(BUDGET_FFF, parseInt(val('--max', String(MAX_DEFAUT)), 10) || MAX_DEFAUT));

  const fProgression = R('logos/progression-fff.json');
  const fJournal = R('logos/COLLECTE-FFF.md');
  const dCache = R('logos/cache-fff');
  const dOriginaux = R('logos/originaux');
  fs.mkdirSync(dCache, { recursive: true }); fs.mkdirSync(dOriginaux, { recursive: true });

  const existe = fs.existsSync(fProgression);
  if (existe && !reprendre && !test) {
    console.log('Une collecte a déjà commencé (logos/progression-fff.json). Pour continuer : node outils/collecter-logos-fff.mjs --reprendre');
    process.exit(1);
  }
  const etat = existe ? JSON.parse(fs.readFileSync(fProgression, 'utf8')) : { debut: new Date().toISOString(), clubs: {} };
  const sauver = () => fs.writeFileSync(fProgression, JSON.stringify(etat, null, 2) + '\n');

  const lignesJournal = [];
  const journal = t => { const l = `- ${heure(new Date())} — ${t}`; console.log(l); lignesJournal.push(l); };
  const ecrireJournal = () => {
    if (!fs.existsSync(fJournal)) fs.writeFileSync(fJournal, '# Journal de la collecte des logos FFF (football et futsal)\n\nUne section par lancement de `node outils/collecter-logos-fff.mjs`. Heures de Guyane et de Paris.\n');
    fs.appendFileSync(fJournal, `\n## Lancement du ${heure(new Date(debutRun))} — ${args.join(' ') || '(sans option)'}\n\n${lignesJournal.join('\n')}\n`);
  };
  const debutRun = Date.now();

  // Blocage en cours : on ne relance pas avant l'heure prévue
  const b = etat.blocage;
  if (b?.arret) {
    if (Date.now() < new Date(b.reessayer_apres).getTime()) {
      journal(`collecte arrêtée après 3 refus (dernier : ${heure(new Date(b.dernier))}). Réessayez après ${heure(new Date(b.reessayer_apres))}.`);
      ecrireJournal(); process.exit(2);
    }
    journal('délai après l’arrêt écoulé : nouvelle tentative, pauses doublées');
    Object.assign(b, { arret: false, echecs: 0, facteur: 2, reessayer_apres: null });
  } else if (b?.prochain_essai && Date.now() < new Date(b.prochain_essai).getTime()) {
    journal(`blocage en cours : prochaine requête de test permise après ${heure(new Date(b.prochain_essai))}.`);
    ecrireJournal(); process.exit(2);
  }

  const contact = (() => { try { return JSON.parse(fs.readFileSync(R('config/contact.json'), 'utf8')).adresse || ''; } catch { return ''; } })();
  const userAgent = `Yanasports-logos/1.0 (association loi 1901; contact : ${contact})`;
  const clubs = construireClubs(lireCsv(fs.readFileSync(R('logos/ATTENDUS.csv'), 'utf8')));
  const choix = new Map(lireCsv(fs.existsSync(R('logos/choix-fff.csv')) ? fs.readFileSync(R('logos/choix-fff.csv'), 'utf8') : '')
    .filter(l => l.club && l.clCod).map(l => [l.club.trim(), l.clCod.trim().toLowerCase() === 'aucun' ? 'aucun' : l.clCod.trim()]));
  const equipesTotal = clubs.reduce((t, c) => t + c.equipes.length, 0);
  journal(`${clubs.length} clubs (${equipesTotal} équipes de football et de futsal). Série : ${test ? '1 requête (test)' : `${max} requête(s) au plus`}. Requêtes déjà faites vers epreuves.fff.fr : ${etat.requetes?.fff || 0} sur ${BUDGET_FFF}.`);

  const attendre = ms => new Promise(r => setTimeout(r, ms));

  // robots.txt (relu une fois par jour)
  const jour = new Date().toISOString().slice(0, 10);
  if (etat.robots?.jour !== jour) {
    let r;
    try { r = await fetch(ROBOTS, { headers: { 'User-Agent': userAgent, Accept: 'text/plain' }, signal: AbortSignal.timeout(30000) }); }
    catch (e) { journal(`robots.txt illisible (${e.cause?.code || e.message}) : aucune requête à l’API.`); ecrireJournal(); process.exit(3); }
    etat.requetes = { fff: (etat.requetes?.fff || 0) + 1, cdn: etat.requetes?.cdn || 0 };
    const texte = await r.text();
    if (r.status === 403 || r.status === 429) {
      etat.blocage = { ...(etat.blocage || { facteur: 1 }), echecs: (etat.blocage?.echecs || 0) + 1, dernier: new Date().toISOString() };
      etat.blocage.historique = [...(etat.blocage.historique || []), { date: etat.blocage.dernier, raison: `${r.status} sur robots.txt` }];
      const n = etat.blocage.echecs;
      if (n > ATTENTES_BLOCAGE_MIN.length) { etat.blocage.arret = true; etat.blocage.reessayer_apres = new Date(Date.now() + DELAI_APRES_ARRET_H * 3600000).toISOString(); }
      else etat.blocage.prochain_essai = new Date(Date.now() + ATTENTES_BLOCAGE_MIN[n - 1] * 60000).toISOString();
      sauver();
      journal(`robots.txt refusé (${r.status}) : le site bloque ce poste. Échec n° ${n}. ${etat.blocage.arret ? `Arrêt ; réessayez après ${heure(new Date(etat.blocage.reessayer_apres))}.` : `Prochaine tentative permise après ${heure(new Date(etat.blocage.prochain_essai))} (relancez la commande avec --reprendre).`}`);
      ecrireJournal(); process.exit(2);
    }
    if (r.status === 200 && !robotsPermet(texte, 'Yanasports-logos', '/api/data/clubs')) {
      journal('robots.txt interdit /api/data/clubs : collecte arrêtée, aucune requête à l’API. À signaler à l’association.');
      etat.robots = { jour, permis: false }; sauver(); ecrireJournal(); process.exit(4);
    }
    if (r.status !== 200 && r.status !== 404) { journal(`robots.txt : réponse ${r.status}, prudence : aucune requête à l’API.`); sauver(); ecrireJournal(); process.exit(3); }
    etat.robots = { jour, permis: true, statut: r.status };
    if (etat.blocage?.echecs) { etat.blocage.facteur = 2; etat.blocage.prochain_essai = null; journal('le site répond de nouveau après un refus : pauses doublées.'); }
    journal(`robots.txt lu (${r.status}) : /api/data/clubs permis.`);
    sauver();
    await attendre(Math.round(PAUSE_MS[0] + Math.random() * (PAUSE_MS[1] - PAUSE_MS[0])));
  } else if (etat.robots && !etat.robots.permis) { journal('robots.txt interdit l’API (lu aujourd’hui) : arrêt.'); ecrireJournal(); process.exit(4); }

  const cache = {
    lire: t => { const f = path.join(dCache, `${nomCache(t)}.json`); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; },
    ecrire: (t, d) => fs.writeFileSync(path.join(dCache, `${nomCache(t)}.json`), JSON.stringify({ texte: t, ...d }, null, 2) + '\n'),
  };
  const dejaLa = id => fs.readdirSync(dOriginaux).some(f => f.replace(/\.[^.]+$/, '') === id);
  const ecritsParMoi = new Set(Object.values(etat.clubs || {}).flatMap(e => e.fichiers || []));
  const fichiers = {
    existe: dejaLa,
    ecrire: (nom, buf) => { const f = path.join(dOriginaux, nom); if (!fs.existsSync(f)) { fs.writeFileSync(f, buf); ecritsParMoi.add(nom); } },
    supprimer: nom => { if (ecritsParMoi.has(nom)) fs.rmSync(path.join(dOriginaux, nom), { force: true }); },
  };

  let resultat;
  try {
    resultat = await collecter({ clubs, etat, fetch: (u, i) => fetch(u, i), attendre, alea: Math.random, maintenant: () => new Date(), userAgent,
      max, test, sansAttente, cache, fichiers, choix, journal, sauver });
  } finally {
    sauver();
    // Fichiers de résultat
    const anciennes = lireCsv(fs.existsSync(R('logos/SOURCES.csv')) ? fs.readFileSync(R('logos/SOURCES.csv'), 'utf8') : '');
    fs.writeFileSync(R('logos/SOURCES.csv'), ecrireCsv(COLONNES_SOURCES, lignesSources(clubs, etat, anciennes)));
    fs.writeFileSync(R('logos/a-verifier-fff.csv'), ecrireCsv(['club', 'equipes', 'noms_attendus', 'raison', 'recherches', 'candidats'], lignesAVerifier(clubs, etat)));
    fs.writeFileSync(R('logos/introuvables-fff.csv'), ecrireCsv(['club', 'equipes', 'noms_attendus', 'recherches', 'raison'], lignesIntrouvables(clubs, etat)));
    if (!fs.existsSync(R('logos/choix-fff.csv'))) fs.writeFileSync(R('logos/choix-fff.csv'), ecrireCsv(['club', 'clCod'], []));
  }
  const compte = s => Object.values(etat.clubs).filter(e => e.statut === s).length;
  const logos = Object.values(etat.clubs).filter(e => e.logo === 'telecharge');
  const equipesAvecLogo = logos.reduce((t, e) => t + (e.fichiers || []).length, 0);
  const restants = clubs.filter(c => !etat.clubs[c.cle] || etat.clubs[c.cle].statut === 'a-faire').length;
  journal(`fin : ${resultat.arret || 'tous les clubs traités'}. Clubs sûrs : ${compte('sur') + compte('choisi')}, à vérifier : ${compte('a-verifier')}, introuvables : ${compte('introuvable')}, pas encore cherchés : ${restants}. Logos : ${logos.length} club(s), ${equipesAvecLogo} équipe(s). Requêtes : ${etat.requetes.fff}/${BUDGET_FFF} vers epreuves.fff.fr, ${etat.requetes.cdn} logos demandés.`);
  if (test && etat.clubs['asc-agouado']?.clCod) journal(`test : ASC Agouado → clCod ${etat.clubs['asc-agouado'].clCod}${etat.clubs['asc-agouado'].clCod === '548358' ? ' (attendu : 548358, correct)' : ' (attendu : 548358 !)'}`);
  if (restants || logos.length < compte('sur') + compte('choisi')) journal('pour continuer : node outils/collecter-logos-fff.mjs --reprendre');
  ecrireJournal();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await principal();
