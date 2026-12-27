// Tests du format de la feuille de l'association (données FICTIVES, même présentation).
// Lancer : node --test tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { construireModele, analyserStatut, normaliser, ongletReconnu, lireOnglet } from '../js/donnees.js';
import { calculerClassement } from '../js/classement.js';
import { heure, cleJour, dateCourte } from '../js/temps.js';

test('Sigles : A.S.L, ASL et A. S. L. désignent la même chose', () => {
  assert.equal(normaliser('A.S.L SPORT'), 'asl sport');
  assert.equal(normaliser('ASL SPORT'), 'asl sport');
  assert.equal(normaliser('A. F. C. CAYENNE'), 'afc cayenne');
  assert.equal(normaliser('REGINA A. C. 2'), 'regina ac 2');
  assert.equal(normaliser('Équipe A'), 'equipe a');
});

test('Statuts avec précisions', () => {
  assert.deepEqual(analyserStatut('terminé (TAB 4 - 5)'), { statut: 'termine', tab: [4, 5], motif: null });
  const fg = analyserStatut('forfait [dom:FORFAIT GÉNÉRAL]');
  assert.equal(fg.statut, 'forfait'); assert.equal(fg.motif.cote, 'dom'); assert.equal(fg.motif.type, 'forfait_general');
  assert.equal(analyserStatut('terminé [ext:PÉNALITÉ]').motif.type, 'penalite');
  assert.equal(analyserStatut('forfait [ext:PE]').motif.type, 'penalite');
  assert.equal(analyserStatut('forfait [ext:FO]').motif.type, 'forfait');
  assert.equal(analyserStatut('reporté [dom:ARRÊTÉ]').statut, 'reporte');
  assert.equal(analyserStatut('à venir').statut, 'a_venir');
});

test('Forfait écrit simplement, sans crochets', () => {
  const d = analyserStatut('Forfait domicile');
  assert.equal(d.statut, 'forfait'); assert.equal(d.motif.cote, 'dom'); assert.equal(d.motif.type, 'forfait');
  assert.equal(analyserStatut('forfait extérieur').motif.cote, 'ext');
  assert.equal(analyserStatut('FORFAIT EXTERIEUR').motif.cote, 'ext');
  assert.equal(analyserStatut('forfait général extérieur').motif.type, 'forfait_general');
  assert.equal(analyserStatut('double forfait').motif.cote, 'les_deux');
  assert.equal(analyserStatut('forfait').motif, null); // côté inconnu : reste signalé
});

const MATCHS = [
  'competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport',
  'Régional 1,2026-08-08,15:45,CLUB A,CLUB B,2,1,terminé,,football',
  'Régional 1,2026-08-15,21:30,Club  c.,CLUB A,0,0,terminé [dom:PÉNALITÉ],,football',
  'Régional 1,2026-08-22,15:45,CLUB B,CLUB C,,,forfait [ext:FORFAIT GÉNÉRAL],,football',
  'Régional 1,2027-03-13,15:45,CLUB A,CLUB C,,,forfait [ext:FORFAIT GÉNÉRAL],,football',
  'Coupe de Guyane,2026-11-14,16:00,CLUB A,CLUB B,3,3,terminé (TAB 4 - 5),1er tour,football',
  'Féminin Régional 1,2026-09-12,10:00,CLUB A,CLUB B,1,0,terminé,,football',
  'Futsal Régional 1,2026-10-01,20:00,CLUB A,CLUB X,,,forfait,,futsal',
].join('\n');
// En-têtes de l'onglet Equipes collés dans une seule case (séparés par des tabulations)
const EQUIPES = '"id_equipe\tnom_officiel\tnom_court\tsport\tcategorie\tville\tlogo_url"\n' + [
  'fb-a,CLUB A,Club A,football,masculin,Cayenne,',
  'fb-b,CLUB B,,football,masculin,Kourou,',
  'fb-c,CLUB C,,football,masculin,Matoury,',
  'fb-a-f,CLUB A,,football,féminin,Cayenne,',
  'fb-b-f,CLUB B,,football,féminin,Kourou,',
].join('\n');

const M = construireModele({
  Matchs: MATCHS, Equipes: EQUIPES,
  Alias: 'alias,id_equipe,source\n',
  Sportifs_exterieur: '',
  Sportifs: 'id_sportif,nom,prenom,sport,club_actuel,pays,declaration_ecrite_recue,statut\n' +
    's1,EXEMPLE,Alex,football,Club X,France,oui,publié\ns2,EXEMPLE,Sam,football,Club Y,France,non,\ns3,EXEMPLE,Lou,football,Club Z,France,oui,brouillon\n',
  Actus: 'date_publication,titre,source,url,sport,resume,statut_moderation\n' +
    '2026-12-01,Titre validé,Média,https://example.com/1,football,,validé\n2026-12-02,Titre en attente,Média,https://example.com/2,football,,à relire\n',
});

