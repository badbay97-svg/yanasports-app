# Photos, 2e passage : compte rendu pour Miky (16 décembre 2026)

## En bref

Les photos se voient enfin. Avant, un voile vert foncé couvrait toute la photo (74 à 96 %) et cachait les visages.
Maintenant, le voile ne couvre que le bas, sous le texte, et il est dosé pour chaque photo. Les boutons posés sur les photos sont transparents.
Chaque photo va au bon endroit, et le bandeau des barrages montre la sélection de Guyane.

## Avant / après

| | Avant | Après |
|---|---|---|
| Voile | toute la photo, 74 à 96 % | seulement sous le texte (bas de la photo), de 25 % (photo sombre) à 65 % (photo claire) ; haut de la photo à nu |
| Boutons et étiquettes sur photo | jaune plein, au milieu | « verre » transparent (vert foncé 42 %, flou), petit, dans le coin ; 44 px de haut pour le doigt |
| Visages | souvent sous le texte ou coupés | toujours au-dessus du texte, vérifié à 360, 390, 430 px (téléphones), tablette et ordinateur |
| Hauteur | bandeau 240 px, tuiles 104 px, bandes 150 px | bandeau 300 px, tuiles 130 px, bandes et en-têtes d'équipe 188 px (+25 %) |
| Bandeau des barrages | photo de Mickael Colino | photo de la sélection de Guyane |
| Lisibilité | — | texte blanc et jaune ≥ 4,5:1 vérifié photo par photo (test automatique) |
| Poids à l'ouverture de l'accueil | — | 169 Ko de photos (limite : 1,2 Mo) ; les premiers matchs restent visibles sans faire défiler |

Captures : `captures/avant/ph2-*` et `captures/apres/ph2-*` (clair et sombre, 360, 390 et 430 px).
Détail de ce qui couvre chaque photo : [PHOTOS-VISIBILITE.md](PHOTOS-VISIBILITE.md).

## Les 8 essais (A à H)

En ligne : https://badbay97-svg.github.io/yanasports-app/exemples/photos.html
(page à part : aucun lien depuis l'application, pas indexée par Google, pas gardée hors ligne). Un bouton passe du clair au sombre.
Captures : `captures/exemples/`.

| | Essai | Découpe ? |
|---|---|---|
| A | Plein cadre allégé : photo entière, voile en bas seulement | non |
| B | Demi-arrière-plan : la photo occupe la moitié droite et se fond dans la carte | non |
| C | Découpe qui déborde : les joueurs sortent du haut de la carte, sur le motif de la charte (avec et sans liseré blanc) | **oui** |
| D | Bichromie vert foncé + citron, la couleur revient au toucher | non |
| E | Grande découpe en filigrane derrière un classement | **oui** |
| F | Affiche de match : une moitié par équipe, coupées en biais, score au milieu | non |
| G | Bandeau d'événement : la sélection en fond, la même découpée devant, la date sur le côté (« Mars 2027 », rien d'inventé) | **oui** |
| H | Bande de 6 vignettes carrées qu'on fait défiler | non |

Les classements et scores de ces essais sont des exemples, pas de vrais résultats.

**Les plus convaincants à mon avis : C (les joueurs qui sortent de la carte) et F (l'affiche de match) ; A est le plus sûr pour toutes les photos.**

## Quelle photo va où (résumé)

| Emplacement | Photo | Raison |
|---|---|---|
| Bandeau des barrages + tout match de la sélection | selection-guyane-football | c'est la sélection |
| Tuile football | etoile-matoury-foot | joie d'un but, bien lisible |
| Tuile handball | geldar-handball-11 | trois joueurs face à l'objectif |
| Tuile basket | us-sinnamary-basket | action de match |
| Tuile athlétisme | athletisme-1 | deux médaillées, drapeau de la Guyane |
| Handball masculin / féminin | photos du Geldar (hommes) / de l'ARA (femmes) | jamais une équipe féminine sur une compétition masculine |
| Page d'une équipe | ses photos seulement | jamais la photo d'un autre club |
| Fiche de Gemima Joseph | ses photos seulement | |

Sans photo adaptée (motif de la charte) : **futsal, volley-ball, football féminin, basket masculin**, et les clubs dont on n'a pas de photo.
Tableau complet : [PHOTOS-PLACEMENTS.md](PHOTOS-PLACEMENTS.md). Pour changer une photo : une ligne dans `config/photos-choix.json`.

Un sportif nommé (Mickael Colino, Guy Anakaba, Victor De Melo Montelo, Gemima Joseph) n'apparaît que sur sa fiche et sur la page de son équipe.

## Découpes

Les originaux n'étaient pas sur cette machine : les découpes ont été faites à partir des versions publiées (640 à 1 200 px).
Gardées (7) : selection-guyane-football, athletisme-2, 1-mickael-colino-foot-geldar, geldar-handball-3, geldar-handball-6, geldar-handball-10, geldar-handball-11.
Petit défaut sur selection-guyane-football : léger halo entre les joueurs sur fond clair, invisible sur fond foncé.

Refusées (9), sans retouche à la main :

| Photo | Pourquoi |
|---|---|
| athletisme-1 | drapeau effiloché, main et drapeau en bouillie |
| la-tours-feminines-1 | silhouettes fantômes autour du groupe |
| la-tours-feminines-3 | personnes coupées, image confuse |
| etoile-matoury-foot | restes de filet, scène incohérente |
| us-sinnamary-basket | visages à moitié transparents |
| ara-handball-2, ara-handball-4 | cheveux d'une joueuse mangés sur fond clair |
| ara-handball-3 | restes de filet à droite |
| geldar-handball-8 | ballon coupé, visage fantôme, filet |

Gemima Joseph (page Ailleurs) : pas découpée, comme demandé.

## Ce qui est publié / ce qui ne l'est pas

Publié sur https://badbay97-svg.github.io/yanasports-app/#/ : le nouveau voile, les boutons en verre, le cadrage des visages,
les choix de photos, les 7 découpes, la page d'essais. Publication : commit `5ed4911` sur `main` (demande de fusion n° 2), vérifiée en ligne le 16 décembre 2026 : le bandeau des barrages montre bien la photo de la sélection.

Pas publié : les originaux (`photos/originaux/` ne part jamais sur GitHub), les logos (autre session), aucune donnée personnelle.
La feuille « yanasports-donnees » n'a pas été touchée.

Un écart à signaler : le code de l'accueil pèse 62,9 Ko compressés ; la limite des tests passe de 60 à 64 Ko (le choix des photos et le cadrage ajoutent ~4 Ko).

## Ce que Miky peut faire (facultatif, sur l'ordinateur qui a les originaux)

Refaire les photos et les découpes depuis les originaux donnera une photo de sélection plus nette en grand et de meilleures découpes :

```bash
node outils/preparer-photos.mjs
```

```bash
npm install --no-save @imgly/background-removal-node
```

```bash
node outils/detourer-photos.mjs selection-guyane-football athletisme-2 geldar-handball-11 geldar-handball-3
```

Puis regarder les images de contrôle dans `captures/decoupes/` avant d'envoyer sur GitHub.
