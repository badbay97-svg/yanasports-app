// Tests de l'audit (js/audit.js, utilisé par outils/audit.mjs et la page « Vérifier la feuille »).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { construireModele } from '../js/donnees.js';
import { auditer, rapportMarkdown, enBref } from '../js/audit.js';
import { lireDateGuyane } from '../js/temps.js';

const regles = JSON.parse(fs.readFileSync(new URL('../config/regles-classement.json', import.meta.url)));
const ENTETE = 'competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport\n';
const MATCHS = ENTETE +
  'Régional 1,2026-09-05,19:00,CLUB A,CLUB B,2,1,terminé,J1,football\n' +
  'Régional 1,2026-12-13,19:00,CLUB B,CLUB A,,,à venir,J2,football\n' +      // passé, encore « à venir »
  'Régional 1,2026-09-19,19:00,CLUB A,CLUB C,,,forfait,,football\n' +        // forfait sans côté, sans journée
  'Régional 1,2026-12-15,14:00,CLUB C,CLUB A,,,à venir,J3,football\n' +      // commencé il y a 2 h : pas en retard
  'Régional 1,2027-03-13,19:00,CLUB A,CLUB B,,,à venir,,football\n' +        // en double (même équipe à domicile)
  'Coupe de Guyane,2026-12-12,16:00,CLUB A,CLUB Z,,,à venir,1er tour,football\n' + // coupe : calendrier non contrôlé
  'Poule unique,2026-10-03,10:00,VOLLEY A,VOLLEY B,3,0,terminé,J1,volleyball\n' +
  'Poule unique,2026-10-10,10:00,VOLLEY B,VOLLEY C,3,2,terminé,J2,volleyball\n';
const sources = { sources_par_sport: {
  football: { nom: 'FFF', maj: '2026-12-08' }, volleyball: { nom: 'FFvolley', maj: '2026-12-12' } } };
const maintenant = lireDateGuyane('2026-12-15T16:00');

const M = construireModele({ Matchs: MATCHS }, { regles, sources });
const a = auditer(M, { sources, attendus: { competitions: { 'Poule unique': { formule: 'aller_simple' } } }, maintenant });
const cal = nom => a.calendriers.find(c => c.competition.nom === nom);

test('Calendrier : n × (n − 1) matchs attendus, matchs retour absents, terrain non inversé', () => {
  const r1 = cal('Régional 1');
  assert.equal(r1.equipes, 3);
  assert.equal(r1.attendu, 6);
  assert.equal(r1.lignes, 5);
  assert.equal(r1.enTrop, 1); // A – B : trois matchs dans la feuille au lieu de deux
  assert.match(r1.enTropListe[0], /CLUB A – CLUB B : 5 sept\. 2026 \(ligne 2\) et .*\(ligne 3\) et 13 mars 2027 \(ligne 6\)/);
  assert.deepEqual(r1.manquants, []);
  assert.deepEqual(r1.jamais, ['CLUB B – CLUB C', 'CLUB C – CLUB B']);
  assert.equal(r1.complet, false);
  assert.match(r1.phrase, /^Football · Régional 1 : 5 matchs sur 6\. 2 matchs entre équipes qui ne se rencontrent jamais dans la feuille\. 1 match en trop\.$/);
});

test('Aller et retour chez la même équipe : deux matchs différents, pas un doublon', () => {
  const M4 = construireModele({ Matchs: ENTETE + 'Régional 2,2026-11-14,15:45,CLUB A,CLUB B,3,0,terminé,,football\nRégional 2,2027-03-13,15:45,CLUB A,CLUB B,,,à venir,,football\n' }, { regles, sources });
  const b = auditer(M4, { sources, maintenant }), r2 = b.calendriers[0];
  assert.equal(r2.enTrop, 0);
  assert.equal(r2.complet, true);
  assert.deepEqual(r2.memeTerrain, ['CLUB A – CLUB B : 14 nov. 2026 (ligne 2) et 13 mars 2027 (ligne 3)']);
  assert.ok(enBref(b).normal.some(x => /1 affiche prévue deux fois chez la même équipe/.test(x)));
});

test('Calendrier : coupe ignorée, exception « aller_simple » appliquée', () => {
  assert.equal(cal('Coupe de Guyane').ignoree, true);
  const v = cal('Poule unique');
  assert.equal(v.attendu, 3);
  assert.deepEqual(v.jamais, ['VOLLEY A – VOLLEY C']);
});

