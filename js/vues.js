// Les écrans de l'application. Chaque vue renvoie { titre, retour, onglet, contenu }.

import * as T from './temps.js';
import { calculerClassement, comparerAvecOfficiel, matchCompte, pointsDuMatch } from './classement.js';
import { h, brut, carteMatch, carteRencontre, carteActu, carteSportif, libelleJournee, piedSource, libelleSources, majLaPlusRecente, grouper, etoile, estFavori, resultatEnAttente, lienSur, miniLogo } from './composants.js';
import { picto, etatVide } from './pictos.js';
import { choisirEvenement, banniereEvenement } from './evenement.js';
import { suivie } from './favoris.js';
import { blocAffiches, blocVignettes } from './affiches.js';
import { photoDe, photoEmplacement, photoDecoupe, choixCourant, imgPhoto, creditPhoto, styleVoile } from './photos.js';

const parDate = (a, b) => (a.tri?.getTime() ?? Infinity) - (b.tri?.getTime() ?? Infinity);
const liste = (elements, rendu, siVide, dessin = 'calendrier') => elements.length
  ? h`<div class="liste">${elements.map(rendu)}</div>`
  : etatVide(siVide, { dessin });
// Les 6 premiers, puis « Voir les N autres » (replié)
const listeLimitee = (elements, rendu, max = 6) => h`<div class="liste">${elements.slice(0, max).map(rendu)}</div>
  ${elements.length > max ? h`<details class="plus-de-matchs"><summary>Voir les ${elements.length - max} autres</summary><div class="liste">${elements.slice(max).map(rendu)}</div></details>` : ''}`;

// Un sport est « disponible » dès qu'il a des matchs ou des épreuves dans la feuille.
export const sportDisponible = (M, sport) =>
  M.matchs.some(m => m.competition.sportId === sport.id) || M.rencontres.some(r => r.sport === sport);
const sportsTries = M => [...M.sports].sort((a, b) => sportDisponible(M, b) - sportDisponible(M, a));

// Sportifs qui jouent ce week-end (vendredi → dimanche, heure de Guyane)
export function sportifsDuWeekEnd(M) {
  const { debut, fin } = T.bornesWeekEnd();
  return M.sportifs.filter(s => s.prochain && T.cleJour(s.prochain.date) >= debut && T.cleJour(s.prochain.date) <= fin)
    .sort((a, b) => a.prochain.date - b.prochain.date);
}

