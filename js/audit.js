// Audit de la feuille, en LECTURE SEULE : rien n'est modifié, rien n'est inventé.
// Utilisé par outils/audit.mjs (rapport rapports/audit-AAAA-MM-JJ.md) et par la page
// « Plus › Vérifier la feuille » de l'application : les deux affichent les MÊMES phrases.

import { normaliser } from './donnees.js';
import { variantesProches } from './controle.js';
import { calculerClassement, matchCompte } from './classement.js';
import { cleJour, ecartJours, dateCourte, heure } from './temps.js';

export const RETARD_HEURES = 3;   // un match « à venir » commencé depuis plus de 3 h est en retard
export const FRAICHEUR_JOURS = 3; // un relevé de plus de 3 jours est signalé

const pl = (n, un, plusieurs) => `${n} ${n > 1 ? plusieurs : un}`;
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const jourTexte = cle => { const [a, m, j] = cle.split('-'); return `${+j} ${MOIS[+m - 1]} ${a}`; };
const nomSport = (M, id) => (M.sportsParId.get(id) || { nom: id }).nom;
export const nomCompetition = (M, c) => `${nomSport(M, c.sportId)} · ${c.nom}`;
const quoi = m => `${m.domicile.texte} – ${m.exterieur.texte}`;
const quand = m => m.date ? `${dateCourte(m.date)}${m.heureInconnue ? '' : ` ${heure(m.date)}`}` : 'date inconnue';
const cleEquipe = c => c.equipe ? c.equipe.id : `?${normaliser(c.texte)}`;

// 1. Calendriers : matchs présents / attendus, par compétition (les coupes sont ignorées).
// Attendus par défaut : aller-retour, soit n × (n − 1) matchs pour n équipes.
// Exceptions : config/calendriers-attendus.json.
export function auditerCalendriers(M, attendus = {}) {
  const exceptions = attendus.competitions || {};
  const parDefaut = attendus.formule_par_defaut || 'aller_retour';
  const res = [];
  for (const comp of M.competitions) {
    const ms = M.matchs.filter(m => m.competition === comp);
    if (!ms.length) continue;
    const ex = exceptions[comp.nom] || exceptions[comp.id] || {};
    const equipes = new Map();
    for (const m of ms) for (const c of [m.domicile, m.exterieur]) if (c.equipe) equipes.set(c.equipe.id, c.equipe);
    const n = equipes.size;
    const base = { competition: comp, nom: nomCompetition(M, comp), lignes: ms.length, equipes: n };
    if (comp.type === 'coupe' || ex.ignorer) {
      res.push({ ...base, ignoree: true, phrase: `${base.nom} : ${comp.type === 'coupe' ? 'coupe' : 'exception de config/calendriers-attendus.json'}, non contrôlée (${pl(ms.length, 'ligne', 'lignes')}).` });
      continue;
    }
    const formule = ex.formule || parDefaut;
    const simple = formule === 'aller_simple';
    const attendu = Number.isFinite(ex.matchs) ? ex.matchs : simple ? n * (n - 1) / 2 : n * (n - 1);
    // Une affiche = deux équipes, quel que soit le terrain. Attendu : deux matchs par affiche (un seul en aller simple).
    const parAffiche = new Map();
    for (const m of ms) {
      const k = [cleEquipe(m.domicile), cleEquipe(m.exterieur)].sort().join('|');
      if (!parAffiche.has(k)) parAffiche.set(k, []);
      parAffiche.get(k).push(m);
    }
    const parAfficheAttendu = simple ? 1 : 2;
    const manquants = [], jamais = [];
    if (!Number.isFinite(ex.matchs)) {
      const liste = [...equipes.values()].sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
      for (const [i, a] of liste.entries()) for (const b of liste.slice(i + 1)) {
        const l = parAffiche.get([a.id, b.id].sort().join('|')) || [];
        if (!l.length) { jamais.push(`${a.nom} – ${b.nom}`); if (!simple) jamais.push(`${b.nom} – ${a.nom}`); }
        else if (l.length < parAfficheAttendu) manquants.push(`${l[0].exterieur.texte} – ${l[0].domicile.texte}`); // match retour
      }
    }
    const lignesDe = l => l.sort((a, b) => a.date - b.date).map(m => `${m.date ? jourTexte(cleJour(m.date)) : 'date inconnue'} (ligne ${m._ligne})`).join(' et ');
    // Aller et retour chez la même équipe : deux matchs différents, mais le terrain n'est pas inversé
    const memeTerrain = simple ? [] : [...parAffiche.values()]
      .filter(l => l.length === 2 && cleEquipe(l[0].domicile) === cleEquipe(l[1].domicile)).map(l => `${quoi(l[0])} : ${lignesDe(l)}`);
    // Vrai surplus : une affiche présente plus de fois que prévu
    const surplus = [...parAffiche.values()].filter(l => l.length > parAfficheAttendu);
    const enTrop = surplus.reduce((n, l) => n + l.length - parAfficheAttendu, 0);
    const enTropListe = surplus.map(l => `${quoi(l[0])} : ${lignesDe(l)}`);
    const manque = Number.isFinite(ex.matchs) ? Math.max(attendu - ms.length, 0) : manquants.length + jamais.length;
    const complet = !manque && !enTrop;
    const phrase = `${base.nom} : ${pl(ms.length, 'match', 'matchs')} sur ${attendu}.`
      + (Number.isFinite(ex.matchs) && manque ? ` Il en manque ${manque}.` : '')
      + (manquants.length ? ` ${pl(manquants.length, 'match retour n’est pas encore dans la feuille', 'matchs retour ne sont pas encore dans la feuille')}.` : '')
      + (jamais.length ? ` ${pl(jamais.length, 'match entre équipes qui ne se rencontrent jamais dans la feuille', 'matchs entre équipes qui ne se rencontrent jamais dans la feuille')}.` : '')
      + (enTrop ? ` ${pl(enTrop, 'match en trop', 'matchs en trop')}.` : '')
      + (complet ? ' ✓' : '');
    res.push({ ...base, formule, attendu, manquants, jamais, memeTerrain, enTrop, enTropListe, complet, phrase });
  }
  return res;
}

