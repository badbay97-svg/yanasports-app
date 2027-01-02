// Recherche, noms affichés des compétitions, matchs reportés sur décision de l'association.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { construireModele } from '../js/donnees.js';
import { forcerMaintenant, lireDateGuyane } from '../js/temps.js';
import { chercher, lireJour, motsDuNom, vueRecherche } from '../js/recherche.js';
import { vueSport } from '../js/vues.js';
import { libelleSection } from '../js/composants.js';
import { vueClub, vueMatch } from '../js/vues-match.js';

const lire = f => JSON.parse(fs.readFileSync(new URL(`../config/${f}.json`, import.meta.url), 'utf8'));
const [regles, sources, clubs, corrections] = ['regles-classement', 'sources', 'clubs', 'corrections'].map(lire);
globalThis.location ??= new URL('https://exemple.test/yanasports-app/index.html');
forcerMaintenant(lireDateGuyane('2026-12-22T12:00'));
// Jeu de lignes fixe : sans les « ajouts » réels, contrôlés à part (dernier test)
corrections.ajouts = [];
const TETE = 'competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport,lieu\n';
const LIGNES = `Régional 1,2027-01-09,15:45,U.S. MATOURY,LOYOLA O.C,,,à venir,,football,Stade Edmard Lama
Régional 2,2026-11-14,15:45,C.S.C. DE CAYENNE,E.J. BALATE,3,0,terminé,,football,
Régional 2,2027-03-13,15:45,C.S.C. DE CAYENNE,E.J. BALATE,,,à venir,,football,
Régional 1,2026-12-05,15:45,A.S. ET. MATOURY,LOYOLA O.C,1,1,terminé,,football,
Féminin Régional 1,2026-12-06,15:45,LOYOLA O.C,A.S. ET. MATOURY,,,reporté [dom:REPORTÉ],,football,
Prénationale féminine,2026-11-07,19:30,COSMA HAND,ASC LE GELDAR DE KOUROU,,,à venir,J1,handball,
Prénationale féminine,2027-01-16,19:30,ASC LE GELDAR DE KOUROU,COSMA HAND,,,à venir,J8,handball,
`;
const modele = (lignes = LIGNES) => construireModele({ Matchs: TETE + lignes }, { regles, sources, clubs, corrections });
const M = modele();
const etat = { favoris: new Set(), paquet: null };
const route = (chemin, qs = '') => ({ parties: chemin.split('/').filter(Boolean), params: new URLSearchParams(qs) });
const noms = r => r.clubs.map(c => c.nom);

test('Un club : accents, points, sigle et nom d’usage', () => {
  assert.deepEqual(noms(chercher(M, 'Balaté')), ['E.J. BALATE']);
  assert.deepEqual(noms(chercher(M, 'cscc')), ['C.S.C. DE CAYENNE']);
  assert.deepEqual(noms(chercher(M, 'étoile matoury')), ['A.S. ET. MATOURY']);
  assert.ok(motsDuNom('UNION SPORTIVE DE MATOURY').includes('usm'));
  const r = chercher(M, 'balate');
  assert.equal(r.aVenir.length, 1); assert.equal(r.joues.length, 1);
});

test('Deux équipes : seulement leurs matchs', () => {
  const r = chercher(M, 'Geldar contre COSMA');
  assert.deepEqual([r.clubs.length, r.aVenir.length, r.reportes.length, r.joues.length], [0, 1, 1, 0]);
});

test('Une date, écrite en lettres ou en chiffres', () => {
  assert.equal(lireJour('14 novembre').jour, '11-14');
  assert.equal(lireJour('1er janvier').jour, '01-01');
  assert.equal(lireJour('14/11').jour, '11-14');
  assert.equal(lireJour('demain', lireDateGuyane('2026-12-31T20:00')).jour, '01-01');
  assert.equal(lireJour('régional 1 matoury').jour, null);
  for (const q of ['14 novembre', '14/11/2026', 'balate 14 nov']) assert.equal(chercher(M, q).joues.length, 1, q);
});

test('Une compétition, un stade, un statut', () => {
  assert.deepEqual(chercher(M, 'Régional 1 F').competitions.map(c => c.titre), ['Régional 1 féminine']);
  assert.deepEqual(chercher(M, 'régional 1 masculine').competitions.map(c => c.titre), ['Régional 1 masculine']);
  assert.equal(chercher(M, 'edmard lama').aVenir.length, 1);
  assert.equal(chercher(M, 'loyola reporté').reportes.length, 1);
});

