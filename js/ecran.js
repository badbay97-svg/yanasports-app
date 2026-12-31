// iPhone : en-tête et barre du bas toujours aux bords de l'écran.
// Clavier refermé, l'iPhone laisse parfois tout ce qui est fixe remonté de la hauteur du clavier
// (visualViewport.offsetTop ne revient pas à 0). On mesure ce décalage et on le compense,
// puis on retire la compensation dès que l'iPhone se remet en place.
// Rien pendant la saisie ni pendant un zoom.
// Chargé par js/app.js à la première saisie dans la recherche, le seul champ de l'application.
const champ = document.getElementById('champ-recherche');
surveillerEcran();

function surveillerEcran() {
  // Quitter la recherche : fermer le clavier AVANT que app.js masque le champ (« true » : passe avant son écouteur)
  window.addEventListener('hashchange', () => { if (!location.hash.startsWith('#/recherche')) champ.blur(); }, true);
  const ecran = window.visualViewport;
  if (!ecran) return;
  let minuterie, decalage = 0;
  const compenser = () => {
    const bloque = document.activeElement !== champ && Math.abs(ecran.scale - 1) < .01 && ecran.offsetTop > 40;
    const y = bloque ? Math.round(ecran.offsetTop) : 0;
    if (y === decalage) return;
    decalage = y;
    // « translate » s'ajoute au « transform » déjà posé sur .annonce
    for (const el of document.querySelectorAll('.entete, .onglets, .annonce')) el.style.translate = y ? `0 ${y}px` : '';
  };
  // Déjà compensé : on suit tout de suite. Sinon, on attend la fin de l'animation du clavier.
  const verifier = () => { if (decalage) compenser(); clearTimeout(minuterie); minuterie = setTimeout(compenser, 350); };
  for (const evt of ['resize', 'scroll']) ecran.addEventListener(evt, verifier);
  for (const evt of ['scroll', 'hashchange', 'pageshow']) window.addEventListener(evt, verifier, { passive: true });
  document.addEventListener('visibilitychange', verifier);
  for (const evt of ['focus', 'blur']) champ.addEventListener(evt, verifier);
}