// 2. Matchs passés (commencés depuis plus de 3 h) encore « à venir », par compétition.
export function matchsEnRetard(M, maintenant) {
  const limite = new Date(maintenant.getTime() - RETARD_HEURES * 3600e3);
  const groupes = new Map();
  for (const m of M.matchs) {
    if (m.statut !== 'a_venir' || !m.date || m.date > limite) continue;
    if (!groupes.has(m.competition)) groupes.set(m.competition, []);
    groupes.get(m.competition).push(m);
  }
  return [...groupes].map(([comp, ms]) => ({
    competition: comp, nom: nomCompetition(M, comp),
    matchs: ms.sort((a, b) => a.date - b.date).map(m => ({ match: m, phrase: `${quand(m)} · ${quoi(m)} (ligne ${m._ligne})` })),
    phrase: `${nomCompetition(M, comp)} : ${pl(ms.length, 'match passé encore « à venir »', 'matchs passés encore « à venir »')}.`,
  })).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}

// 3. Lignes sans journée (colonne tour_journee vide), par compétition.
export function lignesSansJournee(M) {
  const res = [];
  for (const comp of M.competitions) {
    const ms = M.matchs.filter(m => m.competition === comp);
    const sans = ms.filter(m => !String(m.journee ?? '').trim());
    if (sans.length) res.push({ competition: comp, nom: nomCompetition(M, comp), sans: sans.length, total: ms.length,
      lignes: sans.map(m => m._ligne),
      phrase: `${nomCompetition(M, comp)} : ${sans.length}/${ms.length} ligne${ms.length > 1 ? 's' : ''} sans journée (${Math.round(100 * sans.length / ms.length)} %).` });
  }
  return res;
}

