// Fiche d'un match et page d'une équipe.

import * as T from './temps.js';
import { CONFIG } from './config.js';
import { STATUTS } from './donnees.js';
import { calculerClassement } from './classement.js';
import { h, badge, badgeMatch, carteMatch, etoile, estFavori, favorisCourants, libelleClub, libelleSection, sectionDe, genreDe, gagnant, scoreVisible, lienExterne, lienSur, libelleJournee, resultatEnAttente, pastille, logosGroupes, fichierLogo, couleursDuMatch, ligneSourceFiche } from './composants.js';
import { clubSuivi } from './favoris.js';
import { picto, etatVide } from './pictos.js';
import { classementsClub } from './vues.js';
import { choixCourant, photoDe, photoEmplacement, imgPhoto, creditPhoto, styleVoile } from './photos.js';

const enc = encodeURIComponent;
const nomDe = cote => cote.equipe ? cote.equipe.nom : cote.texte;
// « de Équipe A » → « d’Équipe A » ; « de U.S. X » → « d’U.S. X »
const de = nom => /^[aeiouyàâäéèêëîïôöùûüœæ]/i.test(nom) ? `d’${nom}` : `de ${nom}`;

// Adresse publique de l'application (sans les paramètres de test)
export const adresseAppli = () => location.origin + location.pathname;
export const adresseMatch = m => `${adresseAppli()}#/match/${enc(m.id)}`;

// Liens « Voir sur la carte » et « Itinéraire » : ouvrent l'application de cartes du téléphone
// (seulement quand la personne appuie dessus : l'application ne contacte aucun autre site).
const positionLieu = lieu => Number.isFinite(lieu.lat) && Number.isFinite(lieu.lon)
  ? `${lieu.lat},${lieu.lon}`
  : [lieu.nom, lieu.adresse, lieu.commune, 'Guyane'].filter(Boolean).join(', ');
export function lienCarte(lieu) {
  return `https://www.google.com/maps/search/?api=1&query=${enc(positionLieu(lieu))}`;
}
export function lienItineraire(lieu) {
  return `https://www.google.com/maps/dir/?api=1&destination=${enc(positionLieu(lieu))}`;
}

// Phrase qui résume un match (partage, signalement)
export function texteMatch(m) {
  const comp = `${m.competition.libelle}${m.journee ? ` (${libelleJournee(m.journee)})` : ''}`;
  const quand = m.date ? (m.heureInconnue ? T.dateCourte(m.date) : `${T.dateEtHeure(m.date)}, heure de Guyane`) : m.dateTexte || 'date à préciser';
  if (scoreVisible(m)) {
    const tab = Number.isFinite(m.tabDom) && Number.isFinite(m.tabExt) ? ` (tab ${m.tabDom}-${m.tabExt})` : '';
    const etat = m.statut === 'en_cours' ? ' — en cours' : '';
    return `${nomDe(m.domicile)} ${m.scoreDom}-${m.scoreExt} ${nomDe(m.exterieur)}${tab}${etat} · ${comp} · ${quand}`;
  }
  const st = m.statut === 'a_venir' ? '' : ` — ${STATUTS[m.statut].texte.toLowerCase()}`;
  return `${nomDe(m.domicile)} – ${nomDe(m.exterieur)}${st} · ${comp} · ${quand}${m.lieu ? ` · ${m.lieu.nom}` : ''}`;
}

// Lien « Signaler une erreur » : formulaire si configuré, sinon e-mail pré-rempli.
export function lienSignalement(sujet, details) {
  if (lienSur(CONFIG.lienSignalement)) return CONFIG.lienSignalement;
  const corps = `Bonjour,\n\nJe signale une erreur sur Yanasports.\n\n${details}\n\nCe qui est faux, et la bonne information (avec sa source si possible) :\n\n`;
  return `mailto:${CONFIG.emailSignalement}?subject=${enc(sujet)}&body=${enc(corps)}`;
}

