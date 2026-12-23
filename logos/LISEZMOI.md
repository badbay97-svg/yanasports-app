# Logos des clubs

Sans logo, l'application affiche une pastille de couleur avec les initiales de l'équipe : jamais d'image cassée.

## En 5 étapes (dans le dossier `yanasports-app`, sur votre PC)

1. **Déposer** : mettez les logos reçus des clubs dans `logos/originaux/`, avec n'importe quel nom (« Logo ASC Tours.png » suffit).
2. **Collecter** : `node outils/collecter-logos.mjs` cherche les logos manquants sur les pages officielles (fédérations, et pages de `pages-officielles.csv`), puis note la provenance dans `SOURCES.csv` et les échecs dans `introuvables.csv`.
3. **Préparer** : `node outils/preparer-logos.mjs` rattache chaque fichier à son équipe, fabrique les logos légers et écrit `logos/logos.json`, la liste que l'application lit directement. Rien à coller dans la feuille (elle n'est jamais modifiée).
4. **Contrôler la planche** : ouvrez `logos/apercu.html`, cochez « refuser » sous un logo du web qui n'est pas le bon, téléchargez `refus.csv` et mettez-le dans `logos/`. Les doutes sont listés dans `a-verifier.csv` : réglez-les dans `correspondances.csv` (colonnes `fichier,equipe`).
5. **Relancer** `node outils/preparer-logos.mjs`, puis envoyez les changements sur GitHub.

## Football et futsal : logos officiels de la FFF

`node outils/collecter-logos-fff.mjs` interroge le champ « Nom du club » du site des épreuves de la FFF (Ligue de Guyane), puis télécharge le logo officiel du club, tel quel, dans `logos/originaux/<id_equipe>.jpg`. Il avance lentement exprès : une requête toutes les 6 à 10 secondes.

1. `node outils/collecter-logos-fff.mjs --test` : une seule recherche (« Agouado »). Le résultat attendu est « clCod 548358 ».
2. `node outils/collecter-logos-fff.mjs --reprendre --max 60` : une série de 60 requêtes au plus. Relancez la même commande jusqu'à ce qu'il affiche « tous les clubs traités ».
3. Les clubs douteux sont dans `a-verifier-fff.csv`. Écrivez votre choix dans `choix-fff.csv` (colonnes `club,clCod`, ou `aucun`), puis relancez l'étape 2.
4. Préparez et contrôlez comme pour les autres logos (étapes 3 à 5 ci-dessus).

En cas de refus du site (403), l'outil s'arrête, attend 15 minutes puis 60 minutes, et finit par donner l'heure à laquelle réessayer. Journal : `COLLECTE-FFF.md`. Progression : `progression-fff.json`. Aucun club introuvable sur la FFF : `introuvables-fff.csv`.

## Bon à savoir

- `logos/originaux/` reste sur votre PC : il n'est jamais envoyé sur GitHub.
- Fichiers acceptés : PNG, JPG, WebP ou SVG, 2 Mo au plus. Un SVG avec un script ou un lien externe est refusé.
- Le plus sûr pour l'outil : nommer le fichier avec l'identifiant de l'équipe (colonne `id_equipe` de `ATTENDUS.csv`), ex. `football-m-us-matoury.png`.
- Un logo de club n'est pas le logo de l'application (`charte/logo.png`).
- `demo/` : écussons fictifs pour la démonstration seulement.
- Phrase « Retrait sur simple demande » de la page Plus : écrivez votre adresse dans `config/contact.json`.

## Logos ronds et centrés

Depuis le 23 décembre 2026, chaque logo est recadré sur son plus petit cercle, avec `outils/arrondir-logos.py` (Python, OpenCV et Pillow). Après `outils/preparer-logos.mjs`, relancez-le pour les logos refaits, par exemple : `python outils/arrondir-logos.py logos/originaux/football-m-asc-armire.jpg football-m-asc-armire`.
