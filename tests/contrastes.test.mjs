// Contrastes de la charte Yanasports (norme WCAG AA).
// Les couleurs sont lues directement dans css/app.css (thème clair et thème sombre) :
// si quelqu'un change une couleur, ce test le signale.
// - Texte : 4,5:1 au moins.
// - Éléments graphiques (bords de cartes, pictogrammes, anneau de focus) : 3:1 au moins.
// Pour chaque nouvelle couleur de texte, ajoutez son couple dans TEXTES ou FIXES.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const lum = hex => {
  const [r, g, b] = hex.replace('#', '').match(/../g).map(x => parseInt(x, 16) / 255)
    .map(c => c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// ---------- Lecture de la feuille de style ----------
const css = readFileSync(new URL('../css/app.css', import.meta.url), 'utf8');
const lireJetons = bloc => {
  const j = {};
  for (const [, nom, valeur] of bloc.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6}|[0-9.]+)\s*;/g)) j[nom] = valeur.toLowerCase();
  return j;
};
const blocClair = css.match(/:root\s*\{([\s\S]*?)\n\}/)?.[1];
const blocSombre = css.match(/@media \(prefers-color-scheme: dark\)\s*\{\s*:root\s*\{([\s\S]*?)\}/)?.[1];
test('La feuille de style déclare un thème clair et un thème sombre', () => {
  assert.ok(blocClair, 'bloc :root introuvable');
  assert.ok(blocSombre, 'bloc :root du thème sombre introuvable');
});
const CLAIR = lireJetons(blocClair || '');
const SOMBRE = { ...CLAIR, ...lireJetons(blocSombre || '') };
const THEMES = { clair: CLAIR, sombre: SOMBRE };
const valeur = (theme, x) => x.startsWith('#') ? x : theme[x];

// ---------- 1. Les couleurs de la charte, et leurs contrastes annoncés ----------
const CHARTE = {
  citron: '#c9e265', vert: '#1d741b', jaune: '#fffc2b', 'jaune-site': '#ffcf5a',
  bleu: '#1a9df1', rouge: '#ff2440', 'vert-nuit': '#0b2e17', 'bleu-texte': '#0b5fa5', 'rouge-texte': '#c4122f',
};
test('Les couleurs de la charte sont celles de css/app.css', () => {
  for (const [nom, hex] of Object.entries(CHARTE)) assert.equal(CLAIR[nom], hex, `--${nom}`);
});

// [couple, texte, fond, contraste annoncé par la charte, autorisé pour du texte ?]
const ANNONCES = [
  ['blanc sur vert', '#ffffff', '#1d741b', 5.9, true],
  ['blanc sur vert nuit', '#ffffff', '#0b2e17', 14.8, true],
  ['vert nuit sur citron', '#0b2e17', '#c9e265', 10.3, true],
  ['jaune sur vert nuit', '#fffc2b', '#0b2e17', 13.6, true],
  ['jaune sur vert', '#fffc2b', '#1d741b', 5.4, true],
  ['bleu texte sur blanc', '#0b5fa5', '#ffffff', 6.6, true],
  ['rouge texte sur blanc', '#c4122f', '#ffffff', 6.0, true],
  ['vert nuit sur bleu', '#0b2e17', '#1a9df1', 5.0, true],
  ['jaune du site sur vert (interdit)', '#ffcf5a', '#1d741b', 4.0, false],
  ['bleu sur blanc (interdit)', '#1a9df1', '#ffffff', 2.9, false],
  ['rouge sur blanc (interdit)', '#ff2440', '#ffffff', 3.8, false],
  ['vert sur citron (interdit)', '#1d741b', '#c9e265', 4.1, false],
];
for (const [nom, texte, fond, annonce, permis] of ANNONCES) {
  test(`Charte : ${nom} = ${String(annonce).replace('.', ',')}:1`, () => {
    const c = contraste(texte, fond);
    assert.ok(Math.abs(c - annonce) < 0.06, `${nom} : ${c.toFixed(2)}:1 au lieu de ${annonce}`);
    if (permis) assert.ok(c >= 4.5, `${nom} : ${c.toFixed(2)}:1`);
    else assert.ok(c < 4.5, `${nom} devrait rester interdit pour du texte`);
  });
}

// ---------- 2. Couples texte / fond utilisés par l'application, dans les deux thèmes ----------
const TEXTES = [
  ['texte sur le fond de page', 'texte', 'fond'],
  ['texte sur une carte', 'texte', 'surface'],
  ['texte sur gris clair (segments, compteurs)', 'texte', 'surface-2'],
  ['texte secondaire sur une carte', 'texte-2', 'surface'],
  ['texte secondaire sur le fond de page', 'texte-2', 'fond'],
  ['texte secondaire sur gris clair', 'texte-2', 'surface-2'],
  ['ligne de source et lien discret (bas des pages de compétition)', 'texte-2', 'fond'],
  ['source en dernière ligne d’une fiche', 'texte-2', 'surface'],
  ['lien sur le fond de page', 'lien', 'fond'],
  ['lien sur une carte', 'lien', 'surface'],
  ['bouton plein', 'bouton-texte', 'bouton-fond'],
  ['titre de l’en-tête', 'entete-texte', 'entete-fond'],
  ['pastille À venir, forme N', 'neutre-texte', 'neutre-fond'],
  ['pastille Terminé, forme V', 'fini-texte', 'fini-fond'],
  ['pastille En cours, forme D', 'direct-texte', 'direct-fond'],
  ['pastille et encart d’alerte', 'alerte-texte', 'alerte-fond'],
  ['équipe inconnue sur une carte', 'alerte-texte', 'surface'],
  ['pastille d’information', 'info-texte', 'info-fond'],
  ['encart conforme', 'ok-texte', 'ok-fond'],
  ['ligne de l’équipe suivie', 'suivie-texte', 'suivie-fond'],
];
// Couples fixes, identiques dans les deux thèmes
const FIXES = [
  ['blanc sur vert nuit (bandeau, bandes de sport, fiche, message passager)', '#ffffff', 'vert-nuit'],
  ['pastille événement et bouton jaune', 'vert-nuit', 'jaune'],
  ['compte à rebours', 'jaune', 'vert-nuit'],
  ['puce active (thème clair)', '#ffffff', 'vert-nuit'],
  ['puce active (thème sombre)', 'vert-nuit', 'citron'],
  ['compteur de la puce active', 'vert-nuit', '#ffffff'],
  ['bandeau hors ligne', '#4d3b00', '#fff7d6'],
];
for (const [nomTheme, theme] of Object.entries(THEMES)) {
  for (const [nom, t, f] of TEXTES) {
    test(`Texte ≥ 4,5 (${nomTheme}) : ${nom}`, () => {
      const a = valeur(theme, t), b = valeur(theme, f);
      assert.ok(a && b, `couleur manquante : --${t} / --${f}`);
      const c = contraste(a, b);
      assert.ok(c >= 4.5, `${nom} : ${a} sur ${b} = ${c.toFixed(2)}:1`);
    });
  }
}
for (const [nom, t, f] of FIXES) {
  test(`Texte ≥ 4,5 : ${nom}`, () => {
    const a = valeur(CLAIR, t), b = valeur(CLAIR, f);
    const c = contraste(a, b);
    assert.ok(c >= 4.5, `${nom} : ${a} sur ${b} = ${c.toFixed(2)}:1`);
  });
}

// Bandes de sport, photo en demi arrière-plan : titre lisible au pire cas (photo toute noire ou toute blanche),
// avec le voile le plus faible, au bord droit du titre (60 % de la largeur, marge comprise)
for (const [nomTheme, theme] of Object.entries(THEMES)) {
  test(`Titre sur la photo en demi arrière-plan ≥ 4,5 au pire cas (${nomTheme})`, () => {
    const largeurPhoto = Number(css.match(/\.demi-photo \{[^}]*width: (\d+)%/)[1]) / 100;
    const [, a1, x1, x2] = css.match(/--fondu-photo: linear-gradient\(90deg, transparent 0, rgba\(0, 0, 0, (\.\d+)\) (\d+)%, #000 (\d+)%\)/).map(Number);
    const voile = Number(css.match(/--demi-voile-min: (\.\d+)/)[1]);
    const [, plein, fin] = css.match(/var\(--surface\) (\d+)%, transparent (\d+)%\)/).map(Number);
    assert.ok(Number(css.match(/\.bande-demi \.bande-titre \{ width: (\d+)%/)[1]) <= 56);
    const x = 60, dansPhoto = (x / 100 - (1 - largeurPhoto)) / largeurPhoto * 100;
    const photo = a1 + (1 - a1) * (dansPhoto - x1) / (x2 - x1);
    const reste = photo * (1 - voile * Math.min(1, (fin - x) / (fin - plein)));
    const fond = theme.surface.replace('#', '').match(/../g).map(v => parseInt(v, 16));
    for (const pire of [0, 255]) {
      const c = contraste(theme.texte, `#${fond.map(v => Math.round(reste * pire + (1 - reste) * v).toString(16).padStart(2, '0')).join('')}`);
      assert.ok(c >= 4.5, `photo ${pire ? 'blanche' : 'noire'} : ${c.toFixed(2)}:1`);
    }
  });
}

// ---------- 3. Éléments graphiques : 3:1 au moins ----------
const SPORTS = ['football', 'futsal', 'handball', 'basketball', 'volleyball', 'athletisme'];
for (const [nomTheme, theme] of Object.entries(THEMES)) {
  test(`Couleur de chaque sport visible sur carte et fond (${nomTheme}, ≥ 3:1)`, () => {
    for (const s of SPORTS) {
      const a = theme[`sport-${s}`];
      assert.ok(a, `--sport-${s} manquant`);
      for (const f of ['surface', 'fond']) {
        const c = contraste(a, theme[f]);
        assert.ok(c >= 3, `${s} sur ${f} : ${c.toFixed(2)}:1`);
      }
    }
  });
  test(`Anneau de focus visible (${nomTheme}, ≥ 3:1)`, () => {
    for (const f of ['fond', 'surface']) assert.ok(contraste(theme.focus, theme[f]) >= 3, `focus sur ${f}`);
    // Dans l'en-tête et les bandes vert nuit, le focus passe en jaune
    assert.ok(contraste(theme.jaune, theme['entete-fond']) >= 3);
    assert.ok(contraste(theme.jaune, theme['vert-nuit']) >= 3);
  });
  test(`Rond des logos de club visible et bordé (${nomTheme}, ≥ 3:1)`, () => {
    // Le rond clair se détache de la carte : par sa couleur (thème sombre) ou par son trait fin (thème clair)
    for (const f of ['surface', 'fond', 'surface-2']) {
      const c = Math.max(contraste(theme['logo-fond'], theme[f]), contraste(theme['logo-bord'], theme[f]));
      assert.ok(c >= 3, `rond du logo sur ${f} : ${c.toFixed(2)}:1`);
    }
    assert.equal(theme['logo-fond'], '#ffffff', 'rond toujours clair, même en thème sombre');
  });
  test(`Pictogramme des états vides (${nomTheme}, ≥ 3:1)`, () => {
    assert.ok(contraste(theme['vide-picto'], theme['vide-rond']) >= 3);
  });
  test(`Repères de zones du classement (${nomTheme}, ≥ 3:1)`, () => {
    for (const z of ['zone-montee', 'zone-barrage', 'zone-descente', 'texte-2']) {
      const c = contraste(theme[z], theme.surface);
      assert.ok(c >= 3, `${z} : ${c.toFixed(2)}:1`);
    }
  });
}
test('Pictogrammes citron sur vert nuit (≥ 3:1)', () => {
  assert.ok(contraste(CLAIR.citron, CLAIR['vert-nuit']) >= 3);
});

// ---------- 4. Voile vert nuit posé sur les photos ----------
// Pire cas : une photo toute blanche. Le texte ne commence que là où le voile atteint --voile-texte.
const melange = (hex, alpha, dessous = '#ffffff') => {
  const a = hex.replace('#', '').match(/../g).map(x => parseInt(x, 16));
  const b = dessous.replace('#', '').match(/../g).map(x => parseInt(x, 16));
  return '#' + a.map((v, i) => Math.round(alpha * v + (1 - alpha) * b[i]).toString(16).padStart(2, '0')).join('');
};
test('Texte lisible sur une photo, même toute blanche ou toute noire', () => {
  const vt = Number(CLAIR['voile-texte']), vb = Number(CLAIR['voile-bas']);
  assert.ok(vt > 0 && vt <= 1 && vb >= vt, 'opacités du voile');
  for (const photo of ['#ffffff', '#000000', '#fffc2b', '#c9e265']) {
    const fond = melange(CLAIR['vert-nuit'], vt, photo);
    for (const [nom, t] of [['titre blanc', '#ffffff'], ['compte à rebours jaune', CLAIR.jaune]]) {
      const c = contraste(t, fond);
      assert.ok(c >= 4.5, `${nom} sur photo ${photo} voilée : ${c.toFixed(2)}:1`);
    }
  }
});

// ---------- 5. Couleurs réservées au décor ----------
test('Bleu, rouge et jaune du site jamais utilisés pour du texte', () => {
  for (const nom of ['bleu', 'rouge', 'jaune-site']) {
    assert.ok(!new RegExp(`(^|[^-])color:\\s*var\\(--${nom}\\)`).test(css), `color: var(--${nom}) interdit`);
  }
  // En fond, bleu et rouge ne servent qu'aux pseudo-éléments décoratifs (::before, ::after)
  for (const [, selecteur, corps] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (/background(-color)?:\s*var\(--(bleu|rouge)\)/.test(corps)) {
      assert.ok(/::(before|after)/.test(selecteur), `fond bleu ou rouge sur « ${selecteur.trim()} »`);
    }
    assert.ok(!(/--jaune-site/.test(corps) && /--vert\)/.test(corps)), `jaune du site et vert ensemble dans « ${selecteur.trim()} »`);
  }
});

// ---------- 6. Pastilles des équipes ----------
import { COULEURS_PASTILLE } from '../js/composants.js';
test('Pastilles d’équipe : initiales blanches lisibles sur chaque couleur', () => {
  for (const c of COULEURS_PASTILLE) assert.ok(contraste('#ffffff', c) >= 4.5, `${c} : ${contraste('#ffffff', c).toFixed(2)}`);
});
