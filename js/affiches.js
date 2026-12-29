// Accueil : « Les affiches de la semaine » (3 matchs du week-end) et « Nos collaborations » (vignettes à faire défiler).
// Réglages : config/photos-choix.json, clés « affiches_semaine » et « vignettes_clubs » (docs/PHOTOS-PLACEMENTS.md).

import * as T from './temps.js';
import { h, pastille, couleursDuMatch, scoreVisible, resultatEnAttente, libelleClub, sectionDe } from './composants.js';
import { picto } from './pictos.js';
import { choixCourant, listeChoix, premiereAdmise, estSelectionGuyane, imgPhoto, styleVoile } from './photos.js';

const simple = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
// Niveau de compétition, du plus haut au plus bas (début du nom) ; tout le reste vient après, à égalité
const NIVEAUX = [/^regional 1\b/, /^coupe de guyane\b/, /^prenationale\b/, /^pre nationale\b/];
export function niveauCompetition(nom) {
  const n = simple(nom), i = NIVEAUX.findIndex(re => re.test(n));
  return i < 0 ? NIVEAUX.length : i;
}

// Les matchs à l'affiche : vendredi à dimanche (heure de Guyane), par niveau puis par heure, 3 au plus.
// forces : identifiants écrits dans « affiches_semaine » (la fin de l'adresse d'une fiche de match) ; un match forcé
// d'une semaine passée ou introuvable est ignoré, et le choix redevient automatique s'il n'en reste aucun.
export function affichesDeLaSemaine(M, forces = [], maintenant = T.maintenant()) {
  const { debut, fin } = T.bornesWeekEnd(maintenant);
  const lundi = T.decalerJour(debut, -4);
  const choisis = [...new Set(Array.isArray(forces) ? forces : [])].map(id => M.matchsParId.get(String(id).trim()))
    .filter(m => m && m.date && T.cleJour(m.date) >= lundi);
  if (choisis.length) return choisis.slice(0, 3);
  return M.matchs.filter(m => m.date && ['a_venir', 'en_cours', 'termine'].includes(m.statut)
      && T.cleJour(m.date) >= debut && T.cleJour(m.date) <= fin)
    .sort((a, b) => niveauCompetition(a.competition.nom) - niveauCompetition(b.competition.nom)
      || a.date - b.date || a.id.localeCompare(b.id)).slice(0, 3);
}

// Photo d'une affiche : une photo d'une des deux équipes, sinon une photo du sport (jamais un sportif nommé,
// jamais une photo déjà à l'écran) ; sinon null : pictogramme du sport sur le motif de la charte.
function photoAffiche(m) {
  const c = choixCourant();
  const selection = c && c.selection_guyane && c.selection_guyane.photo;
  const reserve = (listeChoix('tuiles', m.competition.sportId) || []).at(-1); // gardée pour le carré du sport
  const ids = estSelectionGuyane(m) ? [selection]
    : [...[m.domicile, m.exterieur].flatMap(x => (x.equipe && listeChoix('equipes', x.equipe.id)) || []),
      ...(listeChoix('bandes', m.competition.id, m.competition.sportId) || []).filter(id => id !== reserve)].filter(id => id !== selection);
  return premiereAdmise(ids, ['4x5', '16x9'], { type: 'affiche', sport: m.competition.sportId, categorie: m.competition.categorie || '' });
}

function affiche(m) {
  const p = photoAffiche(m), couleurs = couleursDuMatch(m), nom = c => (c.equipe ? c.equipe.nomCourt || c.equipe.nom : c.texte);
  const centre = scoreVisible(m) ? `${m.scoreDom} – ${m.scoreExt}` : m.heureInconnue || resultatEnAttente(m) ? '–' : T.heure(m.date);
  const equipe = (c, cle) => h`<span class="affiche-equipe ${cle}">${pastille(c.equipe, c.texte, 44, couleurs[cle])}<span>${nom(c)}</span></span>`;
  return h`<a class="affiche${p ? ' avec-photo' : ''}" data-sport="${m.competition.sportId}" href="#/match/${encodeURIComponent(m.id)}"${styleVoile(p)}>
    <span class="affiche-photo">${p ? imgPhoto(p, { sizes: '(min-width: 720px) 160px, 210px', cible: { x: 46, y: 34 }, decorative: true }) : picto(m.competition.sportId, 72)}</span>
    <span class="affiche-trait" aria-hidden="true"></span>
    <span class="affiche-comp"><b>${m.competition.court}</b><span>${T.dateCourte(m.date)}</span></span>
    <span class="affiche-centre">${centre}</span>
    <span class="affiche-equipes">${equipe(m.domicile, 'dom')}${equipe(m.exterieur, 'ext')}</span>
  </a>`;
}

const bloc = (id, titre, contenu) => h`<section class="section" aria-labelledby="${id}"><h2 id="${id}">${titre}</h2>${contenu}</section>`;

export function blocAffiches(M) {
  const c = choixCourant(), matchs = affichesDeLaSemaine(M, c && c.affiches_semaine);
  return matchs.length ? bloc('t-affiches', matchs.length > 1 ? 'Les affiches de la semaine' : 'L’affiche de la semaine',
    h`<div class="affiches" data-nombre="${matchs.length}" data-groupe-photos>${matchs.map(affiche)}</div>`) : '';
}

// Bande de vignettes carrées : une par club cité dans « vignettes_clubs ». Deux équipes d'un même club (masculine et
// féminine) : leurs photos alternent chaque jour. La page du club s'ouvre sur le sport de la photo (?d=…).
// « vignettes_photos » : photo préférée d'une équipe pour cette bande.
// Une photo déjà à l'écran n'est reprise que si le club n'en a pas d'autre ; moins de 3 vignettes : bloc masqué.
export function blocVignettes(M, maintenant = T.maintenant()) {
  const c = choixCourant(), jour = T.numeroJour(T.cleJour(maintenant)) || 0, clubs = new Map();
  for (const id of (c && Array.isArray(c.vignettes_clubs) ? c.vignettes_clubs : [])) {
    const eq = M.equipes.get(id);
    if (eq) clubs.set(eq.club, [...(clubs.get(eq.club) || []), eq]);
  }
  const vignettes = [...clubs].map(([club, eqs]) => {
    const d = jour % eqs.length;
    const ordre = [...eqs.slice(d), ...eqs.slice(0, d)];
    for (const reprise of [false, true]) for (const eq of ordre) {
      const p = premiereAdmise([...((c.vignettes_photos || {})[eq.id] || []), ...(listeChoix('equipes', eq.id) || [])], '1x1', { type: 'vignette', sport: eq.sportId }, { contexte: eq.nom, reprise });
      if (p) return { club, eq, p };
    }
    return null;
  }).filter(Boolean);
  return vignettes.length >= 3 ? bloc('t-clubs', 'Nos collaborations', h`<div class="vignettes-clubs" data-groupe-photos>${vignettes.map(({ club, eq, p }) =>
    h`<a class="vignette-club" href="#/club/${encodeURIComponent(club.id)}${club.equipes.length > 1 ? `?d=${sectionDe(eq)}` : ''}">${imgPhoto(p, { sizes: '116px', decorative: true })}<b>${club.nom}</b><span>${libelleClub(M, club)}</span></a>`)}</div>`) : '';
}
