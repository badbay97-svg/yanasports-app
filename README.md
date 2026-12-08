# Yanasports

Application web mobile, gratuite et en français, pour suivre le sport en Guyane : résultats, matchs à venir, classements, actus et sportifs guyanais qui jouent ailleurs.

- **Sans serveur** : de simples fichiers (HTML, CSS, JavaScript), hébergés gratuitement.
- **Données dans le Google Sheets de l'association**, lu directement (partage « Tous les utilisateurs disposant du lien »). Les bénévoles mettent à jour la feuille et l'application suit.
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
| 6 | Hors ligne complet, installation sur l'écran d'accueil | à venir |
| 7 | Script de contrôle des données, liste de tests, guide de mise en ligne | à venir |

## Organisation des fichiers

```
index.html            la page unique de l'application
css/app.css           l'apparence
js/config.js          ⚙️  LE fichier de réglages (identifiant de la feuille, e-mail ou formulaire de signalement)
js/app.js             démarrage et navigation
js/vues.js            les écrans (accueil, sports, classement)
js/vues-match.js      fiche de match, page équipe, partage, signalement
js/vues-plus.js       Actus, Ailleurs, fiche d'un sportif, Plus et ses pages
js/favoris.js         équipes suivies (enregistrées sur le téléphone)
js/composants.js      cartes de match, d'article, de sportif
js/donnees.js         lecture des onglets, alias, alertes
js/classement.js      calcul du classement (points, départage)
js/temps.js           heures UTC → heure de Guyane
js/csv.js             lecture des fichiers CSV
donnees/              données d'exemple fictives (adresse ?demo)
modeles/              un fichier CSV modèle par onglet (en-têtes + 3 lignes) à importer dans Google Sheets
docs/COLONNES.md      description de chaque onglet et de chaque colonne
docs/GUIDE-FEUILLE.md que faire dans la feuille, et pourquoi (pour les bénévoles)
tests/                tests automatiques (calculs, contrastes)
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

**Barèmes par défaut** : football, futsal et handball 4-2-1-0 ; basketball 2-1-0 ; volley-ball 3-0 / 3-1 → 3 pts et 3-2 → 2 et 1 pts. Chaque compétition peut avoir son propre barème (onglet Competitions).

## Essayer l'application

Le guide pas à pas de mise en ligne arrivera à l'étape 7. Pour un essai sur ordinateur, si Python est installé :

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
