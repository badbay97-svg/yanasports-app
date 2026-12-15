# Yanasports

Application web mobile, gratuite et en français, pour suivre le sport en Guyane : résultats, matchs à venir, classements, actus et sportifs guyanais qui jouent ailleurs.

- **Sans serveur** : de simples fichiers (HTML, CSS, JavaScript), hébergés gratuitement.
- **Données dans le Google Sheets de l'association**, lues (jamais modifiées) par les liens « Publier sur le Web » en CSV listés dans `config/sources.json`, avec une lecture de secours par la feuille partagée. Les bénévoles mettent à jour la feuille et l'application suit.
- **Installable et hors ligne** : icône sur l'écran d'accueil, ouverture sans connexion avec le bandeau « Données du [date] ».
- **Sans cookie, sans traceur, sans publicité, sans compte.** Les préférences (taille du texte, favoris) restent sur le téléphone.
- **Légère** : environ 25 Ko compressés pour l'accueil.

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
| V0 | Lecture par lien publié (CSV) + secours ; règles dans `config/` ; forfaits « à rejouer » ; équipes créées à partir des matchs ; basket, volley, athlétisme « bientôt disponible » ; « Ailleurs ce week-end » ; pastilles d'équipe ; hors ligne (service worker) ; installation ; contrôle des données ; guides de mise en ligne et de tests | ✅ |

## Organisation des fichiers

```
index.html            la page unique de l'application
css/app.css           l'apparence
config/sources.json   ⚙️  adresses de lecture des onglets + source officielle de chaque sport
config/regles-classement.json ⚙️  barèmes, forfaits, départage (par sport ou par compétition)
js/config.js          ⚙️  e-mail de signalement, mentions légales, mesure d'audience (désactivée)
manifest.webmanifest  nom et icônes pour l'installation sur le téléphone
sw.js                 fonctionnement sans connexion (service worker)
icons/                icônes de l'application (dessinées pour Yanasports)
logos/                logos des équipes (vide : rien sans accord), voir logos/LISEZMOI.md
js/app.js             démarrage et navigation
js/vues.js            les écrans (accueil, sports, classement)
js/vues-match.js      fiche de match, page équipe, partage, signalement
js/vues-plus.js       Actus, Ailleurs, fiche d'un sportif, Plus et ses pages
js/favoris.js         équipes suivies (enregistrées sur le téléphone)
js/composants.js      cartes de match, d'article, de sportif
js/donnees.js         lecture des onglets, alias, alertes
js/controle.js        contrôles : doublons, noms proches, scores, dates hors saison
js/classement.js      calcul du classement (points, départage)
js/temps.js           heures UTC → heure de Guyane
js/csv.js             lecture des fichiers CSV
donnees/              données d'exemple fictives (adresse ?demo)
modeles/              un fichier CSV modèle par onglet (en-têtes) à importer dans Google Sheets
docs/COLONNES.md      description de chaque onglet et de chaque colonne
docs/GUIDE-FEUILLE.md que faire dans la feuille, et pourquoi (pour les bénévoles)
docs/MISE-EN-LIGNE.md choisir l'hébergeur, activer GitHub Pages, brancher un nouvel onglet
docs/TESTS.md         liste de tests sur iPhone, Android, mode avion, connexion lente
outils/controle.mjs   contrôle de l'onglet Matchs en ligne de commande (lecture seule)
tests/                tests automatiques (calculs, contrastes, règles V0)
```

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

**Barèmes** (fichier `config/regles-classement.json`) : football, futsal et handball 4-2-1 ; basketball 2-1 (à confirmer) ; volley-ball 3-0 / 3-1 → 3 pts et 3-2 → 2 et 1 pts (à confirmer). **Forfaits** : pour l'instant non comptés, le match est « à rejouer » et signalé sous le classement (à confirmer avec les ligues). **Départage** : points, confrontations directes, différence, marqués (à confirmer).

## Essayer l'application

Mise en ligne : voir **[docs/MISE-EN-LIGNE.md](docs/MISE-EN-LIGNE.md)** (GitHub Pages, 5 clics). Pour un essai sur ordinateur, si Python est installé :

```bash
python3 -m http.server 8080
```

Ouvrir ensuite <http://localhost:8080> dans le navigateur. Le fichier `index.html` ne fonctionne pas s'il est ouvert directement par un double-clic : il faut passer par un petit serveur comme celui-ci.

**Données fictives** : <http://localhost:8080/?demo>.

**Faire comme si on était un autre jour** : ajouter `aujourdhui=2026-12-08T19:30` à l'adresse, par exemple <http://localhost:8080/?demo&aujourdhui=2026-12-08T19:30>. L'heure est celle de Guyane.

## Tests automatiques

Avec Node.js 20 ou plus récent :

```bash
node --test tests/*.test.mjs
```

Ils vérifient la lecture des CSV, le passage UTC → heure de Guyane, les barèmes de points, le départage, les alias, le format de la feuille de l'association (statuts avec précisions, catégories, fiches masquées, modération des actus) et les contrastes de couleurs (au moins 4,5:1).
