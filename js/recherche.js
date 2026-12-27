// Recherche : un club, une compétition, un match, un sportif. Chargée seulement à l'ouverture (loupe de l'en-tête).
// Tout se passe sur le téléphone, avec les données déjà chargées : la recherche marche aussi hors connexion.
// Le champ de saisie est dans index.html (barre-recherche) ; js/app.js relance l'affichage à chaque lettre.

import * as T from './temps.js';
import { normaliser, STATUTS } from './donnees.js';
import { distance } from './controle.js';
import { h, carteMatch, carteSportif, pastille, libelleSection, resultatEnAttente } from './composants.js';
import { picto, etatVide } from './pictos.js';

const enc = encodeURIComponent;
const MOTS_VIDES = new Set(['contre', 'vs', 'et', 'de', 'du', 'des', 'la', 'le', 'les', 'd', 'l', 'a', 'au', 'aux', 'match', 'matchs', 'club', 'equipe']);
// Noms d'usage que la feuille n'écrit pas (nom normalisé → mots ajoutés)
const AUTRES_NOMS = { 'as et matoury': 'etoile', aom: 'aigles or mana', ajse: 'association jeunesse sportive educative', rhk: 'remire handball', 'us matoury': 'union sportive usm', 'usl montjoly': 'union sportive litteraire uslm' };
const MOIS = ['janv', 'fev', 'mars', 'avr', 'mai', 'juin', 'juil', 'aout', 'sept', 'oct', 'nov', 'dec'];

// Mots d'un nom, avec son sigle : « C.S.C. DE CAYENNE » → csc, cayenne, cscc ; « UNION SPORTIVE DE MATOURY » → … usm
export function motsDuNom(nom) {
  const n = normaliser(nom), mots = n.split(' ').filter(Boolean);
  const utiles = mots.filter(m => !MOTS_VIDES.has(m) && !/^\d+$/.test(m));
  const sigle = utiles.length > 1 ? (utiles[0].length <= 4 ? utiles[0] : utiles[0][0]) + utiles.slice(1).map(m => m[0]).join('') : '';
  return [...mots, sigle, ...(AUTRES_NOMS[n] || '').split(' ')].filter(Boolean);
}
const motsSimples = (...textes) => normaliser(textes.filter(Boolean).join(' ')).split(' ').filter(Boolean);

// Un nombre ou une lettre seule : mot entier ; sinon le début du mot suffit
const contient = (mots, cherche) => cherche.length === 1 || /^\d+$/.test(cherche) ? mots.has(cherche) : [...mots].some(m => m.startsWith(cherche));
const tous = (mots, cherches) => cherches.every(c => contient(mots, c));

const index = new WeakMap(); // un index par modèle de données
function indexer(M) {
  if (index.has(M)) return index.get(M);
  const nomSport = id => (M.sportsParId.get(id) || { nom: id }).nom;
  const genre = c => (c === 'feminin' ? 'feminin feminine femmes' : 'masculin masculine hommes');
  const motsEquipe = new Map([...M.equipes.values()].map(e => [e, [...motsDuNom(e.nom), ...motsDuNom(e.nomCourt), ...(e.club ? motsDuNom(e.club.nom) : [])]]));
  const motsComp = new Map(M.competitions.map(c => [c, motsSimples(c.nom, c.titre, c.court, nomSport(c.sportId), c.type !== 'coupe' && genre(c.categorie))]));
  const i = {
    clubs: [...M.clubs.values()].map(club => ({ club, mots: new Set([...motsDuNom(club.nom), ...club.equipes.flatMap(e => motsEquipe.get(e) || [])]) })),
    competitions: M.competitions.map(c => ({ competition: c, mots: new Set(motsComp.get(c)) })),
    matchs: M.matchs.map(m => {
      const equipes = new Set([m.domicile, m.exterieur].flatMap(c => [...motsDuNom(c.texte), ...((c.equipe && motsEquipe.get(c.equipe)) || [])]));
      const jour = m.date ? T.cleJour(m.date) : '';
      return { match: m, jour, equipes, mots: new Set([...equipes, ...motsComp.get(m.competition),
        ...motsSimples(m.lieu && m.lieu.nom, m.lieu && m.lieu.commune, STATUTS[m.statut].texte, m.date && T.dateLongue(m.date).replace(/\b\d{1,2}\b/, ''))]) };
    }),
    sportifs: M.sportifs.map(s => ({ sportif: s, mots: new Set(motsSimples(s.nom, s.club, s.pays, s.ville, s.sport && s.sport.nom)) })),
  };
  index.set(M, i);
  return i;
}