test('En-têtes collés dans une case : lus quand même', () => {
  assert.equal(M.equipes.size, 5);
  assert.equal(M.equipes.get('fb-a').commune, 'Cayenne');
  assert.equal(M.equipes.get('fb-a').nomCourt, 'Club A');
});

test('Date + heure de Guyane → bonne heure, bon jour', () => {
  const m = M.matchs[1]; // 15/08 à 21:30 en Guyane = 16/08 00:30 UTC
  assert.equal(m.date.toISOString(), '2026-08-16T00:30:00.000Z');
  assert.equal(heure(m.date), '21:30');
  assert.equal(cleJour(m.date), '2026-08-15');
});

test('Compétitions créées à partir de leur nom, avec le barème du sport', () => {
  const noms = M.competitions.map(c => c.nom);
  assert.deepEqual(noms, ['Régional 1', 'Coupe de Guyane', 'Féminin Régional 1', 'Futsal Régional 1']);
  assert.equal(M.competitions[1].type, 'coupe');
  assert.equal(M.competitions[2].categorie, 'feminin');
  assert.equal(M.competitions[0].regle.victoire, 3);
});

test('Même nom en masculin et en féminin : deux équipes différentes', () => {
  const fem = M.matchs.find(m => m.competition.nom === 'Féminin Régional 1');
  assert.equal(fem.domicile.equipe.id, 'fb-a-f');
  assert.equal(M.matchs[0].domicile.equipe.id, 'fb-a');
  assert.equal(M.matchs[1].domicile.equipe.id, 'fb-c', '« Club  c. » = « CLUB C »');
});

test('Pénalité, forfait général et tirs au but', () => {
  const [, pen, fgPasse, fgFutur, coupe] = M.matchs;
  assert.equal(pen.penalite, 'dom');
  assert.equal(fgPasse.forfait, 'ext'); assert.equal(fgPasse.motif.type, 'forfait_general');
  assert.equal(coupe.tabDom, 4); assert.equal(coupe.tabExt, 5);
  const r1 = M.matchs.filter(m => m.competition.nom === 'Régional 1');
  const c = calculerClassement(r1, r1[0].competition.regle, { avant: new Date('2026-12-08T12:00:00Z') });
  const pts = Object.fromEntries(c.map(l => [l.equipe.id, l.points]));
  // A : victoire 3 + victoire par pénalité 3 ; B : défaite 0 + victoire par forfait 3 ; C : pénalité 0 + forfait 0
  // Le forfait général de mars 2027 n'est pas encore compté.
  assert.deepEqual(pts, { 'fb-a': 6, 'fb-b': 3, 'fb-c': 0 });
});

test('Équipe inconnue et forfait sans précision : signalés', () => {
  assert.ok(M.alertes.some(a => a.message.includes('« CLUB X »')));
  assert.ok(M.alertes.some(a => a.message.includes('Forfait sans précision')));
});

