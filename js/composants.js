// Petits morceaux d'affichage réutilisés partout (cartes, tableaux…).

import * as T from './temps.js';
import { STATUTS } from './donnees.js';
import { picto } from './pictos.js';
import { suivie } from './favoris.js';
import { photoDe, photoEmplacement, premiereAdmise, estSelectionGuyane, choixCourant, imgPhoto, creditPhoto } from './photos.js';

import { h, brut } from './html.js';
export { h, brut };

// N'accepte que les liens http(s) (pas de « javascript: »…).
export const lienSur = url => /^https?:\/\//i.test(url || '') ? url : null;

export function lienExterne(url, contenu, classe = '') {
  const u = lienSur(url);
  if (!u) return h`<span class="${classe}">${contenu}</span>`;
  return h`<a class="${classe}" href="${u}" target="_blank" rel="noopener noreferrer">${contenu}<span class="visuellement-cache"> (ouvre un autre site)</span></a>`;
}

export function badge(statut) {
  const s = STATUTS[statut] || STATUTS.a_venir;
  return h`<span class="badge badge-${s.style}">${s.texte}</span>`;
}
// Badge d'un match : un match passé encore « à venir » attend son score (ou sa vérification).
export function badgeMatch(m) {
  if (resultatEnAttente(m)) return h`<span class="badge badge-attente">${m.motif?.type === 'a_verifier' ? 'Score à vérifier' : 'Résultat en attente'}</span>`;
  return badge(m.statut);
}

export function libelleJournee(j) {
  if (!j) return '';
  const m = /^j\s*(\d+)$/i.exec(j.trim());
  return m ? `Journée ${m[1]}` : j;
}

// ── Sources : discrètes ──
// Les cartes n'affichent plus de source. Une seule ligne, tout en bas de chaque page de compétition
// (« Scores : Yanasports · mis à jour le 15 déc. »), et une ligne en petit tout en bas de la fiche d'un match.
// Décembre 2026 : la source affichée est toujours « Yanasports » (l'association rassemble et vérifie les données),
// sans lien vers un autre site. Les données ne changent pas : m.source (source_id) et m.maj restent dans
// le modèle et dans l'audit, pour l'usage interne.
export const SOURCE_AFFICHEE = 'Yanasports';
export const FRAICHEUR_JOURS = 3; // même seuil que js/audit.js (vérifié par tests/sources.test.mjs), sans charger l'audit

// Nom court d'une source : colonne nom_court (ou config/sources.json), sinon le sigle de fédération (FFF, FFBB…)
export function nomCourtSource(source) {
  if (!source) return '';
  if (source.nomCourt) return source.nomCourt;
  const sigle = /\bFF[A-Za-zÀ-ÿ]*\b/.exec(source.nom || '');
  return sigle ? sigle[0] : (source.nom || '');
}

// « mis à jour le 15 déc. », et « · relevé il y a plus de 3 jours » seulement quand c'est le cas
export function texteMaj(maj, maintenant = T.maintenant()) {
  if (!maj) return 'date de mise à jour non précisée';
  const ecart = T.ecartJours(T.cleJour(maj), T.cleJour(maintenant));
  return `mis à jour le ${T.jourEtMois(maj)}${ecart !== null && ecart > FRAICHEUR_JOURS ? ` · relevé il y a plus de ${FRAICHEUR_JOURS} jours` : ''}`;
}

// La plus récente des dates de mise à jour
export const majLaPlusRecente = liste => liste.reduce((max, x) => (x && (!max || x > max) ? x : max), null);

// Ligne du bas d'une page de compétition : « Scores : Yanasports · mis à jour le 15 déc. ».
export function piedSource(libelle, maj) {
  return h`<p class="pied-source"><span>${libelle} · ${texteMaj(maj)}</span></p>`;
}

// « Scores : Yanasports » (la source interne des matchs n'est pas affichée)
export function libelleSources(prefixe) {
  return `${prefixe} : ${SOURCE_AFFICHEE}`;
}

// Fiche d'un match ou d'un sportif : tout en bas de la page, en petit (« Source : Yanasports · relevé le 15 déc. »)
export function ligneSourceFiche(maj) {
  const quand = !maj ? 'date non précisée' : maj.jourSeul ? `relevé le ${T.jourEtMois(maj)}` : `mis à jour le ${T.jourEtMois(maj)} à ${T.heure(maj)}`;
  return h`<p class="pied-source"><span>Source : ${SOURCE_AFFICHEE} · ${quand}</span></p>`;
}