// ══ ACCUEIL ══════════════════════════════════════════════════
// Ordre : événement à venir, À la une, Aujourd'hui, Les affiches de la semaine, Mes équipes, Résultats d'hier, Demain,
// les sports, Nos collaborations, Ailleurs ce week-end. Une partie vide n'est pas affichée (sauf « Aujourd'hui »).
export function vueAccueil(M, etat) {
  const maintenant = T.maintenant();
  const aujourdhui = T.cleJour(maintenant);
  const hier = T.decalerJour(aujourdhui, -1);
  const demain = T.decalerJour(aujourdhui, 1);
  const duJour = cle => M.matchs.filter(m => m.date && T.cleJour(m.date) === cle).sort(parDate);
  const rencontresDuJour = M.rencontres.filter(r => r.date && T.cleJour(r.date) === aujourdhui);
  const matchsJour = duJour(aujourdhui);
  const matchsHier = duJour(hier);
  // « Demain », ou s'il n'y a rien demain, la prochaine journée qui a des matchs
  let matchsSuite = duJour(demain).filter(m => m.statut !== 'termine');
  let titreSuite = 'Demain';
  if (!matchsSuite.length) {
    const prochain = M.matchs.filter(m => m.date && m.statut === 'a_venir' && T.cleJour(m.date) > demain).sort(parDate)[0];
    if (prochain) {
      matchsSuite = duJour(T.cleJour(prochain.date)).filter(m => m.statut === 'a_venir');
      titreSuite = `Prochains matchs · ${T.dateLongue(prochain.date)}`;
    }
  }
  const evenement = choisirEvenement(M.evenements, maintenant);
  // « À la une » : l'article coché, sinon le plus récent
  const une = (M.actus.find(a => a.aLaUne) || M.actus[0]) || null;
  const ailleurs = sportifsDuWeekEnd(M).slice(0, 3);
  const favoris = etat.favoris || new Set();
  const mesMatchs = favoris.size ? matchsDesFavoris(M, favoris) : [];
  const section = (id, titre, contenu, lien = '') => h`<section class="section" aria-labelledby="${id}">
    <h2 id="${id}">${titre}${lien}</h2>${contenu}</section>`;

  return {
    titre: 'Yanasports', onglet: 'accueil', accueil: true,
    contenu: h`
      ${evenement ? banniereEvenement(evenement, { maintenant, sportsParId: M.sportsParId }) : ''}

      ${une ? section('t-une', 'À la une', carteUne(une), M.actus.length > 1 ? h`<a href="#/actus">Toutes les actus</a>` : '') : ''}

      ${section('t-jour', h`Aujourd’hui <span class="note">${T.dateLongue(maintenant)}</span>`,
        matchsJour.length || rencontresDuJour.length
          ? h`${listeLimitee(matchsJour, m => carteMatch(m, { avecDate: false }))}${rencontresDuJour.length ? h`<div class="liste">${rencontresDuJour.map(carteRencontre)}</div>` : ''}`
          : etatVide(matchsSuite.length ? 'Pas de match aujourd’hui. Les prochains sont juste en dessous.' : 'Pas de match aujourd’hui.', { photo: false }))}

      ${blocAffiches(M)}

      ${favoris.size ? section('t-mes', 'Mes équipes', liste(mesMatchs, m => carteMatch(m), 'Pas de match récent ou à venir pour vos équipes.')) : ''}

      ${matchsHier.length ? section('t-hier', 'Résultats d’hier', listeLimitee(matchsHier, m => carteMatch(m, { avecDate: false }))) : ''}

      ${matchsSuite.length ? section('t-suite', titreSuite, listeLimitee(matchsSuite, m => carteMatch(m, { avecDate: false }))) : ''}

      ${section('t-sports', 'Les sports', h`<div class="grille-sports" data-groupe-photos>
        ${sportsTries(M).filter(s => sportDisponible(M, s)).map(s => tuileSport(M, s))}
      </div>`)}

      ${blocVignettes(M)}

      ${ailleurs.length ? section('t-ailleurs', 'Ailleurs ce week-end', liste(ailleurs, carteSportif, ''), h`<a href="#/ailleurs">Tous</a>`) : ''}

      ${piedMaj(M, etat)}`,
  };
}

// Carte « À la une » : petite image à gauche (photo, sinon pictogramme du sport), titre à droite (3 lignes au plus)
export function carteUne(a, photo = photoDe(a, '1x1') || (a.sport ? photoEmplacement('vignettes', [a.sport.id], '1x1', { sport: a.sport.id }, { emplacement: 'une' }) : null)) {
  return h`<a class="carte-une" href="${lienSur(a.url) || '#/actus'}" target="_blank" rel="noopener noreferrer"${a.sport ? brut(` data-sport="${a.sport.id}"`) : ''}>
    <span class="vignette-bloc"><span class="une-visuel">${photo ? imgPhoto(photo, { sizes: '88px' }) : picto(a.sport ? a.sport.id : 'journal', 32)}</span>${creditPhoto(photo, 'credit-vignette')}</span>
    <span class="une-texte">
      <span class="une-titre">${a.titre}</span>
      <span class="une-meta">${a.media || 'Média'}${a.date ? ` · ${T.dateCourte(a.date)}` : ''}<span class="visuellement-cache"> (ouvre le site du média)</span></span>
    </span>
  </a>`;
}

