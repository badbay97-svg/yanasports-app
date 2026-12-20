#!/usr/bin/env node
// Logos des clubs — collecte automatique des logos MANQUANTS (outil lancé à la main, sur l'ordinateur ;
// jamais depuis l'application, jamais en production).
//
//   node outils/preparer-logos.mjs      (d'abord : écrit logos/ATTENDUS.csv)
//   node outils/collecter-logos.mjs     [--duree-max 240] [--recommencer] [--equipe id_equipe]
//
// Pour chaque équipe « manquant », dans cet ordre, et seulement sur des pages OFFICIELLES :
//   1. le site de la fédération d'où viennent les résultats : la page de compétition de config/sources.json
//      (sources_par_sport), puis les pages de club ou d'équipe auxquelles elle renvoie (même site) ;
//   2. le site officiel du club, s'il est indiqué dans logos/pages-officielles.csv ;
//   3. sa page publique Facebook ou Instagram indiquée dans logos/pages-officielles.csv, seulement si elle
//      s'affiche sans connexion (sinon : on passe, sans insister).
// Jamais : moteur de recherche, banque d'images, site tiers qui recopie des logos, contournement
// (connexion, CAPTCHA, limite d'accès, blocage). Au moindre doute sur le club : rien n'est téléchargé,
// l'équipe va dans logos/introuvables.csv avec la raison.
//
// Contrôles : un seul logo par équipe ; image uniquement (PNG, JPG, WebP, SVG) reconnue par ses premiers
// octets ; 2 Mo au plus ; 128 px de large au moins ; SVG nettoyé (sans script, image ni lien externe) ou refusé ;
// le nom du club doit figurer sur la page d'origine. Un fichier téléchargé n'est jamais exécuté.
// Politesse : une requête par seconde au plus, User-Agent clair (adresse de config/contact.json),
// 3 pages au plus par équipe, une source est abandonnée après 5 erreurs de suite.
// Reprenable : logos/.etat-collecte.json garde ce qui est fait. Durée maximale : 4 heures.
// Résultat : logos/originaux/<id_equipe>.<ext> (jamais un fichier déjà déposé écrasé), logos/SOURCES.csv,
// logos/introuvables.csv, logos/COLLECTE.md (compte rendu de la dernière collecte).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lireCsv, ecrireCsv, cleNom, motsNom, typeReel, nettoyerSvg, POIDS_MAX_ORIGINAL, LARGEUR_MIN } from './logos-commun.mjs';

export const INTERVALLE_MS = 1000;
export const ERREURS_MAX_SOURCE = 5;
export const PAGES_MAX_EQUIPE = 3;
export const DUREE_MAX_MIN = 240;
// nom_officiel et clCod : remplis par collecter-logos-fff.mjs (logos de la FFF), gardés ici
export const COLONNES_SOURCES = ['equipe', 'fichier', 'page', 'image', 'date', 'source', 'nom_officiel', 'clCod'];
export const COLONNES_INTROUVABLES = ['equipe', 'nom', 'sport', 'raison'];
export const COLONNES_PAGES = ['id_equipe', 'type', 'url'];

// Sites des fédérations reconnus (pages officielles des résultats)
export const FEDERATIONS = [
  { nom: 'FFF', domaines: ['fff.fr'] },
  { nom: 'FFBB', domaines: ['ffbb.com', 'ffbb.app'] },
  { nom: 'FFHandball', domaines: ['ffhandball.fr'] },
  { nom: 'FFvolley', domaines: ['ffvb.org', 'ffvolley.org'] },
];
const RESEAUX = { facebook: ['facebook.com', 'fb.com'], instagram: ['instagram.com'] };
const domaineDe = url => { try { return new URL(url).hostname.toLowerCase(); } catch { return ''; } };
const sousDomaine = (hote, domaines) => domaines.some(d => hote === d || hote.endsWith(`.${d}`));
export const federationDe = url => FEDERATIONS.find(f => sousDomaine(domaineDe(url), f.domaines)) || null;

