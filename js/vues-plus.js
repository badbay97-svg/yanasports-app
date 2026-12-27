// Pages Actus, Ailleurs (fiches des sportifs) et Plus (réglages, informations).

import * as T from './temps.js';
import { CONFIG } from './config.js';
import { normaliser } from './donnees.js';
import { h, carteActu, carteSportif, lienExterne, lienSur, grouper, texteProchain, ligneSourceFiche, estFavori, libelleSection } from './composants.js';
import { picto, etatVide } from './pictos.js';
import { photoDe, photoEmplacement, imgPhoto, creditPhoto } from './photos.js';
import { adresseAppli, lienSignalement } from './vues-match.js';
import { sportifsDuWeekEnd } from './vues.js';
import { audienceActive, refuse } from './audience.js';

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
  if (!M.actus.length) corps = etatVide('Pas encore d’article. Ici, les titres de l’actualité sportive guyanaise, avec un lien vers chaque média.', { dessin: 'journal', photo: 'tous' });
  else if (!actus.length) corps = etatVide('Aucun article pour ce sport.', { dessin: 'journal', lien: h`<a class="lien-tactile" href="#/actus">Voir tous les articles</a>` });
  else corps = h`<p class="note" role="status">${pluriel(actus.length, 'article', 'articles')}${sportChoisi ? ` · ${sportChoisi.sport.nom}` : ''}</p>
    <div class="liste">${actus.map(carteActu)}</div>`;

  return {
    titre: 'Actus', onglet: 'actus',
    contenu: h`
      <p class="note">Les titres de l’actualité sportive. Chaque article s’ouvre sur le site de son média.</p>
      ${sports.length > 1 ? puces('Filtrer par sport', [
        { texte: 'Tous', href: '#/actus', actif: !choisi },
        ...sports.map(s => ({ texte: s.sport.nom, href: `#/actus?sport=${enc(s.id)}`, actif: s.id === choisi })),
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
      ...lesSports.filter(s => s.n || s.k === sport).map(s => ({ texte: s.sport.nom, nombre: s.n, href: adresse(pays, s.k), actif: s.k === sport })),
    ])}` : ''}` : '';

  let corps;
  const weekEnd = !pays && !sport ? sportifsDuWeekEnd(M) : [];
  if (!M.sportifs.length) corps = etatVide('Pas encore de fiche. Ici, les sportifs guyanais qui jouent hors de Guyane, avec leur prochain match à l’heure de Guyane.', { dessin: 'monde', photo: 'tous' });
  else if (!choisis.length) corps = etatVide('Aucun sportif pour ce choix.', { dessin: 'monde', lien: h`<a class="lien-tactile" href="#/ailleurs">Voir tous les sportifs</a>` });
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
  // Fiche nominative : la photo de la feuille, sinon les photos de CETTE personne (config/photos-choix.json « fiches »,
  // ou photos du catalogue à son nom) ; jamais une photo de décor
  const photoS = s && (photoDe(s, '4x5', s.nom)
    || photoEmplacement('fiches', [s.id, s.nom], '4x5', { sportif: s.nom }, { contexte: s.nom, auto: true }));
  if (!s) return { titre: 'Fiche introuvable', onglet: 'ailleurs', retour: '#/ailleurs',
    contenu: etatVide('Cette fiche n’existe pas ou a été retirée.', { dessin: 'monde', lien: h`<a class="bouton" href="#/ailleurs">Voir tous les sportifs</a>` }) };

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
      ${photoS ? h`<figure class="fs-portrait">${imgPhoto(photoS, { sizes: '(min-width: 720px) 360px, 60vw', prioritaire: true })}${creditPhoto(photoS)}</figure>` : ''}
      <div class="fm-bande fs-bande"${s.sport ? h` data-sport="${s.sport.id}"` : ''}>
        <p class="fm-comp carte-sport">${s.sport ? h`${picto(s.sport.id, 16)}${s.sport.nom}` : 'Sport non précisé'}${s.poste ? ` · ${s.poste}` : ''}</p>
        <h2 class="fs-nom">${s.nom}</h2>
      </div>
      <div class="fiche-corps">
      ${s.presentation ? h`<p class="fs-texte">${s.presentation}</p>` : ''}
      ${s.prochain ? h`<div class="encart encart-ok"><strong>Prochain match :</strong> ${texteProchain(s.prochain)}
        ${lienSur(s.prochain.lien) ? h`<br>${lienExterne(s.prochain.lien, 'Suivre le match sur le site officiel', 'lien-tactile')}` : ''}</div>` : ''}
      <dl class="fm-infos">
        ${ligne('Club', s.club || 'Non précisé')}
        ${ligne('Championnat', s.championnat)}
        ${ligne('Ville et pays', lieu || 'Non précisé')}
        ${ligne('Commune d’origine', s.origine)}
        ${lienSur(s.lien) ? ligne('Fiche officielle', lienExterne(s.lien, 'Voir la fiche officielle', 'lien-tactile')) : ''}
      </dl>
      <div class="fm-actions">
        <button type="button" class="bouton" data-action="partager" data-sportif="${s.id}">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          Partager</button>
        <a class="bouton secondaire" href="${lienSignalement(`Erreur sur une fiche : ${s.nom}`, details)}">Signaler une erreur</a>
      </div>
      </div>
    </article>
    ${s.pays ? h`<p><a class="lien-tactile" href="#/ailleurs?pays=${enc(cle(s.pays))}">Voir tous les sportifs — ${s.pays.trim()}</a></p>` : ''}
    ${ligneSourceFiche(s.maj)}`,
  };
}

// ══ PLUS ═════════════════════════════════════════════════════
const TAILLES = [['normal', 'Normale'], ['grand', 'Grande'], ['tres-grand', 'Très grande']];

const PAGES_PLUS = {
  apropos: ['À propos', pageAPropos],
  sources: ['À propos', pageAPropos], // ancienne page : les liens déjà partagés marchent
  mentions: ['Mentions légales', pageMentions],
  confidentialite: ['Confidentialité', pageConfidentialite],
};

export function vuePlus(M, etat, route) {
  const sous = PAGES_PLUS[route.parties[1]];
  if (sous) return { titre: sous[0], onglet: 'plus', retour: '#/plus', contenu: sous[1](M, etat) };

  const taille = document.documentElement.dataset.taille || 'normal';
  const ligneMenu = (href, titre, detail, externe = false) => h`<a class="ligne-sport" href="${href}">
      <span><strong>${titre}</strong>${detail ? h`<span class="detail">${detail}</span>` : ''}</span>
      <span class="fleche" aria-hidden="true">${externe ? '↗' : '›'}</span>
    </a>`;
  const suivies = [...M.equipes.values()].filter(estFavori);

  return {
    titre: 'Plus', onglet: 'plus',
    contenu: h`${photoEnTete('plus')}
      <section class="section" aria-labelledby="t-taille">
        <h2 id="t-taille">Taille du texte</h2>
        <div class="choix-taille" role="group" aria-labelledby="t-taille">
          ${TAILLES.map(([id, nom]) => h`<button type="button" class="bouton ${id === taille ? '' : 'secondaire'}" data-action="taille" data-taille="${id}" aria-pressed="${id === taille ? 'true' : 'false'}">${id === taille ? h`<span aria-hidden="true">✓</span> ` : ''}${nom}</button>`)}
        </div>
      </section>

      ${suivies.length ? h`<section class="section" aria-labelledby="t-suivies">
        <h2 id="t-suivies">Mes équipes suivies</h2>
        <div class="liste">${suivies.map(e => ligneMenu(`#/equipe/${enc(e.id)}`, `★ ${e.nom}`, libelleSection(M, e)))}</div>
      </section>` : ''}

      <section class="section" aria-labelledby="t-installer">
        <h2 id="t-installer">Installer l’application</h2>
        ${etat.installation
          ? h`<p><button type="button" class="bouton" data-action="installer">Ajouter Yanasports à l’écran d’accueil</button></p>`
          : h`<ul class="note">
              <li><strong>iPhone (Safari)</strong> : Partager, puis « Sur l’écran d’accueil ».</li>
              <li><strong>Android (Chrome)</strong> : menu <span aria-hidden="true">⋮</span>, puis « Ajouter à l’écran d’accueil ».</li>
            </ul>`}
      </section>

      <section class="section" aria-labelledby="t-infos">
        <h2 id="t-infos">Informations</h2>
        <div class="liste">
          ${ligneMenu('#/plus/apropos', 'À propos')}
          ${ligneMenu(lienSignalement('Signaler une erreur', 'Page ou match concerné :'), 'Signaler une erreur', '', true)}
          ${ligneMenu('#/plus/confidentialite', 'Confidentialité')}
          ${ligneMenu('#/plus/mentions', 'Mentions légales')}
        </div>
      </section>
      <p class="pied">Heures affichées : heure de Guyane.</p>`,
  };
}

