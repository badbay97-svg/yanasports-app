// Sources discrètes : plus aucune ligne « Source » sur les cartes, l'accueil, Actus, Ailleurs, Sports ni sur
// un écran vide ; une seule ligne courte en bas de chaque page de compétition ; la source reste dans le modèle.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { construireModele } from '../js/donnees.js';
import { forcerMaintenant, lireDateGuyane } from '../js/temps.js';
import { vueAccueil, vueSports, vueSport } from '../js/vues.js';
import { vueActus, vueAilleurs, vueSportif } from '../js/vues-plus.js';
import { vueMatch } from '../js/vues-match.js';
import { carteMatch, carteRencontre, nomCourtSource, texteMaj, FRAICHEUR_JOURS } from '../js/composants.js';
import { FRAICHEUR_JOURS as FRAICHEUR_AUDIT } from '../js/audit.js';

const lire = f => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const regles = JSON.parse(lire('config/regles-classement.json'));
const sources = JSON.parse(lire('config/sources.json'));
// Données de démonstration (dossier donnees/), à la date de la démonstration
const textes = Object.fromEntries(fs.readdirSync(new URL('../donnees/', import.meta.url)).filter(f => f.endsWith('.csv'))
  .map(f => [f.replace('.csv', ''), lire(`donnees/${f}`)]));
forcerMaintenant(lireDateGuyane('2026-12-10T10:00'));
// Les fiches construisent leur lien de partage avec l'adresse de la page
globalThis.location ??= new URL('https://exemple.test/yanasports-app/index.html');
const M = construireModele(textes, { regles, sources });
const etat = { favoris: new Set(), paquet: null };
const route = (chemin, qs = '') => ({ parties: chemin.split('/').filter(Boolean), params: new URLSearchParams(qs) });
const html = v => String(v.contenu);
const MOT_SOURCE = /\bsources?\b/i;
const nbPieds = t => (t.match(/class="pied-source"/g) || []).length;

test('Accueil, Actus, Ailleurs, Sports : le mot « Source » n’apparaît pas', () => {
  for (const [nom, v] of [['accueil', vueAccueil(M, etat)], ['Actus', vueActus(M, etat, route('actus'))],
    ['Ailleurs', vueAilleurs(M, etat, route('ailleurs'))], ['Sports', vueSports(M)]]) {
    assert.doesNotMatch(html(v), MOT_SOURCE, nom);
  }
});

test('Page d’un sport sans liste de matchs (écran vide) : pas de « Source » ni de « Site officiel »', () => {
  const vide = construireModele({ Matchs: '' }, { regles, sources });
  const v = vueSport(vide, etat, route('sport/football'));
  assert.doesNotMatch(html(v), MOT_SOURCE);
  assert.doesNotMatch(html(v), /Site officiel/);
});

test('Écrans vides d’Actus et d’Ailleurs : pas de « Source »', () => {
  const vide = construireModele({ Matchs: '' }, { regles, sources });
  assert.doesNotMatch(html(vueActus(vide, etat, route('actus'))), MOT_SOURCE);
  assert.doesNotMatch(html(vueAilleurs(vide, etat, route('ailleurs'))), MOT_SOURCE);
});

test('Cartes de match et de rencontre : aucune ligne de source', () => {
  for (const m of M.matchs) assert.doesNotMatch(String(carteMatch(m)), MOT_SOURCE, m.id);
  for (const r of M.rencontres) assert.doesNotMatch(String(carteRencontre(r)), MOT_SOURCE);
});

test('Page de compétition : une seule ligne de source, tout en bas, courte, « Yanasports », sans lien vers un autre site', () => {
  for (const v of ['matchs', 'resultats', 'classement']) {
    const t = html(vueSport(M, etat, route('sport/football', `c=foot-r1&v=${v}`)));
    assert.equal(nbPieds(t), 1, v);
    assert.match(t.trim(), /<p class="pied-source">[\s\S]*<\/p>$/, `${v} : la ligne doit être la dernière`);
    assert.match(t, /mis à jour le \d{1,2} [a-zéû]+\.?/, v);
    assert.doesNotMatch(t, /Site officiel|FFF|FFBB|FFHandball|FFvolley/, v);
    assert.doesNotMatch(t, /Calculé à partir de|Source des scores|Source :/, v);
  }
  const matchs = html(vueSport(M, etat, route('sport/football', 'c=foot-r1&v=matchs')));
  assert.match(matchs, /<p class="pied-source"><span>Scores : Yanasports · /);
});

