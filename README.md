# Yanasports

Application web mobile, gratuite et en français, pour suivre le sport en Guyane : résultats, matchs à venir, classements, actus et sportifs guyanais qui jouent ailleurs.

- **Sans serveur** : de simples fichiers (HTML, CSS, JavaScript), hébergés gratuitement.
- **Données dans le Google Sheets de l'association**, lues (jamais modifiées) par les liens « Publier sur le Web » en CSV listés dans `config/sources.json`, avec une lecture de secours par la feuille partagée. Les bénévoles mettent à jour la feuille et l'application suit.
- **Installable et hors ligne** : icône sur l'écran d'accueil, ouverture sans connexion avec le bandeau « Données du [date] ».
- **Sans cookie, sans traceur, sans publicité, sans compte.** Les préférences (taille du texte, favoris) restent sur le téléphone.
- **Légère** : environ 63 Ko compressés pour l'accueil, police et photos à part (64 Ko au plus, vérifié par les tests). Les autres pages se chargent quand on les ouvre.

> Les données affichées sont celles de la feuille de l'association (accord confirmé par l'association le 8 décembre 2026).
> Le dossier `donnees/` contient en plus des données **fictives** (Équipe A, Stade exemple…), utilisées pour les essais : ajoutez `?demo` à l'adresse pour les voir.

## Avancement

| Étape | Contenu | État |
|---|---|---|
| 1 | Plan | ✅ |
| 2 | Squelette, données d'exemple, modèles CSV, documentation des colonnes | ✅ |
| 3 | Accueil, page d'un sport, classement recalculé | ✅ |
| 4 | Fiche de match, Partager, Signaler une erreur, équipes suivies (favoris), page équipe | ✅ |
| 4 bis | Lecture directe de la feuille de l'association (son format de colonnes, statuts avec précisions, catégories masculin/féminin) | ✅ |
| 5 | Actus (filtre par sport), Ailleurs (fiches des sportifs, filtres pays et sport), Plus (taille du texte, à propos, sources, mentions légales, confidentialité, page « Vérifier la feuille » pour les bénévoles) | ✅ |
| V0 | Lecture par lien publié (CSV) + secours ; règles dans `config/` ; équipes créées à partir des matchs ; « Ailleurs ce week-end » ; pastilles d'équipe ; hors ligne (service worker) ; installation ; contrôle des données ; guides de mise en ligne et de tests | ✅ |
| Données | Football, futsal, handball (Prénationale), basketball et volley-ball affichés ; athlétisme pas encore (aucune donnée) | ✅ |
| Étape 1 (déc. 2026) | Audit de la feuille (`outils/audit.mjs` et page « Vérifier la feuille ») ; lecture de secours des onglets sans lien publié ; forfaits comptés comme défaite à 0 point ; propositions pour les onglets Equipes et Alias (`donnees-a-coller/`) | ✅ |
| Étape 2 (déc. 2026) | Charte Yanasports : couleurs, police Barlow Condensed, logotype, pictogrammes des sports, bandeau « Événement à venir », nouvelles cartes de match, colonne Forme et zones du classement, thème sombre vert nuit ; captures avant/après dans `captures/` | ✅ |
| Étape 3 (déc. 2026) | Photos : outil `outils/preparer-photos.mjs` (recadrage WebP, métadonnées et GPS retirés), catalogue `photos/catalogue.json`, colonnes `photo` et `credit_photo`, voile vert nuit, motif de la charte quand il n'y a pas de photo. Aucune photo pour l'instant | ✅ |
| Étape 4 (déc. 2026) | Onglet `Evenements` (modèle `modeles/Evenements.csv`, secours `config/evenements.json` : « Barrages de la Gold Cup », mars 2027) ; guide [docs/PUBLIER-LES-ONGLETS.md](docs/PUBLIER-LES-ONGLETS.md) ; données de démonstration enrichies avec photos factices (`?demo`) ; « © » sous chaque photo dont `credit_photo` est rempli ; 3 photos au plus visibles à l'ouverture de l'accueil | ✅ |
| Photos 2 (déc. 2026) | Photos visibles : voile seulement sous le texte et dosé photo par photo, boutons en verre dépoli, visages gardés au-dessus du texte, photos 25 % plus hautes ; choix des photos par emplacement (`config/photos-choix.json`, [docs/PHOTOS-PLACEMENTS.md](docs/PHOTOS-PLACEMENTS.md)) ; découpes (`photos/web/decoupes/`) ; page d'essais `exemples/photos.html` ; compte rendu [docs/RAPPORT-PHOTOS-2.md](docs/RAPPORT-PHOTOS-2.md) | ✅ |
| Étape 5 (déc. 2026) | 163 tests automatiques ; contrôle iPhone et Android simulés (installation, accessibilité, mode avion, connexion lente) consigné dans [docs/TESTS.md](docs/TESTS.md) ; liste de tests à faire sur les vrais téléphones | ✅ |

