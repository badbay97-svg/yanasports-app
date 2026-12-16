# Logos FFF (football et futsal) — compte rendu du 16 décembre 2026

## En bref

| | |
|---|---|
| Équipes concernées | **86** (48 en football, 38 en futsal) |
| Clubs distincts | **59**, et non 72 : une fois les équipes « 2 », « 3 », « 4 » rattachées à leur club et le football et le futsal d'un même club regroupés, il en reste 59. Exemple : Yana Sport Elite a 4 équipes pour 1 seul logo. |
| Logos récupérés | **0 sur 86.** La série **n'a pas commencé** : le site de la FFF a refusé l'ordinateur de travail dès la première requête. |
| Requêtes envoyées | **3**, toutes vers `robots.txt`. Aucune vers l'API des clubs, aucune vers le serveur des logos. |
| Outil | **Prêt et testé** : `outils/collecter-logos-fff.mjs`, 14 tests sur un faux serveur. Il est à lancer sur votre PC. |
| Tests | 234 réussis, 0 échec (`node --test tests/*.test.mjs`) |
| Envoi sur GitHub | **Aucun.** Pas de commit, pas de push. La branche `main` et la feuille Google n'ont pas été touchées. |

## Ce qui s'est passé

Avant tout appel à l'API, l'outil doit lire `https://epreuves.fff.fr/robots.txt`, la page où un site dit ce que les robots ont le droit de faire. Depuis l'ordinateur de travail, cette page a répondu **403 « Application momentanément indisponible »**. C'est la même page de blocage que celle déjà vue lors de la session précédente.

J'ai appliqué la règle prévue en cas de refus :

| Heure (Guyane) | Heure (Paris) | Requête | Réponse |
|---|---|---|---|
| 16/12 10:09 | 14:09 | robots.txt | 403 : série arrêtée, attente de 15 min |
| 16/12 10:25 | 14:25 | une requête de test (robots.txt) | 403 : attente de 60 min |
| 16/12 11:25 | 15:25 | une requête de test (robots.txt) | 403 : **arrêt** |

Ce refus arrive dès la première requête, sans aucune rafale. Le site semble donc bloquer l'adresse de l'ordinateur de travail lui-même, qui est hébergé dans un centre de données, et non un trop grand nombre de requêtes. Je n'ai rien tenté pour le contourner : pas de faux navigateur, pas d'autre adresse, pas de proxy. Je n'ai pas pu lire `robots.txt` : je ne sais donc pas si les chemins `/api/` sont permis. L'outil le vérifiera tout seul sur votre PC, avant toute recherche.

Depuis l'ordinateur de travail, il ne faut pas réessayer avant le **17/12 à 11:25 (Guyane)**, soit 15:25 à Paris. **Votre PC n'est pas concerné** : il a une autre adresse. Le blocage que vous avez vu dans le navigateur venait d'une rafale d'une soixantaine de requêtes. S'il date d'hier ou d'avant, il est très probablement levé.

## Ce qui reste à faire : tout le football et le futsal

Les 59 clubs restent à chercher. Il n'y a donc encore ni liste « à vérifier » ni liste « introuvable » réelle. Ces fichiers se rempliront sur votre PC :

- `logos/a-verifier-fff.csv` : plusieurs clubs possibles, ou un nom proche mais pas identique. L'outil ne choisit jamais à votre place.
- `logos/introuvables-fff.csv` : aucun résultat pour aucun des textes cherchés.

Clubs pour lesquels je m'attends à des doutes, avec la raison :

- **AS Et. Matoury et US Matoury** : deux clubs de Matoury. L'outil cherche d'abord « Etoile Matoury » et « US Matoury ».
- **BR Kourou, SC Kourou, Le Geldar de Kourou** : plusieurs clubs à Kourou. L'outil cherche d'abord « BR Kourou », « SC Kourou » et « Geldar ».
- **AJ de Balata et EJ Balate** : noms très proches. L'outil cherche « Balata » pour l'un et « Balate » pour l'autre.
- **FC Soula et Dynamo de Soula** : même commune.
- **Montjoly FC (Montjoly Futsal Club) et AS Joyeuse Montjoly** : même commune.
- **Sigles seuls** (AASK, AOM, ASCFK, ASCJQ, ASCO, ASC LCM, ASC 316) : la FFF enregistre souvent le nom complet du club. Si la recherche par sigle ne donne rien, le club ira dans `introuvables-fff.csv`. Il faudra alors donner son nom complet (voir plus bas).
- **Clubs de futsal récents** (Legacy SC, Dialyz Team, NST51 Futsal, Le Ruban Noir, Zénith Piratsky) : ils ne sont peut-être pas affiliés à la FFF sous ce nom.

## Comment l'outil travaille

