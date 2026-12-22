import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { construireModele } from '../js/donnees.js';
import { lienCarte } from '../js/vues-match.js';

const lire = f => JSON.parse(fs.readFileSync(new URL(`../config/${f}`, import.meta.url), 'utf8'));
const lieux = lire('lieux.json'), regles = lire('regles-classement.json'), sources = lire('sources.json');
const entete = 'competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport,lieu';

test('config/lieux.json : nom et commune partout, noms uniques ; coordonnées en Guyane', () => {
  const noms = Object.values(lieux.lieux).map(l => l.nom);
  assert.equal(new Set(noms).size, noms.length);
  for (const [id, l] of Object.entries(lieux.lieux)) {
    assert.ok(l.nom && l.commune, id);
    if (l.latitude !== undefined) {
      assert.ok(l.latitude > 2 && l.latitude < 6, `${id} latitude`);
      assert.ok(l.longitude > -54.7 && l.longitude < -51.5, `${id} longitude`);
    }
  }
});

test('Lieu d’un match : colonne lieu de la feuille, adresse et carte dans config/lieux.json ; nom inconnu affiché tel quel', () => {
  const M = construireModele({ Matchs: `${entete}\nVolley senior féminin poule A,2026-12-21,19:45,TEAM STE Rose Phoenix,USLM 3,3,0,terminé,J2,volley,hall kevin seraphin\nVolley senior féminin poule A,2027-01-09,15:00,USLM 1,ASLSG 2,,,à venir,J3,volley,Salle inconnue\nVolley senior féminin poule A,2027-01-16,15:00,USLM 3,ASLSG 2,,,à venir,J4,volley,\n` }, { regles, sources, lieux });
  assert.equal(M.matchs[0].lieu.nom, 'Hall Kévin Séraphin');
  assert.match(decodeURIComponent(lienCarte(M.matchs[0].lieu)), /Hall Kévin Séraphin, Cayenne, Guyane/);
  assert.equal(M.matchs[1].lieu.nom, 'Salle inconnue');
  assert.match(decodeURIComponent(lienCarte(M.matchs[1].lieu)), /Salle inconnue, Guyane/);
  assert.equal(M.matchs[2].lieu, null);
});

test('Identifiant lieu_id (onglet Lieux) : il passe avant la colonne lieu', () => {
  const M = construireModele({
    Lieux: 'id_lieu,nom,ville\ns1,Salle test,Kourou\n',
    Matchs: `${entete},id_lieu\nVolley senior féminin poule A,2026-12-21,19:45,TEAM STE Rose Phoenix,USLM 3,3,0,terminé,J2,volley,Hall Kévin Séraphin,s1\n`,
  }, { regles, sources, lieux });
  assert.equal(M.matchs[0].lieu.nom, 'Salle test');
});

test('Ancien nom d’un lieu dans la feuille : le nouveau nom est affiché, avec l’adresse', () => {
  const M = construireModele({ Matchs: `${entete}\nVolley senior féminin poule A,2027-01-16,15:00,USLM 3,ASLSG 2,,,à venir,J4,volley,Gymnase du complexe omnisports\n` }, { regles, sources, lieux });
  const l = M.matchs[0].lieu;
  assert.equal([l.nom, l.adresse, l.commune].join(', '), 'Complexe omnisports de Kourou, Rue Justin Catayée, Kourou');
});
