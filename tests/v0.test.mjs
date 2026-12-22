// Tests de la V0 : règles lues dans config/, forfaits (défaite à 0 point, ou « à rejouer » si une compétition le demande),
// équipes créées à partir des matchs, contrôles.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { construireModele } from '../js/donnees.js';
import { calculerClassement } from '../js/classement.js';
import { variantesProches, controlerMatchs, distance } from '../js/controle.js';
import { bornesWeekEnd, lireDateGuyane } from '../js/temps.js';

const regles = JSON.parse(fs.readFileSync(new URL('../config/regles-classement.json', import.meta.url)));
const sources = JSON.parse(fs.readFileSync(new URL('../config/sources.json', import.meta.url)));

// Même présentation que la vraie feuille (onglet Matchs seul, Equipes vide)
const MATCHS = 'competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport\n' +
  'Régional 1,05/09/2026,19:00,CLUB A,CLUB B,2,1,terminé,J1,football\n' +
  'Régional 1,05/09/2026,19:00,CLUB C,CLUB D,1,1,terminé,J1,football\n' +
  'Régional 1,12/09/2026,19:00,CLUB B,CLUB C,3,0,forfait,J2,football\n' +
  'Régional 1,12/09/2026,19:00,CLUB D,CLUB A,,,reporté,J2,football\n' +
  'Régional 1,19/09/2026,19:00,CLUB A,Club a,,,à venir,J3,football\n' +
  'Régional 1,19/09/2026,19:00,CLUB A,CLUB B,x,1,terminé,J3,football\n' +
  'Régional 1,19/09/2026,19:00,CLUB A,CLUB B,,,terminé,J3,football\n' +
  'Régional 1,19/07/2026,19:00,CLUB C,CLUB B,,,à venir,J0,football\n' +
  'Handball R1,05/09/2026,20:00,HAND A,HAND B,30,25,terminé,J1,handball\n';
const M = construireModele({ Matchs: MATCHS }, { regles, sources });

test('Fichiers de réglages : JSON valide, adresse publiée pour Matchs', () => {
  assert.match(sources.onglets.Matchs, /^https:\/\/docs\.google\.com\/spreadsheets\/d\/e\/.+output=csv/);
  assert.deepEqual([regles.sports.football.victoire, regles.sports.football.nul, regles.sports.football.defaite], [3, 1, 0]);
  for (const s of ['futsal', 'handball']) {
    const r = regles.sports[s];
    assert.deepEqual([r.victoire, r.nul, r.defaite], [4, 2, 1], s);
    assert.equal(r.forfait_compte, true, s);
    assert.equal(r.forfait_points, 0, s);
  }
  for (const s of ['basketball', 'volleyball']) assert.equal(regles.sports[s].forfait_compte, true, s);
});

test('Football : barème 3-1-0 dans toutes les compétitions (22/12/2026) ; futsal et handball en 4-2-1', () => {
  const comp = M.competitions.find(c => c.nom === 'Régional 1');
  assert.deepEqual([comp.regle.victoire, comp.regle.nul, comp.regle.defaite], [3, 1, 0]);
  assert.ok(!comp.regle.note, 'pas d’encart au-dessus du classement');
  const autres = ['Régional 2', 'Régional 3', 'Féminin Régional 1', 'Futsal Régional 1', 'Futsal féminin Régional 1', 'Prénationale masculine'];
  const N = construireModele({ Matchs: `competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport\n${autres.map(c =>
    `${c},2026-12-02,20:00,CLUB A,CLUB B,2,0,terminé,J1,${/^Futsal/.test(c) ? 'futsal' : /^Pr/.test(c) ? 'handball' : 'football'}`).join('\n')}\n` }, { regles, sources: {} });
  assert.equal(N.competitions.length, autres.length);
  for (const c of N.competitions) assert.deepEqual([c.regle.victoire, c.regle.nul, c.regle.defaite], c.sportId === 'football' ? [3, 1, 0] : [4, 2, 1], c.nom);
  assert.equal(comp.regle.forfaitCompte, true);
  assert.equal(comp.regle.forfait, 0);
  assert.ok(!comp.regle.aConfirmer.includes('forfait'));
});

test('Onglet Equipes vide : équipes créées à partir des noms, sans alerte', () => {
  const a = M.matchs[0].domicile.equipe;
  assert.ok(a && a.automatique);
  assert.equal(a.nom, 'CLUB A');
  assert.equal(M.matchs[1].domicile.equipe.nom, 'CLUB C');
  assert.equal(M.alertes.filter(x => x.equipeInconnue).length, 0);
  // « Club a » et « CLUB A » : même équipe (majuscules)
  assert.equal(M.matchs[4].exterieur.equipe, a);
});