// Un club à plusieurs équipes : le bouton dit laquelle (« Suivre BR KOUROU · futsal féminin »)
export function boutonSuivre(equipe, M, court = '') {
  const suivie = estFavori(equipe);
  const nom = M && equipe.club && equipe.club.equipes.length > 1 ? `${equipe.nom} · ${libelleSection(M, equipe).toLowerCase()}` : equipe.nom;
  return h`<button type="button" class="bouton ${suivie ? '' : 'secondaire'}" data-action="favori" data-equipe="${equipe.id}" aria-pressed="${suivie ? 'true' : 'false'}">
    <span aria-hidden="true">${suivie ? '★' : '☆'}</span> ${court ? h`${suivie ? 'Équipe suivie' : court}<span class="visuellement-cache"> (${nom})</span>` : suivie ? `${nom} : suivie` : `Suivre ${nom}`}
  </button>`;
}
function boutonSuivreClub(club) {
  const suivi = clubSuivi(favorisCourants(), club);
  return h`<button type="button" class="bouton ${suivi ? '' : 'secondaire'}" data-action="favori-club" data-club="${club.id}" aria-pressed="${suivi ? 'true' : 'false'}">
    <span aria-hidden="true">${suivi ? '★' : '☆'}</span> ${suivi ? 'Club suivi' : club.equipes.length > 1 ? 'Suivre tout le club' : 'Suivre le club'}
  </button>`;
}

// Phrase de résultat, en toutes lettres (jamais la couleur seule)
function phraseResultat(m) {
  const g = gagnant(m);
  const vainqueur = g ? nomDe(g === 'dom' ? m.domicile : m.exterieur) : '';
  if (m.forfait) {
    if (m.forfait === 'les_deux') return 'Double forfait.';
    const perdant = nomDe(m.forfait === 'dom' ? m.domicile : m.exterieur);
    const general = m.motif?.type === 'forfait_general' ? 'Forfait général' : 'Forfait';
    return `${general} ${de(perdant)} : victoire ${de(vainqueur)}.`;
  }
  if (m.statut === 'forfait') return 'Forfait (équipe non précisée dans la feuille).';
  if (m.statut === 'a_rejouer') {
    const qui = m.forfaitSignale === 'dom' ? ` ${de(nomDe(m.domicile))}` : m.forfaitSignale === 'ext' ? ` ${de(nomDe(m.exterieur))}`
      : m.forfaitSignale === 'les_deux' ? ' des deux équipes' : '';
    return `Forfait${qui} signalé par la source. En attendant vérification, ce match est classé « à rejouer » et n’est pas compté au classement.`;
  }
  if (m.statut === 'reporte') return m.motif?.type === 'arrete' ? 'Match arrêté : la suite n’est pas encore connue.'
    : 'Match reporté à une date ultérieure. La nouvelle date n’est pas encore connue.';
  if (m.statut === 'non_joue') return 'Match non joué. La décision de la ligue (nouvelle date ou forfait) n’est pas encore connue.';
  if (m.penalite) return `Match perdu par pénalité par ${nomDe(m.penalite === 'dom' ? m.domicile : m.exterieur)} : victoire ${de(vainqueur)}.`;
  if (m.motif?.type === 'a_verifier' && m.statut === 'a_venir') return 'Score en cours de vérification par l’association.';
  if (resultatEnAttente(m)) return 'Résultat en attente : le score n’a pas encore été saisi.';
  if (m.statut === 'en_cours') return 'Score provisoire : le match est en cours.';
  if (m.statut === 'interrompu') return 'Match interrompu : score au moment de l’arrêt.';
  if (m.statut !== 'termine' || !scoreVisible(m)) return '';
  const tab = Number.isFinite(m.tabDom) && Number.isFinite(m.tabExt);
  if (m.scoreDom === m.scoreExt && tab && g) return `Match nul, ${nomDe(g === 'dom' ? m.domicile : m.exterieur)} gagne aux tirs au but (${m.tabDom} – ${m.tabExt}).`;
  if (!g) return 'Match nul.';
  return `Victoire ${de(nomDe(g === 'dom' ? m.domicile : m.exterieur))}.`;
}