// Tuile d'un sport : fond vert nuit, pictogramme, nom ; photo de la première compétition qui en a une,
// sinon celle de config/photos-choix.json (« tuiles »), sinon motif. Voile local derrière le nom seulement.
// ou montage de joueurs découpés (« tuiles_decoupees »)
export function tuileSport(M, s, decoupe = ((choixCourant() || {}).tuiles_decoupees || []).includes(s.id) ? photoDecoupe(s.id) : null, photo = decoupe ? null : photoDe(M.competitions.find(c => c.sportId === s.id && c.photo), '1x1')
  || photoEmplacement('tuiles', [s.id], '1x1', { sport: s.id }, { emplacement: `tuile-${s.id}` })) {
  // Matchs des 10 prochains jours (aujourd'hui compris) ; aucun : la date du prochain
  const auj = T.cleJour(T.maintenant()), limite = T.decalerJour(auj, 10);
  const suite = M.matchs.filter(m => m.competition.sportId === s.id && m.statut === 'a_venir' && m.tri && !resultatEnAttente(m)).map(m => m.tri).sort((a, b) => a - b);
  const n = suite.filter(d => T.cleJour(d) <= limite).length;
  return h`<a class="tuile-sport${decoupe ? ' avec-photo tuile-groupe' : photo ? ' avec-photo' : ''}" data-sport="${s.id}" href="#/sport/${encodeURIComponent(s.id)}"${styleVoile(photo)}>
    ${decoupe ? h`<img class="tuile-decoupe" src="${decoupe.src}" alt="" decoding="async" loading="lazy">` : ''}
    ${photo ? imgPhoto(photo, { classe: 'tuile-photo', sizes: '(min-width: 720px) 340px, 50vw', cible: { x: 50, y: 34 }, decorative: true }) : ''}
    <span class="tuile-picto">${picto(s.id, 28)}</span>
    <span class="tuile-nom">${s.nom}</span>
    ${suite.length ? h`<span class="tuile-detail">${n ? `${n} match${n > 1 ? 's' : ''} à venir` : `Reprise le ${T.jourEtMois(suite[0])}`}</span>` : ''}
  </a>`;
}

export function piedMaj(M, etat) {
  return h`<p class="pied">
    ${M.derniereMaj ? h`Dernière mise à jour des données : ${T.dateLongue(M.derniereMaj)} à ${T.heure(M.derniereMaj)}.<br>` : ''}
    ${etat.paquet ? h`Données chargées ${T.quandRelatif(new Date(etat.paquet.date))}.<br>` : ''}
    Heures affichées : heure de Guyane.
  </p>`;
}

// ══ LISTE DES SPORTS ════════════════════════════════════════
// Seuls les sports qui ont des données sont proposés (l'athlétisme apparaîtra avec ses premières épreuves).
export function vueSports(M) {
  const dispo = sportsTries(M).filter(s => sportDisponible(M, s));
  return {
    titre: 'Sports', onglet: 'sports',
    contenu: h`<div class="liste" style="margin-top:8px">
      ${dispo.map(s => {
        const comps = M.competitions.filter(c => c.sportId === s.id);
        return h`<a class="ligne-sport" data-sport="${s.id}" href="#/sport/${encodeURIComponent(s.id)}">
          <span class="ligne-picto">${picto(s.id, 28)}</span>
          <span><strong>${s.nom}</strong><span class="detail">${comps.map(c => c.court).join(' · ')}</span></span>
          <span class="fleche" aria-hidden="true">›</span>
        </a>`;
      })}
    </div>`,
  };
}