// ── Lecture d'une page HTML (sans l'exécuter : simple lecture du texte) ──
const decoder = t => String(t || '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
const attribut = (balise, nom) => { const m = new RegExp(`\\s${nom}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(balise); return m ? decoder(m[2] ?? m[3] ?? m[4] ?? '') : ''; };
export function lirePage(html, adresse) {
  const abs = u => { if (!String(u || '').trim()) return null; try { return new URL(u, adresse).href; } catch { return null; } };
  const texte = decoder(String(html).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
  const titre = decoder((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html) || [])[1] || '').trim();
  const meta = nom => { for (const [b] of String(html).matchAll(/<meta\b[^>]*>/gi)) if ([attribut(b, 'property'), attribut(b, 'name')].includes(nom)) return attribut(b, 'content'); return ''; };
  const liens = [...String(html).matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].map(([, a, contenu]) => ({
    url: abs(attribut(` ${a}`, 'href')), texte: decoder(contenu.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim(),
    titre: attribut(` ${a}`, 'title'), alt: [...contenu.matchAll(/<img\b[^>]*>/gi)].map(([i]) => attribut(i, 'alt')).join(' '),
  })).filter(l => l.url && /^https?:/.test(l.url));
  const images = [...String(html).matchAll(/<img\b[^>]*>/gi)].map(([b]) => ({
    url: abs(attribut(b, 'src') || attribut(b, 'data-src')), alt: attribut(b, 'alt'), classe: attribut(b, 'class'), balise: b,
  })).filter(i => i.url && /^https?:/.test(i.url));
  return { texte, titre, ogImage: meta('og:image') ? abs(meta('og:image')) : null, ogTitre: decoder(meta('og:title')), liens, images };
}

// Le club figure-t-il sur la page ? Tous ses mots significatifs, ou sa ville et son sport.
export function clubSurPage(equipe, page) {
  const mots = new Set(motsNom(`${page.titre} ${page.ogTitre} ${page.texte}`));
  const cle = cleNom(equipe.equipe).split(' ').filter(Boolean);
  if (cle.length && cle.every(m => mots.has(m))) return true;
  const ville = cleNom(equipe.ville || '').split(' ').filter(Boolean);
  return ville.length > 0 && ville.every(m => mots.has(m)) && motsNom(equipe.sport || '').some(m => mots.has(m));
}
// Lien de la page de compétition vers la page du club : son texte (ou titre, ou image) porte le nom du club
const lienDuClub = (equipe, lien) => {
  const cle = cleNom(equipe.equipe);
  if (!cle) return false;
  let chemin = '';
  try { chemin = decodeURIComponent(new URL(lien.url).pathname).replace(/[-_/]/g, ' '); } catch { /* adresse mal formée : ignorée */ }
  const mots = new Set(motsNom(`${lien.texte} ${lien.titre} ${lien.alt} ${chemin}`));
  return cle.split(' ').every(m => mots.has(m));
};
// Liens de la page de départ vers les compétitions de l'équipe (mots du nom de la compétition, ou « Guyane »)
const MOTS_VIDES_COMPET = new Set(['masculine', 'masculin', 'feminine', 'feminin', 'seniors', 'senior', 'coupe', 'championnat', 'division', 'poule']);
export function pagesCompetition(equipe, liens) {
  const noms = String(equipe.competitions || '').split(';').map(c => motsNom(c).filter(m => !MOTS_VIDES_COMPET.has(m))).filter(m => m.length);
  const score = l => {
    const mots = new Set(motsNom(`${l.texte} ${l.titre}`));
    if (noms.some(n => n.every(m => mots.has(m)))) return 2;
    return mots.has('guyane') ? 1 : 0;
  };
  return [...new Set(liens.map(l => ({ url: l.url, s: score(l) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s).map(x => x.url))];
}
// Adresse d'image sans ses réglages (?height=…) : sert à reconnaître une même image
export const cleImage = url => { try { const u = new URL(url); return `${u.host}${u.pathname}`; } catch { return String(url); } };
// Certains sites (FFBB) servent l'image en AVIF, format non accepté : on demande au MÊME serveur
// la même image en WebP, réglage prévu par ce serveur (paramètre format=). Rien n'est contourné.
export function versFormatAccepte(url) {
  try {
    const u = new URL(url);
    if (/^avif$/i.test(u.searchParams.get('format') || '')) u.searchParams.set('format', 'webp');
    return u.href;
  } catch { return url; }
}
// Image du logo sur la page du club : texte alternatif au nom du club, ou image marquée « logo », sinon og:image.
// Les images déjà présentes sur la page de départ (bandeau, logo de la fédération) sont écartées.
export function imagesCandidates(equipe, page, aEcarter = new Set()) {
  const cle = cleNom(equipe.equipe).split(' ').filter(Boolean);
  const auNom = i => cle.length && cle.every(m => motsNom(i.alt).includes(m));
  const marquee = i => /logo|blason|embleme|ecusson|crest/i.test(`${i.alt} ${i.classe} ${i.url}`);
  const liste = [
    ...page.images.filter(i => auNom(i)),
    ...page.images.filter(i => marquee(i) && !auNom(i)),
    ...(page.ogImage ? [{ url: page.ogImage, alt: 'og:image' }] : []),
  ].map(i => i.url).filter(u => !aEcarter.has(u));
  return [...new Set(liste)];
}

// ── Contrôle d'un fichier téléchargé ──
// Renvoie { ok, ext, donnees, largeur, raison }. lireDimensions : (buffer) → { width } (sharp), injectable.
export async function controlerImage(buf, lireDimensions) {
  if (!buf || !buf.length) return { ok: false, raison: 'fichier vide' };
  if (buf.length > POIDS_MAX_ORIGINAL) return { ok: false, raison: 'plus de 2 Mo' };
  const type = typeReel(buf);
  if (!type) return { ok: false, raison: 'pas une image PNG, JPG, WebP ou SVG (premiers octets)' };
  if (type === 'svg') {
    const propre = nettoyerSvg(buf.toString('utf8'));
    if (!propre) return { ok: false, raison: 'SVG refusé (script, image ou lien externe)' };
    return { ok: true, ext: 'svg', donnees: Buffer.from(propre, 'utf8'), largeur: null };
  }
  let largeur = 0;
  try { largeur = (await lireDimensions(buf)).width || 0; } catch { return { ok: false, raison: 'image illisible' }; }
  if (largeur < LARGEUR_MIN) return { ok: false, raison: `trop petite (${largeur} px de large, ${LARGEUR_MIN} au moins)` };
  return { ok: true, ext: type, donnees: buf, largeur };
}

// ── Accès au réseau : une requête par seconde, User-Agent clair, taille limitée ──
export function creerReseau({ userAgent, intervalleMs = INTERVALLE_MS, fetchFn = globalThis.fetch, attendre = ms => new Promise(r => setTimeout(r, ms)), horloge = Date.now } = {}) {
  let derniere = -Infinity;
  let requetes = 0;
  return {
    get requetes() { return requetes; },
    async lire(url, { maxOctets = POIDS_MAX_ORIGINAL + 1 } = {}) {
      const ecart = horloge() - derniere;
      if (ecart < intervalleMs) await attendre(intervalleMs - ecart);
      derniere = horloge();
      requetes++;
      const rep = await fetchFn(url, { headers: { 'User-Agent': userAgent, Accept: '*/*' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
      const corps = [];
      let total = 0;
      if (rep.body && rep.body.getReader) {
        const lecteur = rep.body.getReader();
        for (;;) {
          const { done, value } = await lecteur.read();
          if (done) break;
          total += value.length;
          if (total > maxOctets) { await lecteur.cancel(); break; }
          corps.push(Buffer.from(value));
        }
      } else corps.push(Buffer.from(await rep.arrayBuffer()));
      return { statut: rep.status, url: rep.url || url, type: rep.headers.get('content-type') || '', corps: Buffer.concat(corps), tropGros: total > maxOctets,
        refusProxy: rep.status === 403 && /not in allowlist|agent-proxy/i.test(Buffer.concat(corps).toString('utf8').slice(0, 2000)) };
    },
  };
}

// Page de connexion ou de blocage (réseaux sociaux…) : on n'insiste pas
export const pageBloquee = (rep, texte = '') => rep.statut === 401 || rep.statut === 403 || rep.statut === 429
  || /\/login|\/accounts\/login|checkpoint|captcha/i.test(rep.url || '')
  || /captcha|connectez-vous pour|log in to (see|continue)|se connecter pour/i.test(String(texte).slice(0, 20000));

// ── La collecte ──
// options : { equipes (lignes ATTENDUS « manquant »), departs ({ sport → url }), pages (lignes pages-officielles),
//   reseau, lireDimensions, etat, dossier, deposes (Set des id déjà déposés), echeance (ms), maintenant () → Date,
//   ecrireFichier (chemin, données), journal (texte) }
export async function collecter(o) {
  const etat = o.etat;
  etat.equipes ||= {}; etat.sources ||= {}; etat.trouves ||= []; etat.erreurs ||= []; etat.imagesClubs ||= {}; etat.imagesCommunes ||= {};
  const sourceEtat = nom => (etat.sources[nom] ||= { requetes: 0, erreursDeSuite: 0, erreurs: 0, arretee: false, refus: 0, trouves: 0 });
  const cachePages = new Map();
  let arretEcheance = false;

  async function lirePageSource(nomSource, url) {
    const s = sourceEtat(nomSource);
    if (s.arretee) return null;
    if (cachePages.has(url)) return cachePages.get(url);
    let rep;
    try { rep = await o.reseau.lire(url, { maxOctets: 3 * 1024 * 1024 }); s.requetes++; }
    catch (e) { s.requetes++; return erreur(nomSource, url, `réseau : ${e.cause?.code || e.name || e.message}`); }
    if (rep.refusProxy) { s.refus++; return erreur(nomSource, url, 'accès refusé (réseau de l’ordinateur de travail)'); }
    const html = rep.corps.toString('utf8');
    if (pageBloquee(rep, html)) { s.refus++; return erreur(nomSource, url, `accès refusé ou connexion demandée (HTTP ${rep.statut})`); }
    if (rep.statut >= 400) return erreur(nomSource, url, `HTTP ${rep.statut}`);
    s.erreursDeSuite = 0;
    const page = { ...lirePage(html, rep.url), url: rep.url };
    cachePages.set(url, page);
    return page;
  }
  function erreur(nomSource, url, raison) {
    const s = sourceEtat(nomSource);
    s.erreurs++; s.erreursDeSuite++;
    etat.erreurs.push({ source: nomSource, url, raison, date: o.maintenant().toISOString() });
    if (s.erreursDeSuite >= ERREURS_MAX_SOURCE && !s.arretee) { s.arretee = true; s.raisonArret = `${ERREURS_MAX_SOURCE} erreurs de suite (dernière : ${raison})`; }
    cachePages.set(url, null);
    return null;
  }
  async function essayerImages(equipe, nomSource, page, images) {
    const club = cleNom(equipe.equipe);
    for (const brute of images.slice(0, 2)) {
      const url = versFormatAccepte(brute);
      // Même image déjà prise pour un AUTRE club : c'est une image générique (logo de la ligue, image par défaut)
      const cle = cleImage(url);
      if (etat.imagesClubs[cle] && etat.imagesClubs[cle] !== club) {
        etat.imagesCommunes[cle] = true;
        etat.equipes[equipe.id_equipe].rejets.push(`${url} : même image que pour un autre club (image générique)`);
        continue;
      }
      let rep;
      try { rep = await o.reseau.lire(url); sourceEtat(nomSource).requetes++; }
      catch (e) { erreur(nomSource, url, `réseau : ${e.cause?.code || e.message}`); continue; }
      if (rep.refusProxy || rep.statut >= 400) { erreur(nomSource, url, rep.refusProxy ? 'accès refusé' : `HTTP ${rep.statut}`); continue; }
      if (rep.tropGros) { etat.equipes[equipe.id_equipe].rejets.push(`${url} : plus de 2 Mo`); continue; }
      const c = await controlerImage(rep.corps, o.lireDimensions);
      if (!c.ok) { etat.equipes[equipe.id_equipe].rejets.push(`${url} : ${c.raison}`); continue; }
      etat.imagesClubs[cle] = club;
      return { ...c, image: rep.url || url, page: page.url };
    }
    return null;
  }

  for (const equipe of o.equipes) {
    const id = equipe.id_equipe;
    if (etat.equipes[id]?.fait) continue;
    if (o.maintenant().getTime() >= o.echeance) { arretEcheance = true; break; }
    const suivi = etat.equipes[id] = { fait: false, pages: 0, rejets: [], raison: '' };
    if (o.deposes.has(id)) { Object.assign(suivi, { fait: true, resultat: 'depose' }); continue; }
    let trouve = null;
    const pagesEquipe = (o.pages || []).filter(p => p.id_equipe === id && /^https?:\/\//i.test(p.url || ''));

    // 1. Fédération : page de compétition du sport, puis pages du club liées depuis celle-ci (même fédération)
    const etapes = [];
    const depart = o.departs[equipe.sport_id];
    const fed = depart && federationDe(depart);
    if (fed) etapes.push({ source: `web : ${domaineDe(depart)}`, depart, federation: fed });
    for (const p of pagesEquipe.filter(p => p.type === 'federation' && federationDe(p.url))) etapes.push({ source: `web : ${domaineDe(p.url)}`, direct: p.url });
    // 2. Site officiel du club ; 3. Facebook, Instagram (pages indiquées par l'association)
    for (const p of pagesEquipe.filter(p => p.type === 'club')) etapes.push({ source: `web : ${domaineDe(p.url)}`, direct: p.url, club: true });
    for (const reseau of ['facebook', 'instagram']) {
      for (const p of pagesEquipe.filter(p => p.type === reseau && sousDomaine(domaineDe(p.url), RESEAUX[reseau]))) etapes.push({ source: `web : ${reseau}`, direct: p.url, social: true });
    }
    if (!etapes.length) suivi.raison = 'aucune page officielle connue pour ce sport ou ce club';

    for (const e of etapes) {
      if (trouve || suivi.pages >= PAGES_MAX_EQUIPE) break;
      if (sourceEtat(e.source).arretee) { suivi.raison ||= `source abandonnée : ${e.source}`; continue; }
      let pagesClub = [];
      let ecarter = new Set();
      if (e.depart) {
        const p0 = await lirePageSource(e.source, e.depart);
        if (!p0) { suivi.raison = `page de compétition inaccessible (${e.source})`; continue; }
        ecarter = new Set([...p0.images.map(i => i.url), p0.ogImage].filter(Boolean));
        const memeFed = l => federationDe(l.url) === e.federation;
        pagesClub = [...new Set(p0.liens.filter(l => memeFed(l) && lienDuClub(equipe, l)).map(l => l.url))];
        // Pas de lien vers le club : on descend d'un niveau, vers les pages de SES compétitions (ou « Guyane »),
        // 2 au plus ; ces pages sont lues une seule fois pour toutes les équipes.
        if (!pagesClub.length) {
          for (const url of pagesCompetition(equipe, p0.liens.filter(memeFed)).slice(0, 2)) {
            const p1 = await lirePageSource(e.source, url);
            if (p1) pagesClub.push(...p1.liens.filter(l => memeFed(l) && lienDuClub(equipe, l)).map(l => l.url));
          }
          pagesClub = [...new Set(pagesClub)];
        }
        if (!pagesClub.length) { suivi.raison = `club introuvable sur les pages de compétition (${e.source})`; continue; }
      } else pagesClub = [e.direct];
      for (const url of pagesClub) {
        if (trouve || suivi.pages >= PAGES_MAX_EQUIPE) break;
        suivi.pages++;
        const page = await lirePageSource(e.source, url);
        if (!page) { suivi.raison = `page inaccessible ou connexion demandée (${e.source})`; continue; }
        if (!clubSurPage(equipe, page)) { suivi.raison = `le nom du club ne figure pas sur la page (${url})`; continue; }
        const images = e.social ? (page.ogImage ? [page.ogImage] : []) : imagesCandidates(equipe, page, ecarter);
        if (!images.length) { suivi.raison = `aucun logo sur la page du club (${url})`; continue; }
        trouve = await essayerImages(equipe, e.source, page, images);
        if (trouve) trouve.source = e.source;
        else suivi.raison = `logo refusé : ${suivi.rejets.slice(-1)[0] || 'aucune image valable'}`;
      }
    }
    if (trouve) {
      const fichier = `${id}.${trouve.ext}`;
      o.ecrireFichier(path.join(o.dossier, fichier), trouve.donnees);
      sourceEtat(trouve.source).trouves++;
      const ligne = { equipe: id, fichier: `logos/originaux/${fichier}`, page: trouve.page, image: trouve.image, date: o.maintenant().toISOString().slice(0, 10), source: trouve.source };
      etat.trouves.push(ligne);
      Object.assign(suivi, { fait: true, resultat: 'trouve', fichier, raison: '' });
    } else {
      Object.assign(suivi, { fait: true, resultat: 'introuvable', raison: suivi.raison || 'aucun logo trouvé sur les pages officielles' });
    }
    o.journal?.(`${trouve ? '✓' : '·'} ${id}${trouve ? ` ← ${trouve.source}` : ` : ${suivi.raison}`}`);
    o.sauver?.();
  }
  // Images retrouvées chez plusieurs clubs : aucune n'est gardée (fichiers téléchargés retirés)
  for (const t of [...etat.trouves]) {
    if (!etat.imagesCommunes[cleImage(t.image)]) continue;
    o.supprimerFichier?.(path.join(o.dossier, path.basename(t.fichier)));
    etat.trouves.splice(etat.trouves.indexOf(t), 1);
    if (etat.sources[t.source]?.trouves > 0) etat.sources[t.source].trouves--;
    Object.assign(etat.equipes[t.equipe], { resultat: 'introuvable', fichier: '', raison: `logo refusé : même image que pour d’autres clubs (image générique) — ${t.image}` });
    o.journal?.(`✗ ${t.equipe} : image générique retirée`);
  }
  o.sauver?.();
  return { arretEcheance };
}

// ── Programme principal ──
async function principal() {
  const racine = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const R = (...p) => path.join(racine, ...p);
  const args = process.argv.slice(2);
  const option = nom => { const i = args.indexOf(`--${nom}`); return i < 0 ? null : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
  const debut = new Date();
  const dureeMax = Math.min(Number(option('duree-max')) || DUREE_MAX_MIN, DUREE_MAX_MIN);

  if (!fs.existsSync(R('logos/ATTENDUS.csv'))) { console.error('Lancez d’abord : node outils/preparer-logos.mjs'); process.exit(1); }
  let sharp;
  try { sharp = (await import('sharp')).default; } catch { console.error('Outil d’images absent. Dans le dossier yanasports-app : npm install'); process.exit(1); }

  const contact = fs.existsSync(R('config/contact.json')) ? JSON.parse(fs.readFileSync(R('config/contact.json'), 'utf8')) : {};
  const adresse = String(contact.adresse || '').trim();
  const userAgent = adresse ? `Yanasports logo import, contact : ${adresse}` : 'Yanasports';
  const sources = JSON.parse(fs.readFileSync(R('config/sources.json'), 'utf8'));
  const departs = Object.fromEntries(Object.entries(sources.sources_par_sport || {}).map(([sp, s]) => [sp, s.url]).filter(([, u]) => u));
  if (!fs.existsSync(R('logos/pages-officielles.csv'))) fs.writeFileSync(R('logos/pages-officielles.csv'), ecrireCsv(COLONNES_PAGES, []));
  const pages = lireCsv(fs.readFileSync(R('logos/pages-officielles.csv'), 'utf8'));

  const NOMS = { Football: 'football', Futsal: 'futsal', Basketball: 'basketball', Handball: 'handball', 'Volley-ball': 'volleyball', Volleyball: 'volleyball' };
  let equipes = lireCsv(fs.readFileSync(R('logos/ATTENDUS.csv'), 'utf8')).filter(l => l.statut === 'manquant')
    .map(l => ({ ...l, sport_id: NOMS[l.sport] || l.id_equipe.split('-')[0] }));
  if (typeof option('equipe') === 'string') equipes = equipes.filter(e => e.id_equipe === option('equipe'));

  const dossier = R('logos/originaux');
  fs.mkdirSync(dossier, { recursive: true });
  // Fichiers déjà présents dans logos/originaux/ sous le nom attendu : jamais écrasés
  const deposes = new Set(fs.readdirSync(dossier).map(f => f.replace(/\.[^.]+$/, '')));
  const fichierEtat = R('logos/.etat-collecte.json');
  const etat = !option('recommencer') && fs.existsSync(fichierEtat) ? JSON.parse(fs.readFileSync(fichierEtat, 'utf8')) : { premiereCollecte: debut.toISOString() };
  etat.derniereCollecte = debut.toISOString();
  // Une nouvelle collecte redonne leur chance aux sources abandonnées la fois précédente
  for (const s of Object.values(etat.sources || {})) { s.arretee = false; s.erreursDeSuite = 0; }
  const sauver = () => fs.writeFileSync(fichierEtat, JSON.stringify(etat, null, 2));

  const reseau = creerReseau({ userAgent });
  const ecritsIci = new Set();
  console.log(`Collecte : ${equipes.length} équipe(s) sans logo, ${dureeMax} min au plus, User-Agent « ${userAgent} ».`);
  const { arretEcheance } = await collecter({
    equipes, departs, pages, reseau, etat, dossier, deposes, sauver,
    lireDimensions: buf => sharp(buf).metadata(),
    echeance: debut.getTime() + dureeMax * 60000, maintenant: () => new Date(),
    ecrireFichier: (f, d) => { if (!fs.existsSync(f)) { fs.writeFileSync(f, d); ecritsIci.add(f); } },
    supprimerFichier: f => { if (ecritsIci.has(f) || fs.existsSync(f) && !deposes.has(path.basename(f).replace(/\.[^.]+$/, ''))) fs.rmSync(f, { force: true }); },
    journal: t => console.log(`  ${t}`),
  });
  sauver();

  // logos/SOURCES.csv (provenance de chaque fichier venu du web) et logos/introuvables.csv
  const anciennes = fs.existsSync(R('logos/SOURCES.csv')) ? lireCsv(fs.readFileSync(R('logos/SOURCES.csv'), 'utf8')) : [];
  const parEquipe = new Map(anciennes.map(l => [l.equipe, l]));
  for (const t of etat.trouves) if (!parEquipe.has(t.equipe)) parEquipe.set(t.equipe, t);
  fs.writeFileSync(R('logos/SOURCES.csv'), ecrireCsv(COLONNES_SOURCES, [...parEquipe.values()].sort((a, b) => a.equipe.localeCompare(b.equipe))));
  const toutes = lireCsv(fs.readFileSync(R('logos/ATTENDUS.csv'), 'utf8'));
  const introuvables = toutes.filter(l => etat.equipes?.[l.id_equipe]?.resultat === 'introuvable')
    .map(l => ({ equipe: l.id_equipe, nom: l.equipe, sport: l.sport, raison: etat.equipes[l.id_equipe].raison }));
  fs.writeFileSync(R('logos/introuvables.csv'), ecrireCsv(COLONNES_INTROUVABLES, introuvables));

  // Compte rendu de la collecte
  const fin = new Date();
  const duree = Math.round((fin - debut) / 60000);
  const parSource = Object.entries(etat.sources || {});
  const md = [`# Collecte des logos — ${fin.toISOString().slice(0, 16).replace('T', ' ')} (UTC)`, '',
    `- Durée : ${duree} min${arretEcheance ? ` — **arrêtée à l'échéance de ${dureeMax} min**, relancez pour continuer` : ''}.`,
    `- User-Agent : « ${userAgent} ». Requêtes : ${reseau.requetes} (une par seconde au plus).`,
    `- Équipes traitées : ${Object.values(etat.equipes || {}).filter(e => e.fait).length} ; logos trouvés (toutes collectes) : ${etat.trouves.length} ; introuvables : ${introuvables.length}.`,
    '', '| Source | Requêtes | Logos trouvés | Erreurs | Accès refusés | État |', '|---|---|---|---|---|---|',
    ...parSource.map(([n, s]) => `| ${n} | ${s.requetes} | ${s.trouves} | ${s.erreurs} | ${s.refus} | ${s.arretee ? `abandonnée : ${s.raisonArret}` : 'ok'} |`),
    '', '## Dernières erreurs', '', ...(etat.erreurs || []).slice(-30).map(e => `- ${e.source} — ${e.url} : ${e.raison}`), ''].join('\n');
  fs.writeFileSync(R('logos/COLLECTE.md'), md);
  console.log(`\n${etat.trouves.length} logo(s) trouvé(s), ${introuvables.length} introuvable(s). Compte rendu : logos/COLLECTE.md`);
  console.log('Ensuite : node outils/preparer-logos.mjs, puis ouvrez logos/apercu.html pour contrôler.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await principal();
