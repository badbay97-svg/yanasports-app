import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { construireModele } from '../js/donnees.js';
import { lienCarte } from '../js/vues-match.js';

const lire = f => JSON.parse(fs.readFileSync(new URL(`../config/${f}`, import.meta.url), 'utf8'));
const lieux = lire('lieux.json'), regles = lire('regles-classement.json'), sources = lire('sources.json');
const entete = 'competition,date,heure_guyane,domicile,exterieur,score_dom,score_ext,statut,tour_journee,sport';

test('config/lieux.json : chaque match renvoie à un lieu connu ; coordonnées en Guyane', () => {
  for (const [m, l] of Object.entries(lieux.matchs)) assert.ok(lieux.lieux[l], `${m} → ${l}`);
  for (const [id, l] of Object.entries(lieux.lieux)) {
    assert.ok(l.nom && l.commune, id);
    if (l.latitude !== undefined) {
      assert.ok(l.latitude > 2 && l.latitude < 6, `${id} latitude`);
      assert.ok(l.longitude > -54.7 && l.longitude < -51.5, `${id} longitude`);
    }
  }
});

test('Lieu d’un match : lu dans config/lieux.json, avec le lien vers la carte', () => {
  const M = construireModele({ Matchs: `${entete}\nVolley senior féminin poule A,2026-12-21,19:45,TEAM STE Rose Phoenix,USLM 3,3,0,terminé,J2,volley\nVolley senior féminin poule A,2027-01-09,15:00,USLM 1,ASLSG 2,,,à venir,J3,volley\n` }, { regles, sources, lieux });
  assert.equal(M.matchs[0].lieu.nom, 'Hall Kévin Séraphin');
  assert.match(decodeURIComponent(lienCarte(M.matchs[0].lieu)), /Hall Kévin Séraphin, Cayenne, Guyane/);
  assert.equal(M.matchs[1].lieu, null);
});

test('Lieu écrit dans la feuille : il passe avant config/lieux.json', () => {
  const M = construireModele({
    Lieux: 'id_lieu,nom,ville\ns1,Salle test,Kourou\n',
    Matchs: `${entete},id_lieu\nVolley senior féminin poule A,2026-12-21,19:45,TEAM STE Rose Phoenix,USLM 3,3,0,terminé,J2,volley,s1\n`,
  }, { regles, sources, lieux });
  assert.equal(M.matchs[0].lieu.nom, 'Salle test');
});