- **Une requête à la fois**, pause de 6 à 10 secondes (au hasard) entre deux requêtes, et de 30 à 60 secondes toutes les 10 requêtes.
- **120 requêtes au plus** vers le site de la FFF pour toute la collecte, toutes séries confondues : 59 recherches, plus les recherches de secours (2e texte), plus `robots.txt` lu une fois par jour.
- **Logos** : un seul téléchargement par club, copié pour chacune de ses équipes (`logos/originaux/<id_equipe>.jpg`). Ces téléchargements ne comptent pas dans les 120 : ils vont vers un autre serveur (le CDN de la FFF), avec les mêmes pauses, 59 au plus. *Décision prise sans vous demander : en comptant les 59 logos dans les 120, il ne restait qu'une requête de marge pour les recherches de secours. Si vous préférez une limite commune, il suffit de le dire.*
- **Contrôles du logo** : réponse 200, type « image », plus de 1 Ko, et un vrai fichier JPG, PNG ou WebP. Une image identique pour plusieurs clubs est l'image par défaut du site et non un logo : elle est retirée et le club passe « à vérifier ». Le fichier est enregistré tel quel, sans aucune retouche. Un logo déjà déposé par vous n'est jamais remplacé.
- **Correspondance sûre** : un seul résultat, au nom identique une fois mis en minuscules, sans accents, sans ponctuation, sans « AS », « ASC », « US », « FC »… Si les deux noms ont un sigle, ce doit être le même : « US Matoury » n'est pas « AS Matoury ». S'il y a plusieurs résultats, un seul doit porter exactement le même nom, sigle compris. Dans tous les autres cas, le club va dans `a-verifier-fff.csv`.
- **Refus 403 ou 429**, ou page de blocage au lieu des données : arrêt immédiat, attente de 15 minutes, une seule requête de test. Si elle passe, la série reprend avec des pauses doublées. Sinon, attente de 60 minutes et nouveau test. Au troisième échec, l'outil s'arrête et écrit l'heure à laquelle réessayer (24 h plus tard). Votre PC doit rester allumé pendant ces attentes. Sinon, ajoutez `--sans-attente` et relancez plus tard : l'outil refuse de repartir avant l'heure prévue.
- **Cache** : chaque réponse de l'API est gardée dans `logos/cache-fff/`. Une recherche déjà faite n'est jamais refaite. Ce dossier reste sur votre PC (il n'est pas envoyé sur GitHub).
- **Reprise** : `logos/progression-fff.json` (club → clCod, statut, date, nombre de requêtes). Le journal horodaté est dans `logos/COLLECTE-FFF.md`.

## Fichiers créés ou modifiés

- `outils/collecter-logos-fff.mjs` (nouveau) et `tests/logos-fff.test.mjs` (nouveau, 14 tests).
- `logos/SOURCES.csv` : deux colonnes ajoutées, `nom_officiel` et `clCod`. Pour garder le format que lit `preparer-logos.mjs`, les autres colonnes gardent leur nom : `equipe` = id_equipe, `image` = url_logo, `page` = la recherche FFF qui a donné le club, `source` = « FFF (epreuves.fff.fr) ». `outils/collecter-logos.mjs` garde maintenant ces deux colonnes au lieu de les effacer.
- `logos/a-verifier-fff.csv` et `logos/introuvables-fff.csv` : fichiers séparés, car `preparer-logos.mjs` réécrit `a-verifier.csv` et `collecter-logos.mjs` réécrit `introuvables.csv` à chaque passage.
- `logos/choix-fff.csv` (créé au premier lancement) : vos décisions pour les clubs douteux.
- `logos/LISEZMOI.md` : nouvelle section « Football et futsal ».
- `.gitignore` : `logos/cache-fff/`.
- `logos/COLLECTE-FFF.md` : journal des 3 requêtes d'aujourd'hui.
- Le travail de la session précédente (branche `claude/eloquent-ride-5biufw`) a été repris tel quel sur la branche courante, sans conflit.

`preparer-logos.mjs` n'a pas eu besoin de correction : il reconnaît déjà un fichier nommé `<id_equipe>.jpg` et ne mélange pas les équipes d'un même club, puisqu'il y a un fichier par équipe. Je l'ai vérifié sur une copie du dépôt, avec de fausses réponses de la FFF et des images de test. 4 clubs ont été trouvés, et 8 équipes ont reçu leur logo (3 pour ASC Agouado, 3 pour AS Et. Matoury). Un nom proche est parti dans `a-verifier-fff.csv`. La planche `apercu.html` a affiché les 8 logos avec leur case « refuser », et l'export `refus.csv` a fonctionné. Ces images de test ont été jetées : rien n'est resté dans le dépôt.

## Les commandes à taper vous-même

Dans le dossier `yanasports-app` de votre PC, après avoir récupéré ces fichiers :

```
node outils/collecter-logos-fff.mjs --test
```
Une seule recherche (« Agouado »). Vous devez lire « clCod 548358 (attendu : 548358, correct) ». Si vous lisez « refus » ou « 403 », arrêtez-vous et réessayez le lendemain.

```
node outils/collecter-logos-fff.mjs --reprendre --max 60
```
Une série de 60 requêtes au plus (environ 10 minutes). Relancez la même commande jusqu'à lire « tous les clubs traités ».

Pour les clubs douteux, ouvrez `logos/a-verifier-fff.csv` et choisissez le bon `clCod` parmi les candidats. Écrivez-le dans `logos/choix-fff.csv` (une ligne `club,clCod`, ou `club,aucun`), puis relancez :

```
node outils/collecter-logos-fff.mjs --reprendre
```

Pour un club introuvable dont vous connaissez le nom officiel FFF, ajoutez ce nom à ses textes de recherche dans le tableau `RECHERCHES` en haut de `outils/collecter-logos-fff.mjs` (ou demandez-le-moi), puis relancez `--reprendre`.

Ensuite, comme pour les autres logos :

```
node outils/preparer-logos.mjs
```
Ouvrez enfin `logos/apercu.html`, cochez « refuser » sous un logo qui n'est pas le bon, et mettez le `refus.csv` téléchargé dans `logos/`. Relancez alors `node outils/preparer-logos.mjs`.