// Équipes suivies : une étoile ★ (et un texte pour les lecteurs d'écran) devant leur nom.
let favoris = new Set();
export function definirFavoris(f) { favoris = f; }
export const estFavori = equipe => suivie(favoris, equipe);
export const favorisCourants = () => favoris;
// « Futsal féminin », « Futsal masculin » : le genre est écrit pour tout le monde (équité, décembre 2026)
export const genreDe = eq => (eq.categorie === 'feminin' ? ' féminin' : eq.categorie === 'masculin' ? ' masculin' : '');
export const libelleSection = (M, eq) => `${(M.sportsParId.get(eq.sportId) || {}).nom || eq.sportId}${genreDe(eq)}`;
// Partie d'un club : « handball-masculin » (choix en haut de la page du club)
export const sectionDe = eq => `${eq.sportId}${eq.categorie ? `-${eq.categorie}` : ''}`;
// Un club en deux mots : « Multisport », « Football et futsal », « Futsal masculin et féminin », « Handball féminin »
export function libelleClub(M, club) {
  const sports = [...new Set(club.equipes.map(e => e.sportId))];
  if (sports.length > 1) return sports.every(s => ['football', 'futsal'].includes(s)) ? 'Football et futsal' : 'Multisport';
  const genres = new Set(club.equipes.map(e => e.categorie));
  return genres.has('masculin') && genres.has('feminin') ? `${(M.sportsParId.get(sports[0]) || {}).nom || sports[0]} masculin et féminin` : libelleSection(M, club.equipes[0]);
}
export const etoile = equipe => estFavori(equipe)
  ? h`<span class="etoile" aria-hidden="true">★ </span><span class="visuellement-cache">(équipe suivie) </span>` : '';

// Sur les cartes, le nom court (colonne nom_court) ; sinon le nom complet.
export function nomEquipe(cote) {
  if (cote.equipe) return h`<span class="nom" title="${cote.equipe.nom}">${etoile(cote.equipe)}${cote.equipe.nomCourt || cote.equipe.nom}</span>`;
  return h`<span class="nom inconnue">⚠ ${cote.texte} <small>(équipe non reconnue)</small></span>`;
}

// Le score doit-il être affiché ?
export function scoreVisible(m) {
  return Number.isFinite(m.scoreDom) && Number.isFinite(m.scoreExt)
    && ['termine', 'en_cours', 'forfait', 'interrompu'].includes(m.statut);
}

// Qui a gagné ? 'dom', 'ext' ou null
export function gagnant(m) {
  if (m.forfait && m.forfait !== 'les_deux') return m.forfait === 'dom' ? 'ext' : 'dom';
  if (m.penalite === 'dom' || m.penalite === 'ext') return m.penalite === 'dom' ? 'ext' : 'dom';
  if (m.statut !== 'termine' || !scoreVisible(m)) return null;
  if (m.scoreDom !== m.scoreExt) return m.scoreDom > m.scoreExt ? 'dom' : 'ext';
  if (Number.isFinite(m.tabDom) && Number.isFinite(m.tabExt) && m.tabDom !== m.tabExt) return m.tabDom > m.tabExt ? 'dom' : 'ext';
  return null;
}

// Match passé toujours marqué « à venir » : le score n'a pas encore été saisi.
export function resultatEnAttente(m) {
  return m.statut === 'a_venir' && m.date && m.date.getTime() < T.maintenant().getTime() - 3 * 3600e3;
}

// Précision affichée sous le match (forfait général, pénalité…)
export function precision(m) {
  if (m.statut === 'a_rejouer') return 'forfait signalé, à vérifier';
  if (m.motif?.type === 'a_verifier' && !resultatEnAttente(m)) return 'score à vérifier';
  if (m.motif?.type === 'forfait_general') return 'forfait général';
  if (m.forfait) return 'victoire par forfait';
  if (m.penalite) return 'match perdu par pénalité';
  if (m.motif?.type === 'arrete') return 'match arrêté';
  return '';
}