// Logos des clubs : à qui ils appartiennent, et comment demander leur retrait.
// L'adresse vient de config/contact.json, sinon l'adresse de contact de l'association (js/config.js).
export function mentionLogos(etat) {
  const adresse = String((etat && etat.contact && etat.contact.adresse) || CONFIG.emailSignalement || '').trim();
  if (!adresse) return '';
  const courriel = /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(adresse);
  return h`<p class="mention-logos">Logos : propriété de leurs clubs, utilisés pour identifier les équipes. Retrait sur simple demande à ${courriel
    ? h`<a class="lien-discret" href="mailto:${adresse}?subject=${encodeURIComponent('Retrait d’un logo')}">${adresse}</a>` : adresse}.</p>`;
}

// Photo en tête de la page Plus : config/photos-choix.json « pages », sinon décor (rotation par jour).
// Aucun texte posé dessus : photo entière, sans voile.
const photoEnTete = emplacement => { const p = photoEmplacement('pages', [emplacement], '16x9', {}, { emplacement }); return p ? h`<figure class="photo-entete">${imgPhoto(p, { sizes: '(min-width: 720px) 720px, 100vw', decorative: true })}</figure>` : ''; };

const contact = () => h`<a href="mailto:${CONFIG.emailSignalement}">${CONFIG.emailSignalement}</a>`;

