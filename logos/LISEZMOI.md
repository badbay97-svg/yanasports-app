# Logos des clubs

Sans logo, l'application affiche une pastille de couleur avec les initiales de l'équipe : jamais d'image cassée.

## En 5 étapes (dans le dossier `yanasports-app`, sur votre PC)

1. **Déposer** : mettez les logos reçus des clubs dans `logos/originaux/`, avec n'importe quel nom (« Logo ASC Tours.png » suffit).
2. **Collecter** : `node outils/collecter-logos.mjs` cherche les logos manquants sur les pages officielles (fédérations, et pages de `pages-officielles.csv`), puis note la provenance dans `SOURCES.csv` et les échecs dans `introuvables.csv`.
3. **Préparer** : `node outils/preparer-logos.mjs` rattache chaque fichier à son équipe, fabrique les logos légers et remplit `donnees-a-coller/Equipes.csv` (à coller dans l'onglet Equipes).
4. **Contrôler la planche** : ouvrez `logos/apercu.html`, cochez « refuser » sous un logo du web qui n'est pas le bon, téléchargez `refus.csv` et mettez-le dans `logos/`. Les doutes sont listés dans `a-verifier.csv` : réglez-les dans `correspondances.csv` (colonnes `fichier,equipe`).
5. **Relancer** `node outils/preparer-logos.mjs`, puis envoyez les changements sur GitHub.

## Bon à savoir

- `logos/originaux/` reste sur votre PC : il n'est jamais envoyé sur GitHub.
- Fichiers acceptés : PNG, JPG, WebP ou SVG, 2 Mo au plus. Un SVG avec un script ou un lien externe est refusé.
- Le plus sûr pour l'outil : nommer le fichier avec l'identifiant de l'équipe (colonne `id_equipe` de `ATTENDUS.csv`), ex. `football-m-us-matoury.png`.
- Un logo de club n'est pas le logo de l'application (`charte/logo.png`).
- `demo/` : écussons fictifs pour la démonstration seulement.
- Phrase « Retrait sur simple demande » de la page Plus : écrivez votre adresse dans `config/contact.json`.
