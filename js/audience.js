// Mesure d'audience sans cookie : une page vue = une petite requête à GoatCounter (js/config.js « mesureAudience »).
// Jamais envoyés : le texte cherché, les équipes suivies, la taille du texte.
// Rien n'est compté si le service n'est pas actif, ailleurs que sur le site public, en test, ou si la personne a refusé.
import { CONFIG } from './config.js';

const CLE = 'yanasports-audience';
export const audienceActive = () => !!(CONFIG.mesureAudience && /^[a-z0-9-]+$/.test(CONFIG.mesureAudience.code || ''));
export function refuse() {
  try { if (localStorage.getItem(CLE) === 'non') return true; } catch { /* mémoire indisponible */ }
  return navigator.globalPrivacyControl === true || navigator.doNotTrack === '1';
}
export function basculerRefus() {
  try { if (localStorage.getItem(CLE) === 'non') localStorage.removeItem(CLE); else localStorage.setItem(CLE, 'non'); } catch { /* rien */ }
}

// Page comptée : le chemin et, pour un sport, la compétition. La recherche est comptée sans ce qui est cherché.
export function cheminCompte(route) {
  const chemin = `/${route.parties.join('/')}`;
  const c = route.parties[0] === 'sport' && route.params.get('c');
  return c ? `${chemin}/${c}` : chemin;
}

export function adresseCompte(code, route, titre, { referent = '', recherche = '', ecran = '' } = {}) {
  const p = new URLSearchParams({ p: cheminCompte(route), t: titre });
  if (referent) p.set('r', referent);
  if (/[?&](utm_\w+|ref)=/.test(recherche)) p.set('q', recherche);
  if (ecran) p.set('s', ecran);
  p.set('rnd', Math.random().toString(36).slice(2, 8));
  return `https://${code}.goatcounter.com/count?${p}`;
}

let premiere = true, derniere = '';
export function compter(route, titre) {
  const m = CONFIG.mesureAudience || {};
  if (!audienceActive() || location.hostname !== m.site || navigator.webdriver || refuse()) return;
  const chemin = cheminCompte(route);
  if (chemin === derniere) return; // autre onglet de la même page, ou lettre tapée dans la recherche
  derniere = chemin;
  const s = window.screen || {};
  new Image().src = adresseCompte(m.code, route, titre, {
    referent: premiere ? document.referrer : '', recherche: premiere ? location.search : '',
    ecran: `${s.width},${s.height},${window.devicePixelRatio || 1}`,
  });
  premiere = false;
}