// ══ PAGE D'UN SPORT ═════════════════════════════════════════
export function vueSport(M, etat, route) {
  const sport = M.sportsParId.get(route.parties[1]);
  if (!sport) return vueIntrouvable();
  const comps = M.competitions.filter(c => c.sportId === sport.id);
  const comp = comps.find(c => c.id === route.params.get('c')) || comps[0];
  const titre = sport.nom;
  if (!comp || !sportDisponible(M, sport)) return { titre, retour: '#/sports', onglet: 'sports', contenu: etatVide(
    `Pas encore de données pour ${/^[aeiouyéèh]/i.test(sport.nom) ? 'l’' : 'le '}${sport.nom.toLowerCase()}. Les matchs et les résultats arriveront ici dès qu’ils seront dans la feuille de l’association.`,
    { dessin: sport.id, sport: sport.id }) };

  const adresse = (c, v) => `#/sport/${encodeURIComponent(sport.id)}?c=${encodeURIComponent(c.id)}${v ? `&v=${v}` : ''}`;
  const choixCompetition = comps.length > 1 ? h`
    <nav class="puces" aria-label="Choix de la compétition">
      ${comps.map(c => h`<a class="puce" href="${adresse(c)}" ${c === comp ? h`aria-current="page"` : ''}>${c.court}</a>`)}
    </nav>` : '';
  // Bande de titre. Handball : joueurs découpés qui débordent en haut (« decoupes »). Sinon la photo de la compétition
  // (feuille, ou config/photos-choix.json « bandes ») en demi arrière-plan : à droite, fondue dans la carte.
  const decoupe = comp.photo ? null : photoDecoupe(sport.id, comp.categorie || '');
  const photoComp = decoupe ? null : photoDe(comp, ['4x5', '16x9'], comp.nom)
    || photoEmplacement('bandes', [comp.id, sport.id], ['4x5', '16x9'], { sport: sport.id, categorie: comp.categorie || '' },
      { contexte: comp.nom, emplacement: 'bande', chaqueJour: true });
  const entete = h`<div class="bande-sport${decoupe ? (decoupe.large ? ' bande-groupe' : ' bande-decoupe') : photoComp ? ' bande-demi' : ''}" data-sport="${sport.id}"${styleVoile(photoComp)}>
      ${decoupe ? h`<img class="decoupe" src="${decoupe.src}" alt="${decoupe.alt}"${decoupe.large ? brut(` width="${decoupe.large[0]}" height="${decoupe.large[1]}"`) : ''} decoding="async" fetchpriority="high">` : ''}
      ${photoComp ? imgPhoto(photoComp, { classe: 'demi-photo', sizes: '(min-width: 720px) 460px, 64vw', prioritaire: true, cible: { x: 62, y: 40 } }) : ''}
      <span class="bande-picto">${picto(sport.id, 32)}</span>
      <h2 class="bande-titre">${comp.titre}${comp.detail ? h` <span class="bande-saison">${comp.detail}</span>` : ''}${comp.saison ? h` <span class="bande-saison">saison ${comp.saison}</span>` : ''}</h2>
      ${creditPhoto(photoComp)}
    </div>${choixCompetition}`;

  // Sports individuels (athlétisme…) : liste des rencontres
  if (sport.type === 'individuel' || comp.type === 'meeting') {
    const r = M.rencontres.filter(x => x.sport === sport && (!x.competition || x.competition === comp));
    const aVenir = r.filter(x => ['a_venir', 'en_cours', 'reporte', 'remis'].includes(x.statut));
    const passees = r.filter(x => !aVenir.includes(x)).reverse();
    return { titre, retour: '#/sports', onglet: 'sports', contenu: h`${entete}
      <h3 class="sous-titre">À venir</h3>${liste(aVenir, carteRencontre, 'Aucune épreuve à venir.')}
      <h3 class="sous-titre">Résultats</h3>${liste(passees, carteRencontre, 'Aucun résultat pour le moment.', 'classement')}
      ${r.length ? piedSource(libelleSources('Résultats', r), majLaPlusRecente(r.map(x => x.maj))) : ''}` };
  }

  const vues = comp.type === 'coupe'
    ? [['matchs', 'Matchs'], ['resultats', 'Résultats']]
    : [['matchs', 'Matchs'], ['classement', 'Classement'], ['resultats', 'Résultats']];
  const matchs = M.matchs.filter(m => m.competition === comp).sort(parDate);
  // Coupe terminée : elle s'ouvre sur les résultats, l'onglet Matchs serait vide
  const finie = comp.type === 'coupe' && matchs.length && matchs.every(m => m.statut === 'termine');
  const v = vues.some(([id]) => id === route.params.get('v')) ? route.params.get('v') : finie ? 'resultats' : 'matchs';
  const segments = h`<nav class="segments" aria-label="Affichage">
    ${vues.map(([id, nom]) => h`<a href="${adresse(comp, id)}" ${id === v ? h`aria-current="page"` : ''}>${nom}</a>`)}
  </nav>`;

  // Chaque onglet renvoie son contenu et la ligne de source du bas de page (aucune si l'onglet est vide)
  let corps;
  if (v === 'matchs') corps = vueMatchsAVenir(matchs);
  else if (v === 'resultats') corps = vueResultats(matchs);
  else corps = vueClassement(M, comp, matchs, (etat.paquet && etat.paquet.config && etat.paquet.config.zones) || {});
  const pied = corps.pied ? piedSource(corps.pied.libelle, corps.pied.maj) : '';
  return { titre, retour: '#/sports', onglet: 'sports', contenu: h`${entete}${segments}${corps.html}${pied}` };
}

// Regroupe par journée (J1, J2…) ou, si la journée n'est pas renseignée, par jour.
function parJournee(matchs, opts) {
  const titre = m => m.journee ? libelleJournee(m.journee) : (m.date ? T.dateLongue(m.date) : m.dateTexte || 'Date à préciser');
  // Groupé par jour : la date est déjà dans le titre, la carte ne la répète pas
  return grouper(matchs, titre).map(([j, ms]) => h`
    <h3 class="sous-titre">${j}</h3>
    <div class="liste">${ms.map(m => carteMatch(m, { ...opts, avecDate: !!m.journee }))}</div>`);
}

