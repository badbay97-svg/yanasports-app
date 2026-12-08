// Petits morceaux d'affichage réutilisés partout (cartes, tableaux…).

import * as T from './temps.js';
import { STATUTS } from './donnees.js';

// ── Écriture sûre du HTML ───────────────────
// Tout texte venant de la feuille est « échappé » : impossible d'y glisser du code.
class Brut { constructor(s) { this.s = s; } toString() { return this.s; } }
export const brut = s => new Brut(s);
const echapper = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rendre = v => (v == null || v === false) ? '' : v instanceof Brut ? v.s : Array.isArray(v) ? v.map(rendre).join('') : echapper(v);
export function h(morceaux, ...valeurs) {
  let sortie = morceaux[0];
  valeurs.forEach((v, i) => { sortie += rendre(v) + morceaux[i + 1]; });
  return new Brut(sortie);
}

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

export function libelleJournee(j) {
  if (!j) return '';
  const m = /^j\s*(\d+)$/i.exec(j.trim());
  return m ? `Journée ${m[1]}` : j;
}

// Ligne « Source : … · mis à jour … »
// Toujours affichée sous un score : si la feuille ne précise rien, on le dit.
export function ligneSource(source, maj, classe = 'cm-source') {
  return h`<div class="${classe}">Source : ${source ? source.nom : 'non précisée'} · ${maj ? `mis à jour ${T.quandRelatif(maj)}` : 'heure de mise à jour non précisée'}</div>`;
}

// Équipes suivies : une étoile ★ (et un texte pour les lecteurs d'écran) devant leur nom.
let favoris = new Set();
export function definirFavoris(f) { favoris = f; }
export const estFavori = equipe => !!equipe && favoris.has(equipe.id);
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
  if (m.motif?.type === 'forfait_general') return 'forfait général';
  if (m.forfait) return 'victoire par forfait';
  if (m.penalite) return 'match perdu par pénalité';
  if (m.motif?.type === 'arrete') return 'match arrêté';
  return '';
}

// Carte d'un match (cliquable → fiche du match)
export function carteMatch(m, { avecCompetition = true, avecDate = true } = {}) {
  const st = STATUTS[m.statut] || STATUTS.a_venir;
  const montrer = scoreVisible(m);
  const g = gagnant(m);
  const aTab = montrer && Number.isFinite(m.tabDom) && Number.isFinite(m.tabExt);
  const ligne = (cote, score, tab, estGagnant) => h`
    <div class="cm-ligne${estGagnant ? ' gagnant' : ''}">
      ${nomEquipe(cote)}
      ${montrer ? h`<span class="score">${score}${aTab ? h` <span class="cm-tab">(${tab})</span>` : ''}</span>` : ''}
    </div>`;
  // En haut : la compétition (accueil) ou la date (page d'une compétition, déjà groupée par journée)
  const haut = avecCompetition
    ? h`${m.sport ? m.sport.emoji + ' ' : ''}${m.competition.nomCourt}${m.journee ? ` · ${libelleJournee(m.journee)}` : ''}`
    : h`${m.date ? T.dateCourte(m.date) : 'Date à préciser'}`;
  const decale = ['reporte', 'annule', 'remis'].includes(m.statut);
  let quand = '';
  if (m.date) {
    if (decale) quand = `Prévu le ${T.dateEtHeure(m.date)}`;
    else quand = (avecDate && avecCompetition) ? `${T.dateCourte(m.date)} · ${T.heure(m.date)}` : T.heure(m.date);
  } else quand = 'Date à préciser';
  const lieu = m.lieu ? ` · ${m.lieu.nom}` : '';
  const vainqueurTexte = g ? (g === 'dom' ? m.domicile : m.exterieur) : null;

  return h`<a class="carte-match st-${st.style}" href="#/match/${encodeURIComponent(m.id)}">
    <div class="cm-haut"><span>${haut}</span>${resultatEnAttente(m) ? h`<span class="badge badge-neutre">Résultat en attente</span>` : m.statut === 'a_venir' ? '' : badge(m.statut)}</div>
    <div class="cm-corps">
      <div class="cm-equipes">
        ${ligne(m.domicile, m.scoreDom, m.tabDom, g === 'dom')}
        ${ligne(m.exterieur, m.scoreExt, m.tabExt, g === 'ext')}
      </div>
      ${!montrer && !decale && m.date && !resultatEnAttente(m) && m.statut !== 'forfait' ? h`<span class="cm-heure">${m.heureInconnue ? 'Heure ?' : T.heure(m.date)}</span>` : ''}
    </div>
    ${vainqueurTexte ? h`<span class="visuellement-cache">Vainqueur : ${vainqueurTexte.equipe ? vainqueurTexte.equipe.nom : vainqueurTexte.texte}.</span>` : ''}
    <div class="cm-bas">${quand}${lieu}${aTab ? ' · tirs au but' : ''}${precision(m) ? ` · ${precision(m)}` : ''}</div>
    ${montrer ? ligneSource(m.source, m.maj) : ''}
  </a>`;
}

// Carte d'une épreuve sans score d'équipe (athlétisme…)
export function carteRencontre(r) {
  const st = STATUTS[r.statut] || STATUTS.a_venir;
  return h`<div class="carte carte-match st-${st.style}">
    <div class="cm-haut"><span>${r.sport ? r.sport.emoji + ' ' + r.sport.nom : ''}</span>${badge(r.statut)}</div>
    <div class="carte-titre">${r.nom}</div>
    <div class="cm-bas">${r.date ? T.dateEtHeure(r.date) : 'Date à préciser'}${r.lieu ? ` · ${r.lieu.nom} (${r.lieu.commune})` : ''}</div>
    ${r.resultats ? h`<p style="margin:6px 0">${r.resultats}</p>` : ''}
    ${lienSur(r.lien) ? h`<p style="margin:2px 0">${lienExterne(r.lien, 'Voir les résultats complets', 'lien-tactile')}</p>` : ''}
    ${ligneSource(r.source, r.maj)}
  </div>`;
}

// Carte d'un article (lien vers le site du média)
export function carteActu(a) {
  return h`<a class="carte" href="${lienSur(a.url) || '#/actus'}" target="_blank" rel="noopener noreferrer">
    <div class="carte-meta">${a.sport ? `${a.sport.emoji} ${a.sport.nom}` : 'Tous sports'}</div>
    <div class="carte-titre">${a.titre}</div>
    <div class="carte-meta">${a.media || 'Média'}${a.date ? ` · ${T.dateCourte(a.date)}` : ''} · lire chez le média<span class="visuellement-cache"> (ouvre un autre site)</span></div>
  </a>`;
}

// Carte d'un sportif (page Ailleurs)
export function carteSportif(s) {
  const lieu = [s.ville, s.pays].filter(Boolean).join(', ');
  return h`<a class="carte" href="#/sportif/${encodeURIComponent(s.id || '')}">
    <div class="carte-meta">${s.sport ? `${s.sport.emoji} ${s.sport.nom}` : 'Sport non précisé'}${s.poste ? ` · ${s.poste}` : ''}</div>
    <div class="carte-titre">${s.nom}</div>
    ${s.club || lieu ? h`<div class="carte-meta">${[s.club, lieu].filter(Boolean).join(' · ')}</div>` : ''}
  </a>`;
}

// Regroupe des éléments selon une clé, en gardant l'ordre.
export function grouper(liste, cle) {
  const m = new Map();
  for (const x of liste) { const k = cle(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); }
  return [...m.entries()];
}
