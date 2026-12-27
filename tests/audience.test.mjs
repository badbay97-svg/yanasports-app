// Pages de « Plus » et mesure d'audience sans cookie (js/audience.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CONFIG } from '../js/config.js';
import { adresseCompte, audienceActive, cheminCompte } from '../js/audience.js';
import { vuePlus } from '../js/vues-plus.js';

globalThis.location ??= new URL('https://exemple.test/index.html');
globalThis.document ??= { documentElement: { dataset: {} } };
const route = (chemin, qs = '') => ({ parties: chemin.split('/').filter(Boolean), params: new URLSearchParams(qs) });
const page = nom => String(vuePlus({ equipes: new Map(), alertes: [], actus: [] }, { contact: {} }, route(`plus${nom && `/${nom}`}`)).contenu);

test('Page comptée : compétition gardée, texte cherché jamais envoyé', () => {
  assert.equal(cheminCompte(route('')), '/');
  assert.equal(cheminCompte(route('sport/football', 'c=football_regional_1&v=classement')), '/sport/football/football_regional_1');
  assert.equal(cheminCompte(route('recherche', 'q=geldar')), '/recherche');
  const u = new URL(adresseCompte('essai', route('recherche', 'q=geldar'), 'Recherche', { referent: 'https://l.instagram.com/', recherche: '?aujourdhui=1' }));
  assert.equal(u.origin + u.pathname, 'https://essai.goatcounter.com/count');
  assert.ok(!u.href.includes('geldar') && !u.searchParams.has('q'));
  assert.equal(u.searchParams.get('r'), 'https://l.instagram.com/');
  assert.equal(new URL(adresseCompte('essai', route(''), 'Yanasports', { recherche: '?utm_campaign=video' })).searchParams.get('q'), '?utm_campaign=video');
});

test('Confidentialité : la mesure d’audience est écrite si, et seulement si, elle est active', () => {
  const avant = CONFIG.mesureAudience.code;
  CONFIG.mesureAudience.code = '';
  assert.ok(!audienceActive() && !/GoatCounter/.test(page('confidentialite')));
  CONFIG.mesureAudience.code = 'essai';
  assert.match(page('confidentialite'), /GoatCounter/);
  assert.match(page('confidentialite'), /data-action="audience"/);
  CONFIG.mesureAudience.code = avant;
});

test('Plus : rien pour les bénévoles, pages courtes', () => {
  assert.doesNotMatch(page(''), /bénévoles|verification/i);
  assert.doesNotMatch(page('mentions'), /Directeur|Hébergement/);
  assert.match(page('mentions'), /Retrait sur simple demande/);
  for (const p of ['apropos', 'mentions', 'confidentialite']) assert.ok(page(p).replace(/<[^>]*>/g, ' ').split(/\s+/).length < 170, p);
  assert.match(fs.readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), /js\/audience\.js/);
});
