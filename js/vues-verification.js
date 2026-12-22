// Page « Vérifier la feuille » (Plus › Vérifier la feuille), pour les bénévoles.
// Chargée seulement quand on l'ouvre : l'accueil reste léger.

import * as T from './temps.js';
import { construireModele } from './donnees.js';
import { h, grouper } from './composants.js';
import { controlerMatchs, SAISON } from './controle.js';
import { auditer, enBref, phraseCorrection, TITRES } from './audit.js';

const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;

export function vueVerification(M, etat) {
  return { titre: 'Vérifier la feuille', onglet: 'plus', retour: '#/plus', contenu: pageVerification(M, etat) };
}

// Page pour les bénévoles : ce qui ne va pas dans la feuille, ligne par ligne.
// L'audit (js/audit.js) affiche les mêmes phrases que le rapport de outils/audit.mjs.
function pageVerification(M, etat) {
  const config = (etat.paquet && etat.paquet.config) || {};
  const nomsReels = (config.sources && config.sources.secours && config.sources.secours.noms_onglets) || {};
  const nomOnglet = o => nomsReels[o] || o;
  const manquants = (etat.paquet && etat.paquet.manquants) || [];
  const raisons = (etat.paquet && etat.paquet.raisons) || {};
  const methodes = Object.entries((etat.paquet && etat.paquet.methodes) || {});
  const NOMS_METHODES = { publie: 'lien publié (CSV)', secours: 'lecture de secours (feuille partagée)', demo: 'données fictives' };
  const controles = controlerMatchs(M.matchs);
  // Le même modèle sans masquer de compétition, pour compter à part leurs matchs en retard
  const modeleComplet = etat.paquet && (M.competitionsMasquees || []).length
    ? construireModele(etat.paquet.textes, { regles: config.regles, clubs: config.clubs, sources: { ...config.sources, competitions_masquees: [] }, corrections: config.corrections }) : null;
  const a = auditer(M, { sources: config.sources || {}, attendus: config.attendus || {}, maintenant: T.maintenant(), modeleComplet });
  const compte = [
    ['Matchs', M.matchs.length], ['Équipes', M.equipes.size], ['Compétitions', M.competitions.length],
    ['Lieux', M.lieux.size], ['Actus affichées', M.actus.length], ['Fiches de sportifs', M.sportifs.length],
    ['Sources', M.sources.size],
  ];
  // Les autres problèmes de lecture : un même message sur plusieurs lignes n'est écrit qu'une fois
  const parOnglet = grouper(M.alertes.filter(x => !x.equipeInconnue && !/^Forfait sans précision/.test(x.message)), x => x.onglet)
    .map(([o, l]) => [o, grouper(l, x => x.message)]);
  const lignesTexte = lignes => {
    const l = lignes.filter(x => x !== '?' && x != null);
    return l.length ? h` <span class="note">(ligne${l.length > 1 ? 's' : ''} ${l.slice(0, 8).join(', ')}${l.length > 8 ? '…' : ''})</span>` : '';
  };
  const titreAudit = (cle, n) => h`<h3 class="sous-titre">${TITRES[cle]}${n === undefined ? '' : ` · ${n}`}${n === 0 ? ' ✓' : ''}</h3>`;
  const bref = enBref(a);
  const listees = a.calendriers.filter(c => !c.ignoree);
  const enTrop = listees.flatMap(c => c.enTropListe.map(x => `${c.nom} · ${x}`));
  const memeTerrain = listees.flatMap(c => c.memeTerrain.map(x => `${c.nom} · ${x}`));
  const replie = (n, resume, contenu) => n > 6 ? h`<details><summary>${resume}</summary>${contenu}</details>` : contenu;

  return h`<div class="texte-long">
    <p>Cette page sert à vérifier la feuille Google Sheets après l’avoir modifiée. Elle ne modifie rien.</p>
    <p><button type="button" class="bouton" data-action="recharger">Relire la feuille maintenant</button></p>
    ${etat.paquet ? h`<p class="note">Feuille lue ${T.quandRelatif(new Date(etat.paquet.date))}.</p>` : ''}
    <h2>En résumé</h2>
    <h3 class="sous-titre">À faire</h3>
    ${bref.aFaire.length ? h`<ul class="audit-bref">${bref.aFaire.map(x => h`<li>${x}</li>`)}</ul>` : h`<div class="encart encart-ok">✓ Rien à corriger.</div>`}
    <h3 class="sous-titre">Normal pour l’instant</h3>
    <ul class="audit-bref">${bref.normal.map(x => h`<li>${x}</li>`)}</ul>

    <h2>À faire, en détail</h2>
    ${titreAudit('enRetard', a.nEnRetard)}
    ${a.enRetard.length ? h`<p class="note">La date est passée et la feuille dit encore « à venir ». Dans la colonne statut : « terminé » avec le score, ou « reporté ».</p>
      <ul class="alertes">${a.enRetard.map(g => h`<li>${g.phrase}
      ${replie(g.matchs.length, `Voir les ${g.matchs.length} matchs`, h`<ul>${g.matchs.map(x => h`<li><a href="#/match/${encodeURIComponent(x.match.id)}">${x.phrase}</a></li>`)}</ul>`)}</li>`)}</ul>` : ''}

    ${titreAudit('forfaits', a.forfaits.length)}
    ${a.forfaits.length ? h`<p class="note">Sans l’équipe forfait, le classement ne peut pas compter ces matchs.</p>
      ${replie(a.forfaits.length, `Voir les ${a.forfaits.length} matchs`, h`<ul class="alertes">${a.forfaits.map(x => h`<li><a href="#/match/${encodeURIComponent(x.match.id)}">${x.phrase}</a></li>`)}</ul>`)}` : ''}

    ${enTrop.length ? h`${titreAudit('enTrop', enTrop.length)}
      <p class="note">La même affiche est écrite plus de fois que prévu : supprimez la ligne de trop.</p>
      <ul class="alertes">${enTrop.map(x => h`<li>${x}</li>`)}</ul>` : ''}

    ${titreAudit('fraicheur', a.fraicheur.filter(f => f.alerte).length)}
    <ul class="alertes">${a.fraicheur.map(f => h`<li class="${f.alerte ? 'alerte' : ''}">${f.phrase}</li>`)}</ul>

    <h2>Normal pour l’instant, en détail</h2>
    ${titreAudit('calendriers')}
    <p class="note">Repère : en aller-retour, chaque équipe rencontre deux fois toutes les autres. Les matchs retour arrivent quand la ligue fixe leur date. Les coupes ne sont pas contrôlées.</p>
    <ul class="alertes">${a.calendriers.filter(c => !c.ignoree).map(c => h`<li>${c.phrase}
      ${[['Matchs retour absents', c.manquants], ['Matchs absents', c.jamais]].filter(([, l]) => l.length).map(([t, l]) => h`<details><summary>${t} (${l.length})</summary><ul>${l.map(x => h`<li>${x}</li>`)}</ul></details>`)}
    </li>`)}</ul>

    ${memeTerrain.length ? h`${titreAudit('memeTerrain', memeTerrain.length)}
      <p class="note">Ce ne sont pas des doublons : deux matchs à deux dates, mais la même équipe reçoit les deux fois. À confirmer avec la ligue.</p>
      <ul class="alertes">${memeTerrain.map(x => h`<li>${x}</li>`)}</ul>` : ''}

    ${a.corrections.some(c => c.ligne) ? h`${titreAudit('corrections')}
      <p class="note">La feuille n’est pas encore à jour, l’application affiche déjà le score ou le report ci-dessous. Dès qu’un score, un statut ou une nouvelle date est saisi dans la feuille, c’est la feuille qui compte.</p>
      <ul class="alertes">${a.corrections.filter(c => c.ligne).map(c => h`<li>${phraseCorrection(c)}</li>`)}</ul>` : ''}

    ${titreAudit('sansJournee', a.sansJournee.reduce((n, x) => n + x.sans, 0))}
    ${a.sansJournee.length ? h`<ul class="alertes">${a.sansJournee.map(x => h`<li>${x.phrase}</li>`)}</ul>` : ''}

    ${titreAudit('noms')}
    <p>${a.noms.phrase}</p>
    ${a.noms.inconnues.length ? h`<p>Pour chacun : ajoutez l’équipe dans ${nomOnglet('Equipes')} ; ou, si elle y est déjà sous une autre écriture, ajoutez cette écriture dans ${nomOnglet('Alias')}.</p>
      ${replie(a.noms.inconnues.length, 'Voir la liste', h`<ul class="alertes">${a.noms.inconnues.map(e => h`<li>${e.phrase}${lignesTexte(e.lignes)}</li>`)}</ul>`)}` : ''}
    ${a.noms.proches.length ? h`<p>Noms très proches : corrigez l’écriture dans ${nomOnglet('Matchs')}, ou ajoutez-la dans ${nomOnglet('Alias')}. Sinon, ignorez.</p>
      <ul class="alertes">${a.noms.proches.map(p => h`<li>${p.phrase}</li>`)}</ul>` : ''}

    ${a.officiels.length ? h`${titreAudit('officiels')}
      <ul class="alertes">${a.officiels.map(o => h`<li>${o.phrase}${o.nEcarts ? h`<ul>${o.lignes.filter(l => l.ecarts.length).map(l => h`<li>${l.phrase}</li>`)}</ul>` : ''}</li>`)}</ul>` : ''}

    <h2>Autres contrôles</h2>
    ${controles.length ? h`<h3 class="sous-titre">Contrôle des matchs · ${pluriel(controles.length, 'point', 'points')}</h3>
      <p class="note">Saison contrôlée : du ${SAISON.debut.split('-').reverse().join('/')} au ${SAISON.fin.split('-').reverse().join('/')}.</p>
      <ul class="alertes">${controles.slice(0, 200).map(c => h`<li>${c.message}${lignesTexte([c.ligne])}</li>`)}</ul>` : ''}
    ${parOnglet.length || controles.length
      ? h`<p class="note">Les numéros de ligne sont ceux de la feuille (l’en-tête est la ligne 1).</p>`
      : h`<div class="encart encart-ok">✓ Aucun autre problème détecté.</div>`}
    ${parOnglet.map(([o, problemes]) => h`<h3 class="sous-titre">Onglet ${nomOnglet(o)} · ${pluriel(problemes.length, 'autre problème', 'autres problèmes')}</h3>
      <ul class="alertes">${problemes.slice(0, 200).map(([message, l]) => h`<li>${message}${lignesTexte(l.map(a => a.ligne))}</li>`)}</ul>`)}
    <h2>Ce que l’application a lu</h2>
    <ul>${compte.map(([n, v]) => h`<li>${n} : <strong>${v}</strong></li>`)}</ul>
    ${(M.competitionsMasquees || []).length ? h`<h2>Compétitions masquées</h2>
      <p>Présentes dans la feuille, mais pas affichées (réglage dans config/sources.json) :</p>
      <ul>${M.competitionsMasquees.map(c => h`<li>${c.nom} <span class="note">(${pluriel(c.lignes, 'ligne ignorée', 'lignes ignorées')})</span></li>`)}</ul>` : ''}
    ${(M.equipesRetirees || []).length ? h`<h2>Équipes retirées</h2>
      <p>Forfait général : leurs matchs restent dans la feuille, mais ne sont ni affichés ni comptés (réglage dans config/sources.json) :</p>
      <ul>${M.equipesRetirees.map(r => h`<li>${r.equipe}, ${r.competition} <span class="note">(${pluriel(r.lignes, 'ligne ignorée', 'lignes ignorées')})</span></li>`)}</ul>` : ''}
    ${methodes.length ? h`<h2>Comment la feuille a été lue</h2>
      <ul>${methodes.map(([o, m]) => h`<li>${nomOnglet(o)} : ${NOMS_METHODES[m] || m}</li>`)}</ul>` : ''}
    ${manquants.length ? h`<h2>Onglets pas encore branchés</h2>
      <p>L’application fonctionne sans eux :</p>
      <ul>${manquants.map(o => h`<li>${nomOnglet(o)} : ${raisons[o] === 'introuvable' ? 'cet onglet n’existe pas dans la feuille'
        : raisons[o] === 'sans_adresse' ? 'pas d’adresse dans config/sources.json' : raisons[o] ? `lecture impossible (${raisons[o]})` : 'non lu'}</li>`)}</ul>
      <p>Pour en brancher un : créez l’onglet, ou publiez-le en CSV et collez son lien dans config/sources.json (voir docs/PUBLIER-LES-ONGLETS.md).</p>` : ''}
  </div>`;
}
