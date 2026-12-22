// Calcul du classement à partir des matchs terminés (et des forfaits).
// Ce fichier ne dépend de rien d'autre : il est testé seul (dossier tests/).

// Points par défaut si les colonnes de l'onglet Competitions sont vides.
export const POINTS_PAR_DEFAUT = {
  football:   { bareme: 'standard', victoire: 3, nul: 1, defaite: 0, forfait: 0 },
  futsal:     { bareme: 'standard', victoire: 4, nul: 2, defaite: 1, forfait: 0 },
  handball:   { bareme: 'standard', victoire: 4, nul: 2, defaite: 1, forfait: 0 },
  basketball: { bareme: 'standard', victoire: 2, nul: 1, defaite: 1, forfait: 0 },
  volleyball: { bareme: 'volley', victoire: 3, nul: 0, defaite: 0, forfait: 0,
                victoireCourte: 2, defaiteCourte: 1 },
};

export const DEPARTAGE_PAR_DEFAUT = ['points', 'particulier', 'difference_particuliere', 'difference', 'marques', 'nom'];

// Critères de départage reconnus (colonne « departage », séparés par « ; »).
export const CRITERES = {
  points: 'Points',
  particulier: 'Points en confrontations directes',
  difference_particuliere: 'Différence en confrontations directes',
  difference: 'Différence générale',
  marques: 'Points/buts/sets marqués',
  encaisses: 'Moins de points/buts/sets encaissés',
  victoires: 'Nombre de victoires',
  quotient: 'Quotient marqués / encaissés',
  nom: 'Ordre alphabétique',
};

// Un match compte s'il est terminé (avec un score) ou s'il y a forfait.
// Un forfait daté dans le futur (forfait général) ne compte qu'une fois la date passée.
export function matchCompte(m, avant = null) {
  if (!m.domicile.equipe || !m.exterieur.equipe) return false;
  if (m.forfait) {
    if (avant && m.date && m.date > avant) return false;
    return ['dom', 'ext', 'les_deux'].includes(m.forfait);
  }
  if (m.statut === 'forfait') return false; // forfait sans équipe précisée : signalé, non compté
  return m.statut === 'termine' && Number.isFinite(m.scoreDom) && Number.isFinite(m.scoreExt);
}

// Points gagnés par chaque équipe dans un match. Renvoie [ptsDom, ptsExt, resultatDom, resultatExt]
// où resultat vaut 'V' (victoire), 'N' (nul), 'D' (défaite) ou 'F' (forfait).
export function pointsDuMatch(m, regle) {
  // Résultat retenu au classement officiel, différent du score affiché (config/regles-classement.json, resultats_retenus)
  if (m.retenu) {
    const pts = r => ({ V: regle.victoire, N: regle.nul, D: regle.defaite, F: regle.forfait, P: regle.penalite ?? regle.forfait })[r];
    return [pts(m.retenu.dom), pts(m.retenu.ext), m.retenu.dom, m.retenu.ext];
  }
  if (m.forfait) {
    if (m.forfait === 'les_deux') return [regle.forfait, regle.forfait, 'F', 'F'];
    if (m.forfait === 'dom') return [regle.forfait, regle.victoire, 'F', 'V'];
    return [regle.victoire, regle.forfait, 'V', 'F'];
  }
  // Match perdu par pénalité (sur tapis vert), quel que soit le score affiché
  if (m.penalite === 'dom' || m.penalite === 'ext') {
    const pts = regle.penalite ?? regle.forfait;
    return m.penalite === 'dom' ? [pts, regle.victoire, 'P', 'V'] : [regle.victoire, pts, 'V', 'P'];
  }
  const a = m.scoreDom, b = m.scoreExt;
  if (a === b) return [regle.nul, regle.nul, 'N', 'N'];
  const domGagne = a > b;
  if (regle.bareme === 'volley' && Math.abs(a - b) === 1) {
    // 3-2 au volley : victoire et défaite « courtes »
    return domGagne ? [regle.victoireCourte, regle.defaiteCourte, 'V', 'D']
                    : [regle.defaiteCourte, regle.victoireCourte, 'D', 'V'];
  }
  return domGagne ? [regle.victoire, regle.defaite, 'V', 'D'] : [regle.defaite, regle.victoire, 'D', 'V'];
}

// Buts comptés pour chaque équipe : [pour, contre] à domicile, puis à l'extérieur.
function butsDuMatch(m) {
  const r = m.retenu || {};
  return [r.butsDom || [m.scoreDom, m.scoreExt], r.butsExt || [m.scoreExt, m.scoreDom]];
}

function ligneVide(equipe) {
  return { equipe, joues: 0, gagnes: 0, nuls: 0, perdus: 0, forfaits: 0, pour: 0, contre: 0, points: 0 };
}

function ajouter(ligne, pts, res, pour, contre) {
  ligne.joues++; ligne.points += pts;
  if (res === 'V') ligne.gagnes++;
  else if (res === 'N') ligne.nuls++;
  else if (res === 'D' || res === 'P') ligne.perdus++;
  else { ligne.perdus++; ligne.forfaits++; }
  if (Number.isFinite(pour) && Number.isFinite(contre)) { ligne.pour += pour; ligne.contre += contre; }
}