// « 14 novembre », « 14/11 », « demain » : le jour cherché (jour et mois), et le texte sans la date
export function lireJour(texte, maintenant = T.maintenant()) {
  const deux = n => String(n).padStart(2, '0');
  const chiffres = /\b(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\b/.exec(texte);
  if (chiffres && +chiffres[2] >= 1 && +chiffres[2] <= 12) return { jour: `${deux(chiffres[2])}-${deux(chiffres[1])}`, reste: texte.replace(chiffres[0], ' ') };
  const n = normaliser(texte);
  const lettres = /\b(\d{1,2})(?:er)? ([a-z]{3,})\b/.exec(n);
  const mois = lettres ? MOIS.findIndex(m => lettres[2].startsWith(m)) : -1;
  if (mois >= 0) return { jour: `${deux(mois + 1)}-${deux(lettres[1])}`, reste: n.replace(lettres[0], ' ') };
  for (const [re, ecart] of [[/\baujourd ?hui\b/, 0], [/\bdemain\b/, 1], [/\bhier\b/, -1]]) {
    if (re.test(n)) return { jour: T.decalerJour(T.cleJour(maintenant), ecart).slice(5), reste: n.replace(re, ' ') };
  }
  return { jour: null, reste: n };
}

// Cherche dans le modèle. Renvoie { clubs, competitions, aVenir, joues, reportes, sportifs, corrige }
export function chercher(M, texte) {
  const { jour, reste } = lireJour(String(texte || ''));
  const cherches = normaliser(reste).split(' ').filter(m => m && !MOTS_VIDES.has(m));
  const vide = { clubs: [], competitions: [], aVenir: [], joues: [], reportes: [], sportifs: [], corrige: '' };
  if (!cherches.length && !jour) return vide;
  const i = indexer(M);
  const essai = mots => {
    const clubs = mots.length && !jour ? i.clubs.filter(x => tous(x.mots, mots)).map(x => x.club) : [];
    const competitions = mots.length && !jour ? i.competitions.filter(x => tous(x.mots, mots)).map(x => x.competition) : [];
    const duJour = jour ? i.matchs.filter(x => x.jour.endsWith(jour)) : i.matchs;
    // Le nom d'une équipe d'abord ; sinon compétition, lieu, mois, statut…
    let ms = competitions.length ? [] : duJour.filter(x => tous(x.equipes, mots));
    if (!ms.length) ms = duJour.filter(x => tous(x.mots, mots));
    const matchs = ms.map(x => x.match).sort((a, b) => (a.date?.getTime() ?? 0) - (b.date?.getTime() ?? 0));
    const reporte = m => ['reporte', 'remis', 'a_rejouer'].includes(m.statut);
    const futur = m => !reporte(m) && !resultatEnAttente(m) && (['a_venir', 'en_cours'].includes(m.statut) || (m.statut === 'forfait' && m.date && m.date > T.maintenant()));
    return { clubs: clubs.sort((a, b) => a.nom.localeCompare(b.nom, 'fr')), competitions, aVenir: matchs.filter(futur),
      reportes: matchs.filter(reporte), joues: matchs.filter(m => !reporte(m) && !futur(m)).reverse(),
      sportifs: mots.length && !jour ? i.sportifs.filter(x => tous(x.mots, mots)).map(x => x.sportif) : [], corrige: '' };
  };
  const trouve = r => r.clubs.length + r.competitions.length + r.aVenir.length + r.joues.length + r.reportes.length + r.sportifs.length;
  const r = essai(cherches);
  if (trouve(r) || !cherches.length) return r;
  // Rien : une faute de frappe ? On remplace chaque mot inconnu par le mot connu le plus proche.
  const connus = new Set(i.matchs.flatMap(x => [...x.mots]).concat(i.sportifs.flatMap(x => [...x.mots])));
  let change = false;
  const corriges = cherches.map(c => {
    if (c.length < 4 || contient(connus, c)) return c;
    const max = c.length >= 7 ? 2 : 1;
    let mieux = null, d0 = max + 1;
    for (const m of connus) { const d = distance(c, m, max); if (d < d0) { mieux = m; d0 = d; } }
    if (mieux) change = true;
    return mieux || c;
  });
  if (!change) return r;
  const r2 = essai(corriges);
  return trouve(r2) ? { ...r2, corrige: corriges.join(' ') } : r;
}

const EXEMPLES = ['Balaté', 'Geldar COSMA', '14 novembre', 'Régional 1 F'];
const MAX = 5, MAX_REPLIES = 30;

export function vueRecherche(M, etat, route) {
  const texte = (route.params.get('q') || '').trim();
  const page = contenu => ({ titre: 'Rechercher', retour: '#/', contenu });
  const exemples = h`<p class="note">Un club, deux équipes, une date, un stade ou une compétition. Par exemple :</p>
    <nav class="puces a-la-ligne" aria-label="Exemples de recherche">${EXEMPLES.map(x => h`<a class="puce" href="#/recherche?q=${enc(x)}">${x}</a>`)}</nav>`;
  if (texte.length < 2) return page(exemples);

  const r = chercher(M, texte);
  const total = r.clubs.length + r.competitions.length + r.aVenir.length + r.joues.length + r.reportes.length + r.sportifs.length;
  if (!total) return page(h`${etatVide(`Rien trouvé pour « ${texte} ».`, { dessin: 'sifflet', photo: false })}${exemples}`);

  const bloc = (titre, liste, rendu, classe = 'liste') => liste.length ? h`<h2 class="sous-titre">${titre}</h2>
    <div class="${classe}">${liste.slice(0, MAX).map(rendu)}</div>
    ${liste.length > MAX ? h`<details class="plus-de-matchs"><summary>Voir ${liste.length - MAX > 1 ? `les ${liste.length - MAX} autres` : 'l’autre'}</summary>
      <div class="${classe}">${liste.slice(MAX, MAX + MAX_REPLIES).map(rendu)}</div>
      ${liste.length > MAX + MAX_REPLIES ? h`<p class="note">Seuls les ${MAX + MAX_REPLIES} premiers sont affichés : ajoutez un mot pour préciser.</p>` : ''}</details>` : ''}` : '';
  const ligne = (href, sportId, image, nom, detail) => h`<a class="ligne-sport"${sportId ? h` data-sport="${sportId}"` : ''} href="${href}">
    ${image}<span><strong>${nom}</strong><span class="detail">${detail}</span></span><span class="fleche" aria-hidden="true">›</span></a>`;
  return page(h`
    ${r.corrige ? h`<p class="note" role="status">Rien trouvé pour « ${texte} ». Voici les résultats pour « ${r.corrige} ».</p>` : ''}
    ${bloc(r.clubs.length > 1 ? 'Clubs' : 'Club', r.clubs, c => ligne(`#/club/${enc(c.id)}`, '', pastille(c.equipes.find(e => e.logo) || c.equipes[0]), c.nom,
      [...new Set(c.equipes.map(e => libelleSection(M, e)))].join(' · ')))}
    ${bloc(r.competitions.length > 1 ? 'Compétitions' : 'Compétition', r.competitions, c => ligne(`#/sport/${enc(c.sportId)}?c=${enc(c.id)}`, c.sportId,
      h`<span class="ligne-picto">${picto(c.sportId, 28)}</span>`, c.titre, (M.sportsParId.get(c.sportId) || {}).nom || ''))}
    ${bloc('Matchs à venir', r.aVenir, m => carteMatch(m))}
    ${bloc('Résultats', r.joues, m => carteMatch(m))}
    ${bloc('Matchs reportés', r.reportes, m => carteMatch(m))}
    ${bloc('Sportifs', r.sportifs, carteSportif)}`);
}
