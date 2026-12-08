# Que faire dans la feuille Google Sheets, et pourquoi

Ce guide est écrit pour quelqu'un qui ne code pas. Le détail de chaque colonne se trouve dans [COLONNES.md](COLONNES.md).

## Comment l'application et la feuille travaillent ensemble

L'application ne contient **aucun résultat**. À chaque ouverture, elle **lit votre feuille** puis affiche ce qu'elle y trouve.

- Quand vous changez la feuille, l'application change aussi : chez le public, dans les 5 minutes.
- Pour voir le changement tout de suite : dans l'application, ouvrez **Plus › Vérifier la feuille**, puis touchez **Relire la feuille maintenant**.
- Cette même page liste **tout ce qui ne va pas** dans la feuille, avec le numéro de la ligne concernée. C'est votre tableau de bord.

## 1. Remplir l'onglet `Equipes` (indispensable)

**Pourquoi ?** L'application ne crée jamais une équipe toute seule. Elle compare chaque nom de l'onglet `Matchs` avec la liste de l'onglet `Equipes`. Grâce à cette liste, une faute de frappe ne crée pas une fausse équipe dans un classement : par exemple, « U.S MATOURY » au lieu de « U.S. MATOURY » est signalé, et non compté comme une 13e équipe.

**Ce qui se passe si l'onglet est vide :** aucune équipe n'est reconnue. Les cartes affichent « équipe non reconnue » et aucun classement n'est calculé.

**Comment faire (5 minutes, sur ordinateur) :**

1. Téléchargez le fichier `Equipes-a-importer.csv` que je vous ai envoyé. Il contient toutes les équipes trouvées dans vos matchs, une ligne par équipe. Un club qui joue en masculin et en féminin a deux lignes.
2. Ouvrez la feuille. En bas, cliquez sur l'onglet **Equipes**.
3. Menu **Fichier › Importer**, puis l'onglet **Importer** (ou « Importer un fichier ») et choisissez le fichier.
4. Dans « Emplacement de l'importation », choisissez **Remplacer la feuille actuelle**. Laissez le reste tel quel, puis cliquez sur **Importer les données**.
5. Vérifiez dans l'application : **Plus › Vérifier la feuille › Relire la feuille maintenant**. La ligne « Équipes » doit afficher le bon nombre d'équipes.

**Ensuite, au fil de la saison :**

- Une nouvelle équipe apparaît dans `Matchs` ? Ajoutez-lui une ligne dans `Equipes`. La page « Vérifier la feuille » vous le rappellera.
- La colonne `id_equipe` est un code unique. **Ne le changez plus** une fois créé : il sert à retenir les équipes que le public suit sur son téléphone.
- La colonne `nom_court` est facultative. Remplissez-la si vous voulez un nom plus court sur les cartes, par exemple « Matoury ».
- Si un club est écrit de plusieurs façons, ajoutez chaque autre écriture dans l'onglet `Alias`, avec le `id_equipe` du club.

## 2. Préciser chaque forfait

**Pourquoi ?** Un forfait donne la victoire à l'une des deux équipes. Si la case dit seulement « forfait », l'application ne sait pas laquelle. Elle ne compte donc pas ce match au classement, et elle le signale.

**Comment faire :** dans l'onglet `Matchs`, colonne `statut`, remplacez `forfait` par :

| Ce qui s'est passé | Ce qu'il faut écrire |
|---|---|
| L'équipe de la colonne `domicile` (celle qui reçoit) a déclaré forfait | `forfait domicile` |
| L'équipe de la colonne `exterieur` (celle qui se déplace) a déclaré forfait | `forfait extérieur` |
| Les deux équipes ont déclaré forfait | `double forfait` |
| Forfait général d'une équipe | `forfait général domicile` ou `forfait général extérieur` |

**Astuce pour trouver une ligne :** la colonne `statut` est la colonne **H**. En haut à gauche de la feuille, à gauche de « fx », cliquez dans la petite case. Tapez par exemple `H260`, puis appuyez sur Entrée : vous êtes sur la bonne case.

## 3. Avant de remplir `Actus` ou `Sportifs_exterieur`

**Pourquoi ?** Dans ces onglets, tous les titres de colonnes sont collés dans la seule case A1. L'application arrive à les lire, mais vous ne voyez pas les colonnes où taper.

**Comment faire :** tant que l'onglet est vide, importez le fichier d'en-têtes correspondant : `Actus-entetes.csv` ou `Sportifs_exterieur-entetes.csv`. Procédez comme pour `Equipes`, avec **Remplacer la feuille actuelle**.

### Les fiches des sportifs (onglet `Sportifs_exterieur`)

- **Chaque ligne devient une fiche.** C'est vous qui choisissez qui vous fichez.
- Pour cacher une fiche sans l'effacer, écrivez `masqué` dans `statut`.
- `a_la_une` = `oui` : la fiche apparaît sur l'accueil (3 au maximum).
- `sport` : n'importe quel sport est accepté (rugby, judo…), pas seulement les 6 de l'application.
- Aucune photo n'est affichée.

### Les actus (onglet `Actus`)

- Une actu ne s'affiche **que si `statut_moderation` = `validé`**. Vous pouvez donc préparer une actu, puis la publier en écrivant « validé ».
- `url` doit commencer par `https://`. C'est le lien vers l'article sur le site du média.
- `resume` n'est pas affiché : l'application ne montre que le titre, puis renvoie vers le média.
- N'ajoutez que des articles de médias qui sont d'accord.

## Ce qu'il ne faut pas changer

- **Le nom des onglets** : `Matchs`, `Equipes`, `Alias`, `Lieux`, `Actus`, `Sportifs_exterieur`.
- **Les titres de la ligne 1** : ce sont les noms des colonnes.
- **Le partage** de la feuille : « Tous les utilisateurs disposant du lien », en **Lecteur**. Sinon l'application ne peut plus la lire.

⚠ Toute personne qui a le lien peut lire la feuille entière. N'y mettez **jamais** un numéro de téléphone, une adresse personnelle ou l'e-mail d'un joueur.

## Pas nécessaire pour l'instant

- **Onglet `Competitions`** : inutile. L'application crée les compétitions à partir des noms de `Matchs`, avec le bon barème : 4-2-1 pour le football, le futsal et le handball.
- **Source et heure de mise à jour** : sous chaque score, l'application écrit « Source : non précisée ». Pour indiquer la source, il faudra plus tard ajouter un onglet `Sources` (une ligne par ligue ou par média).