// Carte d'un match (cliquable → fiche du match).
// Deux pastilles (logo ou initiales, 44 px), le score en grand au centre (chiffres de même largeur),
// une étiquette de statut avec un MOT, et la couleur du sport sur le bord gauche.
export function carteMatch(m, { avecCompetition = true, avecDate = true } = {}) {
  const st = STATUTS[m.statut] || STATUTS.a_venir;
  const montrer = scoreVisible(m);
  const g = gagnant(m);
  const aTab = montrer && Number.isFinite(m.tabDom) && Number.isFinite(m.tabExt);
  const sportId = m.competition.sportId;
  const couleurs = couleursDuMatch(m);
  const cote = (c, cle) => h`<div class="cm-equipe${g === cle ? ' gagnant' : g ? ' perdant' : ''}">
      ${c.equipe ? pastille(c.equipe, '', 44, couleurs[cle]) : h`<span class="pastille pastille-inconnue" aria-hidden="true">?</span>`}
      ${nomEquipe(c)}
    </div>`;
  // En haut : la compétition (accueil) ou la date (page d'une compétition, déjà groupée par journée)
  // (sans compétition ni date : la carte est déjà sous un titre de jour)
  const haut = avecCompetition
    ? h`${picto(sportId, 16)}<span>${m.competition.libelle}${m.journee ? ` · ${libelleJournee(m.journee)}` : ''}</span>`
    : avecDate ? h`<span>${m.date ? T.dateCourte(m.date) : 'Date à préciser'}</span>` : '';
  const decale = ['reporte', 'annule', 'non_joue', 'remis', 'a_rejouer'].includes(m.statut);
  const attente = resultatEnAttente(m);
  let centre;
  if (montrer) {
    centre = h`<span class="cm-score" aria-label="${m.scoreDom} à ${m.scoreExt}"><span>${m.scoreDom}</span><span class="cm-sep" aria-hidden="true">–</span><span>${m.scoreExt}</span></span>
      ${aTab ? h`<span class="cm-tab">${m.tabDom} – ${m.tabExt} tab</span>` : ''}`;
  } else if (m.date && !decale && !attente && m.statut !== 'forfait') {
    centre = h`<span class="cm-heure">${m.heureInconnue ? 'Heure ?' : T.heure(m.date)}</span>
      ${avecDate && avecCompetition ? h`<span class="cm-jour">${T.dateCourte(m.date)}</span>` : ''}`;
  } else {
    centre = h`<span class="cm-sep cm-sep-seul" aria-hidden="true">–</span>`;
  }
  const quand = !m.date ? 'Date à préciser'
    : decale ? `Prévu le ${T.dateEtHeure(m.date)}`
    : (montrer || attente) && avecDate && avecCompetition ? `${T.dateCourte(m.date)} · ${T.heure(m.date)}` : '';
  const bas = [quand, m.lieu && m.lieu.nom, precision(m)].filter(Boolean).join(' · ');
  const vainqueurTexte = g ? (g === 'dom' ? m.domicile : m.exterieur) : null;
  // Match de la sélection de Guyane : sa photo en haut de la carte (config/photos-choix.json « selection_guyane »),
  // sans texte posé dessus
  const sel = estSelectionGuyane(m) && choixCourant().selection_guyane;
  const affiche = sel ? premiereAdmise([sel.photo], ['16x9', '4x5', '1x1'], { type: 'match', sport: sportId }) : null;

  return h`<a class="carte-match st-${st.style}${affiche ? ' avec-affiche' : ''}" data-sport="${sportId}" href="#/match/${encodeURIComponent(m.id)}">
    ${affiche ? h`<span class="cm-affiche">${imgPhoto(affiche, { classe: 'cm-affiche-photo', sizes: '(min-width: 720px) 680px, 92vw', cible: { x: 50, y: 38 }, decorative: true })}</span>` : ''}
    <div class="cm-haut"><span class="cm-contexte">${haut}</span>${badgeMatch(m)}</div>
    <div class="cm-corps">
      ${cote(m.domicile, 'dom')}
      <div class="cm-centre">${centre}</div>
      ${cote(m.exterieur, 'ext')}
    </div>
    ${vainqueurTexte ? h`<span class="visuellement-cache">Vainqueur : ${vainqueurTexte.equipe ? vainqueurTexte.equipe.nom : vainqueurTexte.texte}.</span>` : ''}
    ${bas ? h`<div class="cm-bas">${bas}</div>` : ''}
  </a>`;
}

// Carte d'une épreuve sans score d'équipe (athlétisme…)
export function carteRencontre(r) {
  const st = STATUTS[r.statut] || STATUTS.a_venir;
  return h`<div class="carte carte-match st-${st.style}">
    <div class="cm-haut"><span class="cm-contexte">${r.sport ? h`${picto(r.sport.id, 16)}<span>${r.sport.nom}</span>` : ''}</span>${badge(r.statut)}</div>
    <div class="carte-titre">${r.nom}</div>
    <div class="cm-bas">${r.date ? T.dateEtHeure(r.date) : 'Date à préciser'}${r.lieu ? ` · ${r.lieu.nom} (${r.lieu.commune})` : ''}</div>
    ${r.resultats ? h`<p style="margin:6px 0">${r.resultats}</p>` : ''}
    ${lienSur(r.lien) ? h`<p style="margin:2px 0">${lienExterne(r.lien, 'Voir les résultats complets', 'lien-tactile')}</p>` : ''}
  </div>`;
}