// 4. Noms d'équipes : absents de Equipes / Alias, et noms très proches.
export function auditerNoms(M, nomsDistincts = []) {
  const groupes = new Map();
  for (const a of M.alertes.filter(x => x.equipeInconnue)) {
    const e = a.equipeInconnue;
    const k = `${e.sportId}|${e.categorie || ''}|${normaliser(e.nom)}`;
    if (!groupes.has(k)) groupes.set(k, { ...e, competitions: new Set(), lignes: [] });
    groupes.get(k).competitions.add(e.competition); groupes.get(k).lignes.push(a.ligne);
  }
  const inconnues = [...groupes.values()].map(e => ({ ...e, competitions: [...e.competitions],
    phrase: `« ${e.nom} » (${nomSport(M, e.sportId)}${e.categorie === 'feminin' ? ' féminin' : ' masculin'} · ${[...e.competitions].join(', ')}) : absent de Equipes et de Alias.` }))
    .sort((a, b) => a.phrase.localeCompare(b.phrase, 'fr'));
  const automatiques = [...M.equipes.values()].filter(e => e.automatique);
  const distincts = new Set(nomsDistincts.map(p => p.map(normaliser).sort().join('|')));
  const proches = variantesProches([...M.equipes.values()])
    .filter(p => !distincts.has([p.a.nom, p.b.nom].map(normaliser).sort().join('|'))).map(p => ({ ...p,
    phrase: `« ${p.a.nom} » et « ${p.b.nom} » (${nomSport(M, p.a.sportId)}${p.a.categorie === 'feminin' ? ' féminin' : ' masculin'}) : même équipe écrite de deux façons ?` }));
  const phrase = M.equipesListees
    ? (inconnues.length ? `${pl(inconnues.length, 'nom d’équipe absent', 'noms d’équipes absents')} de Equipes et de Alias.` : 'Tous les noms d’équipes sont dans Equipes ou Alias ✓')
    : `Onglet Equipes vide : ${pl(automatiques.length, 'équipe créée', 'équipes créées')} à partir des noms écrits dans Matchs (aucune fiche officielle).`;
  return { listees: M.equipesListees, inconnues, automatiques: automatiques.length, proches, phrase };
}

// 5. Fraîcheur des relevés (config/sources.json › sources_par_sport › maj).
export function auditerFraicheur(M, sources = {}, maintenant) {
  const aujourdhui = cleJour(maintenant);
  return Object.entries(sources.sources_par_sport || {}).filter(([, s]) => s && s.maj).map(([sport, s]) => {
    const jours = ecartJours(s.maj, aujourdhui);
    const alerte = jours == null || jours > FRAICHEUR_JOURS;
    const ilya = jours == null ? 'date illisible' : jours === 0 ? 'aujourd’hui' : jours === 1 ? 'hier' : `il y a ${jours} jours`;
    return { sport, nom: nomSport(M, sport), maj: s.maj, jours, alerte,
      phrase: `${nomSport(M, sport)} : dernier relevé le ${jours == null ? s.maj : jourTexte(s.maj)} (${ilya})${alerte ? ` — plus de ${FRAICHEUR_JOURS} jours, à mettre à jour` : ' ✓'}.` };
  });
}

// 6. Forfaits que le classement ne peut pas compter (équipe forfait non précisée).
export function forfaitsSansCote(M) {
  return M.matchs.filter(m => m.statut === 'forfait' && !m.forfait).map(m => ({ match: m,
    phrase: `${nomCompetition(M, m.competition)} · ${quand(m)} · ${quoi(m)} (ligne ${m._ligne}) : écrire « forfait domicile » ou « forfait extérieur ».` }));
}