## Organisation des fichiers

```
index.html            la page unique de l'application
css/app.css           l'apparence
config/sources.json   ⚙️  adresses de lecture des onglets + source officielle de chaque sport
config/regles-classement.json ⚙️  barèmes, forfaits, départage (par sport ou par compétition)
config/calendriers-attendus.json ⚙️  nombre de matchs attendus par compétition (pour l'audit)
config/evenements.json ⚙️  événement de secours pour le bandeau de l'accueil (si l'onglet Evenements est vide)
config/zones-classement.json ⚙️  zones de montée, barrage, descente (vide : aucune zone affichée)
js/config.js          ⚙️  e-mail de signalement, mentions légales, mesure d'audience (GoatCounter, code à renseigner ; js/audience.js)
manifest.webmanifest  nom et icônes pour l'installation sur le téléphone
sw.js                 fonctionnement sans connexion (service worker)
icons/                icônes de l'application (aux couleurs de la charte)
fonts/                police des titres Barlow Condensed (licence libre OFL, fichier OFL.txt)
charte/               logo officiel de Yanasports (logo.png, jamais modifié) et ses versions légères (voir charte/LISEZMOI.md)
photos/               photos de l'association : web/ (publiées), catalogue.json ; originaux/ reste sur l'ordinateur (voir photos/LISEZMOI.md)
photos/demo/          photos FACTICES (formes abstraites) pour l'adresse ?demo seulement
logos/                logos des clubs (outils preparer-logos et collecter-logos, planche apercu.html), voir logos/LISEZMOI.md
captures/             captures d'écran avant / après chaque étape (390 × 844)
js/app.js             démarrage et navigation
js/vues.js            les écrans (accueil, sports, classement)
js/vues-match.js      fiche de match, page équipe, partage, signalement
js/vues-plus.js       Actus, Ailleurs, fiche d'un sportif, Plus et ses pages
js/vues-verification.js page « Vérifier la feuille » (chargée seulement à son ouverture)
js/evenement.js       bandeau « Événement à venir » et compte à rebours
js/pictos.js          pictogrammes des sports et dessins des pages vides
js/html.js            fabrication sûre du HTML (textes de la feuille échappés)
js/photos.js          choix de la bonne taille de photo, balise <img>, crédit
js/favoris.js         équipes suivies (enregistrées sur le téléphone)
js/composants.js      cartes de match, d'article, de sportif
js/donnees.js         lecture des onglets, alias, alertes
js/recherche.js       recherche de clubs, matchs, dates, compétitions (chargée à l'ouverture de la loupe)
js/controle.js        contrôles : doublons, noms proches, scores, dates hors saison
js/audit.js           audit : calendriers incomplets, matchs en retard, journées, noms, fraîcheur
js/classement.js      calcul du classement (points, départage)
js/temps.js           heures UTC → heure de Guyane
js/csv.js             lecture des fichiers CSV
donnees/              données d'exemple fictives, dont Evenements.csv (adresse ?demo)
modeles/              un fichier CSV modèle par onglet (en-têtes) à importer dans Google Sheets
docs/COLONNES.md      description de chaque onglet et de chaque colonne
docs/GUIDE-FEUILLE.md que faire dans la feuille, et pourquoi (pour les bénévoles)
docs/MISE-EN-LIGNE.md choisir l'hébergeur, activer GitHub Pages, brancher un nouvel onglet
docs/PUBLIER-LES-ONGLETS.md publier chaque onglet en CSV, pas à pas, et où mettre les adresses
docs/TESTS.md         liste de tests sur iPhone, Android, mode avion, connexion lente
docs/COMPTE-RENDU.md  compte rendu des étapes 1 à 5 (décembre 2026) : fait, à faire, écarts
outils/audit.mjs      audit de la feuille → rapports/audit-AAAA-MM-JJ.md (lecture seule)
outils/proposer-equipes.mjs  propositions pour les onglets Equipes et Alias → donnees-a-coller/
outils/preparer-photos.mjs   photos/originaux/ → photos/web/ + catalogue + donnees-a-coller/photos.csv (demande « npm install » une fois)
outils/detourer-photos.mjs   découpe (fond transparent) → photos/web/decoupes/ + image de contrôle dans captures/decoupes/
config/photos-choix.json     quelle photo va où (une ligne à changer pour changer une photo)
exemples/photos.html  page d'essais de mise en page des photos (A à H), hors application, non indexée
package.json          outils seulement (« sharp » pour les photos) : l'application n'a aucune dépendance
outils/controle.mjs   contrôle de l'onglet Matchs en ligne de commande (lecture seule)
outils/controle-navigateur.mjs contrôle PWA et accessibilité dans un téléphone simulé (résultats dans docs/TESTS.md)
rapports/             rapports d'audit
donnees-a-coller/     fichiers proposés à importer dans la feuille (à vérifier d'abord), voir LISEZMOI.md
tests/                tests automatiques (calculs, contrastes, règles V0, audit, futsal R1)
```

