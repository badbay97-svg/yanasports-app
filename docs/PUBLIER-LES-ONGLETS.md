# Publier les onglets de la feuille, un par un

**But** : donner à chaque onglet de la feuille Google sa propre adresse de lecture au format CSV.
Aujourd'hui, seul l'onglet `Matchs` en a une. Les autres sont lus par une « lecture de secours » : la feuille entière, partagée par lien. Ça marche, mais c'est plus lent, et ça s'arrête si le partage de la feuille change un jour.

**Ce que ça change pour vous** : rien dans la feuille. Vous continuez à la remplir comme avant. L'application ne la modifie jamais : elle la lit seulement.

**À savoir** : un onglet publié peut être lu par toute personne qui a son adresse. C'est déjà le cas aujourd'hui, puisque la feuille est partagée « Tous les utilisateurs disposant du lien ». N'y écrivez donc jamais de numéro de téléphone, d'adresse personnelle ou d'e-mail privé.

Durée : environ 2 minutes par onglet, **sur un ordinateur**. Le menu « Publier sur le Web » n'existe pas dans l'application Google Sheets du téléphone.

---

## Les 8 onglets à publier

| Onglet dans la feuille | Nom à utiliser dans `config/sources.json` | Existe déjà ? |
|---|---|---|
| `Equipes` | `Equipes` | oui |
| `Alias` | `Alias` | oui |
| `Classements` | `Classements` | non : créez-le d'abord (voir plus bas) |
| `Actus` | `Actus` | oui |
| `Sportifs_exterieur` | `Sportifs` | oui |
| `Competitions` | `Competitions` | non : créez-le d'abord |
| `Lieux` | `Lieux` | oui |
| `Evenements` | `Evenements` | non : créez-le d'abord |

`Matchs` est déjà publié : ne touchez pas à son adresse.

### Créer un onglet qui n'existe pas encore

1. Téléchargez son modèle depuis le dossier [`modeles/`](../modeles) du dépôt (par exemple `Evenements.csv`).
2. Dans la feuille : **Fichier › Importer › Importer**, choisissez le fichier, puis cochez **Insérer de nouvelles feuilles**.
3. Renommez le nouvel onglet **exactement** comme dans le tableau : `Evenements`, sans accent, avec un E majuscule.
4. Supprimez la ligne d'exemple (son titre commence par « EXEMPLE »). Si vous l'oubliez, l'application l'ignore et le signale.

Les colonnes de chaque onglet sont expliquées dans [COLONNES.md](COLONNES.md).

---

## Publier un onglet (à refaire pour chacun)

1. Ouvrez la feuille Yanasports dans Google Sheets, sur l'ordinateur.
2. Menu **Fichier › Partager › Publier sur le Web**.
3. Restez sur l'onglet **Lien**, en haut de la fenêtre.
4. **Première liste** : choisissez le nom de l'onglet (par exemple **Equipes**). Ne choisissez pas « Document entier ».
5. **Deuxième liste** : choisissez **Valeurs séparées par des virgules (.csv)**.
6. Cliquez sur **Publier**, puis sur **OK** pour confirmer.
7. **Copiez le lien** qui apparaît. Il commence par `https://docs.google.com/spreadsheets/d/e/2PACX-` et finit par `output=csv`.
8. Collez-le dans une note, à côté du nom de l'onglet : `Equipes : https://docs.google.com/…output=csv`.
9. Pour l'onglet suivant, restez dans la même fenêtre : changez la première liste, puis cliquez de nouveau sur **Publier**. Le lien change à chaque onglet.

Sous **Contenus publiés et paramètres**, en bas de la fenêtre, laissez cochée la case **Republier automatiquement en cas de modification**. Google met alors l'adresse à jour environ **5 minutes** après chaque changement dans la feuille.

### Vérifier un lien

Collez-le dans la barre d'adresse du navigateur. Vous devez voir du texte séparé par des virgules (ou un fichier `.csv` qui se télécharge). La première ligne contient les noms des colonnes. Une page Google qui demande de vous connecter veut dire que le lien n'est pas le bon : recommencez à l'étape 2.

---

## Envoyer les adresses

**Le plus simple** : envoyez-moi les 8 liens dans un message, sous la forme `Equipes : https://…`. Je les mets dans `config/sources.json` et je vérifie que chaque onglet est bien lu.

**Ou vous-même, dans GitHub** (sans rien installer) :
1. Ouvrez https://github.com/badbay97-svg/yanasports-app/blob/main/config/sources.json
2. Cliquez sur l'icône **crayon** (Edit this file).
3. Collez chaque lien entre les guillemets du bon nom, par exemple :
   `"Equipes": "https://docs.google.com/…output=csv",`
   Gardez les guillemets et la virgule en fin de ligne. Le lien de `Sportifs_exterieur` va sur la ligne `"Sportifs"`.
4. Cliquez sur **Commit changes…** puis **Commit changes**.

Le site se met à jour en 1 à 2 minutes.

## Contrôler sur le téléphone

Ouvrez l'application, puis **www.yana-sports.com/#/plus/verification** (page « Vérifier la feuille », hors menu). En bas de la page :
- « **Comment la feuille a été lue** » : chaque onglet publié indique **lien publié (CSV)** ; c'est bon. « Lecture de secours (feuille partagée) » veut dire que l'onglet est lu, mais sans adresse publiée.
- « **Onglets pas encore branchés** » : « cet onglet n'existe pas dans la feuille » veut dire qu'il manque ou porte un autre nom.

## Arrêter de publier un onglet

Dans la feuille : **Fichier › Partager › Publier sur le Web › Contenus publiés et paramètres › Arrêter la publication**. **Retirez aussi son adresse** de `config/sources.json` (laissez `""`) : sinon l'application signale que l'onglet ne répond plus et garde les dernières données enregistrées.

---

## Cas de l'onglet `Evenements`

Tant que l'onglet `Evenements` n'existe pas ou est vide, l'application affiche l'événement du fichier `config/evenements.json` : « Barrages de la Gold Cup », Football, « Mars 2027 », sans date précise, sans lieu, sans adversaire.

Dès que l'onglet contient une ligne, c'est lui qui compte. Il est lu par la lecture de secours, puis par son adresse une fois publié. Pour remettre l'événement du fichier, videz l'onglet.
