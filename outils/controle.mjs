// Contrôle de l'onglet Matchs, en LECTURE SEULE (rien n'est modifié dans la feuille).
// Signale : doublons, équipes au nom très proche, scores invalides, dates hors saison,
// matchs terminés sans score, forfaits non comptés (équipe forfait non précisée, ou « à rejouer »).
// Pour l'audit complet (calendriers, retards, journées, fraîcheur) : node outils/audit.mjs
//
// Utilisation (ordinateur avec Node.js 18 ou plus) :
//   node outils/controle.mjs                 → lit la feuille (lien publié, sinon lecture de secours)
//   node outils/controle.mjs mon-fichier.csv → contrôle un fichier CSV enregistré
//
// La page « Plus › Vérifier la feuille » de l'application fait les mêmes contrôles, sans ordinateur.

import fs from 'node:fs';
globalThis.location = { search: '' };
const racine = new URL('../', import.meta.url);
const { construireModele, ongletReconnu } = await import(new URL('js/donnees.js', racine));
const { controlerMatchs, variantesProches, SAISON } = await import(new URL('js/controle.js', racine));
const lireJSON = f => JSON.parse(fs.readFileSync(new URL(f, racine), 'utf8'));
const sources = lireJSON('config/sources.json');
const regles = lireJSON('config/regles-classement.json');

async function lireMatchs() {
  if (process.argv[2]) return { texte: fs.readFileSync(process.argv[2], 'utf8'), methode: `fichier ${process.argv[2]}` };
  const essais = [[sources.onglets.Matchs, 'lien publié']];
  if (sources.secours && sources.secours.feuille_id) essais.push([`https://docs.google.com/spreadsheets/d/${sources.secours.feuille_id}/gviz/tq?tqx=out:csv&headers=1&sheet=Matchs`, 'lecture de secours']);
  for (const [url, methode] of essais) {
    if (!url) continue;
    try {
      const r = await fetch(url);
      const texte = await r.text();
      if (r.ok && ongletReconnu('Matchs', texte)) return { texte, methode };
    } catch { /* on essaie la suite */ }
  }
  throw new Error('Impossible de lire l’onglet Matchs (lien publié et lecture de secours).');
}

const { texte, methode } = await lireMatchs();
const clubs = JSON.parse(fs.readFileSync(new URL('../config/clubs.json', import.meta.url), 'utf8'));
const M = construireModele({ Matchs: texte }, { regles, sources, clubs });
const ctrl = controlerMatchs(M.matchs);
const proches = variantesProches([...M.equipes.values()]);
const nonComptes = M.matchs.filter(m => m.statut === 'a_rejouer' || (m.statut === 'forfait' && !m.forfait));

console.log(`Onglet Matchs lu par ${methode} : ${M.matchs.length} matchs, ${M.equipes.size} équipes.`);
console.log(`Saison contrôlée : ${SAISON.debut} → ${SAISON.fin}.\n`);
const titre = (t, n) => console.log(`── ${t} : ${n} ${n ? '' : '✓'}`);
titre('Problèmes sur les matchs', ctrl.length);
for (const c of ctrl) console.log(`   ligne ${c.ligne} · ${c.message}`);
titre('Noms d’équipes très proches (même équipe ?)', proches.length);
for (const p of proches) console.log(`   ${p.a.nom}  /  ${p.b.nom}  (${p.a.sportId}${p.a.categorie === 'feminin' ? ' féminin' : ''})`);
titre('Forfaits non comptés au classement', nonComptes.length);
for (const m of nonComptes) console.log(`   ligne ${m._ligne} · ${m.competition.nom} · ${m.domicile.texte} – ${m.exterieur.texte} · ${m.statut === 'a_rejouer' ? '« à rejouer » (règle de la compétition)' : 'équipe forfait non précisée'}`);
const autres = M.alertes.filter(a => !a.message.startsWith('Forfait'));
titre('Autres alertes de lecture', autres.length);
for (const a of autres) console.log(`   ligne ${a.ligne} · ${a.message}`);