test('Classement calculé : « Classement calculé d’après les scores · mis à jour le … »', () => {
  const comp = M.competitions.find(c => c.type === 'championnat' && !M.officiels.get(c.id) && M.matchs.some(m => m.competition === c));
  assert.ok(comp, 'une compétition sans classement officiel dans la démonstration');
  const t = html(vueSport(M, etat, route(`sport/${comp.sportId}`, `c=${comp.id}&v=classement`)));
  assert.match(t, /<p class="pied-source"><span>Classement calculé d’après les scores · (mis à jour le|date de mise à jour non précisée)/);
});

test('Athlétisme : une seule ligne « Résultats : … » en bas, rien sur les cartes', () => {
  const t = html(vueSport(M, etat, route('sport/athletisme')));
  assert.equal(nbPieds(t), 1);
  assert.match(t, /<p class="pied-source"><span>Résultats : /);
});

test('Fiche de match : la source reste, en dernière ligne des détails', () => {
  const m = M.matchs.find(x => x.statut === 'termine');
  const t = html(vueMatch(M, etat, route(`match/${m.id}`)));
  const dl = t.slice(t.indexOf('<dl class="fm-infos">'), t.indexOf('</dl>'));
  assert.match(dl, /<div class="fiche-source"><dt>Source<\/dt><dd><span>Yanasports · [\s\S]*<\/div>\s*$/);
  assert.doesNotMatch(dl.slice(dl.indexOf("fiche-source")), /FFF|FFBB|href=/);
});

test('Fiche d’un sportif : source en dernière ligne, en petit', () => {
  const s = M.sportifs[0];
  const t = html(vueSportif(M, etat, route(`sportif/${s.id}`)));
  assert.match(t, /class="fiche-source"/);
});

test('Les données ne changent pas : source et date restent dans le modèle', () => {
  assert.ok(M.matchs.every(m => 'source' in m && 'maj' in m));
  assert.ok(M.matchs.some(m => m.source && m.source.nom));
});

test('Noms courts : colonne nom_court, sinon sigle de fédération, sinon nom', () => {
  assert.equal(nomCourtSource({ nom: 'Site des épreuves de la FFF' }), 'FFF');
  assert.equal(nomCourtSource({ nom: 'FFHandball' }), 'FFHandball');
  assert.equal(nomCourtSource({ nom: 'Ligue de football', nomCourt: 'LFG' }), 'LFG');
  assert.equal(nomCourtSource({ nom: 'Association Yanasports' }), 'Association Yanasports');
  const M2 = construireModele({ Matchs: 'competition,date,heure,domicile,exterieur,score_dom,score_ext,statut,journee,sport\nRégional 1,05/12/2026,19:00,A,B,1,0,terminé,J1,football\n' }, { regles, sources });
  assert.equal(nomCourtSource(M2.matchs[0].source), 'FFF');
});

test('Alerte discrète « plus de 3 jours » seulement quand c’est le cas', () => {
  assert.equal(FRAICHEUR_JOURS, FRAICHEUR_AUDIT);
  const maintenant = lireDateGuyane('2026-12-15T10:00');
  assert.equal(texteMaj(lireDateGuyane('2026-12-14T09:00'), maintenant), 'mis à jour le 14 déc.');
  assert.equal(texteMaj(lireDateGuyane('2026-12-12T09:00'), maintenant), 'mis à jour le 12 déc.');
  assert.equal(texteMaj(lireDateGuyane('2026-12-08T09:00'), maintenant), 'mis à jour le 8 déc. · relevé il y a plus de 3 jours');
  assert.equal(texteMaj(null, maintenant), 'date de mise à jour non précisée');
});
