// Bandeau « Événement à venir » : choix de l'événement, compte à rebours en jours du calendrier de Guyane,
// affichage. Les événements ci-dessous sont fictifs (tests seulement).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { choisirEvenement, compteARebours, dateEvenement, banniereEvenement, lireJourCle } from '../js/evenement.js';
import { construireModele } from '../js/donnees.js';
import { lireDateGuyane } from '../js/temps.js';

const regles = JSON.parse(fs.readFileSync(new URL('../config/regles-classement.json', import.meta.url)));
const sources = JSON.parse(fs.readFileSync(new URL('../config/sources.json', import.meta.url)));
const config = JSON.parse(fs.readFileSync(new URL('../config/evenements.json', import.meta.url)));

const ev = (o = {}) => ({ titre: 'Tournoi test', aLaUne: true, debut: '2027-03-13', fin: '2027-03-15', dateTexte: '', lieu: '', lien: '', sport: null, ...o });
const a = texte => lireDateGuyane(texte); // heure de Guyane
const texteDe = html => String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('J-30 : un mois avant', () => {
  const c = compteARebours(ev(), a('2027-02-11T09:00'));
  assert.deepEqual([c.etat, c.texte, c.lu], ['avant', 'J-30', 'dans 30 jours']);
});

test('J-1 : la veille, même à 23 h 59 (jours du calendrier, pas des tranches de 24 h)', () => {
  for (const h of ['00:01', '12:00', '23:59']) {
    const c = compteARebours(ev(), a(`2027-03-12T${h}`));
    assert.deepEqual([c.etat, c.texte, c.lu], ['avant', 'J-1', 'demain'], h);
  }
});

test('J-0 : « Aujourd’hui » le jour du début, dès minuit en Guyane', () => {
  // 13 mars 00 h 30 en Guyane = 13 mars 03 h 30 UTC
  let c = compteARebours(ev(), a('2027-03-13T00:30'));
  assert.equal(c.etat, 'jour'); assert.equal(c.texte, 'Aujourd’hui');
  // 12 mars 22 h en Guyane = 13 mars 01 h UTC : en Guyane, c'est encore la veille
  c = compteARebours(ev(), a('2027-03-12T22:00'));
  assert.equal(c.texte, 'J-1');
});

test('En cours : entre le lendemain du début et la date de fin', () => {
  for (const j of ['2027-03-14', '2027-03-15']) {
    const c = compteARebours(ev(), a(`${j}T18:00`));
    assert.deepEqual([c.etat, c.texte], ['en_cours', 'En cours'], j);
  }
  const html = String(banniereEvenement(ev(), { maintenant: a('2027-03-14T10:00') }));
  assert.match(html, /Événement en cours/);
});

test('Passé : plus de bandeau le lendemain de la date de fin', () => {
  const maintenant = a('2027-03-16T08:00');
  assert.equal(compteARebours(ev(), maintenant).etat, 'passe');
  assert.equal(choisirEvenement([ev()], maintenant), null);
  assert.equal(String(banniereEvenement(ev(), { maintenant })), '');
  // Sans date de fin, l'événement s'arrête après son jour de début
  assert.equal(choisirEvenement([ev({ fin: null })], a('2027-03-14T08:00')), null);
});

test('date_texte seulement (« Mars 2027 ») : bandeau sans compte à rebours', () => {
  const e = ev({ debut: null, fin: null, dateTexte: 'Mars 2027' });
  const maintenant = a('2026-12-15T10:00');
  assert.equal(choisirEvenement([e], maintenant), e);
  assert.equal(compteARebours(e, maintenant), null);
  const html = String(banniereEvenement(e, { maintenant }));
  assert.match(texteDe(html), /Événement à venir/);
  assert.match(texteDe(html), /Mars 2027/);
  assert.doesNotMatch(html, /class="compte"/);
});

test('Aucun événement : aucun bandeau', () => {
  const maintenant = a('2026-12-15T10:00');
  assert.equal(choisirEvenement([], maintenant), null);
  assert.equal(choisirEvenement(undefined, maintenant), null);
  assert.equal(choisirEvenement([ev({ aLaUne: false })], maintenant), null, 'a_la_une ≠ oui');
  assert.equal(choisirEvenement([ev({ titre: '' })], maintenant), null, 'sans titre');
  assert.equal(String(banniereEvenement(null, { maintenant })), '');
});

test('Deux événements : le premier par date de début ; les dates précises passent avant « date_texte »', () => {
  const maintenant = a('2027-01-10T10:00');
  const tard = ev({ titre: 'Finale', debut: '2027-05-01', fin: '2027-05-01' });
  const tot = ev({ titre: 'Tournoi', debut: '2027-03-13', fin: '2027-03-15' });
  const flou = ev({ titre: 'Gala', debut: null, fin: null, dateTexte: 'Printemps 2027' });
  assert.equal(choisirEvenement([tard, flou, tot], maintenant).titre, 'Tournoi');
  // Une fois le premier terminé, le suivant prend la place
  assert.equal(choisirEvenement([tard, flou, tot], a('2027-03-16T10:00')).titre, 'Finale');
  assert.equal(choisirEvenement([flou], maintenant).titre, 'Gala');
});