// Comparaison classement officiel / classement calculé, équipe par équipe.
export function comparerClassements(M, maintenant) {
  const res = [];
  for (const [compId, officiel] of M.officiels) {
    const comp = M.competitionsParId.get(compId);
    if (!comp) continue;
    const ms = M.matchs.filter(m => m.competition === comp);
    const calcule = calculerClassement(ms, comp.regle, { avant: maintenant });
    const parId = new Map(calcule.map(l => [l.equipe.id, l]));
    const vus = new Set();
    const lignes = officiel.map(o => {
      const c = o.equipe ? parId.get(o.equipe.id) : null;
      if (o.equipe) vus.add(o.equipe.id);
      const ecarts = [];
      if (!c) ecarts.push('équipe introuvable dans les matchs (nom à ajouter dans Alias ?)');
      else for (const [cle, mot] of [['rang', 'rang'], ['points', 'points'], ['joues', 'joués'], ['gagnes', 'victoires'], ['nuls', 'nuls'], ['perdus', 'défaites'], ['difference', 'différence']]) {
        const vo = cle === 'difference' ? (Number.isFinite(o.difference) ? o.difference : (Number.isFinite(o.pour) && Number.isFinite(o.contre) ? o.pour - o.contre : null)) : o[cle];
        const vc = cle === 'difference' ? c.pour - c.contre : c[cle];
        if (Number.isFinite(vo) && vo !== vc) ecarts.push(`${mot} ${vo} officiel / ${vc} calculé`);
      }
      return { texte: o.texte, officiel: o, calcule: c, ecarts,
        phrase: `${o.texte} : ${ecarts.length ? ecarts.join(' ; ') : 'identique ✓'}.` };
    });
    const absentes = calcule.filter(c => !vus.has(c.equipe.id)).map(c => ({ texte: c.equipe.nom, calcule: c, ecarts: ['absente du classement officiel'],
      phrase: `${c.equipe.nom} : absente du classement officiel.` }));
    const toutes = [...lignes, ...absentes];
    const nEcarts = toutes.filter(l => l.ecarts.length).length;
    res.push({ competition: comp, nom: nomCompetition(M, comp), lignes: toutes, nEcarts,
      matchsNonComptes: ms.filter(m => (m.statut === 'forfait' || m.statut === 'a_rejouer') && !matchCompte(m, maintenant)).length,
      phrase: `${nomCompetition(M, comp)} : ${nEcarts ? `${pl(nEcarts, 'équipe différente', 'équipes différentes')} sur ${toutes.length}` : `conforme pour les ${toutes.length} équipes ✓`}.` });
  }
  return res;
}

// Audit complet.
// modeleComplet (facultatif) : le même modèle SANS les compétitions masquées, pour compter leurs retards à part.
export function auditer(M, { sources = {}, attendus = {}, maintenant = new Date(), modeleComplet = null } = {}) {
  const calendriers = auditerCalendriers(M, attendus);
  const enRetard = matchsEnRetard(M, maintenant);
  const masquees = new Set((M.competitionsMasquees || []).map(c => normaliser(c.nom)));
  const enRetardMasquees = modeleComplet
    ? matchsEnRetard(modeleComplet, maintenant).filter(g => masquees.has(normaliser(g.competition.nom))) : [];
  return {
    date: maintenant,
    total: M.matchs.length,
    masquees: (M.competitionsMasquees || []).reduce((n, c) => n + c.lignes, 0),
    retirees: M.equipesRetirees || [],
    calendriers, incomplets: calendriers.filter(c => !c.ignoree && !c.complet),
    enRetard, nEnRetard: enRetard.reduce((n, g) => n + g.matchs.length, 0),
    enRetardMasquees, nEnRetardMasquees: enRetardMasquees.reduce((n, g) => n + g.matchs.length, 0),
    sansJournee: lignesSansJournee(M),
    noms: auditerNoms(M, attendus.noms_distincts || []),
    corrections: M.corrections || [],
    fraicheur: auditerFraicheur(M, sources, maintenant),
    forfaits: forfaitsSansCote(M),
    officiels: comparerClassements(M, maintenant),
  };
}

export const phraseCorrection = c => `${c.competition} · ${jourTexte(c.date)} · ${c.domicile} – ${c.exterieur} : ${Number.isInteger(c.score_dom) ? `${c.score_dom} – ${c.score_ext}` : c.statut}`
  + (c.ligne ? ` (ligne ${c.ligne})` : ' — sans effet, la feuille a été mise à jour ✓');

// Titres des parties : les mêmes dans le rapport et sur la page.
export const TITRES = {
  calendriers: 'Calendriers : matchs pas encore dans la feuille',
  enTrop: 'Matchs en trop',
  memeTerrain: 'Aller et retour chez la même équipe',
  corrections: 'Corrections à recopier dans la feuille',
  enRetard: 'Matchs passés sans résultat',
  sansJournee: 'Lignes sans journée',
  noms: 'Noms d’équipes',
  fraicheur: 'Fraîcheur des relevés',
  forfaits: 'Forfaits : quelle équipe ?',
  officiels: 'Classements officiels comparés au calcul',
};