test('Forfait = défaite à 0 point (décision du 15/12/2026)', () => {
  const f = M.matchs[2];
  assert.equal(f.statut, 'forfait');
  assert.equal(f.forfait, 'ext'); // 3-0 : l'équipe à 0 a déclaré forfait
  assert.equal(f.forfaitSignale, null);
  const comp = M.competitions.find(c => c.nom === 'Régional 1');
  const cl = calculerClassement(M.matchs.filter(m => m.competition === comp), comp.regle, { avant: new Date('2026-12-31') });
  const b = cl.find(l => l.equipe.nom === 'CLUB B');
  assert.equal(b.joues, 2, 'le forfait est compté');
  assert.equal(b.points, 0 + 3); // défaite (0) + victoire sur forfait (3)
  const c = cl.find(l => l.equipe.nom === 'CLUB C');
  assert.equal(c.joues, 2);
  assert.equal(c.points, 1 + 0); // nul (1) + forfait (0)
  const a = cl.find(l => l.equipe.nom === 'CLUB A');
  assert.equal(a.points, 3);
});

test('Forfait sans équipe précisée : non compté et signalé', () => {
  const T2 = construireModele({ Matchs: 'competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport\n' +
    'Régional 1,12/09/2026,19:00,CLUB B,CLUB C,,,forfait,J2,football\n' }, { regles, sources });
  const f = T2.matchs[0];
  assert.equal(f.statut, 'forfait');
  assert.equal(f.forfait, null);
  assert.ok(T2.alertes.some(x => /Forfait sans précision/.test(x.message)));
  const cl = calculerClassement(T2.matchs, f.competition.regle, { avant: new Date('2026-12-31') });
  assert.equal(cl.reduce((n, l) => n + l.joues, 0), 0);
});

test('Règle réglable par compétition : forfait_compte false → « à rejouer », hors du classement', () => {
  const r2 = { ...regles, competitions: { 'Régional 1': { forfait_compte: false } } };
  const M2 = construireModele({ Matchs: MATCHS }, { regles: r2, sources });
  const f = M2.matchs[2];
  assert.equal(f.statut, 'a_rejouer');
  assert.equal(f.forfaitSignale, 'ext');
  assert.equal(f.forfait, null);
  const comp = M2.competitions.find(c => c.nom === 'Régional 1');
  const cl = calculerClassement(M2.matchs.filter(m => m.competition === comp), comp.regle, { avant: new Date('2026-12-31') });
  assert.equal(cl.find(l => l.equipe.nom === 'CLUB B').joues, 1, 'le forfait n’est pas compté');
  // Le handball garde la règle du sport
  assert.equal(M2.competitions.find(c => c.nom === 'Handball R1').regle.forfaitCompte, true);
});

test('Source par défaut du sport (config/sources.json), date seule', () => {
  const m = M.matchs[0];
  assert.equal(m.source.nom, sources.sources_par_sport.football.nom);
  assert.ok(m.maj && m.maj.jourSeul);
  assert.equal(M.matchs.at(-1).source.nom, sources.sources_par_sport.handball.nom);
});

test('Contrôles : doublon, score invalide, terminé sans score, hors saison, même équipe', () => {
  const types = controlerMatchs(M.matchs).map(p => p.type);
  assert.ok(types.includes('doublon'));
  assert.ok(types.includes('score'));
  assert.ok(types.includes('sans_score'));
  assert.ok(types.includes('date'));
  assert.ok(types.includes('equipes'));
});

test('Noms proches signalés, équipes réserves ignorées', () => {
  assert.equal(distance('asc armire', 'asc remire'), 2);
  const eq = (id, nom) => ({ id, nom, sportId: 'football', categorie: 'masculin' });
  const p = variantesProches([eq(1, 'A.S.C. ARMIRE'), eq(2, 'A.S.C. REMIRE'), eq(3, 'LOYA F.C.'), eq(4, 'LOYA F.C. 2'), eq(5, 'MONTJOLY F.C. 2'), eq(6, 'MONTJOLY F.C. 3')]);
  assert.deepEqual(p.map(x => [x.a.nom, x.b.nom]), [['A.S.C. ARMIRE', 'A.S.C. REMIRE']]);
});

test('Week-end : du vendredi au dimanche, heure de Guyane', () => {
  assert.deepEqual(bornesWeekEnd(lireDateGuyane('2026-12-15T10:00')), { debut: '2026-12-18', fin: '2026-12-20' }); // mardi
  assert.deepEqual(bornesWeekEnd(lireDateGuyane('2026-12-19T23:00')), { debut: '2026-12-18', fin: '2026-12-20' }); // samedi soir
  assert.deepEqual(bornesWeekEnd(lireDateGuyane('2026-12-20T08:00')), { debut: '2026-12-18', fin: '2026-12-20' }); // dimanche
});

