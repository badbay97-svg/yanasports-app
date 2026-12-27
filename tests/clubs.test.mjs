// Noms des équipes (pas de numéro), clubs à plusieurs équipes, page d'un club, équipes et clubs suivis.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
globalThis.location = globalThis.location || { search: '', origin: 'https://exemple.test', pathname: '/' };
const { construireModele, normaliser } = await import('../js/donnees.js');
const { calculerClassement } = await import('../js/classement.js');
const { vueClub, vueEquipe, melanger } = await import('../js/vues-match.js');
const { matchsDesFavoris } = await import('../js/vues.js');
const { suivie, clubSuivi, changerEquipe, changerClub, renommer, cleClub } = await import('../js/favoris.js');
const { forcerMaintenant, lireDateGuyane } = await import('../js/temps.js');

const lire = f => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const regles = JSON.parse(lire('config/regles-classement.json')), clubs = JSON.parse(lire('config/clubs.json'));
const logos = JSON.parse(lire('logos/logos.json'));
const TETE = 'competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport\n';
const MATCHS = `${TETE}Futsal Régional 1,2026-12-02,20:00,BR KOUROU,ZENITH,2,0,terminé,J1,futsal
Futsal Régional 2,2026-12-03,20:00,BR KOUROU 4,MONTJOLY F.C. 2,1,3,terminé,J1,futsal
Futsal Régional 2,2027-01-10,20:00,A.S. ET. MATOURY 2,BR KOUROU 4,,,à venir,J2,futsal
Coupe de Guyane futsal,2026-12-09,20:00,A.S. ET. MATOURY 2,BR KOUROU,4,7,terminé,1/8,futsal
Futsal féminin Régional 1,2026-12-04,20:00,BR KOUROU 3,MONTJOLY F.C. 3,1,3,terminé,J1,futsal
Futsal Régional 1,2027-01-12,20:00,MONTJOLY F.C.,BR KOUROU,,,à venir,J2,futsal
Régional 1,2026-12-05,15:45,A.S. ET. MATOURY,LOYOLA O.C,1,1,terminé,J1,football
Volley senior féminin poule A,2026-12-05,15:00,USLM 1,USLM 3,3,0,terminé,J1,volley
Volley senior féminin poule A,2026-12-06,15:00,TEAM STE Rose Phoenix,USLM 1,3,0,terminé,J2,volley
Volley coupe de la Ligue féminine,2026-12-07,15:00,Ste Rose Phoenix,USLM 2,3,0,terminé,1/4,volley
Pré-Nationale féminine,2026-12-07,15:00,USL MONTJOLY,ASC TOURS,60,50,terminé,J1,basket
`;
const M = construireModele({ Matchs: MATCHS }, { regles, sources: {}, clubs, logos });
const vue = (f, id) => String(f(M, {}, { parties: ['x', id], params: new URLSearchParams() }).contenu);
const maintenant = f => { forcerMaintenant(lireDateGuyane('2026-12-21T12:00')); try { return f(); } finally { forcerMaintenant(null); } };