## Charte graphique

| Rôle | Couleur | Règle |
|---|---|---|
| Vert nuit | `#0b2e17` | en-tête, bandeaux, fond du thème sombre |
| Vert | `#1d741b` | boutons, liens, résultats gagnés |
| Citron | `#c9e265` | pictogrammes, équipe suivie |
| Jaune | `#fffc2b` | bandeau d'événement, compte à rebours (sur vert nuit) |
| Bleu `#1a9df1`, rouge `#ff2440` | décor seulement | jamais de texte dessus ni en texte sur blanc ; pour du texte : bleu `#0b5fa5`, rouge `#c4122f` |

- Interdits : jaune du site `#ffcf5a` sur vert `#1d741b` (4,0:1) et vert sur citron (4,1:1).
- Titres en **Barlow Condensed** (licence libre OFL, fichier dans `fonts/`) ; texte courant avec la police du téléphone.
- Tous les contrastes sont vérifiés par `tests/contrastes.test.mjs`, qui lit les couleurs dans `css/app.css`. Pour une nouvelle couleur, ajoutez son couple dans ce test.
- Logo : l’emblème officiel sans fond (`charte/logo-transparent.png`) en en-tête et sur les pages À propos et Plus ; le logo sur fond blanc (`charte/logo.png`) en icône de l’application. Voir `charte/LISEZMOI.md`. Aucun slogan n'est affiché.

## Les données

Le détail de chaque onglet est dans **[docs/COLONNES.md](docs/COLONNES.md)**. En résumé :

| Onglet | Contenu |
|---|---|
| Sports | les 6 sports |
| Competitions | championnats, coupes, meetings, et leur barème de points |
| Equipes | une ligne par équipe et par sport |
| Alias | autres écritures d'un nom d'équipe |
| Lieux | stades et salles, avec coordonnées GPS |
| Matchs | calendrier, scores, statuts |
| Classements | classement officiel (facultatif) |
| Actus | titres d'articles et liens vers les médias |
| Sportifs | fiches des sportifs guyanais hors de Guyane |
| Rencontres | épreuves sans score d'équipe (athlétisme) |
| Sources | origine des informations |
| Evenements | bandeau « Événement à venir » de l'accueil et son compte à rebours (nouveau) |

**Sports disponibles** : football, futsal, handball, basketball et volley-ball (athlétisme dès ses premières épreuves).

**Colonnes ajoutées** (décembre 2026, toutes facultatives) : `photo` et `credit_photo` dans `Equipes`, `Actus`, `Sportifs` et `Evenements` ; `photo` dans `Competitions`. La colonne `photo` contient le **nom** d'une photo préparée (jamais une adresse web) ; « © nom » s'affiche sous la photo seulement si `credit_photo` est rempli.

**Nouvel onglet `Evenements`** : `titre`, `sport`, `date_debut`, `date_fin`, `date_texte`, `lieu`, `lien`, `photo`, `credit_photo`, `a_la_une`. Tant qu'il est absent ou vide, l'application lit `config/evenements.json` (un seul événement : « Barrages de la Gold Cup », Football, « Mars 2027 », sans date précise, sans lieu, sans adversaire). Publier les onglets : **[docs/PUBLIER-LES-ONGLETS.md](docs/PUBLIER-LES-ONGLETS.md)**.

