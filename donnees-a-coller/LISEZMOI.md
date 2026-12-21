# Données à coller dans la feuille

Ces fichiers sont des **propositions** fabriquées par `outils/proposer-equipes.mjs` à partir des noms écrits dans l'onglet `Matchs`. La feuille n'a pas été modifiée : c'est vous qui décidez de les importer.

| Fichier | Onglet de la feuille | Contenu |
|---|---|---|
| `Equipes.csv` | `Equipes` | Une ligne par équipe (sport et catégorie compris). Colonne `club` : identifiant commun aux équipes d'un même club. |
| `Alias.csv` | `Alias` | Les noms écrits dans `Matchs` qui ne ressemblent pas assez au nom proposé (ex. `RUBAN NOIR` → Le Ruban Noir), et les écritures numérotées des fédérations (`BR KOUROU 3` → BR Kourou, futsal féminin). |

## Ce qu'il faut vérifier avant d'importer

1. **Les noms** (`nom_officiel`). Ils ont été proposés en enlevant les points des sigles et en mettant des minuscules (`A.S.C. ARMIRE` → `ASC Armire`). **Aucun accent n'a été ajouté** : écrivez `Rémire` si c'est le bon nom. Seuls les noms du futsal Régional 1 viennent de la table donnée par l'association.
2. **Les noms courts** (`nom_court`) : vides, sauf futsal R1. Remplissez-les si vous voulez un nom plus court sur les petits écrans.
3. **Les villes et les logos** (`ville`, `logo_url`) : vides. Rien n'a été deviné.
4. **Les noms qui se ressemblent** : `A.S.C. ARMIRE` / `A.S.C. REMIRE` (football) et `A.S.C.F.K` / `A.S.C.O` (football féminin) sont gardés comme deux équipes. Si c'est la même équipe, gardez une seule ligne et mettez l'autre écriture dans `Alias`.
5. **Ne changez pas la colonne `id_equipe`** : ce sont les identifiants que l'application utilise déjà. Les équipes suivies par les visiteurs (« Mes équipes ») restent suivies.

## Comment importer (Google Sheets, sur ordinateur)

1. Ouvrez la feuille, cliquez sur l'onglet `Equipes`.
2. *Fichier › Importer › Importer › choisir le fichier* `Equipes.csv`.
3. Choisissez **« Remplacer la feuille actuelle »**, puis *Importer les données*.
   Cela remet aussi les en-têtes dans des cases séparées (aujourd'hui, toute la ligne 1 est dans la case A1).
4. Même chose pour l'onglet `Alias` avec `Alias.csv`.
5. Dans l'application : *Plus › Vérifier la feuille › Relire la feuille maintenant*. La partie « Noms d'équipes » doit dire « Tous les noms d'équipes sont dans Equipes ou Alias ✓ ».

**Important** : dès que l'onglet `Equipes` contient une équipe, l'application n'en crée plus à partir des noms. Un nom absent de `Equipes` et de `Alias` est alors signalé dans « Vérifier la feuille ». Importez donc le fichier **en entier**.

## Essayer avant d'importer

Sur un ordinateur avec Node.js :

```bash
node outils/audit.mjs --equipes donnees-a-coller/Equipes.csv --alias donnees-a-coller/Alias.csv
```

L'audit lit la feuille, mais remplace les onglets `Equipes` et `Alias` par ces fichiers : vous voyez le résultat sans rien changer.

## Pour refaire les propositions

```bash
node outils/proposer-equipes.mjs
```

Seules les équipes absentes de l'onglet `Equipes` sont proposées.

## Photos : `photos.csv`

Ce fichier n'existe pas encore : il est écrit par `node outils/preparer-photos.mjs` quand des photos sont déposées dans `photos/originaux/` (voir [photos/LISEZMOI.md](../photos/LISEZMOI.md)).

| Colonne | À faire |
|---|---|
| `fichier_original` | La photo d'origine, dans `photos/originaux/`. |
| `photo` | Le nom à recopier dans la colonne `photo` de la feuille (Evenements, Competitions, Equipes, Actus ou Sportifs). |
| `usage` | Où elle servira (fiche d'un sportif, décor du basket…). |
| `dimensions`, `poids_ko` | Taille de l'original et poids des images produites. |
| `credit_suggere` | L'auteur écrit **dans le fichier** de la photo, s'il y en a un. Jamais affiché dans l'application : vérifiez-le, puis recopiez-le dans `credit_photo`. Vide : demandez l'auteur avant de publier. |
| `remarque` | Photo petite, sombre, position GPS retirée… |

Ce fichier ne s'importe pas tel quel : recopiez seulement le nom (et le crédit) sur la bonne ligne.