const maintenantMs = () => T.maintenant().getTime();

// Matchs : en cours, à venir, et forfaits déjà annoncés pour une date future (forfait général)
function vueMatchsAVenir(matchs) {
  const aVenir = matchs.filter(m => m.statut === 'en_cours'
    || (m.statut === 'a_venir' && !resultatEnAttente(m))
    || (m.statut === 'forfait' && m.date && m.date.getTime() > maintenantMs()));
  const reportes = matchs.filter(m => ['reporte', 'remis', 'a_rejouer'].includes(m.statut));
  const affiches = [...aVenir, ...reportes];
  return {
    html: h`
    ${aVenir.length ? parJournee(aVenir, { avecCompetition: false }) : etatVide('Aucun match à venir dans cette compétition.')}
    ${reportes.length ? h`<h3 class="sous-titre">Matchs reportés, remis ou à rejouer</h3>
      <div class="liste">${reportes.map(m => carteMatch(m, { avecCompetition: false }))}</div>` : ''}`,
    pied: affiches.length ? piedScores(affiches) : null,
  };
}

// « Scores : FFF · mis à jour le 15 déc. » : sources et date la plus récente des matchs affichés
const piedScores = ms => ({ libelle: libelleSources('Scores', ms), maj: majLaPlusRecente(ms.map(m => m.maj)) });

// Résultats : du plus récent au plus ancien, y compris les scores pas encore saisis
function vueResultats(matchs) {
  const joues = matchs.filter(m => resultatEnAttente(m)
    || ['termine', 'annule', 'non_joue', 'interrompu'].includes(m.statut)
    || (m.statut === 'forfait' && (!m.date || m.date.getTime() <= maintenantMs()))).reverse();
  return joues.length ? { html: parJournee(joues, { avecCompetition: false }), pied: piedScores(joues) }
    : { html: etatVide('Aucun résultat pour le moment.', { dessin: 'classement' }), pied: null };
}

// ══ CLASSEMENT ═════════════════════════════════════════════
function baremeTexte(r, sansNuls = false) {
  const forfait = r.forfaitCompte === false ? 'match non compté' : r.forfait;
  if (r.bareme === 'volley') return `3-0 ou 3-1 : ${r.victoire} pts au vainqueur, ${r.defaite} au perdant ; 3-2 : ${r.victoireCourte} et ${r.defaiteCourte} ; forfait : ${forfait}`;
  return `victoire ${r.victoire}${sansNuls ? '' : ` · nul ${r.nul}`} · défaite ${r.defaite} · forfait ${forfait}${r.penalite !== undefined && r.penalite !== r.forfait ? ` · match perdu par pénalité ${r.penalite}` : ''}`;
}

// Forme : les 5 derniers matchs comptés de chaque équipe (du plus ancien au plus récent)
function formes(matchs, regle, avant) {
  const parEquipe = new Map();
  const ajouter = (eq, r, m) => { if (!parEquipe.has(eq.id)) parEquipe.set(eq.id, []); parEquipe.get(eq.id).push({ r, m }); };
  for (const m of matchs.filter(x => matchCompte(x, avant)).sort(parDate)) {
    const [, , rd, re] = pointsDuMatch(m, regle);
    ajouter(m.domicile.equipe, rd, m); ajouter(m.exterieur.equipe, re, m);
  }
  return equipe => (equipe && parEquipe.get(equipe.id) || []).slice(-5);
}
const MOT_FORME = { V: 'victoire', N: 'nul', D: 'défaite', F: 'défaite par forfait' };
function celluleForme(liste) {
  if (!liste.length) return h`<td class="col-forme"></td>`;
  const mots = liste.map(x => MOT_FORME[x.r] || x.r).join(', ');
  return h`<td class="col-forme"><span class="forme" role="img" aria-label="5 derniers matchs, du plus ancien au plus récent : ${mots}">${liste.map(x => {
    const l = x.r === 'F' ? 'D' : x.r;
    return h`<span class="f f-${l}">${l}</span>`;
  })}</span></td>`;
}
// Zones (montée, barrages, descente) : config/zones-classement.json, vide par défaut
const NOMS_ZONES = { montee: 'Montée', barrage: 'Barrages', descente: 'Descente' };
function zoneDe(zones, rang) {
  return Number.isFinite(rang) ? (zones || []).find(z => rang >= z.de && rang <= (z.a ?? z.de)) || null : null;
}

