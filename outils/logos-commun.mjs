// Fonctions communes des outils de logos (preparer-logos.mjs, collecter-logos.mjs), sans dépendance :
// noms de fichiers, rapprochement des noms, vrai type d'un fichier, nettoyage des SVG, fichiers CSV.
// Testées par tests/logos.test.mjs. Rien ici n'est utilisé par l'application elle-même.

// ── CSV (virgule, guillemets doublés) ──
const champ = v => (/[",\n\r]/.test(String(v ?? '')) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ''));
export function ecrireCsv(colonnes, lignes) {
  return [colonnes.join(','), ...lignes.map(l => colonnes.map(c => champ(l[c])).join(','))].join('\n') + '\n';
}
export function lireCsv(texte) {
  const lignes = [];
  let ligne = [], val = '', guill = false;
  const t = String(texte || '').replace(/^﻿/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (guill) {
      if (c === '"' && t[i + 1] === '"') { val += '"'; i++; } else if (c === '"') guill = false; else val += c;
    } else if (c === '"') guill = true;
    else if (c === ',') { ligne.push(val); val = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      ligne.push(val); val = '';
      if (ligne.some(x => x !== '')) lignes.push(ligne);
      ligne = [];
    } else val += c;
  }
  if (val !== '' || ligne.length) { ligne.push(val); if (ligne.some(x => x !== '')) lignes.push(ligne); }
  if (!lignes.length) return [];
  const entetes = lignes[0].map(x => x.trim());
  return lignes.slice(1).map(l => Object.fromEntries(entetes.map((e, i) => [e, (l[i] ?? '').trim()])));
}

// ── Noms ──
const sansAccents = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
// « ASC Le Géldar de Kourou » → « asc-le-geldar-de-kourou »
export const slug = t => sansAccents(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// Mots qui ne disent rien du club (« logo », « blason », sigles de forme juridique, petits mots)
export const MOTS_PARASITES = new Set(['logo', 'logos', 'blason', 'embleme', 'ecusson', 'officiel', 'fc', 'as', 'asc', 'a', 's', 'c',
  'f', 'us', 'sc', 'cs', 'club', 'de', 'du', 'des', 'la', 'le', 'les', 'l', 'd', 'et', 'png', 'jpg', 'jpeg', 'webp', 'svg', 'hd', 'final', 'v2']);
// Mots de sport : servent à choisir entre deux sections d'un même club, pas à reconnaître le club
export const MOTS_SPORT = {
  football: ['football', 'foot', 'fff'], futsal: ['futsal'], basketball: ['basketball', 'basket', 'bb', 'ffbb'],
  handball: ['handball', 'hand', 'hb', 'hbc'], volleyball: ['volleyball', 'volley', 'vb', 'vbc'],
};
const TOUS_MOTS_SPORT = new Set(Object.values(MOTS_SPORT).flat());

// Nom de club ou de fichier → liste de mots significatifs.
// Les sigles à points (« A.S.C. ») sont recollés avant d'être écartés ; « 88 » ou « 2 » sont gardés (Matoury 88, Matoury 2).
export function motsNom(texte) {
  const t = sansAccents(texte).toLowerCase()
    .replace(/\.(png|jpe?g|webp|svg|gif)$/i, '')
    .replace(/\b([a-z])\.(?=[a-z]\b\.?)/g, '$1') // a.s.c. → asc
    .replace(/[._\-'’()]+/g, ' ')
    .replace(/[^a-z0-9 ]+/g, ' ');
  return t.split(/\s+/).filter(Boolean).filter(m => !MOTS_PARASITES.has(m));
}
export const cleNom = texte => motsNom(texte).filter(m => !TOUS_MOTS_SPORT.has(m)).join(' ');
export const sportsCites = texte => Object.entries(MOTS_SPORT).filter(([, ms]) => motsNom(texte).some(m => ms.includes(m))).map(([s]) => s);

// Ressemblance de deux listes de mots : part des mots communs (0 à 1)
function ressemblance(a, b) {
  if (!a.length || !b.length) return 0;
  const A = new Set(a), B = new Set(b);
  const communs = [...A].filter(m => B.has(m)).length;
  return communs / Math.max(A.size, B.size);
}

// Rapprochement d'un fichier déposé en vrac avec les équipes attendues.
// equipes : [{ id, nom, nomCourt, sport, alias: [] }]
// Résultat : { etat: 'certain' | 'douteux' | 'ambigu' | 'aucun', equipes: [ids], candidats: [{ id, score }] }
// - certain : le nom du fichier est exactement l'identifiant, ou le nom (court, complet, alias) d'un seul club
//   dans un seul sport (les équipes masculine et féminine de ce club reçoivent le même logo) ;
// - ambigu : plusieurs clubs ou plusieurs sports portent exactement ce nom (le mot de sport du fichier peut trancher) ;
// - douteux : ressemblance partielle seulement (jamais appliqué, à vérifier par l'association).
export const SEUIL_DOUTEUX = 0.5;
export function rapprocher(fichier, equipes) {
  const base = String(fichier || '').split('/').pop().replace(/\.(png|jpe?g|webp|svg|gif)$/i, '');
  const parId = equipes.find(e => e.id === slug(base));
  if (parId) return { etat: 'certain', equipes: [parId.id], candidats: [{ id: parId.id, score: 1 }] };
  const cle = cleNom(base);
  const sports = sportsCites(base);
  if (!cle) return { etat: 'aucun', equipes: [], candidats: [] };
  const mots = cle.split(' ');
  const candidats = [];
  for (const e of equipes) {
    const noms = [e.nom, e.nomCourt, ...(e.alias || [])].filter(Boolean);
    let score = 0, exact = false;
    for (const n of noms) {
      const c = cleNom(n);
      if (!c) continue;
      if (c === cle) exact = true;
      score = Math.max(score, ressemblance(mots, c.split(' ')));
    }
    if (exact) score = 1;
    if (score >= SEUIL_DOUTEUX) candidats.push({ id: e.id, sport: e.sport, cle: cleNom(e.nom), score: Math.round(score * 100) / 100, exact });
  }
  candidats.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  let exacts = candidats.filter(c => c.exact);
  if (sports.length) {
    const memeSport = exacts.filter(c => sports.includes(c.sport));
    if (memeSport.length) exacts = memeSport;
  }
  const resume = candidats.map(({ id, score }) => ({ id, score }));
  if (exacts.length) {
    const clubs = new Set(exacts.map(c => `${c.sport}|${c.cle}`));
    if (clubs.size === 1) return { etat: 'certain', equipes: exacts.map(c => c.id), candidats: resume };
    return { etat: 'ambigu', equipes: [], candidats: resume };
  }
  if (candidats.length) return { etat: 'douteux', equipes: [], candidats: resume };
  return { etat: 'aucun', equipes: [], candidats: [] };
}

// ── Vrai type d'un fichier, d'après ses premiers octets (jamais d'après l'extension) ──
export function typeReel(buf) {
  const b = Buffer.from(buf || []);
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.length >= 12 && b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  const debut = b.subarray(0, 1024).toString('utf8').replace(/^﻿/, '').trimStart();
  if (/^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(debut)) return 'svg';
  return null;
}
export const POIDS_MAX_ORIGINAL = 2 * 1024 * 1024; // 2 Mo
export const LARGEUR_MIN = 128;

// ── Nettoyage d'un SVG : renvoie le SVG sans danger, ou null s'il est refusé ──
// Refusé : script, gestionnaire d'événement (onload…), javascript:, foreignObject, entités (DOCTYPE),
// image ou lien externe, feuille de style qui charge un fichier, animation qui change un lien.
// Retiré : commentaires, métadonnées, instructions <?…?>.
export function nettoyerSvg(texte) {
  let s = String(texte || '').replace(/^﻿/, '');
  if (!/<svg[\s>]/i.test(s)) return null;
  if (/<!DOCTYPE|<!ENTITY/i.test(s)) return null;
  if (/<script|<foreignObject|<iframe|<embed|<object|<handler|<listener/i.test(s)) return null;
  if (/\son[a-z]+\s*=/i.test(s)) return null;
  if (/javascript:|vbscript:|data:text\/html/i.test(s)) return null;
  if (/@import|url\(\s*['"]?\s*(https?:|\/\/)/i.test(s)) return null;
  if (/<(set|animate)\b[^>]*attributeName\s*=\s*["']?(xlink:)?href/i.test(s)) return null;
  // Liens et images : seulement internes (#id) ou images intégrées (data:image/png|jpeg|webp)
  for (const [, valeur] of s.matchAll(/(?:xlink:)?href\s*=\s*["']([^"']*)["']/gi)) {
    if (!(valeur.startsWith('#') || /^data:image\/(png|jpe?g|webp);base64,/i.test(valeur))) return null;
  }
  if (/<a[\s>]/i.test(s)) return null;
  s = s.replace(/<\?(?!xml)[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<metadata[\s\S]*?<\/metadata>/gi, '');
  return s.trim() + '\n';
}

// ── Refus (planche de contrôle) ──
// refus.csv : equipe,refus  (equipe = identifiant ; refus = « refus », « oui » ou « x »)
export function lireRefus(texte) {
  return new Set(lireCsv(texte).filter(l => /^(refus|oui|x|1)$/i.test(l.refus || '')).map(l => l.equipe).filter(Boolean));
}

// Initiales d'une équipe (même règle que la pastille de l'application, js/composants.js)
export function initiales(nom) {
  const mots = sansAccents(nom).toUpperCase()
    .replace(/\b(FC|F\.C\.|AS|A\.S\.|ASC|A\.S\.C\.|US|U\.S\.|SC|CS|AC|ES|JS|CLUB|DE|DU|DES|LA|LE|LES)\b/g, ' ')
    .replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  if (!mots.length) return String(nom || '?').trim().slice(0, 2).toUpperCase() || '?';
  if (mots.length === 1) return mots[0].slice(0, 2);
  return mots[0][0] + mots[1][0];
}

// Équipes de démonstration (dossier donnees/) : jamais dans la liste des logos attendus
export const estEquipeDemo = e => /\(exemple\)|^Équipe [A-Z]$|^Éq\. [A-Z]$/i.test(e.nom || '') || /^(fb|bb|hb|vb|fs)-[a-z]$/.test(e.id || '');

// ── Attribution des fichiers de logos/originaux/ aux équipes ──
// fichiers : noms de fichiers ; equipes : [{ id, nom, nomCourt, sport, alias }] ;
// correspondances : [{ fichier, equipe }] (logos/correspondances.csv, rempli par l'association : equipe = identifiant ou nom exact).
// Ordre de priorité pour une équipe : fichier nommé exactement par son identifiant (déposé ou collecté),
// puis correspondance écrite par l'association, puis rapprochement certain. Deux fichiers « certains » pour
// la même équipe, sans fichier à son identifiant : aucun n'est pris, les deux vont à vérifier.
// Résultat : { parEquipe: Map(id → { fichier, comment }), aVerifier: [{ fichier, etat, equipes_candidates, score }] }
export function attribuerFichiers(fichiers, equipes, correspondances = []) {
  const ids = new Set(equipes.map(e => e.id));
  const parNom = new Map();
  for (const e of equipes) for (const n of [e.nom, e.nomCourt, ...(e.alias || [])].filter(Boolean)) {
    const k = String(n).trim().toLowerCase();
    if (!parNom.has(k)) parNom.set(k, new Set());
    parNom.get(k).add(e.id);
  }
  const parEquipe = new Map();
  const aVerifier = [];
  const certains = new Map(); // id → [fichiers]
  const base = f => f.replace(/\.[^.]+$/, '');
  const corr = new Map(correspondances.filter(c => c.fichier && c.equipe).map(c => [c.fichier.trim(), c.equipe.trim()]));
  for (const f of [...fichiers].sort()) {
    if (ids.has(base(f))) { parEquipe.set(base(f), { fichier: f, comment: 'nom = identifiant' }); continue; }
  }
  for (const f of [...fichiers].sort()) {
    if (ids.has(base(f))) continue;
    if (corr.has(f)) {
      const v = corr.get(f);
      const cibles = ids.has(v) ? [v] : [...(parNom.get(v.toLowerCase()) || [])];
      if (!cibles.length) { aVerifier.push({ fichier: f, etat: 'correspondance inconnue', equipes_candidates: v, score: '' }); continue; }
      for (const id of cibles) if (!parEquipe.has(id)) parEquipe.set(id, { fichier: f, comment: 'correspondances.csv' });
      continue;
    }
    const r = rapprocher(f, equipes);
    if (r.etat === 'certain') { for (const id of r.equipes) (certains.get(id) || certains.set(id, []).get(id)).push(f); continue; }
    if (r.etat === 'douteux' || r.etat === 'ambigu') {
      aVerifier.push({ fichier: f, etat: r.etat, equipes_candidates: r.candidats.slice(0, 5).map(c => c.id).join(' ; '), score: r.candidats.slice(0, 5).map(c => c.score).join(' ; ') });
    } else aVerifier.push({ fichier: f, etat: 'aucune équipe', equipes_candidates: '', score: '' });
  }
  const signales = new Set();
  for (const [id, fs] of certains) {
    if (parEquipe.has(id)) continue;
    if (fs.length === 1) { parEquipe.set(id, { fichier: fs[0], comment: 'rapprochement certain' }); continue; }
    for (const f of fs) if (!signales.has(f)) { signales.add(f); aVerifier.push({ fichier: f, etat: 'plusieurs fichiers pour la même équipe', equipes_candidates: id, score: '1' }); }
  }
  return { parEquipe, aVerifier };
}

// ── Colonne du logo dans un CSV de l'onglet Equipes ──
// Remplit la colonne `logo_url` (nom utilisé par la feuille) ou `logo` ; l'ajoute (`logo`) si aucune n'existe.
// logos : Map(id → nom de fichier, ou '' pour vider). Les autres colonnes et lignes ne changent pas.
export function majColonneLogo(texte, logos) {
  const lignes = lireCsv(texte);
  const entetes = String(texte || '').replace(/^﻿/, '').split(/\r?\n/)[0].split(',').map(x => x.trim().replace(/^"|"$/g, ''));
  let col = ['logo_url', 'logo'].find(c => entetes.includes(c));
  if (!col) { col = 'logo'; entetes.push(col); }
  const idCol = entetes.includes('id_equipe') ? 'id_equipe' : 'id';
  let changes = 0;
  for (const l of lignes) {
    if (!logos.has(l[idCol])) { l[col] ??= ''; continue; }
    const v = logos.get(l[idCol]);
    if ((l[col] || '') !== v) changes++;
    l[col] = v;
  }
  return { texte: ecrireCsv(entetes, lignes), colonne: col, changes };
}

// ── Planche de contrôle logos/apercu.html (page autonome, ouverte sur l'ordinateur) ──
// lignes : [{ id, nom, sport, fichier ('' sans logo), couleur, initiales, source ('' = déposé), page, refuse }]
const esc = t => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export function pageApercu(lignes, { date = '' } = {}) {
  const avec = lignes.filter(l => l.fichier).length;
  const web = lignes.filter(l => l.fichier && l.source).length;
  const refusAnciens = lignes.filter(l => l.refuse).map(l => l.id);
  const carte = l => {
    const pastille = l.fichier
      ? `<span class="pastille logo"><img src="${esc(l.fichier)}" alt="${esc(l.nom)}" width="88" height="88" onerror="this.parentNode.classList.add('casse');this.remove()"></span>`
      : `<span class="pastille" style="background:${esc(l.couleur)}" aria-hidden="true">${esc(l.initiales)}</span>`;
    const source = l.fichier
      ? (l.source ? `<span class="badge">web</span> ${l.page ? `<a href="${esc(l.page)}" rel="noopener noreferrer" target="_blank">${esc(l.source.replace(/^web : /, ''))}</a>` : esc(l.source)}` : 'déposé par l’association')
      : (l.refuse ? 'logo refusé : initiales' : 'pas de logo : initiales');
    const refus = l.fichier && l.source
      ? `<label class="refus"><input type="checkbox" value="${esc(l.id)}"> refuser</label>` : '';
    return `<li class="carte${l.fichier ? '' : ' sans'}">${pastille}<div><strong>${esc(l.nom)}</strong><br><span class="petit">${esc(l.sport)} · ${esc(l.id)}</span><br><span class="petit">${source}</span>${refus}</div></li>`;
  };
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Planche de contrôle des logos — Yanasports</title>
<style>
body{font:16px/1.4 system-ui,sans-serif;margin:0;padding:16px;background:#f6f7f5;color:#14211a}
h1{font-size:1.4rem;margin:0 0 4px}.petit{font-size:.85rem;color:#3d4a42}
ul{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px}
.carte{display:flex;gap:12px;align-items:center;background:#fff;border:1px solid #c9d1cc;border-radius:12px;padding:10px}
.carte.sans{opacity:.85}
.pastille{flex:none;width:96px;height:96px;border-radius:50%;display:grid;place-items:center;color:#fff;font-weight:700;font-size:1.6rem;box-sizing:border-box}
.pastille.logo{background:#fff;border:1px solid #c9d1cc;padding:4px;overflow:hidden}.pastille.logo img{width:100%;height:100%;object-fit:contain}
.pastille.casse::after{content:"fichier absent";color:#a1122a;font-size:.8rem}
.badge{background:#0b5fa5;color:#fff;border-radius:6px;padding:1px 6px;font-size:.8rem;font-weight:700}
a{color:#0b5fa5}.refus{display:flex;align-items:center;gap:6px;min-height:44px;cursor:pointer;color:#a1122a;font-weight:600}
.refus input{width:24px;height:24px}
button{min-height:44px;padding:8px 16px;border-radius:10px;border:0;background:#1d741b;color:#fff;font:inherit;font-weight:700;cursor:pointer}
.barre{position:sticky;top:0;background:#f6f7f5;padding:8px 0;display:flex;gap:12px;align-items:center;flex-wrap:wrap;border-bottom:1px solid #c9d1cc}
@media (prefers-color-scheme:dark){body,.barre{background:#101814;color:#e8eee9}.carte{background:#1a241e;border-color:#3a4a40}.petit{color:#b9c6bd}a{color:#8cc4ff}.refus{color:#ff9aa8}}
</style></head><body>
<h1>Planche de contrôle des logos</h1>
<p class="petit">${lignes.length} équipes · ${avec} avec logo (dont ${web} venus du web) · ${lignes.length - avec} avec initiales${date ? ` · préparée le ${esc(date)}` : ''}</p>
<p>Les logos sont <strong>acceptés par défaut</strong>. Cochez « refuser » sous un logo venu du web qui n’est pas le bon, puis cliquez le bouton : un fichier <code>refus.csv</code> est téléchargé. Mettez-le dans le dossier <code>logos/</code> et relancez <code>node outils/preparer-logos.mjs</code> : le logo refusé disparaît et les initiales reviennent.</p>
<div class="barre"><button type="button" id="telecharger">Télécharger refus.csv</button><span class="petit" id="compte" role="status"></span></div>
<ul>
${lignes.map(carte).join('\n')}
</ul>
<script>
const anciens = ${JSON.stringify(refusAnciens)};
const cases = [...document.querySelectorAll('.refus input')];
const compte = () => { document.getElementById('compte').textContent = cases.filter(c => c.checked).length + ' logo(s) coché(s)' + (anciens.length ? ', ' + anciens.length + ' déjà refusé(s)' : ''); };
cases.forEach(c => c.addEventListener('change', compte)); compte();
document.getElementById('telecharger').addEventListener('click', () => {
  const ids = [...new Set([...anciens, ...cases.filter(c => c.checked).map(c => c.value)])];
  const texte = 'equipe,refus\\n' + ids.map(id => id + ',refus').join('\\n') + (ids.length ? '\\n' : '');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([texte], { type: 'text/csv' }));
  a.download = 'refus.csv'; document.body.appendChild(a); a.click(); a.remove();
});
</script>
</body></html>
`;
}