**Barèmes** (fichier `config/regles-classement.json`) : football Régional 1 masculin 3-1-0 (décision du 22 décembre 2026) ; autres compétitions de football, futsal et handball 4-2-1 ; basketball 2-1 (à confirmer) ; volley-ball 3-0 / 3-1 → 3 pts et 3-2 → 2 et 1 pts (à confirmer). **Forfaits** (décision de l'association, 15 décembre 2026) : un forfait compte comme une défaite à 0 point pour l'équipe forfait, dans tous les sports ; si la feuille ne dit pas quelle équipe a déclaré forfait, le match n'est pas compté et il est listé sous le classement. Réglable par compétition (`forfait_compte`). **Départage** : points, confrontations directes, différence, marqués (à confirmer).

## Les outils (sur un ordinateur, lecture seule de la feuille)

| Commande | Ce qu'elle fait |
|---|---|
| `node outils/audit.mjs` | audit de la feuille → `rapports/audit-AAAA-MM-JJ.md` |
| `node outils/proposer-equipes.mjs` | propose des lignes pour les onglets `Equipes` et `Alias` → `donnees-a-coller/` (à vérifier avant de les coller) |
| `node outils/preparer-photos.mjs` | prépare les photos de `photos/originaux/` → `photos/web/`, `photos/catalogue.json`, `donnees-a-coller/photos.csv` (une fois avant : `npm install`) |
| `node outils/detourer-photos.mjs <noms>` | découpe des photos (une fois avant : `npm install --no-save @imgly/background-removal-node`) ; voir photos/LISEZMOI.md |
| `node outils/controle.mjs` | contrôle de l'onglet `Matchs` |
| `node --test tests/*.test.mjs` | tests automatiques |
| `node outils/controle-navigateur.mjs` | contrôle iPhone et Android simulés : installation, accessibilité, mode avion, connexion lente (demande Playwright, facultatif ; voir docs/TESTS.md) |

Aucun outil n'écrit dans la feuille Google.

## Vérifier la feuille (audit)

Sur un ordinateur avec Node.js 20 (aucune installation) :

```bash
node outils/audit.mjs
```

Le rapport est écrit dans `rapports/audit-AAAA-MM-JJ.md` : calendriers incomplets, matchs passés encore « à venir », lignes sans journée, noms d'équipes, fraîcheur des relevés, forfaits sans équipe précisée. Option `--officiel classement.csv` pour comparer un classement officiel au calcul. Les mêmes contrôles, avec les mêmes phrases, sont dans l'application : **Plus › Vérifier la feuille**.

## Essayer l'application

Mise en ligne : voir **[docs/MISE-EN-LIGNE.md](docs/MISE-EN-LIGNE.md)** (GitHub Pages, 5 clics). Pour un essai sur ordinateur, si Python est installé :

```bash
python3 -m http.server 8080
```

Ouvrir ensuite <http://localhost:8080> dans le navigateur. Le fichier `index.html` ne fonctionne pas s'il est ouvert directement par un double-clic : il faut passer par un petit serveur comme celui-ci.

**Données fictives** : <http://localhost:8080/?demo> (avec des photos factices marquées « PHOTO FACTICE » et deux événements fictifs).

**Faire comme si on était un autre jour** : ajouter `aujourdhui=2026-12-08T19:30` à l'adresse, par exemple <http://localhost:8080/?demo&aujourdhui=2026-12-08T19:30>. L'heure est celle de Guyane.

## Tests automatiques

Avec Node.js 20 ou plus récent :

```bash
node --test tests/*.test.mjs
```

Ils vérifient la lecture des CSV, l'audit, la lecture de secours, le bandeau d'événement (J-30, J-1, jour J, en cours, passé, date en toutes lettres, aucun ou deux événements), les photos (outil, choix, crédit, 3 photos au plus à l'ouverture), le fonctionnement hors ligne et le poids de l'accueil, le passage UTC → heure de Guyane, les barèmes de points, le départage, les alias, le format de la feuille de l'association (statuts avec précisions, catégories, fiches masquées, modération des actus) et les contrastes de couleurs (au moins 4,5:1).