test('Prochain match d’un sportif : date et heure de Guyane', () => {
  const S = construireModele({ Sportifs: 'id_sportif,prenom,nom,sport,club_actuel,pays,prochain_date,prochain_heure_guyane,prochain_adversaire\n' +
    's1,Alex,Exemple,football,Club X,France,19/12/2026,16:00,Club Y\n' }, { regles, sources });
  const p = S.sportifs[0].prochain;
  assert.equal(p.date.toISOString(), '2026-12-19T19:00:00.000Z');
  assert.equal(p.adversaire, 'Club Y');
});

test('Colonne sport : « basket » et « volley » reconnus, avec leur barème (volley féminin : 3 points toute victoire, 1 toute défaite)', () => {
  const B = construireModele({ Matchs: 'competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport\n' +
    'Pré-Nationale masculine,19/09/2026,18:00,CLUB A,CLUB B,77,70,terminé,J1,basket\n' +
    'Volley senior féminin poule A,05/12/2026,17:00,CLUB C,CLUB D,3,2,terminé,J1,volley\n' +
    'Volley senior féminin poule A,12/12/2026,17:00,CLUB C,CLUB E,,,à venir [score à vérifier],J2,volley\n' }, { regles, sources });
  assert.equal(B.matchs[0].competition.sportId, 'basketball');
  assert.equal(B.matchs[0].competition.regle.victoire, 2);
  assert.equal(B.matchs[1].competition.sportId, 'volleyball');
  assert.equal(B.matchs[1].competition.categorie, 'feminin');
  const v = B.matchs[1].competition;
  const cl = calculerClassement(B.matchs.filter(m => m.competition === v), v.regle, { avant: new Date('2026-12-31') });
  assert.deepEqual(cl.map(l => [l.equipe.nom, l.points]), [['CLUB C', 3], ['CLUB D', 1], ['CLUB E', 0]]);
  assert.equal(B.matchs[2].statut, 'a_venir');
  assert.equal(B.matchs[2].motif.type, 'a_verifier');
  assert.equal(B.alertes.length, 0);
});

test('Équipes retirées (forfait général) : matchs ignorés, joués compris, dans la seule compétition citée', () => {
  const X = construireModele({ Matchs: 'competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport\n' +
    'Futsal Régional 2,05/11/2026,20:00,REGINA A. C.,ZENITH,1,6,terminé,,futsal\n' +
    'Futsal Régional 2,12/11/2026,20:00,AASK,REGINA A. C.,,,forfait [ext:FORFAIT GÉNÉRAL],,futsal\n' +
    'Futsal Régional 2,19/11/2026,20:00,AASK,ZENITH,2,1,terminé,,futsal\n' +
    'Futsal féminin Régional 1,19/11/2026,20:00,REGINA A. C. 2,AASK,2,1,terminé,,futsal\n' +
    'Régional 3,19/11/2026,20:00,LOYA F.C.,CLUB A,,,forfait [dom:FORFAIT GÉNÉRAL],,football\n' +
    'Futsal Régional 2,26/11/2026,20:00,LOYA F.C.,AASK,2,2,terminé,,futsal\n' }, { regles, sources, clubs: JSON.parse(fs.readFileSync(new URL('../config/clubs.json', import.meta.url), 'utf8')) });
  assert.equal(X.matchs.length, 3);
  for (const id of ['futsal-m-regina-ac', 'football-m-loya-fc']) assert.ok(!X.equipes.has(id), id);
  for (const id of ['futsal-f-regina-ac', 'futsal-m-loya-fc']) assert.ok(X.equipes.has(id), id);
  assert.deepEqual(X.equipesRetirees.map(r => r.lignes), [2, 0, 1]);
  assert.equal(X.alertes.length, 0);
});

test('Compétitions masquées (config/sources.json) : ignorées, sans alerte', () => {
  const X = construireModele({ Matchs: 'competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport\n' +
    'Prénationale masculine,05/11/2026,20:00,HAND A,HAND B,30,25,terminé,J1,handball\n' +
    'Excellence masculine,06/11/2026,20:00,HAND A,HAND C,20,25,terminé,J1,handball\n' +
    'Excellence féminine,07/11/2026,20:00,HAND D,HAND E,,,forfait,J1,handball\n' }, { regles, sources: { ...sources, competitions_masquees: ['Excellence masculine', 'EXCELLENCE FEMININE'] } });
  assert.deepEqual(X.competitions.map(c => c.nom), ['Prénationale masculine']);
  assert.equal(X.matchs.length, 1);
  assert.equal(X.equipes.size, 2);
  assert.equal(X.alertes.length, 0);
  assert.deepEqual(X.competitionsMasquees.map(c => c.lignes), [1, 1]);
  assert.ok(sources.competitions_masquees.includes('Excellence masculine'));
});