test('Matchs passés encore « à venir » : plus de 3 h après le début seulement', () => {
  assert.equal(a.nEnRetard, 2); // Régional 1 du 13/12 et coupe du 12/12 ; pas celui de 14:00 aujourd'hui
  const r1 = a.enRetard.find(g => g.competition.nom === 'Régional 1');
  assert.equal(r1.matchs.length, 1);
  assert.match(r1.matchs[0].phrase, /CLUB B – CLUB A \(ligne 3\)/);
  // à 17:01, le match de 14:00 est en retard
  const b = auditer(M, { sources, maintenant: lireDateGuyane('2026-12-15T17:01') });
  assert.equal(b.nEnRetard, 3);
});

test('Lignes sans journée', () => {
  const r1 = a.sansJournee.find(x => x.competition.nom === 'Régional 1');
  assert.equal(r1.sans, 2);
  assert.equal(r1.total, 5);
  assert.equal(r1.phrase, 'Football · Régional 1 : 2/5 lignes sans journée (40 %).');
});

test('Fraîcheur : plus de 3 jours → alerte (jours du calendrier, heure de Guyane)', () => {
  const foot = a.fraicheur.find(f => f.sport === 'football');
  assert.equal(foot.jours, 7);
  assert.equal(foot.alerte, true);
  assert.match(foot.phrase, /dernier relevé le 8 déc\. 2026 \(il y a 7 jours\) — plus de 3 jours/);
  const volley = a.fraicheur.find(f => f.sport === 'volleyball');
  assert.equal(volley.jours, 3);
  assert.equal(volley.alerte, false);
  // 23:30 en Guyane le 15 = 02:30 UTC le 16 : toujours le 15 en Guyane
  const tard = auditer(M, { sources, maintenant: lireDateGuyane('2026-12-15T23:30') });
  assert.equal(tard.fraicheur.find(f => f.sport === 'volleyball').jours, 3);
});

test('Forfait sans équipe précisée : listé', () => {
  assert.equal(a.forfaits.length, 1);
  assert.match(a.forfaits[0].phrase, /CLUB A – CLUB C \(ligne 4\)/);
});

test('Noms : Equipes vide → équipes créées ; Equipes rempli → noms absents signalés', () => {
  assert.equal(a.noms.listees, false);
  assert.match(a.noms.phrase, /^Onglet Equipes vide : \d+ équipes créées/);
  const EQUIPES = 'id_equipe,nom_officiel,nom_court,sport,categorie\nfa,Club A,,football,masculin\nfb,Club B,,football,masculin\n';
  const M2 = construireModele({ Matchs: MATCHS, Equipes: EQUIPES, Alias: 'alias,id_equipe,source\nLE CLUB B,fb,\n' }, { regles, sources });
  const b = auditer(M2, { sources, maintenant });
  const noms = b.noms.inconnues.map(e => e.nom).sort();
  assert.deepEqual(noms, ['CLUB C', 'CLUB Z', 'VOLLEY A', 'VOLLEY B', 'VOLLEY C']);
  assert.match(b.noms.phrase, /^5 noms d’équipes absents de Equipes et de Alias\./);
});

test('Comparaison avec un classement officiel (option --officiel), équipe par équipe', () => {
  const officiel = 'competition,sport,rang,equipe,points,joues,gagnes,nuls,perdus,diff\n' +
    'Régional 1,football,1,CLUB A,3,1,1,0,0,+1\n' +
    'Régional 1,football,2,CLUB B,1,1,0,0,1,-1\n';
  const M3 = construireModele({ Matchs: MATCHS, Classements: officiel }, { regles, sources });
  const c = auditer(M3, { sources, maintenant }).officiels[0];
  const a1 = c.lignes.find(l => l.texte === 'CLUB A');
  assert.deepEqual(a1.ecarts, []);
  const b1 = c.lignes.find(l => l.texte === 'CLUB B');
  assert.deepEqual(b1.ecarts, ['points 1 officiel / 0 calculé']);
  assert.ok(c.lignes.some(l => l.texte === 'CLUB C' && /absente du classement officiel/.test(l.phrase)));
  assert.equal(c.matchsNonComptes, 1); // le forfait sans côté
});

test('Rapport Markdown et page : les mêmes phrases', () => {
  const md = rapportMarkdown(a, { dateTexte: 'mardi 15 décembre 2026' });
  for (const x of [...enBref(a).aFaire, ...enBref(a).normal, ...a.calendriers.map(c => c.phrase), ...a.enRetard.map(g => g.phrase),
    ...a.sansJournee.map(s => s.phrase), ...a.fraicheur.map(f => f.phrase), ...a.forfaits.map(f => f.phrase), a.noms.phrase]) {
    assert.ok(md.includes(x), x);
  }
});