test('Faute de frappe : corrigée et annoncée ; rien trouvé : dit clairement', () => {
  const r = chercher(M, 'loyolla');
  assert.equal(r.corrige, 'loyola'); assert.equal(noms(r)[0], 'LOYOLA O.C');
  const vue = q => String(vueRecherche(M, etat, route('recherche', `q=${encodeURIComponent(q)}`)).contenu);
  assert.match(vue('loyolla'), /Voici les résultats pour « loyola »/);
  assert.match(vue('zzzzzz'), /Rien trouvé pour « zzzzzz »/);
  assert.match(vue(''), /Par exemple/);
  assert.doesNotMatch(vue('<b>x</b>'), /<b>x/);
});

test('Noms affichés : « masculine » et « féminine » partout, M et F dans la liste à défiler ; la feuille ne change pas', () => {
  const c = M.competitions.find(x => x.nom === 'Régional 1');
  assert.equal(c.id, 'football_regional_1');
  const t = String(vueSport(M, etat, route('sport/football', `c=${c.id}`)).contenu);
  assert.match(t, /bande-titre">Régional 1 masculine/);
  assert.match(t, /class="puce"[^>]*>Régional 1 F</);
  assert.match(t, />Régional 1 M</);
  assert.equal(M.matchs[0].competition.regle.victoire, 3);
});

test('Reporté sur décision de l’association : affiché, expliqué, et la feuille l’emporte', () => {
  const m = M.matchs.find(x => x.competition.nom === 'Prénationale féminine' && x.id.includes('2026-11-07'));
  assert.equal(m.statut, 'reporte');
  assert.match(String(vueMatch(M, etat, route(`match/${m.id}`)).contenu), /Match reporté à une date ultérieure\. La nouvelle date n’est pas encore connue\./);
  const joue = modele(LIGNES.replace('COSMA HAND,ASC LE GELDAR DE KOUROU,,,à venir', 'COSMA HAND,ASC LE GELDAR DE KOUROU,20,25,terminé'));
  assert.equal(joue.matchs.find(x => x.id === m.id).statut, 'termine');
  assert.equal(joue.corrections.filter(c => c.ligne).length, 0);
  // Réglage bien écrit : statut connu, scores par deux, dates lisibles
  for (const c of corrections.matchs) {
    assert.match(c.date, /^\d{4}-\d{2}-\d{2}$/); if (c.nouvelle_date) assert.match(c.nouvelle_date, /^\d{4}-\d{2}-\d{2}$/);
    assert.match(c.statut, /^(terminé( \[(dom|ext):PÉNALITÉ\])?|à venir|reporté|remis|non joué|arrêté|annulé|forfait (domicile|extérieur))$/);
    assert.equal(Number.isInteger(c.score_dom), Number.isInteger(c.score_ext));
    if (c.statut.startsWith('terminé')) assert.ok(Number.isInteger(c.score_dom));
  }
});

test('Score fourni par l’association : affiché en attendant la feuille, qui l’emporte', () => {
  const ligne = (d, e, s) => `Prénationale féminine,2026-12-17,19:30,ASSOCIATION REMIRE HAND BALL KING,ASC LE GELDAR DE KOUROU,${d},${e},${s},J7,handball,\n`;
  const lu = m => [m.statut, m.scoreDom, m.scoreExt];
  assert.deepEqual(lu(modele(ligne('', '', 'à venir')).matchs[0]), ['termine', 20, 32]);
  assert.deepEqual(lu(modele(ligne(21, 32, 'terminé')).matchs[0]), ['termine', 21, 32]);
});

test('Page d’un club : un match de coupe proche passe devant les matchs de championnat plus lointains', () => {
  const N = modele(LIGNES + 'Coupe de Guyane,2027-01-09,15:45,A.S. DES VAMPIRES,C.S.C. DE CAYENNE,,,à venir,2ème tour,football,\n');
  const t = String(vueClub(N, etat, route('club/csc-de-cayenne')).contenu);
  assert.match(t, /<strong>Football masculin<\/strong><span class="detail">Régional 2 masculine[^<]*Coupe de Guyane/);
  assert.ok(t.indexOf('A.S. DES VAMPIRES') > 0 && t.indexOf('A.S. DES VAMPIRES') < t.indexOf('E.J. BALATE'));
  assert.equal((t.match(/2027-01-09-as-des-vampires/g) || []).length, 1, 'pas affiché deux fois');
});

test('Forfait sans équipe précisée, en fait reporté : corrigé ; un forfait précisé dans la feuille l’emporte', () => {
  const ligne = s => `Futsal Régional 1,2026-11-15,15:00,MONTJOLY F.C.,A.S.C. AGOUADO,,,${s},,futsal,\n`;
  const N = modele(ligne('forfait'));
  assert.equal(N.matchs[0].statut, 'reporte');
  assert.ok(!N.alertes.some(a => /Forfait sans précision/.test(a.message)));
  assert.equal(modele(ligne('forfait domicile')).matchs[0].statut, 'forfait');
});

test('Équité : le genre est écrit au masculin comme au féminin, et le féminin suit le masculin du même niveau', () => {
  const comps = ['Régional 1', 'Régional 2', 'Coupe de Guyane', 'Féminin Régional 1'].map(c => `${c},2027-01-09,15:45,A,B,,,à venir,,football,`)
    .concat(['Prénationale féminine', 'Prénationale masculine'].map(c => `${c},2027-01-09,19:30,C,D,,,à venir,,handball,`));
  const N = modele(comps.join('\n') + '\n');
  const court = s => N.competitions.filter(c => c.sportId === s).map(c => c.court);
  assert.deepEqual(court('football'), ['Régional 1 M', 'Régional 1 F', 'Régional 2 M', 'Coupe de Guyane M']);
  assert.deepEqual(court('handball'), ['Prénationale M', 'Prénationale F']);
  assert.ok(N.competitions.every(c => c.categorie), 'une compétition sans genre');
  assert.deepEqual([...N.equipes.values()].filter(e => e.sportId === 'handball').map(e => libelleSection(N, e)).sort(),
    ['Handball féminin', 'Handball féminin', 'Handball masculin', 'Handball masculin']);
  for (const [nom, v] of Object.entries(sources.noms_competitions)) assert.match(v[0] || nom, /masculin|féminin/, nom);
});
test('Basket : « Coupe de Guyane » en titre, « de la CTG » dans le détail ; la Coupe féminine n’est plus affichée', () => {
  const N = modele(`Coupe de la CTG masculine,2026-12-19,19:00,USL MONTJOLY,ASC MATOURY 88,68,55,terminé,1/4,basket,
Coupe de la CTG féminine,2027-01-06,19:00,US SINNAMARY,ASL SPORT GUYANAIS,,,à venir,Tour préliminaire,basket,
Coupe féminine,2026-11-11,19:00,ASC TOURS,US SINNAMARY,40,57,terminé,Finale,basket,\n`);
  assert.deepEqual(N.competitions.filter(c => c.sportId === 'basketball').map(c => c.court), ['Coupe de Guyane M', 'Coupe de Guyane F']);
  const page = String(vueSport(N, etat, route('sport/basketball')).contenu);
  assert.match(page, /<h2 class="bande-titre">Coupe de Guyane masculine <span class="bande-saison">Coupe de Guyane de la CTG masculine<\/span>/);
  const fiche = String(vueMatch(N, etat, route(`match/${encodeURIComponent(N.matchs[0].id)}`)).contenu);
  assert.match(fiche, /Coupe de Guyane de la CTG masculine/);
  assert.equal(chercher(N, 'coupe ctg').competitions.length, 2, 'la recherche « ctg » marche toujours');
});

test('Relevé automatique : match reporté puis joué à une autre date, match ajouté', () => {
  const M2 = c => construireModele({ Matchs: `${TETE}Régional 1,2026-11-14,15:45,COSMA,LOYOLA O.C,,,reporté,J5,football,\n` }, { regles, sources, clubs, corrections: c });
  const base = { competition: 'Régional 1', date: '2026-11-14', domicile: 'COSMA', exterieur: 'LOYOLA O.C' };
  assert.equal(M2({ matchs: [{ ...base, statut: 'non joué' }] }).matchs[0].statut, 'reporte', 'un simple statut ne remplace pas « reporté »');
  const avant = M2({}).matchs[0], m = M2({ matchs: [{ ...base, statut: 'terminé', score_dom: 2, score_ext: 1, nouvelle_date: '2027-01-16', nouvelle_heure: '16:00' }] }).matchs[0];
  assert.deepEqual([m.statut, m.scoreDom, m.scoreExt, m.date.toISOString(), m.id], ['termine', 2, 1, '2027-01-16T19:00:00.000Z', avant.id]);
  const crochets = construireModele({ Matchs: `${TETE}Régional 3,2026-12-05,15:45,A,B,,,reporté [dom:REPORTÉ],,football,\n` }, { regles, sources, clubs,
    corrections: { matchs: [{ competition: 'Régional 3', date: '2026-12-05', domicile: 'A', exterieur: 'B', statut: 'à venir', nouvelle_date: '2027-01-09', nouvelle_heure: '15:45' }] } }).matchs[0];
  assert.deepEqual([crochets.statut, crochets.date.toISOString()], ['a_venir', '2027-01-09T18:45:00.000Z'], '« reporté [dom:REPORTÉ] » de la feuille');
  const ajout = { competition: 'Coupe de Guyane', date: '2027-02-06', heure_guyane: '15:45', domicile: 'COSMA', exterieur: 'U.S. MATOURY', statut: 'à venir', sport: 'football' };
  assert.equal(M2({ ajouts: [ajout] }).matchs.length, 2);
  assert.equal(M2({ ajouts: [{ ...ajout, ...base, statut: 'à venir' }] }).matchs.length, 1, 'déjà dans la feuille');
});

test('Coupes terminées (ajouts de corrections.json) : tours, lieux connus, page ouverte sur les résultats', () => {
  const N = construireModele({ Matchs: `${TETE}Régional 1,2026-11-14,15:45,COSMA,LOYOLA O.C,,,à venir,J5,football,\n` },
    { regles, sources, clubs, lieux: lire('lieux'), corrections: lire('corrections') });
  const de = (sport, nom) => N.matchs.filter(m => m.competition.sportId === sport && m.competition.nom === nom);
  for (const [sport, nom, n] of [['football', 'Coupe de France masculine', 8], ['football', 'Coupe de France féminine', 6], ['handball', 'Coupe de la Ligue masculine', 3], ['handball', 'Coupe de la Ligue féminine', 3]]) {
    const ms = de(sport, nom);
    assert.equal(ms.length, n, nom);
    assert.ok(ms.every(m => m.statut === 'termine' && m.journee && m.lieu.id), `${nom} : statut, tour et lieu`);
    assert.match(String(vueSport(N, etat, route(`sport/${sport}`, `c=${ms[0].competition.id}`)).contenu), /aria-current="page">Résultats</, nom);
  }
  const finale = de('football', 'Coupe de France féminine').find(m => m.journee === 'Finale Guyane');
  assert.deepEqual([finale.tabDom, finale.tabExt], [6, 5]);
});

test('Coupe de Guyane de handball : 8 matchs, jour pas encore fixé affiché en toutes lettres, jamais de fausse heure', () => {
  const N = construireModele({ Matchs: `${TETE}Régional 1,2026-11-14,15:45,COSMA,LOYOLA O.C,,,à venir,J5,football,\n` }, { regles, sources, clubs, lieux: lire('lieux'), corrections: lire('corrections') });
  const ms = N.matchs.filter(m => m.competition.sportId === 'handball' && /CTG/.test(m.competition.nom));
  assert.equal(ms.length, 8);
  assert.deepEqual([...new Set(ms.map(m => m.competition.titre))].sort(), ['Coupe de Guyane féminine', 'Coupe de Guyane masculine']);
  const exemple = { id: 'x', competition: 'Coupe de la CTG féminine', date: '', date_texte: '7, 8 ou 9 janvier 2027', date_approx: '2027-01-07', domicile: 'A', exterieur: 'B', statut: 'à venir', sport: 'handball' };
  const P = construireModele({ Matchs: TETE }, { regles, sources, clubs, corrections: { ajouts: [exemple, { ...exemple, id: 'y', date: '2027-01-09', domicile: 'C' }] } });
  assert.ok(!P.alertes.some(a => /illisible/.test(a.message)));
  const page = String(vueSport(P, etat, route('sport/handball', `c=${P.matchs[0].competition.id}`)).contenu);
  assert.match(page, /7, 8 ou 9 janvier 2027[^]*samedi 9 janvier 2027/);
  const fiche = id => String(vueMatch(P, etat, route(`match/${id}`)).contenu);
  assert.match(fiche('x'), /7, 8 ou 9 janvier 2027/);
  assert.doesNotMatch(fiche('y'), /12:00/);
});

test('Régional 1 masculine : phrase discrète en bas du classement, nulle part ailleurs', () => {
  const N = construireModele({ Matchs: `${TETE}Régional 1,2026-11-14,15:45,COSMA,LOYOLA O.C,1,0,terminé,J5,football,\nRégional 2,2026-11-14,15:45,C.S.C. DE CAYENNE,E.J. BALATE,3,0,terminé,,football,\n` }, { regles, sources, clubs });
  const page = nom => String(vueSport(N, etat, route('sport/football', `c=${N.competitions.find(c => c.nom === nom).id}&v=classement`)).contenu);
  assert.match(page('Régional 1'), /<\/table>[^]*<p class="legende">Classement provisoire : [^<]+appel\.<\/p>/);
  assert.doesNotMatch(page('Régional 2'), /Classement provisoire/);
});
