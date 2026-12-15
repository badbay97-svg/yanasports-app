// Contrôles de la feuille (utilisés par la page « Vérifier la feuille » et par outils/controle.mjs).
// Ces contrôles SIGNALENT les problèmes : ils ne corrigent rien.

import { normaliser } from './donnees.js';
import { cleJour } from './temps.js';

// Saison couverte par la V0 (août 2026 → juin 2027)
export const SAISON = { debut: '2026-08-01', fin: '2027-06-30' };

// Nombre de lettres à changer pour passer d'un nom à l'autre (distance de Levenshtein)
export function distance(a, b, max = 3) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prec = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cour = [i];
    let mini = i;
    for (let j = 1; j <= b.length; j++) {
      cour[j] = Math.min(prec[j] + 1, cour[j - 1] + 1, prec[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      mini = Math.min(mini, cour[j]);
    }
    if (mini > max) return max + 1;
    prec = cour;
  }
  return prec[b.length];
}

const sansChiffres = n => n.replace(/\b\d+\b/g, ' ').replace(/\s+/g, ' ').trim();
const chiffres = n => (n.match(/\b\d+\b/g) || []).join(' ');

// Équipes d'un même sport et d'une même catégorie dont les noms se ressemblent beaucoup
// (ex. « A.S.C. ARMIRE » et « A.S.C. REMIRE »). Les équipes réserves (« 2 », « 3 ») ne sont pas signalées.
export function variantesProches(equipes, max = 2) {
  const groupes = new Map();
  for (const e of equipes) {
    const k = `${e.sportId}|${e.categorie || ''}`;
    if (!groupes.has(k)) groupes.set(k, []);
    groupes.get(k).push({ e, n: normaliser(e.nom) });
  }
  const paires = [];
  for (const liste of groupes.values()) {
    for (let i = 0; i < liste.length; i++) for (let j = i + 1; j < liste.length; j++) {
      const a = liste[i], b = liste[j];
      if (chiffres(a.n) !== chiffres(b.n)) continue; // « LOYA F.C. » et « LOYA F.C. 2 » : deux équipes
      const sa = sansChiffres(a.n), sb = sansChiffres(b.n);
      if (sa.length < 4 || sb.length < 4) continue;
      const d = sa.replace(/ /g, '') === sb.replace(/ /g, '') ? 1 : distance(sa, sb, max);
      if (d <= max) paires.push({ a: a.e, b: b.e, distance: d });
    }
  }
  return paires.sort((x, y) => x.distance - y.distance || x.a.nom.localeCompare(y.a.nom, 'fr'));
}

const scoreLisible = t => t == null || String(t).trim() === '' || /^\d{1,3}$/.test(String(t).trim());

// Contrôle des matchs : doublons, scores invalides, dates hors saison, matchs terminés sans score.
export function controlerMatchs(matchs, saison = SAISON) {
  const problemes = [];
  const signaler = (type, m, message) => problemes.push({ type, ligne: m._ligne, match: m, message });
  const vus = new Map();
  for (const m of matchs) {
    const quoi = `${m.domicile.texte} – ${m.exterieur.texte}`;
    // Doublon : même compétition, mêmes équipes, même jour
    const cle = `${m.competition.id}|${normaliser(m.domicile.texte)}|${normaliser(m.exterieur.texte)}|${m.date ? cleJour(m.date) : ''}`;
    if (vus.has(cle)) signaler('doublon', m, `Match en double : ${quoi} (déjà ligne ${vus.get(cle)._ligne}).`);
    else vus.set(cle, m);
    // Même équipe des deux côtés
    if (m.domicile.texte && normaliser(m.domicile.texte) === normaliser(m.exterieur.texte)) signaler('equipes', m, `Même équipe des deux côtés : ${quoi}.`);
    // Scores
    const [sd, se] = m._scores || [];
    if (!scoreLisible(sd) || !scoreLisible(se)) signaler('score', m, `Score invalide « ${sd ?? ''} – ${se ?? ''} » (${quoi}) : un nombre entier par case.`);
    const unSeul = (String(sd ?? '').trim() === '') !== (String(se ?? '').trim() === '');
    if (unSeul) signaler('score', m, `Un seul des deux scores est rempli (${quoi}).`);
    if (m.statut === 'termine' && !(Number.isFinite(m.scoreDom) && Number.isFinite(m.scoreExt))) signaler('sans_score', m, `Match terminé sans score : ${quoi}.`);
    if (m.statut === 'a_venir' && Number.isFinite(m.scoreDom) && Number.isFinite(m.scoreExt)) signaler('score', m, `Score rempli mais statut « à venir » : ${quoi}.`);
    // Dates hors saison
    if (m.date) {
      const j = cleJour(m.date);
      if (j < saison.debut || j > saison.fin) signaler('date', m, `Date hors saison (${j}) : ${quoi}.`);
    }
  }
  return problemes;
}