// ══ FICHE DU MATCH ═══════════════════════════════════════════
export function vueMatch(M, etat, route) {
  const m = M.matchsParId.get(route.parties[1]);
  if (!m) return { titre: 'Match introuvable', retour: '#/', onglet: 'sports',
    contenu: etatVide('Ce match n’existe pas ou plus.', { dessin: 'sifflet', lien: h`<a class="bouton" href="#/">Retour à l’accueil</a>` }) };

  const comp = m.competition;
  const lienComp = `#/sport/${enc(comp.sportId)}?c=${enc(comp.id)}`;
  const montrer = scoreVisible(m);
  const g = gagnant(m);
  const decale = ['reporte', 'annule', 'non_joue', 'remis', 'a_rejouer'].includes(m.statut);
  const couleurs = couleursDuMatch(m);
  const cote = (c, cle, role) => h`<div class="fm-cote">
      ${c.equipe
        ? h`<a class="fm-equipe avec-pastille${g === cle ? ' gagnant' : ''}" href="#/equipe/${enc(c.equipe.id)}">${pastille(c.equipe, '', 64, couleurs[cle], { prioritaire: true })}<span>${etoile(c.equipe)}${c.equipe.nom}</span></a>`
        : h`<span class="fm-equipe inconnue">⚠ ${c.texte}<small>équipe non reconnue</small></span>`}
      <span class="fm-role">${role}</span>
    </div>`;
  const centre = montrer
    ? h`<span class="fm-score" aria-label="Score : ${m.scoreDom} à ${m.scoreExt}">${m.scoreDom}<span class="fm-sep" aria-hidden="true">–</span>${m.scoreExt}</span>`
    : (!decale && m.date && !m.heureInconnue && !resultatEnAttente(m) ? h`<span class="fm-score fm-heure">${T.heure(m.date)}</span>` : h`<span class="fm-score fm-sep" aria-hidden="true">–</span>`);
  // Confrontations de la saison entre ces deux équipes (toutes compétitions)
  const memes = (x, a, b) => x.domicile.equipe === a && x.exterieur.equipe === b;
  const confrontations = m.domicile.equipe && m.exterieur.equipe
    ? M.matchs.filter(x => x !== m && (memes(x, m.domicile.equipe, m.exterieur.equipe) || memes(x, m.exterieur.equipe, m.domicile.equipe)))
      .sort((a, b) => (a.date?.getTime() ?? 0) - (b.date?.getTime() ?? 0)) : [];
  const resultat = phraseResultat(m);
  const lieu = m.lieu;
  const details = [
    `Match : ${nomDe(m.domicile)} – ${nomDe(m.exterieur)}`,
    `Compétition : ${comp.titre}${m.journee ? `, ${libelleJournee(m.journee)}` : ''}`,
    `Date affichée : ${m.date ? T.dateEtHeure(m.date) + ' (heure de Guyane)' : m.dateTexte || 'à préciser'}`,
    `Score affiché : ${montrer ? `${m.scoreDom} – ${m.scoreExt}` : 'aucun'} (${STATUTS[m.statut].texte})`,
    `Lieu affiché : ${lieu ? lieu.nom : 'non précisé'}`,
    `Référence : ${m.id}`,
    `Lien : ${adresseMatch(m)}`,
  ].join('\n');
  const equipesConnues = [m.domicile.equipe, m.exterieur.equipe].filter(Boolean);

  return {
    titre: 'Fiche du match', onglet: 'sports', retour: lienComp,
    contenu: h`<article class="fiche">
      <div class="fm-bande" data-sport="${comp.sportId}">
        <p class="fm-comp"><a href="${lienComp}">${picto(comp.sportId, 16)}<span>${comp.detail || comp.titre}</span></a>${m.journee ? h` <span class="fm-journee">· ${libelleJournee(m.journee)}</span>` : ''}</p>
        <div class="fm-tableau">
          ${cote(m.domicile, 'dom', 'Domicile')}
          <div class="fm-centre">${centre}${badgeMatch(m)}</div>
          ${cote(m.exterieur, 'ext', 'Extérieur')}
        </div>
      </div>
      <div class="fiche-corps">
      ${resultat ? h`<p class="fm-resultat">${resultat}</p>` : ''}
      ${m.commentaire ? h`<p class="encart ${decale || m.statut === 'interrompu' ? 'encart-alerte' : 'encart-ok'}">${m.commentaire}</p>` : ''}

      <dl class="fm-infos">
        <div><dt>Date</dt><dd>${m.date ? h`${T.dateLongue(m.date)}${m.heureInconnue ? '' : h` à ${T.heure(m.date)} <span class="note">(heure de Guyane)</span>`}` : m.dateTexte || 'À préciser'}
          ${decale ? h`<br><span class="note">Date initialement prévue.</span>` : ''}</dd></div>
        <div><dt>Lieu</dt><dd>${lieu
          ? h`${lieu.nom}${lieu.adresse ? `, ${lieu.adresse}` : ''}${lieu.commune ? `, ${lieu.commune}` : ''}<br>
            <span class="liens-lieu">${lienExterne(lienItineraire(lieu), h`${picto('lieu', 18)}Itinéraire`, 'lien-tactile')} ${lienExterne(lienCarte(lieu), 'Voir sur la carte', 'lien-tactile')}</span>`
          : 'Non précisé'}</dd></div>
        <div><dt>Statut</dt><dd>${badgeMatch(m)}</dd></div>
        ${m.detail ? h`<div><dt>Détail</dt><dd>${m.detail}</dd></div>` : ''}
      </dl>

      <div class="fm-actions">
        <button type="button" class="bouton" data-action="partager" data-match="${m.id}">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20"><path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          Partager</button>
        <a class="bouton secondaire" href="${lienSignalement(`Erreur sur un match : ${nomDe(m.domicile)} – ${nomDe(m.exterieur)}`, details)}">Signaler une erreur</a>
      </div>

      ${confrontations.length ? h`<h2 class="sous-titre">Confrontations de la saison</h2>
        <div class="liste">${confrontations.map(x => carteMatch(x))}</div>` : ''}

      ${equipesConnues.length ? h`<h2 class="sous-titre">Suivre une équipe</h2>
        <p class="note">Les équipes suivies apparaissent sur l’accueil. Ce choix reste sur votre téléphone.</p>
        <div class="fm-actions">${equipesConnues.map(e => boutonSuivre(e, M))}</div>` : ''}
      </div>
    </article>
    ${ligneSourceFiche(m.maj)}`,
  };
}

