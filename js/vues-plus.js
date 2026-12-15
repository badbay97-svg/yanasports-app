// Pages Actus, Ailleurs (fiches des sportifs) et Plus (réglages, informations).

import * as T from './temps.js';
import { CONFIG } from './config.js';
import { construireModele, normaliser } from './donnees.js';
import { h, carteActu, carteSportif, lienExterne, lienSur, grouper, bientot, texteProchain } from './composants.js';
import { adresseAppli, lienSignalement } from './vues-match.js';
import { sportifsDuWeekEnd } from './vues.js';
import { controlerMatchs, SAISON } from './controle.js';
import { auditer, enBref, TITRES } from './audit.js';

const enc = encodeURIComponent;
const cle = t => normaliser(t).replace(/ /g, '_');
const pluriel = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;

// Rangée de choix (puces) qui passe à la ligne : tout reste visible.
function puces(etiquette, choix) {
  return h`<nav class="puces a-la-ligne" aria-label="${etiquette}">
    ${choix.map(c => h`<a class="puce" href="${c.href}" ${c.actif ? h`aria-current="page"` : ''}>${c.texte}${c.nombre != null ? h` <span class="nombre">${c.nombre}</span>` : ''}</a>`)}
  </nav>`;
}

// ══ ACTUS ════════════════════════════════════════════════════
export function vueActus(M, etat, route) {
  const choisi = route.params.get('sport') || '';
  const sports = grouper(M.actus.filter(a => a.sport), a => a.sport.id).map(([id, l]) => ({ id, sport: l[0].sport, n: l.length }));
  const actus = choisi ? M.actus.filter(a => a.sport && a.sport.id === choisi) : M.actus;
  const sportChoisi = sports.find(s => s.id === choisi);

  let corps;
  if (!M.actus.length) corps = h`<div class="vide"><p>${bientot()}</p><p>Les titres de l’actualité sportive guyanaise arrivent bientôt, avec un lien vers chaque média.</p></div>`;
  else if (!actus.length) corps = h`<p class="vide">Aucun article pour ce sport. <a href="#/actus">Voir tous les articles</a></p>`;
  else corps = h`<p class="note" role="status">${pluriel(actus.length, 'article', 'articles')}${sportChoisi ? ` · ${sportChoisi.sport.nom}` : ''}</p>
    <div class="liste">${actus.map(carteActu)}</div>`;

  return {
    titre: 'Actus', onglet: 'actus',
    contenu: h`
      <p class="note">Les titres de l’actualité sportive. Chaque article s’ouvre sur le site de son média.</p>
      ${sports.length > 1 ? puces('Filtrer par sport', [
        { texte: 'Tous', href: '#/actus', actif: !choisi },
        ...sports.map(s => ({ texte: `${s.sport.emoji} ${s.sport.nom}`, href: `#/actus?sport=${enc(s.id)}`, actif: s.id === choisi })),
      ]) : ''}
      ${corps}`,
  };
}

// ══ AILLEURS : fiches des sportifs guyanais hors de Guyane ═══
export function vueAilleurs(M, etat, route) {
  const pays = route.params.get('pays') || '';
  const sport = route.params.get('sport') || '';
  const clePays = s => cle(s.pays);
  const cleSport = s => s.sport ? s.sport.id : '';
  const garde = (s, sansPays, sansSport) => (sansPays || !pays || clePays(s) === pays) && (sansSport || !sport || cleSport(s) === sport);
  const choisis = M.sportifs.filter(s => garde(s));

  const adresse = (p, sp) => {
    const q = [p && `pays=${enc(p)}`, sp && `sport=${enc(sp)}`].filter(Boolean).join('&');
    return `#/ailleurs${q ? `?${q}` : ''}`;
  };
  // Choix possibles, avec le nombre de fiches (en tenant compte de l'autre filtre)
  const lesPays = grouper(M.sportifs.filter(s => s.pays), clePays)
    .map(([k, l]) => ({ k, nom: l[0].pays.trim(), n: l.filter(s => garde(s, true, false)).length }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const lesSports = grouper(M.sportifs.filter(s => s.sport), cleSport)
    .map(([k, l]) => ({ k, sport: l[0].sport, n: l.filter(s => garde(s, false, true)).length }))
    .sort((a, b) => a.sport.nom.localeCompare(b.sport.nom, 'fr'));

  const filtres = M.sportifs.length ? h`
    ${lesPays.length > 1 ? h`<h2 class="sous-titre" id="f-pays">Pays</h2>${puces('Filtrer par pays', [
      { texte: 'Tous', href: adresse('', sport), actif: !pays },
      ...lesPays.filter(p => p.n || p.k === pays).map(p => ({ texte: p.nom, nombre: p.n, href: adresse(p.k, sport), actif: p.k === pays })),
    ])}` : ''}
    ${lesSports.length > 1 ? h`<h2 class="sous-titre" id="f-sport">Sport</h2>${puces('Filtrer par sport', [
      { texte: 'Tous', href: adresse(pays, ''), actif: !sport },
      ...lesSports.filter(s => s.n || s.k === sport).map(s => ({ texte: `${s.sport.emoji} ${s.sport.nom}`, nombre: s.n, href: adresse(pays, s.k), actif: s.k === sport })),
    ])}` : ''}` : '';

  let corps;
  const weekEnd = !pays && !sport ? sportifsDuWeekEnd(M) : [];
  if (!M.sportifs.length) corps = h`<div class="vide"><p>${bientot()}</p><p>Les fiches des sportifs guyanais qui jouent hors de Guyane arrivent bientôt, avec leur prochain match à l’heure de Guyane.</p></div>`;
  else if (!choisis.length) corps = h`<p class="vide">Aucun sportif pour ce choix. <a href="#/ailleurs">Voir tous les sportifs</a></p>`;
  else {
    // Regroupés par pays : les pays qui comptent le plus de sportifs d'abord
    const groupes = grouper(choisis, s => s.pays ? s.pays.trim() : 'Pays non précisé')
      .sort(([a, la], [b, lb]) => (a === 'Pays non précisé') - (b === 'Pays non précisé') || lb.length - la.length || a.localeCompare(b, 'fr'));
    corps = h`${weekEnd.length ? h`<h2 class="sous-titre">Ce week-end</h2><div class="liste">${weekEnd.map(carteSportif)}</div>` : ''}
      <p class="note" role="status">${pluriel(choisis.length, 'sportif', 'sportifs')}</p>
      ${groupes.map(([p, l]) => h`<h2 class="sous-titre">${p} · ${l.length}</h2><div class="liste">${l.map(carteSportif)}</div>`)}`;
  }

  return {
    titre: 'Ailleurs', onglet: 'ailleurs',
    contenu: h`<p class="note">Des sportifs guyanais qui jouent hors de Guyane.</p>${filtres}${corps}`,
  };
}

// ══ FICHE D'UN SPORTIF ═══════════════════════════════════════
export const adresseSportif = s => `${adresseAppli()}#/sportif/${enc(s.id)}`;
export function texteSportif(s) {
  return [s.nom, s.sport && s.sport.nom, s.club, s.pays].filter(Boolean).join(' · ');
}

export function vueSportif(M, etat, route) {
  const s = M.sportifs.find(x => x.id === route.parties[1]);
  if (!s) return { titre: 'Fiche introuvable', onglet: 'ailleurs', retour: '#/ailleurs',
    contenu: h`<p class="vide">Cette fiche n’existe pas ou a été retirée. <a href="#/ailleurs">Voir tous les sportifs</a></p>` };

  const lieu = [s.ville, s.pays].filter(Boolean).join(', ');
  const ligne = (titre, valeur) => valeur ? h`<div><dt>${titre}</dt><dd>${valeur}</dd></div>` : '';
  const details = [
    `Fiche : ${s.nom}`,
    `Sport : ${s.sport ? s.sport.nom : 'non précisé'}${s.poste ? ` (${s.poste})` : ''}`,
    `Club affiché : ${s.club || 'non précisé'}`,
    `Pays affiché : ${lieu || 'non précisé'}`,
    `Lien : ${adresseSportif(s)}`,
  ].join('\n');

  return {
    titre: 'Fiche sportif', onglet: 'ailleurs', retour: '#/ailleurs',
    contenu: h`<article class="fiche">
      <p class="fm-comp">${s.sport ? `${s.sport.emoji} ${s.sport.nom}` : 'Sport non précisé'}${s.poste ? ` · ${s.poste}` : ''}</p>
      <h2 class="fs-nom">${s.nom}</h2>
      ${s.presentation ? h`<p class="fs-texte">${s.presentation}</p>` : ''}
      ${s.prochain ? h`<div class="encart encart-ok"><strong>Prochain match :</strong> ${texteProchain(s.prochain)}
        ${lienSur(s.prochain.lien) ? h`<br>${lienExterne(s.prochain.lien, 'Suivre le match sur le site officiel', 'lien-tactile')}` : ''}</div>` : ''}
      <dl class="fm-infos">
        ${ligne('Club', s.club || 'Non précisé')}
        ${ligne('Championnat', s.championnat)}
        ${ligne('Ville et pays', lieu || 'Non précisé')}
        ${ligne('Commune d’origine', s.origine)}
        ${lienSur(s.lien) ? ligne('Fiche officielle', lienExterne(s.lien, 'Voir la fiche officielle', 'lien-tactile')) : ''}
        <div><dt>Source</dt><dd>${s.source ? (lienSur(s.source.url) ? lienExterne(s.source.url, s.source.nom, 'lien-tactile') : s.source.nom) : 'Association Yanasports'}</dd></div>
        <div><dt>Mise à jour</dt><dd>${s.maj ? T.dateLongue(s.maj) : 'Non précisée'}</dd></div>
      </dl>
      <div class="fm-actions">
        <button type="button" class="bouton" data-action="partager" data-sportif="${s.id}">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          Partager</button>
        <a class="bouton secondaire" href="${lienSignalement(`Erreur sur une fiche : ${s.nom}`, details)}">Signaler une erreur</a>
      </div>
    </article>
    ${s.pays ? h`<p><a class="lien-tactile" href="#/ailleurs?pays=${enc(cle(s.pays))}">Voir tous les sportifs — ${s.pays.trim()}</a></p>` : ''}`,
  };
}

// ══ PLUS ═════════════════════════════════════════════════════
const TAILLES = [['normal', 'Normale'], ['grand', 'Grande'], ['tres-grand', 'Très grande']];

const PAGES_PLUS = {
  apropos: ['À propos', pageAPropos],
  sources: ['Sources des données', pageSources],
  mentions: ['Mentions légales', pageMentions],
  confidentialite: ['Confidentialité', pageConfidentialite],
  verification: ['Vérifier la feuille', pageVerification],
};

export function vuePlus(M, etat, route) {
  const sous = PAGES_PLUS[route.parties[1]];
  if (sous) return { titre: sous[0], onglet: 'plus', retour: '#/plus', contenu: sous[1](M, etat) };

  const taille = document.documentElement.dataset.taille || 'normal';
  const ligneMenu = (href, titre, detail, externe = false) => h`<a class="ligne-sport" href="${href}">
      <span><strong>${titre}</strong><span class="detail">${detail}</span></span>
      <span class="fleche" aria-hidden="true">${externe ? '↗' : '›'}</span>
    </a>`;
  const suivies = [...(etat.favoris || [])].map(id => M.equipes.get(id)).filter(Boolean);

  return {
    titre: 'Plus', onglet: 'plus',
    contenu: h`
      <section class="section" aria-labelledby="t-taille">
        <h2 id="t-taille">Taille du texte</h2>
        <div class="choix-taille" role="group" aria-labelledby="t-taille">
          ${TAILLES.map(([id, nom]) => h`<button type="button" class="bouton ${id === taille ? '' : 'secondaire'}" data-action="taille" data-taille="${id}" aria-pressed="${id === taille ? 'true' : 'false'}">${id === taille ? h`<span aria-hidden="true">✓</span> ` : ''}${nom}</button>`)}
        </div>
        <p class="note">Ce choix reste enregistré sur ce téléphone.</p>
      </section>

      ${suivies.length ? h`<section class="section" aria-labelledby="t-suivies">
        <h2 id="t-suivies">Mes équipes suivies</h2>
        <div class="liste">${suivies.map(e => ligneMenu(`#/equipe/${enc(e.id)}`, `★ ${e.nom}`, (M.sportsParId.get(e.sportId) || {}).nom || ''))}</div>
      </section>` : ''}

      <section class="section" aria-labelledby="t-installer">
        <h2 id="t-installer">Installer l’application</h2>
        ${etat.installation
          ? h`<p><button type="button" class="bouton" data-action="installer">Ajouter Yanasports à l’écran d’accueil</button></p>`
          : h`<ul class="note">
              <li><strong>iPhone (Safari)</strong> : touchez le bouton Partager <span aria-hidden="true">(carré avec une flèche)</span>, puis « Sur l’écran d’accueil ».</li>
              <li><strong>Android (Chrome)</strong> : menu <span aria-hidden="true">⋮</span>, puis « Ajouter à l’écran d’accueil » ou « Installer l’application ».</li>
            </ul>`}
        <p class="note">Gratuit, sans compte. Une fois installée, l’application s’ouvre aussi sans connexion.</p>
      </section>

      <section class="section" aria-labelledby="t-infos">
        <h2 id="t-infos">Informations</h2>
        <div class="liste">
          ${ligneMenu('#/plus/apropos', 'À propos', 'Ce que fait l’application, d’où viennent les données')}
          ${ligneMenu('#/plus/sources', 'Sources des données', 'Qui fournit les résultats et les articles')}
          ${ligneMenu(lienSignalement('Signaler une erreur', 'Page ou match concerné :'), 'Signaler une erreur', `Par e-mail à ${CONFIG.emailSignalement}`, true)}
          ${ligneMenu('#/plus/mentions', 'Mentions légales', 'Éditeur, hébergement, contenus')}
          ${ligneMenu('#/plus/confidentialite', 'Confidentialité', 'Pas de compte, pas de cookie, pas de publicité')}
        </div>
      </section>

      <section class="section" aria-labelledby="t-benevoles">
        <h2 id="t-benevoles">Pour les bénévoles</h2>
        <div class="liste">
          ${ligneMenu('#/plus/verification', 'Vérifier la feuille', M.alertes.length ? `${pluriel(M.alertes.length, 'point', 'points')} à corriger` : 'Aucun problème détecté')}
        </div>
      </section>

      <p class="pied">${CONFIG.nom} · application gratuite de l’association.<br>Heures affichées : heure de Guyane.</p>`,
  };
}

function pageAPropos() {
  return h`<div class="texte-long">
    <p><strong>${CONFIG.nom}</strong> est une application gratuite de l’association Yanasports, en Guyane.</p>
    <p>Elle rassemble :</p>
    <ul>
      <li>les résultats, les matchs à venir et les classements des championnats seniors de Guyane (football, futsal, handball, basket-ball, volley-ball, athlétisme) et de la Coupe de Guyane ;</li>
      <li>les titres de l’actualité sportive, avec un lien vers le site de chaque média ;</li>
      <li>des fiches sur des sportifs guyanais qui jouent hors de Guyane.</li>
    </ul>
    <h2>D’où viennent les informations ?</h2>
    <p>Les calendriers, scores et classements sont repris des sites officiels des fédérations et des ligues, puis vérifiés par des bénévoles de l’association. Sous chaque score, l’application indique sa source et la date de sa mise à jour.</p>
    <p>${CONFIG.nom} est une application indépendante : elle n’est ni éditée ni validée par les ligues ou les fédérations. Une erreur ou un retard reste possible : <strong>seules les publications officielles font foi</strong>. Vous pouvez nous signaler une erreur depuis chaque fiche de match.</p>
    <h2>Les classements</h2>
    <p>Quand un classement officiel existe, il est affiché en premier. L’application recalcule aussi chaque classement à partir des matchs terminés et signale les écarts.</p>
    <h2>Bon à savoir</h2>
    <ul>
      <li>Toutes les heures sont en heure de Guyane (UTC−3).</li>
      <li>Sans connexion, les dernières données consultées restent lisibles, avec leur date.</li>
      <li>Pas de compte, pas de publicité, pas de cookie.</li>
    </ul>
    <p>Contact : <a href="mailto:${CONFIG.emailSignalement}">${CONFIG.emailSignalement}</a></p>
  </div>`;
}

function pageSources(M) {
  const sources = [...M.sources.values()];
  const parSport = [...(M.sourcesSport || new Map()).entries()].map(([id, s]) => ({ sport: M.sportsParId.get(id), ...s }));
  const medias = [...new Set(M.actus.map(a => (a.media || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
  return h`<div class="texte-long">
    <h2>Résultats et classements</h2>
    <p>Ils sont repris des sites officiels ci-dessous, source citée. Chaque score affiche sa source et la date de sa mise à jour ; quand elles ne sont pas connues, c’est écrit. Seules les publications officielles font foi.</p>
    ${parSport.length ? h`<ul>${parSport.map(s => h`<li><strong>${s.sport ? s.sport.nom : ''}</strong> : ${lienSur(s.url) ? lienExterne(s.url, s.nom) : s.nom}${s.maj ? ` · relevé le ${T.dateCourte(s.maj)}` : ''}${s.sport && !M.matchs.some(m => m.competition.sportId === s.sport.id) ? ' · bientôt dans l’application' : ''}</li>`)}</ul>` : ''}
    ${sources.length ? h`<ul>${sources.map(s => h`<li>${lienSur(s.url) ? lienExterne(s.url, s.nom) : s.nom}</li>`)}</ul>` : ''}
    <h2>Articles</h2>
    <p>L’application n’affiche que le titre des articles, avec un lien vers le site du média, qui en reste propriétaire.</p>
    ${medias.length ? h`<p>Médias cités : ${medias.join(', ')}.</p>` : ''}
    <h2>Fiches des sportifs</h2>
    <p>Elles sont rédigées par l’association. Pour corriger une fiche, utilisez le bouton « Signaler une erreur » de la fiche.</p>
  </div>`;
}

function pageMentions() {
  const m = CONFIG.mentions || {};
  const aCompleter = h`<em>(à compléter)</em>`;
  return h`<div class="texte-long">
    <h2>Éditeur</h2>
    <p>${m.association || 'Association Yanasports'}<br>
      Adresse : ${m.adresse || aCompleter}<br>
      ${m.rna ? h`Numéro RNA / SIREN : ${m.rna}<br>` : ''}
      Contact : <a href="mailto:${CONFIG.emailSignalement}">${CONFIG.emailSignalement}</a></p>
    <h2>Directeur de la publication</h2>
    <p>${m.directeur || aCompleter}</p>
    <h2>Hébergement</h2>
    <p>GitHub Pages, service de GitHub, Inc., 88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis.</p>
    <p>Les données des matchs sont lues dans une feuille Google Sheets de l’association (Google).</p>
    <h2>Indépendance</h2>
    <p>${CONFIG.nom} est une application indépendante, éditée par l’association. Elle n’est ni éditée, ni validée, ni financée par les ligues ou les fédérations sportives.</p>
    <h2>Contenus</h2>
    <p>Les calendriers, scores et classements proviennent des sites officiels des fédérations et des ligues, cités à côté de chaque donnée. Seules les publications officielles font foi.</p>
    <p>Les titres d’articles renvoient vers le site de leur média, qui en reste propriétaire. L’application ne reprend pas le texte des articles.</p>
    <p>Pour demander une correction ou le retrait d’un contenu : <a href="mailto:${CONFIG.emailSignalement}">${CONFIG.emailSignalement}</a>.</p>
  </div>`;
}

function pageConfidentialite() {
  return h`<div class="texte-long">
    <p><strong>En bref : pas de compte, pas de cookie, pas de traceur, pas de publicité, pas de mesure d’audience.</strong></p>
    <h2>Ce qui reste sur votre téléphone</h2>
    <p>L’application enregistre sur votre téléphone, et nulle part ailleurs :</p>
    <ul>
      <li>les dernières données consultées, pour pouvoir les lire sans connexion ;</li>
      <li>les équipes que vous suivez ;</li>
      <li>la taille du texte choisie.</li>
    </ul>
    <p>L’association ne reçoit rien de tout cela.</p>
    <h2>Ce que voient les services utilisés</h2>
    <p>Pour afficher l’application, votre téléphone se connecte à GitHub (qui héberge l’application) et à Google (qui conserve la feuille des résultats). Comme pour tout site, ils reçoivent votre adresse IP et des informations techniques, comme le type de navigateur. Ils ne reçoivent ni votre nom ni vos équipes suivies.</p>
    <h2>Liens vers d’autres sites</h2>
    <p>Un article, une fiche officielle ou une carte s’ouvre sur un autre site, qui applique ses propres règles.</p>
    <h2>Signaler une erreur, partager</h2>
    <p>« Signaler une erreur » ouvre votre messagerie : votre e-mail sert seulement à vous répondre et à corriger. « Partager » utilise le partage de votre téléphone : rien ne passe par l’association.</p>
    <h2>Effacer vos données</h2>
    <p>Ce bouton efface tout ce que l’application a enregistré sur ce téléphone. Les résultats seront de nouveau enregistrés à la prochaine ouverture, pour le mode hors ligne.</p>
    <p><button type="button" class="bouton secondaire" data-action="effacer">Effacer les données de ce téléphone</button></p>
    <p>Contact : <a href="mailto:${CONFIG.emailSignalement}">${CONFIG.emailSignalement}</a></p>
  </div>`;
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
    ? construireModele(etat.paquet.textes, { regles: config.regles, sources: { ...config.sources, competitions_masquees: [] } }) : null;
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
  const replie = (n, resume, contenu) => n > 6 ? h`<details><summary>${resume}</summary>${contenu}</details>` : contenu;

  return h`<div class="texte-long">
    <p>Cette page sert à vérifier la feuille Google Sheets après l’avoir modifiée. Elle ne modifie rien.</p>
    <p><button type="button" class="bouton" data-action="recharger">Relire la feuille maintenant</button></p>
    ${etat.paquet ? h`<p class="note">Feuille lue ${T.quandRelatif(new Date(etat.paquet.date))}.</p>` : ''}
    <h2>Audit de la feuille</h2>
    <p class="note">Les mêmes contrôles que le rapport de l’outil <code>outils/audit.mjs</code>.</p>
    <ul class="audit-bref">${enBref(a).map(x => h`<li>${x}</li>`)}</ul>

    ${titreAudit('fraicheur', a.fraicheur.filter(f => f.alerte).length)}
    <ul class="alertes">${a.fraicheur.map(f => h`<li class="${f.alerte ? 'alerte' : ''}">${f.phrase}</li>`)}</ul>

    ${titreAudit('calendriers', a.incomplets.length)}
    <p class="note">Attendus par défaut : aller-retour, n × (n − 1) matchs pour n équipes. Autre formule : config/calendriers-attendus.json. Les coupes ne sont pas contrôlées.</p>
    <ul class="alertes">${a.calendriers.filter(c => !c.ignoree).map(c => h`<li class="${c.complet ? '' : 'alerte'}">${c.phrase}
      ${c.manquants.length ? h`<details><summary>Rencontres absentes (${c.manquants.length})</summary><ul>${c.manquants.map(x => h`<li>${x}</li>`)}</ul></details>` : ''}
      ${c.doublonsListe.length ? h`<details><summary>En double (${c.doublonsListe.length})</summary><ul>${c.doublonsListe.map(x => h`<li>${x}</li>`)}</ul></details>` : ''}
    </li>`)}</ul>

    ${titreAudit('enRetard', a.nEnRetard)}
    ${a.enRetard.length ? h`<ul class="alertes">${a.enRetard.map(g => h`<li>${g.phrase}
      ${replie(g.matchs.length, `Voir les ${g.matchs.length} matchs`, h`<ul>${g.matchs.map(x => h`<li><a href="#/match/${encodeURIComponent(x.match.id)}">${x.phrase}</a></li>`)}</ul>`)}</li>`)}</ul>` : ''}
    ${a.nEnRetardMasquees ? h`<p class="note">Compétitions masquées : ${a.enRetardMasquees.map(g => g.phrase).join(' ')}</p>` : ''}

    ${titreAudit('sansJournee', a.sansJournee.reduce((n, x) => n + x.sans, 0))}
    ${a.sansJournee.length ? h`<ul class="alertes">${a.sansJournee.map(x => h`<li>${x.phrase}</li>`)}</ul>` : ''}

    ${titreAudit('noms')}
    <p>${a.noms.phrase}</p>
    ${a.noms.inconnues.length ? h`<p>Pour chacun : ajoutez l’équipe dans ${nomOnglet('Equipes')} ; ou, si elle y est déjà sous une autre écriture, ajoutez cette écriture dans ${nomOnglet('Alias')}.</p>
      ${replie(a.noms.inconnues.length, 'Voir la liste', h`<ul class="alertes">${a.noms.inconnues.map(e => h`<li>${e.phrase}${lignesTexte(e.lignes)}</li>`)}</ul>`)}` : ''}
    ${a.noms.proches.length ? h`<p>Noms très proches : corrigez l’écriture dans ${nomOnglet('Matchs')}, ou ajoutez-la dans ${nomOnglet('Alias')}. Sinon, ignorez.</p>
      <ul class="alertes">${a.noms.proches.map(p => h`<li>${p.phrase}</li>`)}</ul>` : ''}

    ${titreAudit('forfaits', a.forfaits.length)}
    ${a.forfaits.length ? replie(a.forfaits.length, `Voir les ${a.forfaits.length} matchs`, h`<ul class="alertes">${a.forfaits.map(x => h`<li><a href="#/match/${encodeURIComponent(x.match.id)}">${x.phrase}</a></li>`)}</ul>`) : ''}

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
    ${methodes.length ? h`<h2>Comment la feuille a été lue</h2>
      <ul>${methodes.map(([o, m]) => h`<li>${nomOnglet(o)} : ${NOMS_METHODES[m] || m}</li>`)}</ul>` : ''}
    ${manquants.length ? h`<h2>Onglets pas encore branchés</h2>
      <p>L’application fonctionne sans eux :</p>
      <ul>${manquants.map(o => h`<li>${nomOnglet(o)} : ${raisons[o] === 'introuvable' ? 'cet onglet n’existe pas dans la feuille'
        : raisons[o] === 'sans_adresse' ? 'pas d’adresse dans config/sources.json' : raisons[o] ? `lecture impossible (${raisons[o]})` : 'non lu'}</li>`)}</ul>
      <p>Pour en brancher un : créez l’onglet, ou publiez-le en CSV et collez son lien dans config/sources.json (voir docs/MISE-EN-LIGNE.md).</p>` : ''}
  </div>`;
}