function tableau(lignes, { legende, sansNuls, unite, forme = null, zones = [], duClub = null }) {
  const zonesUtiles = (zones || []).filter(z => Number.isFinite(z.de) && NOMS_ZONES[z.type]);
  return h`<div class="tableau-defilant"><table class="classement">
    <caption>${legende}</caption>
    <thead><tr>
      <th scope="col"><abbr title="Rang">#</abbr></th>
      <th scope="col" class="col-equipe">Équipe</th>
      <th scope="col"><abbr title="Points">Pts</abbr></th>
      <th scope="col"><abbr title="Matchs joués">J</abbr></th>
      <th scope="col"><abbr title="Gagnés">G</abbr></th>
      ${sansNuls ? '' : h`<th scope="col"><abbr title="Nuls">N</abbr></th>`}
      <th scope="col"><abbr title="Perdus">P</abbr></th>
      <th scope="col"><abbr title="Différence ${unite}">Diff</abbr></th>
      ${forme ? h`<th scope="col" class="col-forme">Forme</th>` : ''}
    </tr></thead>
    <tbody>${lignes.map(l => {
      const diff = Number.isFinite(l.pour) && Number.isFinite(l.contre) ? l.pour - l.contre : Number.isFinite(l.difference) ? l.difference : null;
      const zone = zoneDe(zonesUtiles, l.rang);
      const classes = [estFavori(l.equipe) && 'suivie', duClub && duClub.includes(l.equipe) && 'du-club', zone && `zone-${zone.type}`].filter(Boolean).join(' ');
      return h`<tr${classes ? brut(` class="${classes}"`) : ''}>
        <td class="col-rang">${l.rang ?? ''}${zone ? h`<span class="visuellement-cache"> (${zone.nom || NOMS_ZONES[zone.type]})</span>` : ''}</td>
        <th scope="row" class="col-equipe">${l.equipe
          ? h`<a href="#/equipe/${encodeURIComponent(l.equipe.id)}">${miniLogo(l.equipe)}<span>${etoile(l.equipe)}${l.equipe.nomCourt || l.equipe.nom}</span></a>`
          : h`<span class="inconnue">⚠ ${l.texte} <small>(non reconnue)</small></span>`}</th>
        <td class="col-pts">${l.points ?? ''}</td>
        <td>${l.joues ?? ''}</td><td>${l.gagnes ?? ''}</td>
        ${sansNuls ? '' : h`<td>${l.nuls ?? ''}</td>`}
        <td>${l.perdus ?? ''}</td>
        <td>${diff === null ? '' : diff > 0 ? '+' + diff : diff}</td>
        ${forme ? celluleForme(forme(l.equipe)) : ''}
      </tr>`;
    })}</tbody>
  </table></div>
  ${zonesUtiles.length ? h`<ul class="legende-zones">${zonesUtiles.map(z => h`<li class="zone-${z.type}"><span class="pastille-zone" aria-hidden="true"></span>${z.nom || NOMS_ZONES[z.type]} : ${z.a && z.a !== z.de ? `places ${z.de} à ${z.a}` : `place ${z.de}`}</li>`)}</ul>` : ''}`;
}

