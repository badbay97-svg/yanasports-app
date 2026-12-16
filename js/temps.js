// Dates et heures.
// Dans la feuille, toutes les dates sont en UTC (ex. 2026-12-08T22:00:00Z).
// À l'écran, on affiche l'heure de Guyane : UTC-3, sans heure d'été.

export const DECALAGE_GUYANE_H = -3;

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const JOURS_COURTS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet',
  'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.',
  'août', 'sept.', 'oct.', 'nov.', 'déc.'];

// « Maintenant » peut être forcé pour les tests (adresse ?aujourdhui=2026-12-08T15:00).
let maintenantForce = null;
export function forcerMaintenant(d) { maintenantForce = d; }
export function maintenant() { return maintenantForce ? new Date(maintenantForce) : new Date(); }

// Lit une date UTC écrite dans la feuille. Renvoie null si illisible.
// Accepte « 2026-12-08T22:00:00Z », « 2026-12-08T22:00Z », « 2026-12-08 22:00 » (UTC)
// et « 2026-12-08 » (minuit UTC).
export function lireDateUTC(texte) {
  if (!texte) return null;
  let t = String(texte).trim().replace(' ', 'T');
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) t += 'T00:00:00Z';
  else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(t)) t += 'Z';
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(t)) return null;
  const d = new Date(t);
  return isNaN(d.getTime()) ? null : d;
}

// Lit une date « heure de Guyane » (utilisée pour ?aujourdhui=…).
export function lireDateGuyane(texte) {
  const d = lireDateUTC(String(texte).replace(/Z$/, ''));
  return d ? new Date(d.getTime() - DECALAGE_GUYANE_H * 3600e3) : null;
}

// Décompose une date en heure de Guyane.
export function enGuyane(d) {
  const g = new Date(d.getTime() + DECALAGE_GUYANE_H * 3600e3);
  return {
    annee: g.getUTCFullYear(), mois: g.getUTCMonth(), jour: g.getUTCDate(),
    heure: g.getUTCHours(), minute: g.getUTCMinutes(), jourSemaine: g.getUTCDay(),
  };
}

const deux = n => String(n).padStart(2, '0');

// Clé du jour en Guyane, ex. « 2026-12-08 ».
export function cleJour(d) {
  const g = enGuyane(d);
  return `${g.annee}-${deux(g.mois + 1)}-${deux(g.jour)}`;
}

// Décale une clé de jour de n jours.
export function decalerJour(cle, n) {
  const d = new Date(cle + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

export function heure(d) { const g = enGuyane(d); return `${deux(g.heure)}:${deux(g.minute)}`; }
export function dateCourte(d) { const g = enGuyane(d); return `${JOURS_COURTS[g.jourSemaine]} ${g.jour} ${MOIS_COURTS[g.mois]}`; }
// « 15 déc. » (pied de page des compétitions)
export function jourEtMois(d) { const g = enGuyane(d); return `${g.jour} ${MOIS_COURTS[g.mois]}`; }
export function dateLongue(d) { const g = enGuyane(d); return `${JOURS[g.jourSemaine]} ${g.jour} ${MOIS[g.mois]} ${g.annee}`; }
export function dateEtHeure(d) { return `${dateCourte(d)} à ${heure(d)}`; }

// « aujourd'hui à 21:10 », « hier à 18:00 », sinon « lun. 7 déc. à 18:00 ».
export function quandRelatif(d) {
  const jourD = cleJour(d), aujourdhui = cleJour(maintenant());
  if (jourD === aujourdhui) return `aujourd’hui à ${heure(d)}`;
  if (jourD === decalerJour(aujourdhui, -1)) return `hier à ${heure(d)}`;
  return dateEtHeure(d);
}

// Heure locale d'un autre fuseau (ex. « Europe/Paris »), pour plus tard si besoin.
export function heureDansFuseau(d, fuseau) {
  try {
    return new Intl.DateTimeFormat('fr-FR', { timeZone: fuseau, hour: '2-digit', minute: '2-digit' }).format(d);
  } catch { return null; }
}

// Week-end en cours ou à venir (vendredi → dimanche, en Guyane) : { debut, fin } en clés de jour.
export function bornesWeekEnd(d = maintenant()) {
  const js = enGuyane(d).jourSemaine; // 0 = dimanche
  const versVendredi = js === 0 ? -2 : js === 6 ? -1 : 5 - js;
  const debut = decalerJour(cleJour(d), versVendredi);
  return { debut, fin: decalerJour(debut, 2) };
}

// Numéro du jour (jours depuis le 1er janvier 1970) d'une clé « AAAA-MM-JJ », calculé sur le calendrier :
// pas de division de millisecondes, donc pas d'erreur d'une heure ou d'un jour.
export function numeroJour(cle) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(cle || ''));
  if (!m) return null;
  let a = +m[1]; const mo = +m[2], j = +m[3];
  a -= mo <= 2 ? 1 : 0;
  const ere = Math.floor(a / 400);
  const aEre = a - ere * 400;
  const jAn = Math.floor((153 * (mo + (mo > 2 ? -3 : 9)) + 2) / 5) + j - 1;
  const jEre = aEre * 365 + Math.floor(aEre / 4) - Math.floor(aEre / 100) + jAn;
  return ere * 146097 + jEre - 719468;
}
// Vrai si « AAAA-MM-JJ » existe dans le calendrier (pas de 31 avril, de 29 février hors année bissextile…)
export function jourExiste(cle) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(cle || ''));
  if (!m) return false;
  const a = +m[1], mo = +m[2], j = +m[3];
  if (mo < 1 || mo > 12 || j < 1) return false;
  const bissextile = (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;
  return j <= [31, bissextile ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1];
}
// « 2027-03-14 » ou « 14/03/2027 » → « 2027-03-14 » ; date absente ou impossible (32/13/2027) → null
export function lireJourCle(texte) {
  const t = String(texte || '').trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  let cle = m ? t : null;
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t);
  if (m) cle = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return cle && jourExiste(cle) ? cle : null;
}
// Nombre de jours du calendrier entre deux clés de jour (positif si « b » est après « a »).
export function ecartJours(a, b) {
  const na = numeroJour(a), nb = numeroJour(b);
  return na == null || nb == null ? null : nb - na;
}