test('Actus : config/actus.json s’ajoute à la feuille, sans doublon ; un jour seul reste ce jour-là en Guyane', () => {
  const actus = JSON.parse(fs.readFileSync(new URL('../config/actus.json', import.meta.url), 'utf8'));
  const [une] = actus.actus, seule = { actus: [une] };
  for (const a of actus.actus) { assert.match(a.url, /^https:\/\//); assert.match(a.date_publication, /^\d{4}-\d{2}-\d{2}$/); assert.ok(a.titre && a.source); }
  const lire = Actus => construireModele({ Matchs: ENTETE_MATCHS, Actus }, { regles: {}, sources: {}, actus: seule }).actus;
  assert.deepEqual(lire('').map(a => [a.titre, a.media, a.sport.nom, dateCourte(a.date)]), [[une.titre, 'France-Guyane', 'Escrime', 'sam. 19 déc.']]);
  const tete = 'date_publication,titre,source,url,sport,resume,statut_moderation\n';
  assert.deepEqual(lire(`${tete}20/12/2026,Autre,Média,https://exemple.org/a,judo,,validé\n`).map(a => dateCourte(a.date)), ['dim. 20 déc.', 'sam. 19 déc.']);
  assert.deepEqual(lire(`${tete}2026-12-19,Titre corrigé,Média,${une.url},escrime,,validé\n`).map(a => a.titre), ['Titre corrigé']);
});

test('Sportifs : tous sauf « brouillon » / « masqué » ; Actus : seulement validées', () => {
  assert.deepEqual(M.sportifs.map(s => s.nom), ['Alex EXEMPLE', 'Sam EXEMPLE']);
  assert.deepEqual(M.actus.map(a => a.titre), ['Titre validé']);
  assert.equal(M.actus[0].media, 'Média');
});

test('Onglet absent (Google renvoie le premier onglet) : reconnu comme absent', () => {
  assert.equal(ongletReconnu('Matchs', MATCHS), true);
  assert.equal(ongletReconnu('Sources', MATCHS), false);
  assert.equal(ongletReconnu('Equipes', EQUIPES), true);
});

// ── Lecture de secours (bug corrigé le 15/12/2026) ──────────
// Avant : la lecture de secours n'était tentée que pour un onglet qui avait AUSSI une adresse publiée.
// Les onglets sans adresse (Equipes, Alias, Lieux, Actus…) n'étaient donc jamais lus.
const ENTETE_MATCHS = 'competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport\n';
const ENTETE_EQUIPES = 'id_equipe,nom_officiel,nom_court,sport,categorie,ville,logo_url\n';
const reponse = (texte, statut = 200, type = 'text/csv') => ({ ok: statut < 400, status: statut, headers: { get: () => type }, text: async () => texte });
// Fausse feuille : onglets existants → texte ; onglet inconnu → Google renvoie le premier onglet (Matchs)
function fausseFeuille(onglets, { publies = {}, panne = false } = {}) {
  const appels = [];
  const lire = async (url) => {
    appels.push(url);
    if (panne) throw new Error('réseau coupé');
    if (url in publies) return publies[url];
    const nom = decodeURIComponent(/sheet=([^&]+)/.exec(url)[1]);
    const texte = onglets[nom] ?? onglets.Matchs;
    return reponse(/tq=limit%200/.test(url) ? texte.split('\n')[0] + '\n' : texte);
  };
  return { lire, appels };
}
const SOURCES = { onglets: { Matchs: 'https://exemple.test/matchs.csv', Equipes: '' }, secours: { feuille_id: 'ID', noms_onglets: { Sportifs: 'Sportifs_exterieur' } } };

test('Secours : un onglet SANS adresse publiée est lu par la feuille partagée', async () => {
  const f = fausseFeuille({ Matchs: ENTETE_MATCHS + 'R1,2026-09-05,19:00,A,B,1,0,terminé,J1,football\n', Equipes: ENTETE_EQUIPES + 'foot-a,A,,football,,,\n' });
  const r = await lireOnglet('Equipes', SOURCES, f.lire);
  assert.equal(r.methode, 'secours');
  assert.match(r.texte, /foot-a/);
  assert.equal(f.appels.length, 2, 'en-tête, puis onglet complet');
  assert.match(f.appels[0], /sheet=Equipes/);
  assert.match(f.appels[0], /tq=limit%200/);
});

test('Secours : onglet inexistant → absent, sans télécharger tout le premier onglet', async () => {
  const f = fausseFeuille({ Matchs: ENTETE_MATCHS + 'x\n'.repeat(1000) });
  const r = await lireOnglet('Classements', SOURCES, f.lire);
  assert.equal(r.absent, true);
  assert.equal(r.raison, 'introuvable');
  assert.equal(f.appels.length, 1, 'une seule petite requête');
});

test('Secours : nom réel de l’onglet (Sportifs → Sportifs_exterieur)', async () => {
  const f = fausseFeuille({ Matchs: ENTETE_MATCHS, Sportifs_exterieur: 'id_sportif,nom,prenom,sport,club_actuel,pays\n' });
  const r = await lireOnglet('Sportifs', SOURCES, f.lire);
  assert.equal(r.methode, 'secours');
  assert.match(f.appels[0], /sheet=Sportifs_exterieur/);
});

test('Secours : sans feuille de secours, un onglet sans adresse est absent (aucune requête)', async () => {
  const f = fausseFeuille({ Matchs: ENTETE_MATCHS });
  const r = await lireOnglet('Equipes', { onglets: { Equipes: '' } }, f.lire);
  assert.equal(r.absent, true);
  assert.equal(f.appels.length, 0);
});

test('Secours : panne réseau sur un onglet secondaire → absent ; sur Matchs → erreur', async () => {
  const f = fausseFeuille({}, { panne: true });
  const r = await lireOnglet('Equipes', SOURCES, f.lire);
  assert.equal(r.absent, true);
  assert.match(r.raison, /réseau/);
  await assert.rejects(() => lireOnglet('Matchs', SOURCES, f.lire), /Matchs/);
});

test('Secours : adresse publiée en panne → lecture de secours de l’onglet', async () => {
  const f = fausseFeuille({ Matchs: ENTETE_MATCHS + 'R1,2026-09-05,19:00,A,B,1,0,terminé,J1,football\n' },
    { publies: { 'https://exemple.test/matchs.csv': reponse('<html>', 200, 'text/html') } });
  const r = await lireOnglet('Matchs', SOURCES, f.lire);
  assert.equal(r.methode, 'secours');
  assert.equal(f.appels.length, 2);
});