// Carte d'un article (lien vers le site du média)
// Vignette carrée (colonne photo) à gauche d'une carte
// Petite photo d'une carte, avec « © nom » dessous si credit_photo est rempli
const vignette = p => (p ? h`<span class="vignette-bloc"><span class="vignette">${imgPhoto(p, { sizes: '72px' })}</span>${creditPhoto(p, 'credit-vignette')}</span>` : '');

export function carteActu(a) {
  const p = photoDe(a, '1x1');
  return h`<a class="carte${p ? ' avec-vignette' : ''}" href="${lienSur(a.url) || '#/actus'}" target="_blank" rel="noopener noreferrer">
    ${vignette(p)}<div class="carte-texte">
    <div class="carte-meta carte-sport">${a.sport ? h`${picto(a.sport.id, 16)}${a.sport.nom}` : 'Tous sports'}</div>
    <div class="carte-titre">${a.titre}</div>
    <div class="carte-meta">${a.media || 'Média'}${a.date ? ` · ${T.dateCourte(a.date)}` : ''} · lire chez le média<span class="visuellement-cache"> (ouvre un autre site)</span></div>
  </div></a>`;
}

// Prochain match d'un sportif : « sam. 19 déc. à 17:00 (heure de Guyane) · contre X »
export function texteProchain(p) {
  if (!p) return '';
  const quand = p.heureInconnue ? `${T.dateCourte(p.date)} (heure à préciser)` : `${T.dateEtHeure(p.date)} (heure de Guyane)`;
  return [quand, p.adversaire && `contre ${p.adversaire}`, p.competition].filter(Boolean).join(' · ');
}

// Carte d'un sportif (page Ailleurs)
export function carteSportif(s) {
  const lieu = [s.ville, s.pays].filter(Boolean).join(', ');
  const aVenir = s.prochain && T.cleJour(s.prochain.date) >= T.cleJour(T.maintenant());
  const p = photoDe(s, '1x1', s.nom) || photoEmplacement('fiches', [s.id, s.nom], '1x1', { sportif: s.nom }, { contexte: s.nom });
  return h`<a class="carte${p ? ' avec-vignette' : ''}" href="#/sportif/${encodeURIComponent(s.id || '')}">
    ${vignette(p)}<div class="carte-texte">
    <div class="carte-meta carte-sport">${s.sport ? h`${picto(s.sport.id, 16)}${s.sport.nom}` : 'Sport non précisé'}${s.poste ? ` · ${s.poste}` : ''}</div>
    <div class="carte-titre">${s.nom}</div>
    ${s.club || lieu ? h`<div class="carte-meta">${[s.club, lieu].filter(Boolean).join(' · ')}</div>` : ''}
    ${aVenir ? h`<div class="carte-meta"><strong>Prochain match :</strong> ${texteProchain(s.prochain)}</div>` : ''}
  </div></a>`;
}

