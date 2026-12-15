// Les écrans de l'application. Chaque vue renvoie { titre, retour, onglet, contenu }.

import * as T from './temps.js';
import { calculerClassement, comparerAvecOfficiel, matchCompte } from './classement.js';
import { h, carteMatch, carteRencontre, carteActu, carteSportif, libelleJournee, ligneSource, grouper, etoile, estFavori, resultatEnAttente, bientot, lienExterne } from './composants.js';
import { matchsDesFavoris } from './vues-match.js';

const parDate = (a, b) => (a.date?.getTime() ?? Infinity) - (b.date?.getTime() ?? Infinity);
const liste = (elements, rendu, siVide) => elements.length
  ? h`<div class="liste">${elements.map(rendu)}</div>`
  : h`<p class="vide">${siVide}</p>`;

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
export function vueAccueil(M, etat) {
  const aujourdhui = T.cleJour(T.maintenant());
  const hier = T.decalerJour(aujourdhui, -1);
  const duJour = cle => M.matchs.filter(m => m.date && T.cleJour(m.date) === cle).sort(parDate);
  const rencontresDuJour = M.rencontres.filter(r => r.date && T.cleJour(r.date) === aujourdhui);
  const matchsJour = duJour(aujourdhui);
  const matchsHier = duJour(hier);
  // Rien aujourd'hui : on montre la prochaine journée qui a des matchs
  const prochainJour = matchsJour.length ? null
    : M.matchs.filter(m => m.date && m.statut === 'a_venir' && T.cleJour(m.date) > aujourdhui).sort(parDate)[0];
  const matchsProchainJour = prochainJour ? duJour(T.cleJour(prochainJour.date)).filter(m => m.statut === 'a_venir') : [];
  // « À la une » : les articles cochés, sinon les 3 plus récents
  const une = (M.actus.some(a => a.aLaUne) ? M.actus.filter(a => a.aLaUne) : M.actus).slice(0, 3);
  const ailleurs = sportifsDuWeekEnd(M).slice(0, 3);
  const favoris = etat.favoris || new Set();
  const mesMatchs = favoris.size ? matchsDesFavoris(M, favoris) : [];

  return {
    titre: 'Yanasports', onglet: 'accueil',
    contenu: h`
      ${favoris.size ? h`<section class="section" aria-labelledby="t-mes">
        <h2 id="t-mes">Mes équipes</h2>
        ${liste(mesMatchs, m => carteMatch(m), 'Pas de match récent ou à venir pour vos équipes.')}
      </section>` : ''}

      <section class="section" aria-labelledby="t-jour">
        <h2 id="t-jour">Aujourd’hui <span class="note">${T.dateLongue(T.maintenant())}</span></h2>
        ${matchsJour.length || rencontresDuJour.length
          ? h`<div class="liste">${matchsJour.map(m => carteMatch(m, { avecDate: false }))}${rencontresDuJour.map(carteRencontre)}</div>`
          : matchsProchainJour.length
            ? h`<p class="note">Aucun match aujourd’hui. Voici les prochains, ${T.dateLongue(prochainJour.date)} :</p>
                <div class="liste">${matchsProchainJour.slice(0, 6).map(m => carteMatch(m, { avecDate: false }))}</div>
                ${matchsProchainJour.length > 6 ? h`<p class="note">Et ${matchsProchainJour.length - 6} autre${matchsProchainJour.length - 6 > 1 ? 's' : ''} : voir dans <a href="#/sports">Sports</a>.</p>` : ''}`
            : h`<p class="vide">Aucun match aujourd’hui.</p>`}
      </section>

      <section class="section" aria-labelledby="t-hier">
        <h2 id="t-hier">Résultats d’hier</h2>
        ${liste(matchsHier, m => carteMatch(m, { avecDate: false }), 'Aucun résultat hier.')}
      </section>

      <section class="section" aria-labelledby="t-une">
        <h2 id="t-une">À la une ${M.actus.length ? h`<a href="#/actus">Toutes les actus</a>` : ''}</h2>
        ${M.actus.length ? liste(une, carteActu, 'Pas d’article à la une pour le moment.') : h`<p class="vide">${bientot()} Les titres de l’actualité sportive arrivent bientôt.</p>`}
      </section>

      <section class="section" aria-labelledby="t-ailleurs">
        <h2 id="t-ailleurs">Ailleurs ce week-end ${M.sportifs.length ? h`<a href="#/ailleurs">Tous</a>` : ''}</h2>
        ${!M.sportifs.length ? h`<p class="vide">${bientot()} Les sportifs guyanais qui jouent hors de Guyane arrivent bientôt.</p>`
          : liste(ailleurs, carteSportif, 'Aucun match prévu ce week-end pour les sportifs suivis.')}
      </section>

      <section class="section" aria-labelledby="t-sports">
        <h2 id="t-sports">Sports</h2>
        <div class="grille-sports">
          ${sportsTries(M).map(s => sportDisponible(M, s)
            ? h`<a class="tuile-sport" href="#/sport/${encodeURIComponent(s.id)}"><span class="emoji" aria-hidden="true">${s.emoji}</span>${s.nom}</a>`
            : h`<a class="tuile-sport bientot" href="#/sport/${encodeURIComponent(s.id)}"><span class="emoji" aria-hidden="true">${s.emoji}</span>${s.nom}${bientot('Bientôt')}</a>`)}
        </div>
      </section>

      ${piedMaj(M, etat)}`,
  };
}

