// Audit de la feuille Yanasports, en LECTURE SEULE (la feuille n'est jamais modifiée).
// Node.js 20 ou plus, aucune installation nécessaire.
//
//   node outils/audit.mjs                          → lit la feuille (adresses de config/sources.json)
//   node outils/audit.mjs Matchs.csv               → audite un fichier CSV de l'onglet Matchs enregistré
//   node outils/audit.mjs --officiel classement.csv
//        → compare en plus un classement officiel (mêmes colonnes que l'onglet Classements :
//          competition, sport, rang, equipe, points, joues, gagnes, nuls, perdus, pour, contre ou diff)
//   --equipes fichier.csv --alias fichier.csv      → utilise ces fichiers à la place des onglets Equipes et Alias
//                                                   (pour essayer donnees-a-coller/ avant de les coller)
//   --aujourdhui 2026-12-15T18:00                  → fait comme si on était à cette date (heure de Guyane)
//
// Écrit le rapport dans rapports/audit-AAAA-MM-JJ.md et affiche le résumé.
// La page « Plus › Vérifier la feuille » de l'application montre les mêmes contrôles.

import fs from 'node:fs';
globalThis.location = { search: '' };
const racine = new URL('../', import.meta.url);
const { construireModele, lireOnglet, ONGLETS } = await import(new URL('js/donnees.js', racine));
const { auditer, rapportMarkdown, TITRES } = await import(new URL('js/audit.js', racine));
const { cleJour, lireDateGuyane, dateLongue, heure } = await import(new URL('js/temps.js', racine));
const lireJSON = f => JSON.parse(fs.readFileSync(new URL(f, racine), 'utf8'));
const sources = lireJSON('config/sources.json');
const regles = lireJSON('config/regles-classement.json');
const attendus = lireJSON('config/calendriers-attendus.json');

// Arguments
const args = process.argv.slice(2);
const options = {};
const fichiers = [];
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) options[args[i].slice(2)] = args[++i];
  else fichiers.push(args[i]);
}
const maintenant = options.aujourdhui ? lireDateGuyane(options.aujourdhui) : new Date();
if (!maintenant) { console.error(`Date illisible : ${options.aujourdhui} (attendu : AAAA-MM-JJTHH:MM)`); process.exit(1); }

// Lecture des onglets (fichier local pour Matchs si donné)
const textes = {};
const lus = [];
await Promise.all(ONGLETS.map(async onglet => {
  if (onglet === 'Matchs' && fichiers[0]) { textes.Matchs = fs.readFileSync(fichiers[0], 'utf8'); lus.push(`Matchs : fichier ${fichiers[0]}`); return; }
  try {
    const r = await lireOnglet(onglet, sources);
    textes[onglet] = r.texte;
    if (!r.absent) lus.push(`${onglet} : ${r.methode === 'publie' ? 'lien publié' : 'lecture de secours'}`);
  } catch (e) {
    if (onglet === 'Matchs') { console.error(`Impossible de lire l’onglet Matchs : ${e.message}`); process.exit(1); }
    textes[onglet] = '';
  }
}));
if (options.equipes) { textes.Equipes = fs.readFileSync(options.equipes, 'utf8'); lus.push(`Equipes : fichier ${options.equipes}`); }
if (options.alias) { textes.Alias = fs.readFileSync(options.alias, 'utf8'); lus.push(`Alias : fichier ${options.alias}`); }
if (options.officiel) { textes.Classements = fs.readFileSync(options.officiel, 'utf8'); lus.push(`Classement officiel : fichier ${options.officiel}`); }

const clubs = lireJSON('config/clubs.json');
const corrections = lireJSON('config/corrections.json');
const M = construireModele(textes, { regles, sources, clubs, corrections });
const modeleComplet = construireModele(textes, { regles, clubs, corrections, sources: { ...sources, competitions_masquees: [] } });
const a = auditer(M, { sources, attendus, maintenant, modeleComplet });
const dateTexte = `${dateLongue(maintenant)} à ${heure(maintenant)} (heure de Guyane)`;
const md = rapportMarkdown(a, { lecture: `Onglets lus : ${lus.sort().join(' · ')}.`, dateTexte });

fs.mkdirSync(new URL('rapports/', racine), { recursive: true });
const sortie = new URL(`rapports/audit-${cleJour(maintenant)}.md`, racine);
fs.writeFileSync(sortie, md + '\n');

// Résumé à l'écran
console.log(`Audit du ${dateTexte} — ${a.total} lignes de matchs.\n`);
const titre = (t, n) => console.log(`── ${t} : ${n}${n ? '' : ' ✓'}`);
titre(TITRES.calendriers, a.incomplets.length);
for (const c of a.incomplets) console.log(`   ${c.phrase}`);
titre(TITRES.enRetard, a.nEnRetard);
for (const g of a.enRetard) console.log(`   ${g.phrase}`);
for (const g of a.enRetardMasquees) console.log(`   (masquée) ${g.phrase}`);
titre(TITRES.sansJournee, a.sansJournee.reduce((n, x) => n + x.sans, 0));
for (const x of a.sansJournee) console.log(`   ${x.phrase}`);
console.log(`── ${TITRES.noms} : ${a.noms.phrase}`);
for (const x of [...a.noms.inconnues, ...a.noms.proches]) console.log(`   ${x.phrase}`);
titre(TITRES.fraicheur, a.fraicheur.filter(f => f.alerte).length);
for (const f of a.fraicheur.filter(f => f.alerte)) console.log(`   ${f.phrase}`);
titre(TITRES.forfaits, a.forfaits.length);
for (const o of a.officiels) console.log(`── ${o.phrase}`);
console.log(`\nRapport complet : ${decodeURIComponent(sortie.pathname)}`);