// Matchs d'une liste, vus par une équipe : à venir (du plus proche au plus lointain), reportés, joués (du plus récent)
function trierMatchs(sesMatchs) {
  const ms = [...sesMatchs].sort((a, b) => (a.tri?.getTime() ?? 0) - (b.tri?.getTime() ?? 0));
  const maintenant = T.maintenant();
  const passe = m => !m.date || m.date <= maintenant;
  return {
    aVenir: ms.filter(m => m.statut === 'en_cours' || (m.statut === 'a_venir' && !resultatEnAttente(m)) || (m.statut === 'forfait' && !passe(m))),
    reportes: ms.filter(m => ['reporte', 'remis', 'a_rejouer'].includes(m.statut)),
    joues: ms.filter(m => resultatEnAttente(m) || ['termine', 'annule', 'non_joue', 'interrompu'].includes(m.statut) || (m.statut === 'forfait' && passe(m))).reverse(),
  };
}
const joue = (m, eq) => m.domicile.equipe === eq || m.exterieur.equipe === eq;
// Place d'une équipe au classement d'une compétition ; null pour une coupe ou une équipe non classée
function position(M, comp, eq) {
  if (comp.type !== 'championnat') return null;
  const officiel = M.officiels.get(comp.id);
  const estOfficiel = !!(officiel && officiel.length);
  const lignes = estOfficiel ? officiel : calculerClassement(M.matchs.filter(m => m.competition === comp), comp.regle, { avant: T.maintenant() });
  const l = lignes.find(x => x.equipe === eq);
  return l ? { comp, rang: l.rang, points: l.points, total: lignes.length, officiel: estOfficiel } : null;
}
const cartePosition = (p, titre) => h`<a class="carte" href="#/sport/${enc(p.comp.sportId)}?c=${enc(p.comp.id)}&v=classement">
        <div class="carte-meta">${titre}</div>
        <div class="carte-titre">${p.rang}${p.rang === 1 ? 'er' : 'e'} sur ${p.total} · ${p.points} pts</div>
        <div class="carte-meta">${p.officiel ? 'Classement officiel' : 'Classement calculé à partir des matchs'} · voir le classement</div>
      </a>`;