export function piedMaj(M, etat) {
  return h`<p class="pied">
    ${M.derniereMaj ? h`Dernière mise à jour des données : ${T.dateLongue(M.derniereMaj)} à ${T.heure(M.derniereMaj)}.<br>` : ''}
    ${etat.paquet ? h`Données chargées ${T.quandRelatif(new Date(etat.paquet.date))}.<br>` : ''}
    Heures affichées : heure de Guyane.
  </p>`;
}

// ══ LISTE DES SPORTS ════════════════════════════════════════
export function vueSports(M) {
  return {
    titre: 'Sports', onglet: 'sports',
    contenu: h`<div class="liste" style="margin-top:8px">
      ${sportsTries(M).map(s => {
        const comps = M.competitions.filter(c => c.sportId === s.id);
        const dispo = sportDisponible(M, s);
        return h`<a class="ligne-sport${dispo ? '' : ' bientot'}" href="#/sport/${encodeURIComponent(s.id)}">
          <span class="emoji" aria-hidden="true">${s.emoji}</span>
          <span><strong>${s.nom}</strong><span class="detail">${dispo ? comps.map(c => c.nomCourt).join(' · ') : bientot()}</span></span>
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
  const titre = `${sport.emoji} ${sport.nom}`;
  if (!comp || !sportDisponible(M, sport)) return { titre, retour: '#/sports', onglet: 'sports', contenu: h`<div class="vide">
    <p>${bientot()}</p>
    <p>Les matchs, résultats et classements du ${sport.nom.toLowerCase()} arriveront ici dès qu’ils seront dans la feuille de l’association.</p>
    ${M.sourcesSport && M.sourcesSport.get(sport.id) ? h`<p>En attendant : ${lienExterne(M.sourcesSport.get(sport.id).url, `site officiel (${M.sourcesSport.get(sport.id).nom})`, 'lien-tactile')}</p>` : ''}
  </div>` };

  const adresse = (c, v) => `#/sport/${encodeURIComponent(sport.id)}?c=${encodeURIComponent(c.id)}${v ? `&v=${v}` : ''}`;
  const choixCompetition = comps.length > 1 ? h`
    <nav class="puces" aria-label="Choix de la compétition">
      ${comps.map(c => h`<a class="puce" href="${adresse(c)}" ${c === comp ? h`aria-current="page"` : ''}>${c.nomCourt}</a>`)}
    </nav>` : '';
  const entete = h`${choixCompetition}<h2 style="font-size:1.05rem;margin:4px 2px 8px">${comp.nom}${comp.saison ? h` <span class="note">· saison ${comp.saison}</span>` : ''}</h2>`;

  // Sports individuels (athlétisme…) : liste des rencontres
  if (sport.type === 'individuel' || comp.type === 'meeting') {
    const r = M.rencontres.filter(x => x.sport === sport && (!x.competition || x.competition === comp));
    const aVenir = r.filter(x => ['a_venir', 'en_cours', 'reporte', 'remis'].includes(x.statut));
    const passees = r.filter(x => !aVenir.includes(x)).reverse();
    return { titre, retour: '#/sports', onglet: 'sports', contenu: h`${entete}
      <h3 class="sous-titre">À venir</h3>${liste(aVenir, carteRencontre, 'Aucune épreuve à venir.')}
      <h3 class="sous-titre">Résultats</h3>${liste(passees, carteRencontre, 'Aucun résultat pour le moment.')}` };
  }

  const vues = comp.type === 'coupe'
    ? [['matchs', 'Matchs'], ['resultats', 'Résultats']]
    : [['matchs', 'Matchs'], ['classement', 'Classement'], ['resultats', 'Résultats']];
  const v = vues.some(([id]) => id === route.params.get('v')) ? route.params.get('v') : 'matchs';
  const segments = h`<nav class="segments" aria-label="Affichage">
    ${vues.map(([id, nom]) => h`<a href="${adresse(comp, id)}" ${id === v ? h`aria-current="page"` : ''}>${nom}</a>`)}
  </nav>`;

  const matchs = M.matchs.filter(m => m.competition === comp).sort(parDate);
  let corps;
  if (v === 'matchs') corps = vueMatchsAVenir(matchs);
  else if (v === 'resultats') corps = vueResultats(matchs);
  else corps = vueClassement(M, comp, matchs);
  return { titre, retour: '#/sports', onglet: 'sports', contenu: h`${entete}${segments}${corps}` };
}

// Regroupe par journée (J1, J2…) ou, si la journée n'est pas renseignée, par jour.
function parJournee(matchs, opts) {
  const titre = m => m.journee ? libelleJournee(m.journee) : (m.date ? T.dateLongue(m.date) : 'Date à préciser');
  return grouper(matchs, titre).map(([j, ms]) => h`
    <h3 class="sous-titre">${j}</h3>
    <div class="liste">${ms.map(m => carteMatch(m, opts))}</div>`);
}

const maintenantMs = () => T.maintenant().getTime();

// Matchs : en cours, à venir, et forfaits déjà annoncés pour une date future (forfait général)
function vueMatchsAVenir(matchs) {
  const aVenir = matchs.filter(m => m.statut === 'en_cours'
    || (m.statut === 'a_venir' && !resultatEnAttente(m))
    || (m.statut === 'forfait' && m.date && m.date.getTime() > maintenantMs()));
  const reportes = matchs.filter(m => ['reporte', 'remis', 'a_rejouer'].includes(m.statut));
  return h`
    ${aVenir.length ? parJournee(aVenir, { avecCompetition: false }) : h`<p class="vide">Aucun match à venir.</p>`}
    ${reportes.length ? h`<h3 class="sous-titre">Matchs reportés, remis ou à rejouer</h3>
      <div class="liste">${reportes.map(m => carteMatch(m, { avecCompetition: false }))}</div>` : ''}`;
}

// Résultats : du plus récent au plus ancien, y compris les scores pas encore saisis
function vueResultats(matchs) {
  const joues = matchs.filter(m => resultatEnAttente(m)
    || ['termine', 'annule', 'interrompu'].includes(m.statut)
    || (m.statut === 'forfait' && (!m.date || m.date.getTime() <= maintenantMs()))).reverse();
  return joues.length ? parJournee(joues, { avecCompetition: false }) : h`<p class="vide">Aucun résultat pour le moment.</p>`;
}

// ══ CLASSEMENT ═════════════════════════════════════════════
function baremeTexte(r, sansNuls = false) {
  const forfait = r.forfaitCompte === false ? 'match non compté' : r.forfait;
  if (r.bareme === 'volley') return `3-0 ou 3-1 : ${r.victoire} pts au vainqueur, ${r.defaite} au perdant ; 3-2 : ${r.victoireCourte} et ${r.defaiteCourte} ; forfait : ${forfait}`;
  return `victoire ${r.victoire}${sansNuls ? '' : ` · nul ${r.nul}`} · défaite ${r.defaite} · forfait ${forfait}${r.penalite !== undefined && r.penalite !== r.forfait ? ` · match perdu par pénalité ${r.penalite}` : ''}`;
}

function tableau(lignes, { legende, sansNuls, unite }) {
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
    </tr></thead>
    <tbody>${lignes.map(l => {
      const diff = Number.isFinite(l.pour) && Number.isFinite(l.contre) ? l.pour - l.contre : null;
      return h`<tr${estFavori(l.equipe) ? h` class="suivie"` : ''}>
        <td>${l.rang ?? ''}</td>
        <th scope="row" class="col-equipe">${l.equipe
          ? h`<a href="#/equipe/${encodeURIComponent(l.equipe.id)}">${etoile(l.equipe)}${l.equipe.nom}</a>`
          : h`<span class="inconnue">⚠ ${l.texte} <small>(non reconnue)</small></span>`}</th>
        <td class="col-pts">${l.points ?? ''}</td>
        <td>${l.joues ?? ''}</td><td>${l.gagnes ?? ''}</td>
        ${sansNuls ? '' : h`<td>${l.nuls ?? ''}</td>`}
        <td>${l.perdus ?? ''}</td>
        <td>${diff === null ? '' : diff > 0 ? '+' + diff : diff}</td>
      </tr>`;
    })}</tbody>
  </table></div>`;
}

function vueClassement(M, comp, matchs) {
  const sport = M.sportsParId.get(comp.sportId);
  const sansNuls = ['basketball', 'volleyball'].includes(comp.sportId);
  const unite = comp.sportId === 'volleyball' ? 'de sets' : comp.sportId === 'basketball' ? 'de points' : 'de buts';
  const avant = T.maintenant();
  const calcule = calculerClassement(matchs, comp.regle, { avant });
  const comptes = matchs.filter(m => matchCompte(m, avant));
  const majCalcul = comptes.reduce((max, m) => (m.maj && (!max || m.maj > max)) ? m.maj : max, null);
  const sourcesCalcul = [...new Set(comptes.map(m => m.source?.nom).filter(Boolean))].join(', ');
  const officiel = M.officiels.get(comp.id);
  const NOMS_REGLES = { points: 'points du barème', forfait: 'traitement des forfaits', departage: 'départage des égalités' };
  const aConfirmer = (comp.regle.aConfirmer || []).map(x => NOMS_REGLES[x] || x);
  const legendeAbbr = h`<p class="legende">Pts : points · J : joués · G : gagnés${sansNuls ? '' : ' · N : nuls'} · P : perdus · Diff : différence ${unite}. Barème : ${baremeTexte(comp.regle, sansNuls)}.
    ${aConfirmer.length ? h`<br><strong>À confirmer avec la ligue :</strong> ${aConfirmer.join(', ')}.` : ''}</p>`;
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
    ${avertissement}
    ${tableau(calcule, { legende, sansNuls, unite })}
    <p class="cm-source">Calculé à partir de ${comptes.length} match${comptes.length > 1 ? 's' : ''} terminé${comptes.length > 1 ? 's' : ''}. Source des scores : ${sourcesCalcul || 'non précisée'}${!majCalcul ? '' : majCalcul.jourSeul ? ` · relevé le ${T.dateCourte(majCalcul).replace(/\.$/, '')}` : ` · dernier score mis à jour ${T.quandRelatif(majCalcul)}`}.</p>`;

  if (!calcule.length && !officiel) return h`<p class="vide">Pas encore de classement : aucun match dans le calendrier.</p>`;

  if (officiel && officiel.length) {
    const ecarts = comparerAvecOfficiel(officiel, calcule);
    const o0 = officiel[0];
    return h`
      ${tableau(officiel, { legende: 'Classement officiel', sansNuls, unite })}
      ${ligneSource(o0.source, o0.maj)}
      ${ecarts.length
        ? h`<div class="encart encart-alerte" role="note"><strong>⚠ Écart avec notre calcul à partir des matchs.</strong>
            Le classement officiel reste affiché en priorité. Différences relevées :
            <ul>${ecarts.map(x => h`<li>${x}</li>`)}</ul></div>`
        : h`<div class="encart encart-ok">✓ Conforme à notre calcul à partir des matchs.</div>`}
      <details><summary>Voir le classement calculé à partir des matchs</summary>${blocCalcule('Classement calculé')}</details>
      ${legendeAbbr}`;
  }
  return h`${blocCalcule(`Classement ${sport ? sport.nom.toLowerCase() : ''} (calculé)`)}${legendeAbbr}`;
}

export function vueIntrouvable() {
  return { titre: 'Page introuvable', retour: '#/', contenu: h`<p class="vide">Cette page n’existe pas. <a href="#/">Retour à l’accueil</a></p>` };
}