function pageAPropos() {
  return h`<div class="texte-long">
    <p><strong>${CONFIG.nom}</strong> est l’application gratuite de l’association Yanasports, en Guyane.</p>
    <p>Elle réunit les matchs, les résultats et les classements seniors de football, futsal, basket, handball et volley, l’actualité du sport et les sportifs guyanais qui jouent ailleurs.</p>
    <h2>Les données</h2>
    <p>L’association les rassemble à partir des informations des ligues, des fédérations et des clubs. L’application est indépendante : seuls les résultats homologués par les ligues sont officiels.</p>
    <h2>Contact</h2>
    <p>${contact()}</p>
  </div>`;
}

function pageMentions(M, etat) {
  const m = CONFIG.mentions || {};
  return h`<div class="texte-long">
    <h2>Éditeur</h2>
    <p>${m.association || 'Association Yanasports'}<br>
      ${m.adresse ? h`${m.adresse}<br>` : ''}${m.rna ? h`Numéro RNA / SIREN : ${m.rna}<br>` : ''}${contact()}</p>
    <h2>Contenus</h2>
    <p>Application indépendante, ni éditée ni validée par les ligues ou les fédérations.</p>
    <p>Les articles appartiennent à leurs médias : seul leur titre est affiché, avec un lien.</p>
    ${mentionLogos(etat)}
  </div>`;
}

function pageConfidentialite() {
  return h`<div class="texte-long">
    <p><strong>Pas de compte, pas de publicité, pas de cookie.</strong></p>
    <h2>Sur votre téléphone</h2>
    <p>L’application y garde vos équipes suivies, la taille du texte et les derniers résultats. L’association n’y a pas accès.</p>
    <p><button type="button" class="bouton secondaire" data-action="effacer">Effacer ces données</button></p>
    ${audienceActive() ? h`<h2>Mesure d’audience</h2>
    <p>Pour savoir combien de personnes utilisent l’application, les visites sont comptées avec GoatCounter, sans cookie : pages vues, site d’origine, pays, langue, type d’appareil et taille d’écran. Votre adresse IP sert au comptage mais n’est pas enregistrée.</p>
    <p><button type="button" class="bouton secondaire" data-action="audience" aria-pressed="${refuse() ? 'true' : 'false'}">${refuse() ? h`<span aria-hidden="true">✓</span> Mes visites ne sont pas comptées` : 'Ne pas compter mes visites'}</button></p>` : ''}
    <h2>Services utilisés</h2>
    <p>L’application est hébergée par GitHub et lit ses résultats chez Google. Comme pour tout site, ils reçoivent votre adresse IP.</p>
    <h2>Contact</h2>
    <p>${contact()}</p>
  </div>`;
}