function vueClassement(M, comp, matchs, configZones = {}) {
  const sport = M.sportsParId.get(comp.sportId);
  const sansNuls = ['basketball', 'volleyball'].includes(comp.sportId);
  const unite = comp.sportId === 'volleyball' ? 'de sets' : comp.sportId === 'basketball' ? 'de points' : 'de buts';
  const avant = T.maintenant();
  const calcule = calculerClassement(matchs, comp.regle, { avant });
  const forme = formes(matchs, comp.regle, avant);
  const zones = ((configZones.competitions || {})[comp.nom]) || ((configZones.competitions || {})[comp.id]) || [];
  const comptes = matchs.filter(m => matchCompte(m, avant));
  const majCalcul = majLaPlusRecente(comptes.map(m => m.maj));
  const officiel = M.officiels.get(comp.id);
  const NOMS_REGLES = { points: 'points du barème', forfait: 'traitement des forfaits', departage: 'départage des égalités' };
  const aConfirmer = (comp.regle.aConfirmer || []).map(x => NOMS_REGLES[x] || x);
  const legendeAbbr = h`<p class="legende">Pts : points · J : joués · G : gagnés${sansNuls ? '' : ' · N : nuls'} · P : perdus · Diff : différence ${unite}. Barème : ${baremeTexte(comp.regle, sansNuls)}.
    ${aConfirmer.length ? h`<br><strong>À confirmer avec la ligue :</strong> ${aConfirmer.join(', ')}.` : ''}</p>${comp.regle.noteBas ? h`<p class="legende">${comp.regle.noteBas}</p>` : ''}`;
  const encartBareme = comp.regle.note ? h`<div class="encart encart-info" role="note"><p><strong>À savoir sur les points.</strong> ${comp.regle.note}</p></div>` : '';
  // Points retirés et résultats comptés autrement que le score affiché : dits sous le tableau, sans motif
  const retires = calcule.filter(l => l.retires);
  const corriges = comptes.filter(m => m.retenu);
  const LETTRES = { V: 'victoire', N: 'nul', D: 'défaite', P: 'défaite', F: 'défaite' };
  const notesPoints = (retires.length || corriges.length) ? h`<div class="encart encart-info" role="note">
    ${retires.length ? h`<p><strong>Points retirés :</strong> ${retires.map(l => `${l.equipe.nomCourt || l.equipe.nom} −${l.retires}`).join(' · ')}.</p>` : ''}
    ${corriges.map(m => h`<p><strong>Compté autrement que le score :</strong> <a href="#/match/${encodeURIComponent(m.id)}">${m.domicile.texte} – ${m.exterieur.texte}</a> (${LETTRES[m.retenu.dom]} pour ${m.domicile.texte}, ${LETTRES[m.retenu.ext]} pour ${m.exterieur.texte}).</p>`)}
  </div>` : '';
  // Matchs laissés hors du calcul : forfait sans équipe précisée, ou forfait « à rejouer »
  // (compétition réglée avec forfait_compte = false). On affiche l'écart au lieu de deviner.
  const sansCote = matchs.filter(m => m.statut === 'forfait' && !m.forfait);
  const aRejouer = matchs.filter(m => m.statut === 'a_rejouer' && m.forfaitSignale);
  const listeExclus = (liste) => {
    const ul = h`<ul class="liste-matchs-exclus">${liste.map(m => h`<li><a href="#/match/${encodeURIComponent(m.id)}">${m.domicile.texte} – ${m.exterieur.texte}${m.date ? ` (${T.dateCourte(m.date)})` : ''}</a></li>`)}</ul>`;
    return liste.length > 5 ? h`<details><summary>Voir les ${liste.length} matchs</summary>${ul}</details>` : ul;
  };
  const nMatchs = n => n > 1 ? `${n} matchs` : 'le match';
  const avertissement = (sansCote.length || aRejouer.length) ? h`<div class="encart encart-alerte" role="note">
    ${sansCote.length ? h`<p><strong>⚠ Classement calculé sans ${nMatchs(sansCote.length)} (forfait sans équipe précisée) :</strong></p>
      ${listeExclus(sansCote)}
      <p>Dans la feuille, écrivez « forfait domicile » ou « forfait extérieur » pour que ${sansCote.length > 1 ? 'ces matchs comptent' : 'ce match compte'}.</p>` : ''}
    ${aRejouer.length ? h`<p><strong>⚠ Classement calculé sans ${nMatchs(aRejouer.length)} (forfait non compté dans cette compétition) :</strong></p>
      ${listeExclus(aRejouer)}
      <p>En attendant vérification, ${aRejouer.length > 1 ? 'ces matchs sont classés' : 'ce match est classé'} « à rejouer ».</p>` : ''}
  </div>` : '';

  const blocCalcule = (legende) => h`
    ${encartBareme}
    ${avertissement}
    ${tableau(calcule, { legende, sansNuls, unite, forme, zones })}
    ${notesPoints}`;
  const piedCalcul = { libelle: 'Classement calculé d’après les scores', maj: majCalcul };

  if (!calcule.length && !officiel) return { html: etatVide('Pas encore de classement : aucun match dans le calendrier.', { dessin: 'classement' }), pied: null };

  if (officiel && officiel.length) {
    const ecarts = comparerAvecOfficiel(officiel, calcule);
    const o0 = officiel[0];
    return { pied: { libelle: libelleSources('Classement officiel', [o0]), maj: o0.maj }, html: h`
      ${tableau(officiel, { legende: 'Classement officiel', sansNuls, unite, forme, zones })}
      ${ecarts.length
        ? h`<div class="encart encart-alerte" role="note"><strong>⚠ Écart avec notre calcul à partir des matchs.</strong>
            Le classement officiel reste affiché en priorité. Différences relevées :
            <ul>${ecarts.map(x => h`<li>${x}</li>`)}</ul></div>`
        : h`<div class="encart encart-ok">✓ Conforme à notre calcul à partir des matchs.</div>`}
      <details><summary>Voir le classement calculé à partir des matchs</summary>${blocCalcule('Classement calculé')}</details>
      ${legendeAbbr}` };
  }
  return { html: h`${blocCalcule(`Classement ${sport ? sport.nom.toLowerCase() : ''} (calculé)`)}${legendeAbbr}`, pied: piedCalcul };
}

