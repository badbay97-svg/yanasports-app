# Photos de Yanasports

Le dépôt contient 31 photos de Miky, déjà préparées (`photos/web/`, décrites dans `photos/catalogue.json`). Là où aucune photo ne convient, l'application affiche le motif et les pictogrammes de la charte.

**Où va chaque photo** : `config/photos-choix.json` (tableau lisible : `docs/PHOTOS-PLACEMENTS.md`). **Ce qui se pose dessus** : `docs/PHOTOS-VISIBILITE.md`.

Seules les photos **déposées par l'association** sont utilisées. Aucune photo n'est prise sur Internet. Une adresse web écrite dans la feuille est ignorée et signalée dans *Plus › Vérifier la feuille*.

## 1. Déposer les originaux

Sur votre ordinateur, dans le dossier **`photos/originaux/`**. Ce dossier n'est **jamais** envoyé sur GitHub : le dépôt est public, et les originaux contiennent des informations comme la position GPS.

Rangez-les selon ce qu'elles montrent :

| Dossier | Contenu | Utilisation |
|---|---|---|
| `photos/originaux/sportifs/` | une photo par sportif, **nommée comme lui** (ex. `alex-exemple.jpg`) | fiche du sportif (page Ailleurs) ; jamais en décor |
| `photos/originaux/equipes/` | photo d'une équipe, nommée comme elle | haut de la page de l'équipe |
| `photos/originaux/evenements/` | photo d'un événement | bandeau « Événement à venir » |
| `photos/originaux/actus/` | photo d'un article | petite image de l'article |
| `photos/originaux/basket/`, `football/`, `futsal/`, `handball/`, `volley/`, `aikido/`… | photos de match, de salle, de public | **décor** du sport : bandeaux, tuiles, pages vides, Plus, À propos |

Le sport d'une photo de décor vient du **nom de son dossier ou de son fichier** (`basket-finale.jpg`). L'outil ne regarde pas les visages et ne reconnaît personne. Une photo dont on ne connaît ni le sport ni l'usage n'est pas utilisée tant qu'elle n'est pas décrite (voir 3).

- **1200 pixels de large au moins** pour un bandeau. En dessous, la photo est « petite » et ne sert qu'en petit format. Seule exception : une photo `petite` marquée `banniere` (la sélection de Guyane) reçoit en plus un 4:5 en 1080 px quand l'original le permet, et sert de bandeau sous ce format.
- Formats lus : JPG, PNG, WEBP, TIFF, AVIF, HEIC. Si un HEIC (iPhone) n'est pas lu, l'outil le dit et donne la commande pour le convertir en JPG.

## 2. Préparer les photos