const photoEquipe = (eq, chaqueJour = false) => photoDe(eq, ['16x9', '4x5'], eq.nom, { texteDessus: true })
  || photoEmplacement('equipes', [eq.id], ['16x9', '4x5'], { sport: eq.sportId, equipe: eq.id }, { contexte: eq.nom, texteDessus: true, auto: true, chaqueJour, emplacement: `equipe-${eq.id}` });
const imgEntete = p => p ? imgPhoto(p, { classe: 'bande-photo', sizes: '(min-width: 720px) 720px, 100vw', prioritaire: true, cible: { x: 50, y: 30 } }) : '';

// ══ PAGE D'UN CLUB ═══════════════════════════════════════════
// Toutes les équipes mélangées : prochains matchs et derniers résultats, en listes courtes, puis une ligne par équipe.
const MAX_CLUB = 5; // 6 pour un club de 6 équipes ou plus : une par équipe
// Les max premiers matchs de la liste (déjà triée), avec au moins un match de chaque équipe quand la place le permet
export function melanger(liste, equipes, max = equipes.length > MAX_CLUB ? MAX_CLUB + 1 : MAX_CLUB) {
  const pris = new Set(equipes.map(eq => liste.find(m => joue(m, eq))).filter(Boolean).slice(0, max));
  for (const m of liste) { if (pris.size >= max) break; pris.add(m); }
  return liste.filter(m => pris.has(m));
}
// Une liste courte, et le reste replié
const listeRepliee = (ms, max, texte) => h`${max ? h`<div class="liste">${ms.slice(0, max).map(m => carteMatch(m))}</div>` : ''}
  ${ms.length > max ? h`<details class="plus-de-matchs"><summary>${texte(ms.length - max)}</summary><div class="liste">${ms.slice(max).map(m => carteMatch(m))}</div></details>` : ''}`;