// Page d'un club : le tableau de chaque championnat joué par ses équipes, leur ligne surlignée.
// Les coupes et les championnats sans match joué n'en ont pas. Les remarques (barème, écarts) restent sur la page du sport.
export function classementsClub(M, equipes, configZones = {}) {
  const avant = T.maintenant();
  const joue = (c, eq) => M.matchs.some(m => m.competition === c && (m.domicile.equipe === eq || m.exterieur.equipe === eq));
  const comps = [...new Set(equipes.flatMap(eq => M.competitions.filter(c => c.type === 'championnat' && c.sportId === eq.sportId && joue(c, eq))))];
  // Club multisport : le sport est écrit devant le championnat quand son nom ne le dit pas
  const plusieurs = new Set(equipes.map(eq => eq.sportId)).size > 1;
  const titre = c => {
    const nom = (M.sportsParId.get(c.sportId) || {}).nom || '';
    return plusieurs && nom && !c.titre.toLowerCase().includes(nom.toLowerCase().split('-')[0]) ? `${nom} · ${c.titre}` : c.titre;
  };
  return comps.map(c => {
    const officiel = M.officiels.get(c.id);
    const lignes = officiel && officiel.length ? officiel : calculerClassement(M.matchs.filter(m => m.competition === c), c.regle, { avant });
    if (!lignes.some(l => l.joues > 0) || !lignes.some(l => equipes.includes(l.equipe))) return null;
    const zones = (configZones.competitions || {})[c.nom] || (configZones.competitions || {})[c.id] || [];
    const unite = c.sportId === 'volleyball' ? 'de sets' : c.sportId === 'basketball' ? 'de points' : 'de buts';
    return h`<div class="classement-club" data-sport="${c.sportId}">
      ${tableau(lignes, { legende: titre(c), sansNuls: ['basketball', 'volleyball'].includes(c.sportId), unite, zones, duClub: equipes })}
      <a class="lien-tactile" href="#/sport/${encodeURIComponent(c.sportId)}?c=${encodeURIComponent(c.id)}&v=classement">Voir le détail du classement</a>
    </div>`;
  }).filter(Boolean);
}

export function vueIntrouvable() {
  return { titre: 'Page introuvable', retour: '#/', contenu: etatVide('Cette page n’existe pas.', { dessin: 'sifflet', photo: false, lien: h`<a class="bouton" href="#/">Retour à l’accueil</a>` }) };
}

// ══ ACCUEIL : « Mes équipes » ════════════════════════════════
// Pour chaque équipe suivie : le match en cours ou le prochain, et le dernier résultat.
export function matchsDesFavoris(M, favoris) {
  const choisis = new Set();
  const maintenant = T.maintenant().getTime();
  for (const eq of M.equipes.values()) {
    if (!suivie(favoris, eq)) continue; // équipe suivie, ou club suivi
    const ms = M.matchs.filter(m => m.date && (m.domicile.equipe === eq || m.exterieur.equipe === eq));
    const prochain = ms.filter(m => m.statut === 'en_cours' || (m.statut === 'a_venir' && m.date.getTime() >= maintenant - 3 * 3600e3))
      .sort((a, b) => a.date - b.date)[0];
    const dernier = ms.filter(m => ['termine', 'forfait'].includes(m.statut) && m.date.getTime() <= maintenant).sort((a, b) => b.date - a.date)[0];
    if (dernier) choisis.add(dernier);
    if (prochain) choisis.add(prochain);
  }
  return [...choisis].sort((a, b) => a.date - b.date);
}
