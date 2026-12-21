import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pointsDuMatch } from '../js/classement.js';

const regles = JSON.parse(fs.readFileSync(new URL('../config/regles-classement.json', import.meta.url), 'utf8'));
const fem = regles.competitions['Volley senior féminin poule A'];
const fem2 = regles.competitions['Volley senior féminin poule B'];
const hom = regles.sports.volleyball;
const m = (a, b) => ({ scoreDom: a, scoreExt: b });

test('Volley féminin : toute victoire 3 points, toute défaite 1 point (3-2 compris)', () => {
  for (const f of [fem, fem2]) {
    const r = { bareme: f.bareme, victoire: f.victoire, nul: f.nul, defaite: f.defaite, forfait: f.forfait_points };
    assert.deepEqual(pointsDuMatch(m(3, 0), r).slice(0, 2), [3, 1]);
    assert.deepEqual(pointsDuMatch(m(2, 3), r).slice(0, 2), [1, 3]);
    assert.ok(f.note.includes('3-2'));
  }
});

test('Volley masculin : barème FFvolley (3-2 : 2 et 1)', () => {
  const r = { bareme: 'volley', victoire: hom.victoire, nul: 0, defaite: hom.defaite, forfait: hom.forfait_points, victoireCourte: hom.victoire_courte, defaiteCourte: hom.defaite_courte };
  assert.deepEqual(pointsDuMatch(m(3, 1), r).slice(0, 2), [3, 0]);
  assert.deepEqual(pointsDuMatch(m(3, 2), r).slice(0, 2), [2, 1]);
});
