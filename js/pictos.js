// Pictogrammes dessinés pour Yanasports (SVG en ligne, même trait partout : 1,8 px, bouts arrondis).
// Ils sont décoratifs (aria-hidden) : le nom du sport est toujours écrit à côté.
// Couleur : celle du texte autour (currentColor) ; l'accent du sport vient de la feuille de style.

import { h, brut } from './html.js';
import { photoEmplacement, imgPhoto } from './photos.js';

const TRACES = {
  football: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 7.6l4.2 3-1.6 4.9H9.4l-1.6-4.9zM12 7.6V3.2M16.2 10.6l4.2-1.4M14.6 15.5l2.6 3.6M9.4 15.5l-2.6 3.6M7.8 10.6 3.6 9.2',
  futsal: 'M2.8 10.2 12 3.8l9.2 6.4M12 9a6 6 0 1 0 0 12a6 6 0 1 0 0-12zM12 12.1l2.4 1.8-.9 2.8h-3l-.9-2.8z',
  handball: 'M15 8.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11zM10.1 12.2c3 1.4 6.8 1.4 9.6 0M15 8.6c-1.8 2.8-1.8 8 0 10.8M2.8 10h4.4M2 14h4.6M2.8 18h4.4',
  basketball: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM3 12h18M12 3v18M5.7 5.6c3.3 3.6 3.3 9.2 0 12.8M18.3 5.6c-3.3 3.6-3.3 9.2 0 12.8',
  volleyball: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 12c-.3-3.6 1.2-6.7 4.3-8M12 12c-3 2-6.4 2.3-9.3 1M12 12c3.2 1.5 5.2 4.4 5.2 7.6M7.4 4.3c2.4 1.2 4 3.8 4.6 7.7',
  athletisme: 'M7.5 5h9a7 7 0 0 1 0 14h-9a7 7 0 0 1 0-14zM8 9h8a3 3 0 0 1 0 6H8a3 3 0 0 1 0-6zM12 5v4M12 15v4',
  jiu_jitsu: 'M3 7.5h18v4H3zM10 7.5h4v4h-4zM10.5 11.5 7 20M13.5 11.5 17 20M12 11.5v3',
  boxe: 'M7 15.5V9.5a5 5 0 0 1 5-5h2.5a4.5 4.5 0 0 1 4.5 4.5v2.5a4 4 0 0 1-2 3.5v.5zM7 15.5h10v4H7zM7 11.5H5.8A1.8 1.8 0 0 0 5.8 15H7M10.5 9.5h4.5',
  escrime: 'M4 4l12.5 12.5M20 4 7.5 16.5M13.5 18.5l5-5M10.5 18.5l-5-5M16.5 16.5 20 20M7.5 16.5 4 20',
  // Pictogrammes des états vides et des pages
  calendrier: 'M4.5 5.5h15v14h-15zM4.5 10h15M8.5 3.5v4M15.5 3.5v4M8.5 14h2M13.5 14h2',
  classement: 'M4 20h16M6 20v-6h4v6M10 20V8h4v12M14 20v-9h4v9',
  journal: 'M4.5 5h12v14h-12zM16.5 9h3v8.5a1.5 1.5 0 0 1-3 0M7.5 8.5h6M7.5 12h6M7.5 15.5h4',
  monde: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18',
  sifflet: 'M3.5 11.5a5 5 0 1 0 10 0l7-2V6.5h-11a6 6 0 0 0-6 5zM8.5 11.5h.01',
  lieu: 'M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 7.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z',
};
export const SPORTS_DESSINES = ['football', 'futsal', 'handball', 'basketball', 'volleyball', 'athletisme'];

// <svg> d'un pictogramme ; un sport inconnu prend le sifflet.
export function picto(nom, taille = 24, classe = 'picto') {
  const d = TRACES[nom] || TRACES.sifflet;
  return brut(`<svg class="${classe}" aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="${taille}" height="${taille}"><path d="${d}"/></svg>`);
}

// État vide illustré : un pictogramme dans un rond citron, une phrase courte, un lien éventuel.
// photo : par défaut, photo du sport (s'il est donné ; config/photos-choix.json « vides ») à la place du dessin ;
// 'tous' = pages sans sport (Actus, Ailleurs) : seulement la photo réglée dans « pages » (vide-journal, vide-monde) ;
// false = jamais (accueil, pages d'erreur).
export function etatVide(texte, { dessin = 'calendrier', lien = null, sport = null, photo = true } = {}) {
  const decor = photo === 'tous' ? photoEmplacement('pages', [`vide-${dessin}`], '16x9', {}, { auto: false })
    : (photo && sport ? photoEmplacement('vides', [sport], '16x9', { sport }, { emplacement: `vide-${sport}`, chaqueJour: true }) : null);
  return h`<div class="etat-vide${decor ? ' avec-photo' : ''}"${sport ? brut(` data-sport="${sport}"`) : ''}>
    ${decor ? imgPhoto(decor, { classe: 'etat-vide-photo', sizes: '(min-width: 720px) 680px, 92vw', decorative: true }) : h`<span class="etat-vide-rond">${picto(dessin, 32)}</span>`}
    <p>${texte}</p>
    ${lien || ''}
  </div>`;
}