test('Règle 1 : une seule équipe par sport et par genre, donc pas de numéro, partout pareil', () => {
  const f = M.equipes.get('futsal-f-br-kourou');
  assert.equal(f.nom, 'BR KOUROU'); assert.equal(f.categorie, 'feminin');
  const mat = M.matchs.filter(m => m.domicile.texte === 'A.S. ET. MATOURY' && m.competition.sportId === 'futsal');
  assert.equal(mat.length, 2, 'championnat et coupe');
  assert.equal(mat[0].domicile.equipe, mat[1].domicile.equipe);
  assert.notEqual(mat[0].domicile.equipe, M.equipes.get('football-m-as-et-matoury'), 'un sport = une équipe');
});
test('Règle 2 : la réserve prend « 2 » et reste une équipe distincte au classement', () => {
  const premiere = M.equipes.get('futsal-m-br-kourou'), reserve = M.equipes.get('futsal-m-br-kourou-2');
  assert.equal(reserve.nom, 'BR KOUROU 2'); assert.notEqual(premiere, reserve);
  assert.equal(M.equipes.get('futsal-m-montjoly-fc-2').nom, 'MONTJOLY F.C. 2');
  const points = (nom, eq) => { const c = M.competitions.find(x => x.nom === nom);
    return calculerClassement(M.matchs.filter(m => m.competition === c), c.regle).find(l => l.equipe === eq)?.points; };
  assert.equal(points('Futsal Régional 1', premiere), 4);
  assert.equal(points('Futsal Régional 2', reserve), 1);
  assert.equal(points('Futsal Régional 2', premiere), undefined);
});
test('Règle 3 : volley, les numéros de la ligue restent ; écritures de la coupe et du championnat réunies', () => {
  for (const n of [1, 2, 3]) assert.equal(M.equipes.get(`volleyball-f-uslm-${n}`).nom, `USLM ${n}`);
  assert.equal([...M.equipes.keys()].filter(id => /rose/.test(id)).length, 1);
  assert.ok(!M.alertes.some(a => /numéroté/.test(a.message)));
});
test('Numéro jamais classé : gardé et signalé ; ASC MATOURY 88 et A.S.C. 316 ne sont pas des numéros d’équipe', () => {
  const N = construireModele({ Matchs: `${TETE}Futsal Régional 2,2026-12-02,20:00,LEGACY SC 5,ZENITH,2,0,terminé,J1,futsal\nRégional 1,2026-12-02,20:00,A.S.C. 316,ASC MATOURY 88,2,0,terminé,J1,football\n` }, { regles, sources: {}, clubs });
  assert.ok(N.equipes.has('futsal-m-legacy-sc-5'));
  assert.deepEqual(N.alertes.map(a => a.message.slice(0, 32)), ['Nom numéroté « LEGACY SC 5 » (Fu']);
});
test('Les identifiants de matchs suivent la feuille : les liens déjà partagés ne changent pas', () => {
  const sans = construireModele({ Matchs: MATCHS }, { regles, sources: {} });
  assert.deepEqual(M.matchs.map(m => m.id), sans.matchs.map(m => m.id));
});
test('config/clubs.json : cohérent (cibles, anciens identifiants, identifiants de clubs)', () => {
  const slug = (sport, genre, nom) => `${sport}-${genre === 'feminin' ? 'f' : 'm'}-${normaliser(nom).replace(/ /g, '-')}`;
  for (const [sport, genres] of Object.entries(clubs.noms)) for (const [genre, noms] of Object.entries(genres)) {
    assert.ok(['masculin', 'feminin'].includes(genre));
    const cibles = Object.values(noms).map(normaliser);
    assert.equal(new Set(cibles).size, cibles.length, `${sport} ${genre} : deux écritures vers le même nom`);
    for (const [ecriture, cible] of Object.entries(noms)) {
      if (normaliser(ecriture) === normaliser(cible)) continue;
      assert.equal(clubs.anciens_identifiants[slug(sport, genre, ecriture)], slug(sport, genre, cible), ecriture);
    }
  }
  assert.equal(new Set(clubs.clubs.map(c => c.id)).size, clubs.clubs.length);
  for (const [ancien, nouveau] of Object.entries(clubs.anciens_identifiants)) {
    assert.ok(!(ancien in logos), `${ancien} : encore dans logos.json`);
    assert.ok(nouveau in logos, `${nouveau} : logo perdu`);
    assert.ok(!(nouveau in clubs.anciens_identifiants), 'pas de chaîne');
  }
});
test('Club : une entrée, plusieurs équipes triées par sport puis genre ; colonne club prioritaire ; logo partagé', () => {
  assert.deepEqual(M.clubs.get('br-kourou').equipes.map(e => e.id), ['futsal-m-br-kourou', 'futsal-m-br-kourou-2', 'futsal-f-br-kourou']);
  assert.deepEqual(M.clubs.get('usl-montjoly').equipes.map(e => e.id), ['basketball-f-usl-montjoly', 'volleyball-f-uslm-1', 'volleyball-f-uslm-2', 'volleyball-f-uslm-3']);
  const N = construireModele({ Matchs: TETE, Equipes: 'id_equipe,nom_officiel,sport,categorie,logo_url,club\na,Club A,football,masculin,oui,mon-club\nb,Section B,handball,feminin,,mon-club\nc,Club C,football,masculin,,\n' }, { regles, sources: {}, clubs });
  assert.deepEqual([...N.clubs.keys()], ['mon-club', 'club-c']);
  assert.equal(N.equipes.get('b').logo, 'a.webp'); assert.ok(!N.equipes.get('c').logo);
});
test('Réponses du 22 décembre : COSMA partout, réserves d’AS Mortin et Dialyz Team, ELITE, Geldar au volley', () => {
  const N = construireModele({ Matchs: `${TETE}Régional 1,2026-12-02,20:00,C.O.S.M.A. FOOT,LE GELDAR DE KOUROU,2,0,terminé,J1,football
Prénationale masculine,2026-12-02,20:00,COSMA HAND,ASC LE GELDAR DE KOUROU,2,0,terminé,J1,handball
Prénationale féminine,2026-12-02,20:00,COSMA HAND,ASC LE GELDAR DE KOUROU,2,0,terminé,J1,handball
Pré-Nationale masculine,2026-12-02,20:00,COS MARONI BASKET BALL,ASC TOURS,2,0,terminé,J1,basket
Volley senior masculin poule A,2026-12-02,20:00,COSMA,BLUE ONE,3,0,terminé,J1,volley
Volley senior féminin poule A,2026-12-02,20:00,CSVBM ELITE,BLUE BIRDS,3,0,terminé,J1,volley
Volley coupe de la Ligue féminine,2026-12-02,20:00,ELITE,COSMA,3,0,terminé,1/4,volley
Futsal Régional 2,2026-12-02,20:00,A.S MORTIN 2,DIALYZ TEAM 2,2,0,terminé,J1,futsal
` }, { regles, sources: {}, clubs, logos });
  const cosma = N.clubs.get('cosma').equipes;
  assert.equal(cosma.length, 6); assert.ok(cosma.every(e => e.nom === 'COSMA' && e.logo));
  assert.ok(new Set(cosma.map(e => e.logo)).size > 1, 'chaque section garde son logo');
  assert.equal(N.clubs.get('le-geldar-de-kourou').equipes.length, 5);
  assert.ok(N.equipes.has('volleyball-f-csvbm-elite') && !N.equipes.has('volleyball-f-elite'));
  for (const [id, club] of [['futsal-m-as-mortin-2', 'A.S MORTIN'], ['futsal-m-dialyz-team-2', 'DIALYZ TEAM']]) {
    assert.match(N.equipes.get(id).nom, / 2$/); assert.equal(N.equipes.get(id).club.nom, club); assert.ok(N.equipes.get(id).logo);
  }
  assert.ok(!N.alertes.some(a => /numéroté/.test(a.message)));
});
test('Page d’un club : toutes les équipes mélangées, listes courtes, une ligne par équipe', () => maintenant(() => {
  const html = vue(vueClub, 'br-kourou'), bouts = html.split('<h2 class="sous-titre">');
  const resultats = bouts.find(b => b.startsWith('Derniers résultats'));
  for (const t of ['Futsal Régional 1', 'Futsal Régional 2', 'Coupe de Guyane futsal', 'Futsal féminin Régional 1']) assert.ok(resultats.includes(t), t);
  assert.equal((html.match(/club-equipe"/g) || []).length, 3);
  assert.ok(html.includes('1er sur'));
  assert.doesNotMatch(html, /KOUROU [34]\b/);
  assert.match(vue(vueClub, 'inconnu'), /n’existe pas/);
}));
test('Page d’un club : 5 matchs au plus, avec au moins un match de chaque équipe', () => {
  const [a, b, c] = [{ id: 'a' }, { id: 'b' }, { id: 'c' }], x = { id: 'x' };
  const m = (eq, id) => ({ id, domicile: { equipe: eq }, exterieur: { equipe: x } });
  const liste = [m(a, 1), m(a, 2), m(a, 3), m(a, 4), m(a, 5), m(b, 6), m(a, 7), m(c, 8)];
  assert.deepEqual(melanger(liste, [a, b, c]).map(z => z.id), [1, 2, 3, 6, 8]);
  assert.deepEqual(melanger(liste, [a]).map(z => z.id), [1, 2, 3, 4, 5]);
  assert.equal(melanger([m(a, 1)], [a, b]).length, 1);
});
test('Page d’un club : choix du sport en haut, sport demandé en premier ou seul', () => maintenant(() => {
  const vueP = (id, q) => String(vueClub(M, {}, { parties: ['x', id], params: new URLSearchParams(q) }).contenu);
  const sports = html => [...html.matchAll(/club-equipe" data-sport="(\w+)"/g)].map(x => x[1]);
  assert.match(vueP('as-et-matoury', ''), /aria-label="Choix du sport"/);
  assert.match(vueP('as-et-matoury', ''), /2 équipes · Football et futsal/);
  assert.deepEqual(sports(vueP('as-et-matoury', '')), ['football', 'futsal']);
  assert.deepEqual(sports(vueP('as-et-matoury', 'd=futsal-masculin')), ['futsal', 'football'], 'le sport de la vignette en premier');
  assert.deepEqual(sports(vueP('as-et-matoury', 's=futsal-masculin')), ['futsal'], 'un seul sport');
  assert.doesNotMatch(vueP('as-et-matoury', 's=futsal-masculin'), /LOYOLA/, 'seulement les matchs de ce sport');
  assert.equal(vueP('as-et-matoury', 's=rugby'), vueP('as-et-matoury', ''), 'choix inconnu : tout');
  assert.match(vueP('br-kourou', ''), /3 équipes · Futsal masculin et féminin/);
}));
test('Page d’une équipe : ancien lien toujours valable, lien vers le club s’il a plusieurs équipes', () => maintenant(() => {
  assert.equal(vue(vueEquipe, 'futsal-f-br-kourou-3'), vue(vueEquipe, 'futsal-f-br-kourou'));
  assert.match(vue(vueEquipe, 'futsal-f-br-kourou'), /#\/club\/br-kourou/);
  assert.doesNotMatch(vue(vueEquipe, 'futsal-m-zenith'), /#\/club\//);
}));
test('Suivis : équipe renommée toujours suivie ; suivre un club suit toutes ses équipes', () => maintenant(() => {
  const f = renommer(new Set(['futsal-f-br-kourou-3', 'football-m-as-et-matoury']), clubs.anciens_identifiants);
  assert.deepEqual([...f], ['futsal-f-br-kourou', 'football-m-as-et-matoury']);
  const br = M.clubs.get('br-kourou'), [un, deux, fem] = br.equipes;
  let s = changerClub(new Set([fem.id, 'autre']), br);
  assert.deepEqual([...s], ['autre', cleClub('br-kourou')]);
  assert.ok(br.equipes.every(e => suivie(s, e)) && clubSuivi(s, br));
  assert.equal(matchsDesFavoris(M, s).length, 5, 'dernier et prochain match de chaque équipe');
  s = changerEquipe(s, deux); // une équipe retirée : les autres restent suivies
  assert.ok(!suivie(s, deux) && suivie(s, un) && suivie(s, fem) && !clubSuivi(s, br));
  s = changerEquipe(s, deux);
  assert.ok(clubSuivi(s, br), 'toutes ses équipes suivies = club suivi');
  s = changerClub(s, br);
  assert.deepEqual([...s], ['autre']);
}));
test('Page d’un club : classements de ses championnats après les équipes, ses lignes surlignées', () => maintenant(() => {
  const html = vue(vueClub, 'br-kourou'), i = html.indexOf('Les classements');
  assert.ok(i > html.lastIndexOf('club-equipe"'), 'après la liste des équipes');
  const fin = html.slice(i), titres = [...fin.matchAll(/<caption>([^<]*)/g)].map(x => x[1]);
  assert.ok(titres.length > 1); assert.equal(new Set(titres).size, titres.length, 'un tableau par championnat');
  assert.ok(!titres.some(t => /Coupe/.test(t)), 'pas de coupe');
  assert.ok((fin.match(/du-club/g) || []).length >= titres.length);
  assert.match(vue(vueClub, 'as-et-matoury'), /<caption>Football · /, 'club multisport : le sport devant le championnat');
}));
test('Page d’un club : le logo de l’en-tête suit le sport choisi', () => {
  const N = construireModele({ Matchs: `${TETE}Régional 1,2026-12-05,15:45,COSMA,LOYOLA O.C,1,1,terminé,J1,football
Volley senior féminin poule A,2026-12-05,15:00,COSMA,USLM 3,3,0,terminé,J1,volley
Prénationale masculine,2026-12-05,15:00,COSMA,RHK,30,20,terminé,J1,handball
` }, { regles, sources: {}, clubs, logos });
  const entete = q => (String(vueClub(N, {}, { parties: ['club', 'cosma'], params: new URLSearchParams(q) }).contenu).match(/fe-entete[\s\S]*?logos\/([\w-]+?)(?:-192)?\.webp/) || [])[1];
  assert.equal(entete(''), 'football-m-cosma');
  assert.equal(entete('s=volleyball-feminin'), 'volleyball-f-cosma');
  assert.equal(entete('s=handball-masculin'), 'handball-m-cosma');
});
test('Logos groupés d’un club multisport : fichiers présents, page « Tout » seulement', () => {
  for (const [id, liste] of Object.entries(clubs.logos_groupes)) {
    assert.ok(liste.length >= 2 && liste.length <= 4, id);
    for (const e of liste) assert.ok(fs.existsSync(new URL(`../logos/${e}.webp`, import.meta.url)), e);
  }
  const N = construireModele({ Matchs: `${TETE}Régional 1,2026-12-05,15:45,COSMA,LOYOLA O.C,1,1,terminé,J1,football
Prénationale masculine,2026-12-05,15:00,COSMA,RHK,30,20,terminé,J1,handball
` }, { regles, sources: {}, clubs, logos });
  const page = q => String(vueClub(N, {}, { parties: ['club', 'cosma'], params: new URLSearchParams(q) }).contenu);
  assert.match(page(''), /logos-groupes groupe-2/);
  assert.doesNotMatch(page('s=handball-masculin'), /logos-groupes/);
});
test('Page d’un club : un sport choisi liste aussi l’équipe de l’autre genre, en second', () => {
  const N = construireModele({ Matchs: `${TETE}Régional 1,2026-12-05,15:45,COSMA,LOYOLA O.C,1,1,terminé,J1,football
Volley senior féminin poule A,2026-12-05,15:00,COSMA,USLM 3,3,0,terminé,J1,volley
Volley senior masculin poule A,2026-12-05,17:00,COSMA,USLM 1,3,0,terminé,J1,volley
` }, { regles, sources: {}, clubs, logos });
  const page = q => String(vueClub(N, {}, { parties: ['club', 'cosma'], params: new URLSearchParams(q) }).contenu);
  const lignes = html => [...html.matchAll(/club-equipe"[^>]*href="#\/equipe\/([\w-]+)"/g)].map(x => x[1]);
  assert.deepEqual(lignes(page('s=volleyball-feminin')), ['volleyball-f-cosma', 'volleyball-m-cosma']);
  assert.deepEqual(lignes(page('s=volleyball-masculin')), ['volleyball-m-cosma', 'volleyball-f-cosma']);
  assert.match(page('s=volleyball-masculin'), />Les équipes</);
  assert.deepEqual(lignes(page('s=football-masculin')), ['football-m-cosma']);
  assert.match(page('s=football-masculin'), />L’équipe</);
});