// Résumé (rapport et page) : ce qui demande une action, et ce qui est normal pour l'instant.
export function enBref(a) {
  const total = (liste, f) => liste.reduce((n, x) => n + f(x), 0);
  const champs = a.calendriers.filter(c => !c.ignoree);
  const enTrop = total(champs, c => c.enTrop), retours = total(champs, c => c.manquants.length), jamais = total(champs, c => c.jamais.length);
  const memeTerrain = total(champs, c => c.memeTerrain.length), sans = total(a.sansJournee, x => x.sans);
  const vieux = a.fraicheur.filter(f => f.alerte).length;
  const appliquees = a.corrections.filter(c => c.ligne).length;
  return {
    aFaire: [
      a.nEnRetard && `${pl(a.nEnRetard, 'match passé sans résultat', 'matchs passés sans résultat')} : saisir le score, ou écrire « reporté ».`,
      a.forfaits.length && `${pl(a.forfaits.length, 'forfait', 'forfaits')} sans le nom de l’équipe forfait : non compté${a.forfaits.length > 1 ? 's' : ''} au classement.`,
      enTrop && `${pl(enTrop, 'match en trop', 'matchs en trop')} : une ligne à supprimer pour chacun.`,
      a.noms.inconnues.length && a.noms.phrase,
      a.noms.proches.length && `${pl(a.noms.proches.length, 'paire de noms d’équipes très proches', 'paires de noms d’équipes très proches')} : même équipe ou non ?`,
      vieux && `${pl(vieux, 'sport relevé', 'sports relevés')} il y a plus de ${FRAICHEUR_JOURS} jours.`,
    ].filter(Boolean),
    normal: [
      (retours || jamais) && `${pl(retours + jamais, 'match', 'matchs')} du calendrier pas encore dans la feuille${jamais ? '' : ' : tous des matchs retour, à compléter aux prochains relevés'}.`,
      memeTerrain && `${pl(memeTerrain, 'affiche prévue', 'affiches prévues')} deux fois chez la même équipe : ce sont deux matchs différents, pas des doublons.`,
      appliquees && `${pl(appliquees, 'match corrigé', 'matchs corrigés')} dans l’application avant la feuille (score ou report) : à recopier dans la feuille.`,
      sans && `${pl(sans, 'match', 'matchs')} sans numéro de journée : l’application les classe par date.`,
      !a.noms.listees && 'Onglet Equipes vide : les équipes sont créées à partir des noms écrits dans Matchs.',
      a.nEnRetardMasquees && `${pl(a.nEnRetardMasquees, 'match passé sans résultat', 'matchs passés sans résultat')} dans les compétitions masquées.`,
    ].filter(Boolean),
  };
}