Une seule fois sur cet ordinateur, dans le dossier `yanasports-app` (il faut Node.js, gratuit : https://nodejs.org) :

```bash
npm install
```

Puis, à chaque nouvel ajout :

```bash
node outils/preparer-photos.mjs
```

L'outil, pour chaque photo :
- la redresse, puis la recadre **autour de son point d'intérêt** en trois formats : 16:9 (1200 px, 120 Ko au plus, et 640 px), 4:5 (640 px), 1:1 (480 et 160 px, 40 Ko au plus). Rien d'autre : pas de retouche des couleurs, pas de filtre, pas de texte ajouté ;
- **retire toutes les métadonnées** des images produites : position GPS, appareil, date… ;
- écrit les images dans `photos/web/` et leur fiche dans `photos/catalogue.json` ;
- **mesure le voile** dont elle a besoin : luminosité de la zone où va le texte, puis le voile vert nuit le plus léger qui garde le texte blanc et jaune lisibles (contraste 4,5:1). Valeur entre 0,15 (photo sombre) et 0,7 (photo très claire), écrite dans `"voile"`. Pour seulement refaire cette mesure à partir de `photos/web/` : `node outils/preparer-photos.mjs --voiles` ;
- écrit `donnees-a-coller/photos.csv` : fichier d'origine, **nom à écrire dans la colonne `photo`**, usage, dimensions, poids, et l'auteur trouvé dans le fichier (`credit_suggere`, jamais affiché dans l'application).

Le dossier `photos/` publié doit rester sous **25 Mo** (15 Mo avant le 23 décembre 2026 ; le téléphone ne charge que les photos affichées) : l'outil affiche son poids.

## 3. Vérifier et corriger, dans `photos/catalogue.json`

Chaque photo a une fiche. Modifiez ces lignes si besoin, puis relancez `node outils/preparer-photos.mjs` (ce que vous avez écrit est gardé) :

- **`sport`** : `football`, `futsal`, `basketball`, `handball`, `volleyball`, `aikido`, `athletisme`, `autre` ou `inconnu`.
- **`plan`** : `portrait`, `action`, `groupe`, `public` ou `lieu`.
- **`point_interet`** : `{ "x": 50, "y": 40 }`, en pourcentage de la largeur et de la hauteur : le centre de ce qu'il faut garder (visages, ballon). **Un recadrage coupe une tête, une main ou le ballon ? Déplacez ce point**, puis relancez l'outil.
- **`qualite`** : `ok`, `petite` (calculé), `floue` ou `sombre`. Une photo `petite` ou `floue` n'est jamais utilisée en grand.
- **`usages`** : `decor` pour qu'elle serve de décor de son sport ; sinon `fiche`, `equipe`, `banniere`, `vignette`.
- **`alt`** : description courte et factuelle lue aux personnes aveugles, par exemple « Match de basket, Pré-Nationale ». **Jamais un nom deviné d'après un visage.** Vide : l'application écrit « Action de jeu, basket — Pré-Nationale masculine » d'après le sport, le plan et la page.
- **`equipe_suggeree`**, **`sportif_suggere`** : rattachement **d'après le nom du fichier** (`geldar-handball-…` → ASC LE GELDAR DE KOUROU), jamais d'après un visage. L'identifiant entre parenthèses est celui de l'équipe dans l'application. La photo va sur la page de cette équipe si elle est citée dans `config/photos-choix.json` (liste `equipes`) ou écrite dans la colonne `photo` de la feuille (voir 4). **Une photo avec un `sportif_suggere` (sportif nommé) n'apparaît que sur sa fiche et sur la page de son équipe**, jamais en décor.
- **`categorie`** : `masculin` ou `feminin` si le nom de l'équipe ne le dit pas. Une photo d'équipe féminine ne va jamais sur une compétition masculine, et inversement.
- **`voile`**, **`luminance_texte`** : calculés par l'outil (voir 2). Ne pas modifier à la main.
- **`decoupe`** : la version détourée (fond transparent), si elle existe (voir « Découpes » plus bas).

**Le logo** (`yanasports-logo…`) n'est pas une photo : l'outil le laisse de côté (ni catalogue, ni `photos/web/`). S'il n'y a pas encore de logo dans `charte/`, il l'y copie tel quel. Voir `charte/LISEZMOI.md`.

**Photo `sombre`** : jamais dans un bandeau avec du texte posé dessus (bandeau d'événement, bandeau de compétition, en-tête d'équipe) ; possible en vignette, en tuile ou en tête de la page Plus.

## 4. Relier une photo dans la feuille

Dans la feuille Google, colonne **`photo`** de la bonne ligne (Evenements, Competitions, Equipes, Actus, Sportifs) : écrivez le nom donné par `photos.csv`, par exemple `gold-cup-2025`.

Colonne **`credit_photo`** : le nom du photographe. « © nom » s'affiche sous la photo **seulement si cette case est remplie**. Vide : rien ne s'affiche.

Si `photo` est vide (ou le nom inconnu), l'application prend le choix de `config/photos-choix.json`, sinon **une photo de décor du même sport et de la même catégorie**, sinon le motif de la charte. La fiche d'un sportif et la page d'une équipe n'affichent **que leurs propres photos**, jamais celles d'un autre club ou d'une autre personne.

## 5. Publier

Envoyez sur GitHub le dossier `photos/web/` et le fichier `photos/catalogue.json` (bouton **Add file › Upload files**, ou `git add photos/web photos/catalogue.json`, `git commit`, `git push`), jamais `photos/originaux/`.

Après une modification de `point_interet`, **relancez l'outil sur l'ordinateur qui a les originaux** : c'est lui qui refait les recadrages de `photos/web/`. Sans cela, les anciens recadrages restent en ligne.

## Règles d'affichage (automatiques)

- Trois formats seulement (16:9, 4:5, 1:1), coins arrondis de la charte. Voile vert nuit **seulement sous le texte**, dosé pour chaque photo ; le haut de la photo reste à nu. Boutons et étiquettes posés sur une photo : verre dépoli (vert nuit 42 %, flou 6 px). Contraste vérifié par les tests, photo par photo.
- Les visages (`point_interet`) restent au-dessus du texte à toutes les largeurs d'écran : l'application recale l'image quand l'écran change de taille.
- Au plus 3 photos visibles à l'ouverture de l'accueil ; jamais la même photo deux fois sur un même écran.
- Photo de décor : toujours du sport concerné, choisie sans hasard (même sport, même jour, même photo) et qui change chaque jour.
- Seule l'image du bandeau d'accueil est chargée en priorité ; les autres se chargent en arrivant dessus. Aucune photo n'est préchargée ; le téléphone garde celles qui ont été vues, pour le hors-ligne.

## Photos factices de démonstration

Le dossier `photos/demo/` contient des images **factices** (formes abstraites aux couleurs de la charte, marquées « PHOTO FACTICE », aucune personne), avec leur propre catalogue `photos/demo/catalogue.json`. Elles ne servent qu'avec l'adresse `?demo` : l'application réelle ne les utilise jamais. Elles ont été préparées par le même outil :

```bash
node outils/preparer-photos.mjs --originaux <dossier des images factices> --sortie photos/demo --prefixe photos/demo --catalogue photos/demo/catalogue.json
```


## Découpes (fond transparent)

Une découpe est la photo sans son fond, pour la poser sur le motif de la charte (essais C, E et G de `exemples/photos.html`).
Elles sont dans `photos/web/decoupes/` (WebP transparent, 800 px de large au plus, 150 Ko au plus) et notées `"decoupe"` dans le catalogue.

Pour les refaire **à partir des originaux** (meilleur résultat) :

```bash
npm install --no-save @imgly/background-removal-node
```

```bash
node outils/detourer-photos.mjs selection-guyane-football athletisme-2 geldar-handball-11
```

Pour chaque photo, l'outil écrit aussi une image de contrôle dans `captures/decoupes/` (la découpe sur fond sombre et sur fond clair) : **regardez-la**.
Une découpe abîmée (cheveux mangés, morceau de filet, silhouette fantôme) se retire avec `node outils/detourer-photos.mjs --retirer <nom>`.
Les photos de la page Ailleurs (Gemima Joseph) ne sont jamais découpées.