// Pastille d'une équipe : cercle de couleur avec ses initiales, ou son logo (dossier logos/).
// Couleurs foncées : texte blanc lisible (contraste ≥ 4,5:1, voir tests/contrastes.test.mjs).
export const COULEURS_PASTILLE = ['#1d741b', '#0b5fa5', '#c4122f', '#0b2e17', '#6d28d9', '#8a3800', '#0f766e', '#9d174d'];
export function initiales(nom) {
  const mots = String(nom || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
    .replace(/\b(FC|F\.C\.|AS|A\.S\.|ASC|A\.S\.C\.|US|U\.S\.|SC|CS|AC|ES|JS|CLUB|DE|DU|DES|LA|LE|LES)\b/g, ' ')
    .replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  if (!mots.length) return String(nom || '?').trim().slice(0, 2).toUpperCase() || '?';
  if (mots.length === 1) return mots[0].slice(0, 2);
  return (mots[0][0] + mots[1][0]);
}
export function couleurEquipe(equipe) {
  if (equipe && /^#[0-9a-f]{6}$/i.test(equipe.couleur || '')) return equipe.couleur;
  let n = 0;
  for (const c of String(equipe ? equipe.id || equipe.nom : '')) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  return COULEURS_PASTILLE[n % COULEURS_PASTILLE.length];
}
// Couleurs des deux pastilles d'un match : jamais la même des deux côtés
export function couleursDuMatch(m) {
  const dom = couleurEquipe(m.domicile.equipe || { nom: m.domicile.texte });
  let ext = couleurEquipe(m.exterieur.equipe || { nom: m.exterieur.texte });
  if (ext === dom && !(m.exterieur.equipe && /^#[0-9a-f]{6}$/i.test(m.exterieur.equipe.couleur || ''))) {
    ext = COULEURS_PASTILLE[(COULEURS_PASTILLE.indexOf(ext) + 1) % COULEURS_PASTILLE.length];
  }
  return { dom, ext };
}
// Fichier du logo (dossier logos/, fabriqué par outils/preparer-logos.mjs) : colonne logo_url (ou logo) de l'onglet Equipes.
// « oui » = logos/<id>.webp ; sinon le nom du fichier. En démonstration : logos/demo/ (logos fictifs).
export function fichierLogo(equipe) {
  const l = String((equipe && equipe.logo) || '').trim();
  if (!l || /^(non|no|0|false)$/i.test(l)) return null;
  if (/^(oui|yes|1|x|vrai|true)$/i.test(l)) return /^[\w.-]+$/.test(String(equipe.id || '')) ? `logos/${equipe.id}.webp` : null;
  return /^(demo\/)?[\w-][\w.-]*\.(png|jpe?g|webp|svg)$/i.test(l) ? `logos/${l}` : null;
}
// Image du logo : jamais d'image cassée. Si la version 192 px manque, on garde la 96 px ;
// si le fichier manque, l'image est retirée et les initiales réapparaissent (classe avec-logo enlevée).
const SI_ERREUR = "if(this.srcset){this.removeAttribute('srcset')}else{this.parentNode.classList.remove('avec-logo');this.remove()}";
export function imgLogo(fichier, nom, affiche, { prioritaire = false } = {}) {
  const grand = affiche > 48 && /\.webp$/i.test(fichier) && !/-192\.webp$/i.test(fichier) ? fichier.replace(/\.webp$/i, '-192.webp') : null;
  return h`<img src="${fichier}"${grand ? brut(` srcset="${fichier} 96w, ${grand} 192w" sizes="${affiche}px"`) : ''} alt="${nom}" width="${affiche}" height="${affiche}"${prioritaire ? '' : brut(' loading="lazy"')} decoding="async" onerror="${SI_ERREUR}">`;
}
// Pastille d'une équipe (44 px ; 64 sur la fiche d'un match ; 96 sur la page d'une équipe) : le logo sur un rond clair
// bordé d'un trait fin, 4 px de marge intérieure ; sans logo, les initiales sur la couleur de l'équipe.
// Le nom est toujours écrit à côté : la pastille est cachée aux lecteurs d'écran (pas de double lecture).
export function pastille(equipe, texte = '', taille = 44, couleur = null, { prioritaire = false } = {}) {
  const nom = equipe ? equipe.nom : texte;
  const logo = fichierLogo(equipe);
  const classes = `pastille${taille !== 44 ? ` pastille-${taille}` : ''}${logo ? ' avec-logo' : ''}`;
  return h`<span class="${classes}" style="--fond-pastille:${couleur || couleurEquipe(equipe || { nom })}" aria-hidden="true">${initiales(nom)}${logo
    ? imgLogo(logo, nom, taille - 8, { prioritaire }) : ''}</span>`;
}
// Club multisport : ses 2 à 4 logos ensemble, chacun entier dans son rond (page « Tout » du club)
export const logosGroupes = equipes => h`<span class="logos-groupes groupe-${equipes.length}" aria-hidden="true">${equipes.map(e => pastille(e, '', 50, null, { prioritaire: true }))}</span>`;
// Petit logo dans un classement (24 px), seulement si l'équipe en a un ; sinon une place vide de même largeur
// (colonnes alignées). Jamais d'initiales ici : le nom est juste à côté et la colonne doit rester étroite.
export function miniLogo(equipe) {
  const logo = fichierLogo(equipe);
  return h`<span class="mini-logo" aria-hidden="true">${logo ? imgLogo(logo, equipe.nom, 24) : ''}</span>`;
}

// « Bientôt disponible »
export const bientot = (texte = 'Bientôt disponible') => h`<span class="badge badge-bientot">${texte}</span>`;

// Regroupe des éléments selon une clé, en gardant l'ordre.
export function grouper(liste, cle) {
  const m = new Map();
  for (const x of liste) { const k = cle(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
  return [...m.entries()];
}