export function vueClub(M, etat, route) {
  const club = M.clubs.get(route.parties[1]);
  if (!club) return { titre: 'Club introuvable', retour: '#/sports', onglet: 'sports',
    contenu: etatVide('Ce club n’existe pas.', { dessin: 'sifflet', lien: h`<a class="bouton" href="#/sports">Voir les sports</a>` }) };
  // Une section par sport et par genre. ?s= : une seule section ; ?d= : toutes, celle-ci en premier (vignettes de l'accueil)
  const sections = new Map(club.equipes.map(e => [sectionDe(e), libelleSection(M, e)]));
  const param = k => { const v = route.params && route.params.get(k); return sections.has(v) ? v : ''; };
  const choisie = param('s'), dabord = param('d');
  const equipes = club.equipes.filter(e => !choisie || sectionDe(e) === choisie)
    .sort((a, b) => (sectionDe(b) === dabord) - (sectionDe(a) === dabord)
      || (b.sportId === dabord.split('-')[0]) - (a.sportId === dabord.split('-')[0]));
  const court = t => t.replace(/ masculin$/, ' M').replace(/ féminin$/, ' F');
  const puce = (id, texte) => h`<a class="puce" title="${texte}" href="#/club/${enc(club.id)}${id ? `?s=${id}` : ''}" ${id === choisie ? h`aria-current="page"` : ''}>${court(texte)}</a>`;
  const choix = sections.size > 1 ? h`<nav class="puces a-la-ligne" aria-label="Choix du sport">${puce('', 'Tout')}${[...sections].map(([id, t]) => puce(id, t))}</nav>` : '';
  let photo = null;
  // Équipe mise en avant (config/photos-choix.json « club_en_avant »), sauf si un sport est demandé
  const enAvant = !dabord && ((choixCourant() || {}).club_en_avant || {})[club.id];
  for (const eq of [...equipes].sort((a, b) => (b.id === enAvant) - (a.id === enAvant))) if ((photo = photoEquipe(eq))) break;
  // Un sport choisi : le logo de cette section ; sinon celui du club
  const avecLogo = choisie && equipes.find(eq => fichierLogo(eq));
  const logo = avecLogo ? fichierLogo(avecLogo).replace('logos/', '') : club.logo;
  const n = club.equipes.length;
  const { aVenir, reportes, joues } = trierMatchs(M.matchs.filter(m => equipes.some(eq => joue(m, eq))));
  const classements = classementsClub(M, equipes, (etat.paquet && etat.paquet.config && etat.paquet.config.zones) || {});
  const cartes = ms => h`<div class="liste">${melanger(ms, equipes).map(m => carteMatch(m))}</div>`;
  // Un sport choisi : l'autre genre du même sport est listé aussi, après l'équipe choisie
  const listees = choisie ? [...equipes, ...club.equipes.filter(e => !equipes.includes(e) && equipes.some(x => x.sportId === e.sportId))] : equipes;
  const ligneEquipe = eq => {
    // Deux équipes du club dans le même sport et le même genre : leur nom les distingue
    const jumelles = club.equipes.filter(e => sectionDe(e) === sectionDe(eq)).length > 1;
    const places = M.competitions.filter(c => c.sportId === eq.sportId && M.matchs.some(m => m.competition === c && joue(m, eq)))
      .map(c => { const p = position(M, c, eq); return p ? `${c.titre} : ${p.rang}${p.rang === 1 ? 'er' : 'e'} sur ${p.total}, ${p.points} pts` : c.titre; });
    return h`<a class="ligne-sport club-equipe" data-sport="${eq.sportId}" href="#/equipe/${enc(eq.id)}"><span class="ligne-picto">${picto(eq.sportId, 24)}</span>
      <span><strong>${libelleSection(M, eq)}</strong>${jumelles ? h`<span class="detail">${eq.nom}</span><br>` : ''}<span class="detail">${places.join(' · ') || 'Pas de match enregistré'}</span></span><span class="fleche" aria-hidden="true">›</span></a>`;
  };
  return {
    titre: club.nom, onglet: 'sports', retour: '#/sports',
    contenu: h`
      <div class="fe-entete${photo ? ' avec-photo' : ''}"${styleVoile(photo)}>${imgEntete(photo)}${!choisie && club.logos && club.logos.length > 1 && club.logos.length < 5 ? logosGroupes(club.logos) : pastille({ id: club.id, nom: club.nom, logo }, '', 96, null, { prioritaire: true })}
        <div><p class="fe-nom">${club.nom}</p><p class="fe-detail">${n > 1 ? `${n} équipes · ` : ''}${libelleClub(M, club)}</p></div>${creditPhoto(photo)}</div>
      <div class="fm-actions serre">${boutonSuivreClub(club)}${classements.length ? h`<button type="button" class="bouton secondaire" data-action="aller" data-cible="classements">${classements.length > 1 ? 'Classements' : 'Classement'} <span aria-hidden="true">↓</span></button>` : ''}</div>
      ${choix}
      <h2 class="sous-titre">À venir</h2>
      ${aVenir.length ? cartes(aVenir) : h`<p class="note">Pas de match à venir.</p>`}
      <h2 class="sous-titre">Derniers résultats</h2>
      ${joues.length ? cartes(joues) : h`<p class="note">Aucun résultat pour le moment.</p>`}
      ${reportes.length ? listeRepliee(reportes, 0, n => `Matchs reportés, remis ou à rejouer (${n})`) : ''}
      <h2 class="sous-titre">${listees.length > 1 ? 'Les équipes' : 'L’équipe'}</h2>
      <div class="liste">${listees.map(ligneEquipe)}</div>
      ${classements.length ? h`<h2 class="sous-titre" id="classements" tabindex="-1">${classements.length > 1 ? 'Les classements' : 'Le classement'}</h2>${classements}` : ''}`,
  };
}

