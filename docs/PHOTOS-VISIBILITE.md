# Ce qui recouvre les photos : avant / après

Inventaire de tout ce qui se pose sur une photo dans l’application, avec la surface couverte et l’opacité.
« Voile » = calque vert nuit (#0b2e17) posé sur la photo pour que le texte blanc reste lisible.

## Avant (décembre 2026, avant ce travail)

| Endroit | Ce qui couvrait la photo | Surface couverte | Opacité |
|---|---|---|---|
| Bandeau d’événement (accueil), 240 px de haut | Voile en dégradé du haut vers le bas | **100 %** de la photo | 20 % en haut → 74 % à 30 % de la hauteur → 96 % en bas |
| Bandeau d’événement | Pastille « Événement à venir » | ~10 % | jaune plein, 100 % |
| Bandeau d’événement | Bouton « Voir le programme » | ~12 %, au milieu du bas | jaune plein, 100 % |
| Tuiles des sports (104 px) | Voile | **100 %** | 74 % → 96 % |
| Tuiles des sports | Pictogramme en haut à droite | ~8 % | citron plein |
| Bande en tête d’une page de sport (150 px) | Voile | **100 %** | 74 % → 96 % |
| Bande de sport | Rond du pictogramme | ~10 % | blanc 10 % |
| En-tête d’une page d’équipe (150 px) | Voile | **100 %** | 74 % → 96 % |
| Crédit photo | Petit texte | en haut à droite, sur les visages | blanc 100 % |

Résultat : même une photo claire était recouverte à 74–96 % sur toute sa surface, et les visages disparaissaient.

## Après

| Endroit | Ce qui couvre la photo | Surface couverte | Opacité |
|---|---|---|---|
| Bandeau d’événement, **300 px** (+25 %) | Voile **seulement sous le texte**, fondu sur 56 px au-dessus | ~35–45 % du bas | **propre à chaque photo** : 0,25 (photo sombre) à 0,65 (photo claire) ; 0 en haut |
| Bandeau d’événement | Pastille « Événement à venir » | ~9 % | verre : vert nuit 42 %, flou 6 px, bordure blanche 35 % ; texte jaune |
| Bandeau d’événement | Bouton « Voir le programme › » | coin bas droit, 44 px de haut | verre (même réglage) ; repli sans flou : vert nuit 74 % |
| Tuiles des sports, **130 px** (+25 %) | Voile local en bas | ~42 % du bas | selon la photo |
| Tuiles des sports | Pictogramme | descendu en bas, à côté du nom | citron, sur le voile |
| Bande de sport, **188 px** (+25 %) | Voile local en bas | ~42 % | selon la photo |
| Bande de sport | Rond du pictogramme | ~10 % | verre plein (vert nuit 74 %) |
| En-tête d’équipe, **188 px** (+25 %) | Voile local en bas | ~42 % | selon la photo |
| Carte d’un match de la sélection | Photo en haut de la carte (132 px) | 0 % : aucun texte posé dessus | — |
| Crédit photo | Petit texte | **en bas à droite**, sur le voile | blanc, avec ombre |
| Tous les titres posés sur photo | Ombre portée légère du texte | lettres seulement | noir 55 % + halo vert nuit 40 % |

## Comment est calculé le voile de chaque photo

L’outil `outils/preparer-photos.mjs` mesure la luminosité de la zone où va le texte (le bas de la photo, 60 % de la hauteur) :
on prend la valeur claire « presque maximale » (95e centile), puis le voile le plus léger qui garde un contraste d’au moins 4,5:1
pour le texte blanc **et** pour le texte jaune. Arrondi au 0,05 supérieur, entre 0,15 et 0,7.
La valeur est écrite dans `photos/catalogue.json` (`"voile"` et `"luminance_texte"`).

Le test `tests/voile-photos.test.mjs` refait le calcul photo par photo et vérifie : texte blanc et jaune ≥ 4,5:1, étiquettes en verre lisibles,
voile du haut à 0, zone de texte ≤ 45 %, repli sans flou, boutons de 44 px au moins.

## Visages

Chaque photo a un « point d’intérêt » (les visages) dans le catalogue. Au chargement et à chaque changement de taille d’écran,
`js/cadrage.js` décale l’image pour que ce point tombe au tiers haut du cadre, donc au-dessus du texte.
Le test `tests/photos-choix.test.mjs` le vérifie pour chaque photo choisie, à 360, 390, 430 (téléphones), 768 (tablette) et 1 280 px (ordinateur).

## Mise à jour du 21 décembre 2026

La bande d’une page de sport n’a plus de voile en bas : la photo est à droite, fondue dans la carte, et le titre à gauche sur le fond de la carte.
Voile sous le titre : valeur du catalogue, 70 % au moins. La mesure de luminosité suit maintenant le cadrage de chaque photo (`debutZoneTexte`).
Si un réglage change sans nouvelle mesure, le voile passe à 70 % au moins.
