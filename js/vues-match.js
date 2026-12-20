// Fiche d'un match et page d'une équipe.

import * as T from './temps.js';
import { CONFIG } from './config.js';
import { STATUTS } from './donnees.js';
import { calculerClassement } from './classement.js';
import { h, badge, badgeMatch, carteMatch, etoile, estFavori, gagnant, scoreVisible, lienExterne, lienSur, libelleJournee, resultatEnAttente, pastille, couleursDuMatch, ligneSourceFiche } from './composants.js';
import { picto, etatVide } from './pictos.js';
import { photoDe, photoEmplacement, imgPhoto, creditPhoto, styleVoile } from './photos.js';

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
  const comp = `${m.competition.nomCourt}${m.journee ? ` (${libelleJournee(m.journee)})` : ''}`;
  const quand = m.date ? `${T.dateEtHeure(m.date)}, heure de Guyane` : 'date à préciser';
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

export function boutonSuivre(equipe) {
  const suivie = estFavori(equipe);
  return h`<button type="button" class="bouton ${suivie ? '' : 'secondaire'}" data-action="favori" data-equipe="${equipe.id}" aria-pressed="${suivie ? 'true' : 'false'}">
    <span aria-hidden="true">${suivie ? '★' : '☆'}</span> ${suivie ? `${equipe.nom} : suivie` : `Suivre ${equipe.nom}`}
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
  const decale = ['reporte', 'annule', 'remis', 'a_rejouer'].includes(m.statut);
  const couleurs = couleursDuMatch(m);
  const cote = (c, cle, role) => h`<div class="fm-cote">
      ${c.equipe
        ? h`<a class="fm-equipe avec-pastille${g === cle ? ' gagnant' : ''}" href="#/equipe/${enc(c.equipe.id)}">${pastille(c.equipe, '', 64, couleurs[cle], { prioritaire: true })}<span>${etoile(c.equipe)}${c.equipe.nom}</span></a>`
        : h`<span class="fm-equipe inconnue">⚠ ${c.texte}<small>équipe non reconnue</small></span>`}
      <span class="fm-role">${role}</span>
    </div>`;
  const centre = montrer
    ? h`<span class="fm-score" aria-label="Score : ${m.scoreDom} à ${m.scoreExt}">${m.scoreDom}<span class="fm-sep" aria-hidden="true">–</span>${m.scoreExt}</span>`
    : (!decale && m.date && !resultatEnAttente(m) ? h`<span class="fm-score fm-heure">${T.heure(m.date)}</span>` : h`<span class="fm-score fm-sep" aria-hidden="true">–</span>`);
  // Confrontations de la saison entre ces deux équipes (toutes compétitions)
  const memes = (x, a, b) => x.domicile.equipe === a && x.exterieur.equipe === b;
  const confrontations = m.domicile.equipe && m.exterieur.equipe
    ? M.matchs.filter(x => x !== m && (memes(x, m.domicile.equipe, m.exterieur.equipe) || memes(x, m.exterieur.equipe, m.domicile.equipe)))
      .sort((a, b) => (a.date?.getTime() ?? 0) - (b.date?.getTime() ?? 0)) : [];
  const resultat = phraseResultat(m);
  const lieu = m.lieu;
  const details = [
    `Match : ${nomDe(m.domicile)} – ${nomDe(m.exterieur)}`,
    `Compétition : ${comp.nom}${m.journee ? `, ${libelleJournee(m.journee)}` : ''}`,
    `Date affichée : ${m.date ? T.dateEtHeure(m.date) + ' (heure de Guyane)' : 'à préciser'}`,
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
        <p class="fm-comp"><a href="${lienComp}">${picto(comp.sportId, 16)}<span>${comp.nom}</span></a>${m.journee ? h` <span class="fm-journee">· ${libelleJournee(m.journee)}</span>` : ''}</p>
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
        <div><dt>Date</dt><dd>${m.date ? h`${T.dateLongue(m.date)} à ${T.heure(m.date)} <span class="note">(heure de Guyane)</span>` : 'À préciser'}
          ${decale ? h`<br><span class="note">Date initialement prévue.</span>` : ''}</dd></div>
        <div><dt>Lieu</dt><dd>${lieu
          ? h`${lieu.nom}${lieu.adresse ? `, ${lieu.adresse}` : ''}${lieu.commune ? `, ${lieu.commune}` : ''}<br>
            <span class="liens-lieu">${lienExterne(lienItineraire(lieu), h`${picto('lieu', 18)}Itinéraire`, 'lien-tactile')} ${lienExterne(lienCarte(lieu), 'Voir sur la carte', 'lien-tactile')}</span>`
          : 'Non précisé'}</dd></div>
        <div><dt>Statut</dt><dd>${badgeMatch(m)}</dd></div>
        ${m.detail ? h`<div><dt>Détail</dt><dd>${m.detail}</dd></div>` : ''}
        ${ligneSourceFiche(m.maj)}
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
        <div class="fm-actions">${equipesConnues.map(boutonSuivre)}</div>` : ''}
      </div>
    </article>`,
  };
}

// ══ PAGE D'UNE ÉQUIPE ════════════════════════════════════════
export function vueEquipe(M, etat, route) {
  const eq = M.equipes.get(route.parties[1]);
  // Page d'une équipe : sa photo (colonne photo de la feuille), sinon SES photos (config/photos-choix.json « equipes »,
  // ou photos du catalogue suggérées pour cette équipe). Jamais la photo d'une autre équipe, jamais un décor.
  const photoEq = eq && (photoDe(eq, ['16x9', '4x5'], eq.nom, { texteDessus: true })
    || photoEmplacement('equipes', [eq.id], ['16x9', '4x5'], { sport: eq.sportId, equipe: eq.id }, { contexte: eq.nom, texteDessus: true, auto: true, emplacement: `equipe-${eq.id}` }));
  if (!eq) return { titre: 'Équipe introuvable', retour: '#/sports', onglet: 'sports',
    contenu: etatVide('Cette équipe n’existe pas.', { dessin: 'sifflet', lien: h`<a class="bouton" href="#/sports">Voir les sports</a>` }) };
  const sport = M.sportsParId.get(eq.sportId);
  const sesMatchs = M.matchs.filter(m => m.domicile.equipe === eq || m.exterieur.equipe === eq)
    .sort((a, b) => (a.date?.getTime() ?? 0) - (b.date?.getTime() ?? 0));
  const maintenant = T.maintenant();
  const passe = m => !m.date || m.date <= maintenant;
  const aVenir = sesMatchs.filter(m => m.statut === 'en_cours' || (m.statut === 'a_venir' && !resultatEnAttente(m)) || (m.statut === 'forfait' && !passe(m)));
  const reportes = sesMatchs.filter(m => ['reporte', 'remis', 'a_rejouer'].includes(m.statut));
  const joues = sesMatchs.filter(m => resultatEnAttente(m) || ['termine', 'annule', 'interrompu'].includes(m.statut) || (m.statut === 'forfait' && passe(m))).reverse();

  // Position au classement de chaque championnat joué
  const positions = [];
  for (const comp of M.competitions.filter(c => c.type === 'championnat' && c.sportId === eq.sportId)) {
    const ms = M.matchs.filter(m => m.competition === comp);
    if (!ms.some(m => m.domicile.equipe === eq || m.exterieur.equipe === eq)) continue;
    const officiel = M.officiels.get(comp.id);
    const lignes = officiel && officiel.length ? officiel : calculerClassement(ms, comp.regle, { avant: maintenant });
    const l = lignes.find(x => x.equipe === eq);
    if (l) positions.push({ comp, rang: l.rang, points: l.points, total: lignes.length, officiel: !!(officiel && officiel.length) });
  }

  return {
    titre: eq.nom, onglet: 'sports', retour: `#/sport/${enc(eq.sportId)}`,
    contenu: h`
      <div class="fe-entete${photoEq ? ' avec-photo' : ''}" data-sport="${eq.sportId}"${styleVoile(photoEq)}>${photoEq ? imgPhoto(photoEq, { classe: 'bande-photo', sizes: '(min-width: 720px) 720px, 100vw', prioritaire: true, cible: { x: 50, y: 30 } }) : ''}${pastille(eq, '', 96, null, { prioritaire: true })}
        <div><p class="fe-nom">${eq.nom}</p>
        <p class="fe-detail">${sport ? h`${picto(sport.id, 16)}${sport.nom}` : ''}${eq.categorie === 'feminin' ? ' féminin' : ''}${eq.commune ? ` · ${eq.commune}` : ''}${eq.lieu ? ` · ${eq.lieu.nom}` : ''}</p></div>${creditPhoto(photoEq)}</div>
      <div class="fm-actions">${boutonSuivre(eq)}</div>
      ${positions.map(p => h`<a class="carte" href="#/sport/${enc(p.comp.sportId)}?c=${enc(p.comp.id)}&v=classement">
        <div class="carte-meta">${p.comp.nom}</div>
        <div class="carte-titre">${p.rang}${p.rang === 1 ? 'er' : 'e'} sur ${p.total} · ${p.points} pts</div>
        <div class="carte-meta">${p.officiel ? 'Classement officiel' : 'Classement calculé à partir des matchs'} · voir le classement</div>
      </a>`)}
      <h2 class="sous-titre">À venir</h2>
      ${aVenir.length ? h`<div class="liste">${aVenir.slice(0, 5).map(m => carteMatch(m))}</div>` : etatVide('Aucun match à venir.')}
      ${reportes.length ? h`<h2 class="sous-titre">Reportés, remis ou à rejouer</h2><div class="liste">${reportes.map(m => carteMatch(m))}</div>` : ''}
      <h2 class="sous-titre">Derniers résultats</h2>
      ${joues.length ? h`<div class="liste">${joues.slice(0, 10).map(m => carteMatch(m))}</div>` : etatVide('Aucun résultat pour le moment.', { dessin: 'classement' })}`,
  };
}
