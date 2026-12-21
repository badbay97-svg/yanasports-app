// Cadrage des photos sur leur point d'intérêt (visages, ballon), à toutes les largeurs d'écran.
// Chaque <img class="photo"> porte data-pi (point d'intérêt dans l'image, en %) et data-cible
// (où le placer dans le cadre, en %). Quand du texte occupe le bas d'un bandeau, la cible est haute
// (par ex. 50 % × 30 %) : le visage reste au-dessus du texte. La position est recalculée quand
// la largeur de l'écran change (rotation du téléphone, fenêtre d'ordinateur).

// Position CSS (object-position, en %) pour une image remplissant son cadre (object-fit: cover).
// li, hi : dimensions de l'image ; lc, hc : dimensions du cadre ; pi, cible : en %.
export function positionObjet(li, hi, lc, hc, pi, cible = { x: 50, y: 50 }) {
  if (!(li > 0 && hi > 0 && lc > 0 && hc > 0)) return { x: pi.x, y: pi.y };
  const echelle = Math.max(lc / li, hc / hi);
  const axe = (taille, cadre, p, c) => {
    const reste = taille * echelle - cadre; // ce qui dépasse du cadre, à répartir
    if (reste < 0.5) return 50;
    const debut = (p / 100) * taille * echelle - (c / 100) * cadre;
    return Math.round(Math.min(100, Math.max(0, (debut / reste) * 100)) * 10) / 10;
  };
  return { x: axe(li, lc, pi.x, cible.x), y: axe(hi, hc, pi.y, cible.y) };
}

// Avec un zoom (config/photos-cadrage.json) : quelle partie de l'image montrer. Renvoie la position CSS, et pour
// zoom > 1 la fenêtre visible (x, y, largeur, hauteur en px du cadre) à agrandir jusqu'à remplir le cadre.
export function positionZoom(li, hi, lc, hc, pi, cible = { x: 50, y: 50 }, zoom = 1) {
  if (!(zoom > 1) || !(li > 0 && hi > 0 && lc > 0 && hc > 0)) return { ...positionObjet(li, hi, lc, hc, pi, cible), fenetre: null };
  const echelle = Math.max(lc / li, hc / hi);
  const axe = (taille, cadre, p, c) => {
    const total = taille * echelle, vue = cadre / zoom;
    const debut = Math.min(total - vue, Math.max(0, (p / 100) * total - (c / 100) * vue));
    const reste = Math.max(0, total - cadre), decale = Math.min(debut, reste);
    return { pos: reste < 0.5 ? 50 : Math.round((decale / reste) * 1000) / 10, debut: debut - decale, vue };
  };
  const x = axe(li, lc, pi.x, cible.x), y = axe(hi, hc, pi.y, cible.y);
  return { x: x.pos, y: y.pos, fenetre: { x: x.debut, y: y.debut, l: x.vue, h: y.vue } };
}

// Où tombe le point d'intérêt dans le cadre (en %), pour une position donnée (sert aux tests)
export function pointDansCadre(li, hi, lc, hc, pi, pos) {
  const echelle = Math.max(lc / li, hc / hi);
  const axe = (taille, cadre, p, o) => {
    const reste = taille * echelle - cadre;
    return (((p / 100) * taille * echelle) - (o / 100) * Math.max(0, reste)) / cadre * 100;
  };
  return { x: axe(li, lc, pi.x, pos.x), y: axe(hi, hc, pi.y, pos.y) };
}

const lirePaire = t => { const [x, y] = String(t || '').split(',').map(Number); return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null; };

// Applique le cadrage à toutes les photos d'un bloc
export function cadrer(racine) {
  if (!racine) return;
  for (const img of racine.querySelectorAll('img.photo[data-pi]')) {
    const pi = lirePaire(img.dataset.pi), cible = lirePaire(img.dataset.cible) || { x: 50, y: 50 };
    const li = Number(img.getAttribute('width')), hi = Number(img.getAttribute('height'));
    const lc = img.clientWidth, hc = img.clientHeight;
    if (!pi || !lc || !hc) continue;
    const zoom = Number(img.dataset.zoom) || 1;
    const p = positionZoom(li, hi, lc, hc, pi, cible, zoom);
    img.style.objectPosition = `${p.x}% ${p.y}%`;
    // Zoom : la fenêtre visible est agrandie ; clip-path coupe ce qui dépasse, coins arrondis compris
    if (p.fenetre) {
      const f = p.fenetre, px = v => `${Math.round(v * 100) / 100}px`;
      img.style.clipPath = 'none';
      const rayon = parseFloat(getComputedStyle(img).borderTopLeftRadius) || 0;
      img.style.transformOrigin = '0 0';
      img.style.transform = `scale(${zoom}) translate(${px(-f.x)}, ${px(-f.y)})`;
      img.style.clipPath = `inset(${px(f.y)} ${px(lc - f.x - f.l)} ${px(hc - f.y - f.h)} ${px(f.x)} round ${px(rayon / zoom)})`;
    } else if (img.style.transform) { img.style.transform = ''; img.style.clipPath = ''; }
  }
}

// Recadre à chaque changement de largeur (une seule écoute pour toute l'application)
let racineSuivie = null;
let attente = null;
export function suivreCadrage(racine, fenetre = globalThis.window) {
  racineSuivie = racine;
  cadrer(racine);
  if (!fenetre || fenetre.__cadrageSuivi) return;
  fenetre.__cadrageSuivi = true;
  fenetre.addEventListener('resize', () => {
    clearTimeout(attente);
    attente = setTimeout(() => cadrer(racineSuivie), 120);
  }, { passive: true });
}
