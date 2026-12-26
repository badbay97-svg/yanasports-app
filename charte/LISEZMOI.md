# Charte de Yanasports : le logo

## Le logo officiel
`charte/logo.png` est **le logo officiel de l'association** (910 × 860 px, fond blanc), déposé par l'association.
**Ce fichier n'est jamais modifié** : ni redessiné, ni recoloré, ni détouré, ni déformé.

`charte/logo-transparent.png` est le même emblème **sans fond**, tiré du PNG transparent fourni par l'association (nom « YANASPORTS » retiré, car il est déjà écrit à côté).

L'emblème sans fond est posé directement sur le bandeau vert et sur les pages ; les icônes gardent le logo sur fond blanc (un téléphone n'accepte pas d'icône transparente) :
- en-tête de chaque page : 40 px de haut (32 px quand l'en-tête se réduit), texte alternatif « Yanasports » ;
- pages À propos et Plus : 80 px de haut ;
- icônes de l'application et de l'onglet du navigateur.

## Fichiers produits à partir du logo
Générés par `node outils/preparer-logo.mjs` (outil de développement, après un `npm install`), **à relancer si le logo change** :

| Fichier | Usage |
|---|---|
| `charte/logo-80.webp`, `charte/logo-160.webp` | en-tête, À propos, Plus (80 px de haut, et 160 px pour les écrans denses) |
| `apple-touch-icon.png` (racine) et `icons/icone-180.png` | écran d'accueil de l'iPhone |
| `icons/icone-192.png`, `icons/icone-512.png` | application installée (Android) |
| `icons/icone-masquable-512.png` | Android, icône découpée en rond ou en goutte : le logo reste dans les 80 % du centre (zone sûre) |
| `icons/favicon-32.png`, `icons/favicon-48.png` | onglet du navigateur |

Les icônes carrées sont complétées par **le blanc du fond du logo**, jamais par une autre couleur.
Après un changement de logo : relancer l'outil, puis changer le nom du cache dans `sw.js` (par exemple `yanasports-v7` → `v8`) pour que les téléphones prennent les nouvelles icônes.

## Changer de logo
1. Remplacer `charte/logo.png` par le nouveau fichier (même nom ; `.jpg` ou `.webp` acceptés).
2. `node outils/preparer-logo.mjs`
3. Envoyer sur GitHub `charte/` et `icons/`.

L'outil `preparer-photos.mjs` reconnaît aussi un fichier `yanasports-logo…` déposé par erreur dans `photos/originaux/` : il ne le traite pas comme une photo et le copie ici s'il n'y a pas encore de logo.

L'application n'utilise que les fichiers déposés ici par l'association. Aucun logo n'est pris sur Internet.

## Couleurs
Voir la section « Charte graphique » du fichier `README.md` à la racine.
