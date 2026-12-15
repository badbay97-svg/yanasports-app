// Bandeau « Événement à venir » en haut de l'accueil.
// Données : onglet Evenements de la feuille (sinon config/evenements.json).
// Jours comptés sur le CALENDRIER de Guyane (UTC−3), jamais en divisant des millisecondes :
// « J-1 » veut toujours dire « demain », même à 23 h 59.

import { h, brut } from './html.js';
import { lienSur } from './composants.js';
import { picto } from './pictos.js';
import { cleJour, ecartJours, dateLongue, lireDateGuyane, lireJourCle } from './temps.js';

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

export { lireJourCle };

// L'événement affiché : le premier par date de début parmi ceux « à la une » qui ne sont pas terminés.
// Un événement sans date (seulement « date_texte ») passe après ceux qui ont une date.
export function choisirEvenement(evenements, maintenant) {
  const aujourdhui = cleJour(maintenant);
  const candidats = (evenements || []).filter(e => e.aLaUne && e.titre)
    .filter(e => { const fin = e.fin || e.debut; return !fin || ecartJours(aujourdhui, fin) >= 0; });
  return candidats.map((e, i) => ({ e, i }))
    .sort((a, b) => (a.e.debut ? 0 : 1) - (b.e.debut ? 0 : 1) || (a.e.debut || '').localeCompare(b.e.debut || '') || a.i - b.i)
    .map(x => x.e)[0] || null;
}

// Compte à rebours : « J-12 », « Aujourd'hui » (jour du début), « En cours » (jours suivants), rien après la fin.
export function compteARebours(e, maintenant) {
  if (!e || !e.debut) return null;
  const aujourdhui = cleJour(maintenant);
  const n = ecartJours(aujourdhui, e.debut);
  if (n == null) return null;
  if (n > 0) return { etat: 'avant', jours: n, texte: `J-${n}`, lu: n === 1 ? 'demain' : `dans ${n} jours` };
  if (n === 0) return { etat: 'jour', texte: 'Aujourd’hui', lu: 'aujourd’hui' };
  if (ecartJours(aujourdhui, e.fin || e.debut) >= 0) return { etat: 'en_cours', texte: 'En cours', lu: 'en cours' };
  return { etat: 'passe', texte: '', lu: '' };
}

const jourTexte = cle => dateLongue(lireDateGuyane(`${cle}T12:00`));
// « Mars 2027 » (date_texte), « samedi 13 mars 2027 », « du 13 au 15 mars 2027 »
export function dateEvenement(e) {
  if (e.dateTexte) return e.dateTexte;
  if (!e.debut) return '';
  if (!e.fin || e.fin === e.debut) return jourTexte(e.debut);
  const [a1, m1, j1] = e.debut.split('-').map(Number), [a2, m2, j2] = e.fin.split('-').map(Number);
  if (a1 === a2 && m1 === m2) return `du ${j1} au ${j2} ${MOIS[m2 - 1]} ${a2}`;
  if (a1 === a2) return `du ${j1} ${MOIS[m1 - 1]} au ${j2} ${MOIS[m2 - 1]} ${a2}`;
  return `du ${j1} ${MOIS[m1 - 1]} ${a1} au ${j2} ${MOIS[m2 - 1]} ${a2}`;
}

// Le bandeau. photo = { src, srcset, largeur, hauteur, alt } (étape photos) ou null (motif de la charte).
export function banniereEvenement(e, { maintenant, sportsParId, photo = null } = {}) {
  if (!e) return '';
  const compte = compteARebours(e, maintenant);
  if (compte && compte.etat === 'passe') return '';
  const sport = e.sport && sportsParId && sportsParId.get(e.sport.id) ? sportsParId.get(e.sport.id) : null;
  const nomSport = e.sport ? e.sport.nom : '';
  const lienExt = lienSur(e.lien);
  const cible = lienExt || (sport ? `#/sport/${encodeURIComponent(sport.id)}` : null);
  const enCours = compte && (compte.etat === 'en_cours' || compte.etat === 'jour');
  const quand = [dateEvenement(e), e.lieu].filter(Boolean).join(' · ');
  return h`<section class="banniere${photo ? ' avec-photo' : ' motif-charte'}" aria-labelledby="t-evenement"${e.sport ? brut(` data-sport="${e.sport.id}"`) : ''}>
    ${photo ? h`<img class="banniere-photo" src="${photo.src}" ${photo.srcset ? h`srcset="${photo.srcset}" sizes="100vw"` : ''} width="${photo.largeur}" height="${photo.hauteur}" alt="${photo.alt || ''}" fetchpriority="high" decoding="async" style="object-position:${photo.position || '50% 50%'}">` : ''}
    <div class="banniere-contenu">
      <p class="pilule-evenement">${picto(e.sport ? e.sport.id : 'calendrier', 16)}<span>${enCours ? 'Événement en cours' : 'Événement à venir'}${nomSport ? ` · ${nomSport}` : ''}</span></p>
      <h2 class="banniere-titre" id="t-evenement">${e.titre}</h2>
      ${quand ? h`<p class="banniere-quand">${quand}</p>` : ''}
      <div class="banniere-bas">
        ${compte && compte.texte ? h`<p class="compte"><span aria-hidden="true">${compte.texte}</span><span class="visuellement-cache">${compte.lu}</span></p>` : ''}
        ${cible ? h`<a class="bouton bouton-jaune" href="${cible}"${lienExt ? brut(' target="_blank" rel="noopener noreferrer"') : ''}>Voir le programme${lienExt ? h`<span class="visuellement-cache"> (ouvre un autre site)</span>` : ''}</a>` : ''}
      </div>
      ${e.creditPhoto && photo ? h`<p class="credit">© ${e.creditPhoto}</p>` : ''}
    </div>
  </section>`;
}