// Mini-classement entre quelques équipes (pour les confrontations directes).
function miniTable(ids, matchs, regle) {
  const t = {};
  ids.forEach(id => { t[id] = { points: 0, pour: 0, contre: 0 }; });
  for (const m of matchs) {
    const d = m.domicile.equipe.id, e = m.exterieur.equipe.id;
    if (!(d in t) || !(e in t)) continue;
    const [pd, pe] = pointsDuMatch(m, regle);
    t[d].points += pd; t[e].points += pe;
    if (Number.isFinite(m.scoreDom) && Number.isFinite(m.scoreExt)) {
      const [bd, be] = butsDuMatch(m);
      t[d].pour += bd[0]; t[d].contre += bd[1];
      t[e].pour += be[0]; t[e].contre += be[1];
    }
  }
  return t;
}

// Valeur d'un critère pour une ligne ; plus grand = mieux classé.
function valeur(critere, ligne, mini) {
  switch (critere) {
    case 'points': return ligne.points;
    case 'particulier': return mini[ligne.equipe.id].points;
    case 'difference_particuliere': { const x = mini[ligne.equipe.id]; return x.pour - x.contre; }
    case 'difference': return ligne.pour - ligne.contre;
    case 'marques': return ligne.pour;
    case 'encaisses': return -ligne.contre;
    case 'victoires': return ligne.gagnes;
    case 'quotient': return ligne.contre === 0 ? (ligne.pour > 0 ? Infinity : 0) : ligne.pour / ligne.contre;
    default: return 0;
  }
}

// Trie un groupe d'équipes critère par critère. Les confrontations directes
// sont recalculées à chaque fois entre les seules équipes encore à égalité.
function trier(lignes, criteres, matchs, regle) {
  if (lignes.length <= 1) return lignes;
  if (!criteres.length) return lignes;
  const [c, ...reste] = criteres;
  if (c === 'nom') {
    return [...lignes].sort((x, y) => x.equipe.nom.localeCompare(y.equipe.nom, 'fr'));
  }
  if (!(c in CRITERES)) return trier(lignes, reste, matchs, regle); // critère inconnu : ignoré
  const mini = (c === 'particulier' || c === 'difference_particuliere')
    ? miniTable(lignes.map(l => l.equipe.id), matchs, regle) : null;
  const groupes = new Map();
  for (const l of lignes) {
    const v = valeur(c, l, mini);
    if (!groupes.has(v)) groupes.set(v, []);
    groupes.get(v).push(l);
  }
  return [...groupes.keys()].sort((a, b) => b - a)
    .flatMap(v => trier(groupes.get(v), reste, matchs, regle));
}

// regle = { bareme, victoire, nul, defaite, forfait, victoireCourte, defaiteCourte, departage: [...] }
// matchs = matchs de la compétition (déjà reliés aux équipes)
// avant = date limite (aujourd'hui) pour les forfaits datés dans le futur
export function calculerClassement(matchs, regle, { avant = null } = {}) {
  const lignes = new Map();
  const ligneDe = eq => { if (!lignes.has(eq.id)) lignes.set(eq.id, ligneVide(eq)); return lignes.get(eq.id); };

  // Toutes les équipes du calendrier apparaissent, même sans match joué.
  for (const m of matchs) {
    if (m.domicile.equipe) ligneDe(m.domicile.equipe);
    if (m.exterieur.equipe) ligneDe(m.exterieur.equipe);
  }
  const comptes = matchs.filter(m => matchCompte(m, avant));
  for (const m of comptes) {
    const [pd, pe, rd, re] = pointsDuMatch(m, regle);
    const [bd, be] = butsDuMatch(m);
    ajouter(ligneDe(m.domicile.equipe), pd, rd, ...bd);
    ajouter(ligneDe(m.exterieur.equipe), pe, re, ...be);
  }
  // Points retirés (décisions de la ligue) : config/regles-classement.json, points_retires
  for (const [id, n] of regle.pointsRetires || []) if (lignes.has(id)) { lignes.get(id).points -= n; lignes.get(id).retires = n; }
  const departage = (regle.departage && regle.departage.length) ? regle.departage : DEPARTAGE_PAR_DEFAUT;
  const criteres = departage[0] === 'points' ? departage : ['points', ...departage];
  const tries = trier([...lignes.values()], criteres, comptes, regle);
  tries.forEach((l, i) => { l.rang = i + 1; l.difference = l.pour - l.contre; });
  return tries;
}

// Compare un classement officiel (lignes { equipe, rang, points, joues }) au calcul.
// Renvoie la liste des écarts, en phrases simples.
export function comparerAvecOfficiel(officiel, calcule) {
  const ecarts = [];
  const parId = new Map(calcule.map(l => [l.equipe.id, l]));
  const vus = new Set();
  for (const o of officiel) {
    if (!o.equipe) continue;
    vus.add(o.equipe.id);
    const c = parId.get(o.equipe.id);
    if (!c) { ecarts.push(`${o.equipe.nom} : présente dans le classement officiel, absente des matchs.`); continue; }
    const diffs = [];
    if (Number.isFinite(o.points) && o.points !== c.points) diffs.push(`${o.points} pts officiels, ${c.points} calculés`);
    if (Number.isFinite(o.joues) && o.joues !== c.joues) diffs.push(`${o.joues} matchs officiels, ${c.joues} calculés`);
    if (Number.isFinite(o.rang) && o.rang !== c.rang) diffs.push(`${o.rang}e officiel, ${c.rang}e calculé`);
    if (diffs.length) ecarts.push(`${o.equipe.nom} : ${diffs.join(' ; ')}.`);
  }
  for (const c of calcule) {
    if (!vus.has(c.equipe.id)) ecarts.push(`${c.equipe.nom} : absente du classement officiel.`);
  }
  return ecarts;
}