// ══ PAGE D'UNE ÉQUIPE (une section d'un club) ════════════════
export function vueEquipe(M, etat, route) {
  // Ancien identifiant (équipe renommée, lien déjà partagé) : la page de la même équipe
  const eq = M.equipes.get(route.parties[1]) || M.equipes.get(M.anciensIds[route.parties[1]]);
  // Page d'une équipe : sa photo (colonne photo de la feuille), sinon SES photos (config/photos-choix.json « equipes »,
  // ou photos du catalogue suggérées pour cette équipe). Jamais la photo d'une autre équipe, jamais un décor.
  const photoEq = eq && photoEquipe(eq, true); // une photo différente chaque jour ; la page du club garde la première
  if (!eq) return { titre: 'Équipe introuvable', retour: '#/sports', onglet: 'sports',
    contenu: etatVide('Cette équipe n’existe pas.', { dessin: 'sifflet', lien: h`<a class="bouton" href="#/sports">Voir les sports</a>` }) };
  const sport = M.sportsParId.get(eq.sportId);
  const { aVenir, reportes, joues } = trierMatchs(M.matchs.filter(m => joue(m, eq)));

  // Position au classement de chaque championnat joué
  const positions = M.competitions.filter(c => c.sportId === eq.sportId && M.matchs.some(m => m.competition === c && joue(m, eq)))
    .map(c => position(M, c, eq)).filter(Boolean);
  const autres = eq.club.equipes.length - 1;

  return {
    titre: eq.nom, onglet: 'sports', retour: `#/sport/${enc(eq.sportId)}`,
    contenu: h`
      <div class="fe-entete${photoEq ? ' avec-photo' : ''}" data-sport="${eq.sportId}"${styleVoile(photoEq)}>${imgEntete(photoEq)}${pastille(eq, '', 96, null, { prioritaire: true })}
        <div><p class="fe-nom">${eq.nom}</p>
        <p class="fe-detail">${sport ? h`${picto(sport.id, 16)}${sport.nom}` : ''}${genreDe(eq)}${eq.commune ? ` · ${eq.commune}` : ''}${eq.lieu ? ` · ${eq.lieu.nom}` : ''}</p></div>${creditPhoto(photoEq)}</div>
      <div class="fm-actions">${boutonSuivre(eq, M)}</div>
      ${autres ? h`<a class="carte" href="#/club/${enc(eq.club.id)}">
        <div class="carte-meta">Club</div>
        <div class="carte-titre">${eq.club.nom} : les ${autres + 1} équipes</div>
        <div class="carte-meta">${[...new Set(eq.club.equipes.map(e => libelleSection(M, e)))].join(' · ')}</div>
      </a>` : ''}
      ${positions.map(p => cartePosition(p, p.comp.titre))}
      <h2 class="sous-titre">À venir</h2>
      ${aVenir.length ? listeRepliee(aVenir, 5, n => `Voir les autres matchs à venir (${n})`) : etatVide('Aucun match à venir.')}
      <h2 class="sous-titre">Derniers résultats</h2>
      ${joues.length ? listeRepliee(joues, 5, n => `Voir les autres résultats (${n})`) : etatVide('Aucun résultat pour le moment.', { dessin: 'classement' })}
      ${reportes.length ? listeRepliee(reportes, 0, n => `Matchs reportés, remis ou à rejouer (${n})`) : ''}`,
  };
}
