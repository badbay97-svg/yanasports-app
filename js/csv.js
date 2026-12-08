// Lecture d'un fichier CSV (format publié par Google Sheets).
// Gère les guillemets, les virgules et les retours à la ligne dans une cellule.

export function lireCSV(texte) {
  const lignes = [];
  let ligne = [];
  let cellule = '';
  let entreGuillemets = false;
  texte = String(texte || '').replace(/^﻿/, ''); // retire le BOM éventuel

  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (entreGuillemets) {
      if (c === '"') {
        if (texte[i + 1] === '"') { cellule += '"'; i++; }
        else entreGuillemets = false;
      } else cellule += c;
    } else if (c === '"') {
      entreGuillemets = true;
    } else if (c === ',') {
      ligne.push(cellule); cellule = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && texte[i + 1] === '\n') i++;
      ligne.push(cellule); cellule = '';
      lignes.push(ligne); ligne = [];
    } else cellule += c;
  }
  if (cellule !== '' || ligne.length) { ligne.push(cellule); lignes.push(ligne); }
  return lignes;
}

// Transforme le CSV en liste d'objets { colonne: valeur }.
// Les noms de colonnes sont mis en minuscules, sans espaces autour.
// Les lignes entièrement vides sont ignorées.
export function csvEnObjets(texte) {
  const lignes = lireCSV(texte);
  if (!lignes.length) return [];
  const entetes = lignes[0].map(e => e.trim().toLowerCase());
  const resultat = [];
  for (let n = 1; n < lignes.length; n++) {
    const l = lignes[n];
    if (l.every(v => v.trim() === '')) continue;
    const obj = { _ligne: n + 1 }; // numéro de ligne dans la feuille (en-tête = 1)
    entetes.forEach((e, i) => { if (e) obj[e] = (l[i] ?? '').trim(); });
    resultat.push(obj);
  }
  return resultat;
}