// Rapport en Markdown (outils/audit.mjs).
export function rapportMarkdown(a, { lecture = '', dateTexte = '' } = {}) {
  const L = [];
  const liste = (items, f = x => x.phrase) => { for (const x of items) L.push(`- ${f(x)}`); };
  L.push(`# Audit de la feuille Yanasports — ${dateTexte}`, '');
  L.push(`Lecture seule : la feuille n’a pas été modifiée. ${lecture}`, '');
  L.push(`**${a.total} lignes de matchs** lues${a.masquees ? ` (+ ${a.masquees} lignes de compétitions masquées, non contrôlées)` : ''}.`, '');
  if (a.retirees.length) L.push(`Équipes retirées (forfait général), matchs ignorés : ${a.retirees.map(r => `${r.equipe}, ${r.competition} (${r.lignes})`).join(' ; ')}.`, '');
  L.push('## En bref', '');
  const bref = enBref(a);
  L.push('À faire :', '', ...(bref.aFaire.length ? bref.aFaire : ['Rien ✓']).map(x => `- ${x}`), '', 'Normal pour l’instant :', '', ...bref.normal.map(x => `- ${x}`));
  L.push('');

  L.push(`## ${TITRES.fraicheur}`, '');
  liste(a.fraicheur); L.push('');

  L.push(`## ${TITRES.calendriers}`, '');
  L.push('Attendus par défaut : chaque équipe reçoit chaque autre équipe une fois (aller-retour). Une autre formule se règle dans `config/calendriers-attendus.json`. Les coupes ne sont pas contrôlées.', '');
  for (const c of a.calendriers.filter(x => !x.ignoree)) {
    L.push(`- ${c.phrase}`);
    if (c.manquants.length) L.push(`  - Matchs retour absents : ${c.manquants.join(' · ')}`);
    if (c.jamais.length) L.push(`  - Matchs absents : ${c.jamais.join(' · ')}`);
    if (c.enTropListe.length) L.push(`  - En trop : ${c.enTropListe.join(' · ')}`);
    if (c.memeTerrain.length) L.push(`  - Aller et retour chez la même équipe : ${c.memeTerrain.join(' · ')}`);
  }
  const ignorees = a.calendriers.filter(x => x.ignoree);
  if (ignorees.length) { L.push(''); liste(ignorees); }
  L.push('');

  L.push(`## ${TITRES.enRetard}`, '');
  if (!a.enRetard.length) L.push('Aucun ✓');
  for (const g of a.enRetard) { L.push(`- **${g.phrase}**`); for (const m of g.matchs) L.push(`  - ${m.phrase}`); }
  if (a.nEnRetardMasquees) {
    L.push('', `Compétitions masquées (non affichées dans l’application) : ${pl(a.nEnRetardMasquees, 'match passé encore « à venir »', 'matchs passés encore « à venir »')}.`);
    for (const g of a.enRetardMasquees) { L.push(`- ${g.phrase}`); for (const m of g.matchs) L.push(`  - ${m.phrase}`); }
  }
  L.push('');

  if (a.corrections.length) {
    L.push(`## ${TITRES.corrections}`, '', 'Réglage : `config/corrections.json`. Un score, un statut ou une nouvelle date dans la feuille l’emporte.', '');
    for (const c of a.corrections) L.push(`- ${phraseCorrection(c)}`);
    L.push('');
  }

  L.push(`## ${TITRES.sansJournee}`, '');
  if (!a.sansJournee.length) L.push('Aucune ✓');
  liste(a.sansJournee); L.push('');

  L.push(`## ${TITRES.noms}`, '', a.noms.phrase, '');
  if (a.noms.inconnues.length) { liste(a.noms.inconnues); L.push(''); }
  if (a.noms.proches.length) { L.push('Noms très proches :', ''); liste(a.noms.proches); L.push(''); }

  L.push(`## ${TITRES.forfaits}`, '');
  if (!a.forfaits.length) L.push('Aucun ✓');
  liste(a.forfaits); L.push('');

  if (a.officiels.length) {
    L.push(`## ${TITRES.officiels}`, '');
    for (const o of a.officiels) {
      L.push(`### ${o.phrase}`, '');
      if (o.matchsNonComptes) L.push(`${pl(o.matchsNonComptes, 'match forfait n’est pas compté', 'matchs forfait ne sont pas comptés')} dans le calcul (équipe forfait non précisée).`, '');
      L.push('| Équipe | Officiel (pts · J · V-N-D · diff) | Calculé (pts · J · V-N-D · diff) | Écart |', '|---|---|---|---|');
      const t = (x, d) => x ? `${x.points ?? '?'} · ${x.joues ?? '?'} · ${x.gagnes ?? '?'}-${x.nuls ?? '?'}-${x.perdus ?? '?'} · ${d ?? '?'}` : '—';
      for (const l of o.lignes) {
        const o2 = l.officiel, c = l.calcule;
        const dOff = o2 ? (Number.isFinite(o2.difference) ? o2.difference : (Number.isFinite(o2.pour) && Number.isFinite(o2.contre) ? o2.pour - o2.contre : null)) : null;
        L.push(`| ${l.texte} | ${t(o2, dOff)} | ${t(c, c ? c.pour - c.contre : null)} | ${l.ecarts.length ? l.ecarts.join(' ; ') : '✓'} |`);
      }
      L.push('');
    }
  }
  return L.join('\n');
}