test('Texte de la date et du lieu', () => {
  assert.equal(dateEvenement(ev()), 'du 13 au 15 mars 2027');
  assert.equal(dateEvenement(ev({ fin: '2027-03-13' })), 'samedi 13 mars 2027');
  assert.equal(dateEvenement(ev({ fin: '2027-04-02' })), 'du 13 mars au 2 avril 2027');
  assert.equal(dateEvenement(ev({ debut: '2026-12-30', fin: '2027-01-02' })), 'du 30 décembre 2026 au 2 janvier 2027');
  const html = texteDe(banniereEvenement(ev({ lieu: 'Stade test' }), { maintenant: a('2027-03-01T10:00') }));
  assert.match(html, /du 13 au 15 mars 2027 · Stade test/);
  assert.match(html, /J-12/);
});

test('Bouton « Voir le programme » : lien https de la feuille, sinon page du sport, sinon pas de bouton', () => {
  const maintenant = a('2027-03-01T10:00');
  const sportsParId = new Map([['football', { id: 'football', nom: 'Football' }]]);
  const foot = { id: 'football', nom: 'Football' };
  let html = String(banniereEvenement(ev({ lien: 'https://exemple.org/programme', sport: foot }), { maintenant, sportsParId }));
  assert.match(html, /href="https:\/\/exemple\.org\/programme"[^>]*target="_blank"/);
  html = String(banniereEvenement(ev({ sport: foot }), { maintenant, sportsParId }));
  assert.match(html, /href="#\/sport\/football"/);
  assert.match(texteDe(html), /Événement à venir · Football/);
  html = String(banniereEvenement(ev({ lien: 'javascript:alert(1)' }), { maintenant, sportsParId }));
  assert.doesNotMatch(html, /javascript:/);
  assert.doesNotMatch(html, /Voir le programme/);
});

test('Le titre est échappé (pas de HTML venu de la feuille)', () => {
  const html = String(banniereEvenement(ev({ titre: '<img src=x onerror=alert(1)>' }), { maintenant: a('2027-03-01T10:00') }));
  assert.doesNotMatch(html, /<img src=x/);
});

test('Lecture des dates : 2027-03-14 ou 14/03/2027', () => {
  assert.equal(lireJourCle('2027-03-14'), '2027-03-14');
  assert.equal(lireJourCle('4/3/2027'), '2027-03-04');
  assert.equal(lireJourCle('mars 2027'), null);
  assert.equal(lireJourCle('31/04/2027'), null, '31 avril');
  assert.equal(lireJourCle('29/02/2027'), null, '2027 n’est pas bissextile');
  assert.equal(lireJourCle('29/02/2028'), '2028-02-29');
});

test('Onglet Evenements : lu en priorité, dates contrôlées ; sinon config/evenements.json', () => {
  const onglet = 'titre,sport,date_debut,date_fin,date_texte,lieu,lien,photo,credit_photo,a_la_une\n' +
    'Tournoi test,Football,13/03/2027,15/03/2027,,Stade test,,,,oui\n' +
    'Gala test,,32/13/2027,,,,,,,oui\n' +
    'Finale test,,2027-05-02,2027-05-01,,,,,,non\n';
  const M = construireModele({ Matchs: '', Evenements: onglet }, { regles, sources, evenements: config });
  assert.equal(M.evenements.length, 3);
  assert.deepEqual([M.evenements[0].debut, M.evenements[0].fin, M.evenements[0].aLaUne], ['2027-03-13', '2027-03-15', true]);
  assert.equal(M.evenements[0].sport.id, 'football');
  assert.equal(M.evenements[1].debut, null);
  assert.ok(M.alertes.some(x => /Date illisible « 32\/13\/2027 »/.test(x.message)), 'date illisible signalée');
  assert.ok(M.alertes.some(x => /fin est avant la date de début/.test(x.message)), 'fin avant début signalée');
  // Onglet absent : l'événement de secours (config/evenements.json) est utilisé
  const M2 = construireModele({ Matchs: '' }, { regles, sources, evenements: config });
  assert.ok(Array.isArray(config), 'config/evenements.json : tableau d’objets');
  assert.equal(M2.evenements.length, config.length);
  assert.equal(M2.evenements[0].titre, 'Barrages de la Gold Cup');
  // Ancienne forme { evenements: [...] } toujours acceptée
  assert.equal(construireModele({ Matchs: '' }, { regles, sources, evenements: { evenements: config } }).evenements.length, 1);
});

test('Ligne « EXEMPLE » du modèle ignorée (et signalée)', () => {
  const modele = fs.readFileSync(new URL('../modeles/Evenements.csv', import.meta.url), 'utf8');
  assert.equal(modele.split('\n')[0].trim(), 'titre,sport,date_debut,date_fin,date_texte,lieu,lien,photo,credit_photo,a_la_une');
  const M = construireModele({ Matchs: '', Evenements: modele }, { regles, sources, evenements: config });
  assert.equal(M.evenements.length, 1, 'onglet avec la seule ligne d’exemple : événement de secours');
  assert.equal(M.evenements[0].titre, 'Barrages de la Gold Cup');
  assert.ok(M.alertes.some(a => /Ligne d’exemple/.test(a.message)));
});

test('Événement de secours : Barrages de la Gold Cup, Mars 2027, aucune date ni lieu inventés', () => {
  assert.equal(config.length, 1);
  assert.deepEqual([config[0].titre, config[0].sport, config[0].date_texte, config[0].a_la_une], ['Barrages de la Gold Cup', 'Football', 'Mars 2027', 'oui']);
  for (const e of config) {
    assert.equal(e.date_debut || '', '', 'date_debut vide tant que la date officielle n’est pas connue');
    assert.equal(e.date_fin || '', '', 'date_fin vide');
    assert.equal(e.lieu || '', '', 'lieu vide');
    assert.equal(e.lien || '', '', 'lien vide');
  }
});
