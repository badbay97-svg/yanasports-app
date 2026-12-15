# Compte rendu — mise à niveau de décembre 2026 (étapes 1 à 5)

15 décembre 2026. **Rien n'a été envoyé sur GitHub** : les 5 étapes sont enregistrées sur l'ordinateur de travail, une par étape, et attendent votre accord. Le site en ligne n'a pas changé.

---

## 1. Ce qui est fait

**Étape 1 — Exactitude des données**
- Les forfaits comptent comme une **défaite à 0 point** pour l'équipe forfait, dans tous les sports (votre décision).
- Un audit de la feuille, dans l'application (*Plus › Vérifier la feuille*) et sur ordinateur (`node outils/audit.mjs`). Il signale les calendriers incomplets, les matchs en retard, les doublons, les noms proches, les forfaits sans équipe et les relevés trop anciens.
- Lecture de secours réparée : un onglet sans adresse publiée est lu par la feuille partagée.

**Étape 2 — Charte Yanasports**
- Couleurs de la charte et police Barlow Condensed (licence libre, dans `fonts/`), avec le logotype « YANA SPORTS » écrit en attendant le vrai logo.
- Pictogrammes des sports, nouvelles cartes de match, colonne Forme et thème sombre vert nuit.
- Bandeau « Événement à venir » avec compte à rebours.
- Tous les contrastes sont vérifiés (au moins 4,5:1).
- L'accueil pèse environ 57 Ko, sous la limite de 60 Ko.

**Étape 3 — Photos**
- L'outil `outils/preparer-photos.mjs` recadre chaque photo, la rend légère et retire le GPS et les autres informations cachées.
- Ajout du fichier `photos/catalogue.json` et des colonnes `photo` et `credit_photo`.
- Règles appliquées : décor toujours du bon sport, jamais deux fois la même photo sur un écran, rotation chaque jour, « © » seulement si `credit_photo` est rempli.

**Étape 4 — Pages Actus, Ailleurs, événements**
- Nouvel onglet `Evenements`, avec un modèle à importer (`modeles/Evenements.csv`).
- En attendant, l'accueil annonce les **Barrages de la Gold Cup, mars 2027**, sans date précise, sans lieu, sans adversaire.
- Guide pas à pas : [PUBLIER-LES-ONGLETS.md](PUBLIER-LES-ONGLETS.md).
- Démonstration (`?demo`) avec des **photos factices** (formes abstraites marquées « PHOTO FACTICE », aucune personne). Elle montre les pages Actus et Ailleurs remplies : photos, filtres, carte « Prochain match ».
- Sans données, ces pages restent propres, avec un message clair.

**Étape 5 — Contrôles**
- 163 tests automatiques réussis.
- Contrôle sur iPhone et Android **simulés** : 65 contrôles réussis, détaillés dans [TESTS.md](TESTS.md). Ils couvrent l'installation, le lecteur d'écran, les cibles tactiles, le texte très grand, le mode avion, la connexion lente et les mouvements réduits.

---

## 2. Ce qui reste à votre charge

1. **Regarder les captures**, dans `captures/apres/` (les captures `demo-*` montrent les photos factices). Ensuite, dites-moi si je peux tout envoyer sur GitHub.
2. **Publier les onglets** en suivant [PUBLIER-LES-ONGLETS.md](PUBLIER-LES-ONGLETS.md), puis **m'envoyer les 8 adresses**. Je les mets dans `config/sources.json`.
3. **Créer l'onglet `Evenements`** quand la date et le lieu des barrages seront connus. D'ici là, rien à faire.
4. **Déposer le logo** officiel dans `charte/` (voir `charte/LISEZMOI.md`).
5. **Déposer les photos.** Je n'en ai trouvé **aucune**, ni dans le dépôt ni sur GitHub : elles sont sans doute restées sur votre ordinateur. Deux possibilités :
   - sur votre ordinateur, les mettre dans `photos/originaux/`, puis lancer une fois `npm install`, puis `node outils/preparer-photos.mjs` (voir `photos/LISEZMOI.md`) ;
   - ou les partager avec moi (un dossier Drive, par exemple) : je les prépare, avec votre accord.
6. **Confirmer les règles** :
   - forfaits : un forfait sans équipe précisée **n'est pas compté** dans le classement, et il est listé sous le classement. Est-ce bien ce que vous voulez ?
   - départage : points, puis confrontations directes, puis différence, puis buts ou points marqués. À confirmer pour chaque sport ;
   - barèmes du basket (victoire 2, défaite 1) et du volley (3-0 ou 3-1 : 3 points ; 3-2 : 2 et 1 point) : à confirmer.
7. **Corriger la feuille** (je ne la modifie jamais), surtout les points ci-dessous.
8. **Tester sur vos téléphones** avec la liste de [TESTS.md](TESTS.md).

---

## 3. Écarts constatés

**Par rapport à la demande**
- Aucune photo trouvée : je n'ai pas pu faire les captures « avec les photos en place ». À la place, la démonstration utilise des photos factices.
- Lighthouse n'est pas installé, et je ne l'ai pas téléchargé (rien sans votre accord). J'ai fait un contrôle par simulation, qui ne remplace pas un vrai iPhone.
- `Evenements` : l'onglet est utilisé **dès qu'il contient une ligne**, même avant d'être publié (il est alors lu par la lecture de secours). Tant qu'il est vide, l'événement du fichier `config/evenements.json` s'affiche.

**Choix faits par moi (faciles à changer)**
- Pas de photo de décor sur la page d'une équipe ni sur la fiche d'un sportif : on n'y met que leur vraie photo.
- Dans la liste des actus, seules les photos indiquées dans la feuille s'affichent. La carte « À la une » peut prendre une photo de décor.
- Sur tablette, les photos des tuiles des sports apparaissent dès qu'on fait défiler la page : cela garde **3 photos au plus** à l'ouverture de l'accueil.
- Les photos factices (0,6 Mo) sont dans `photos/demo/`. Elles ne servent qu'avec `?demo`.

**Dans la feuille (audit du 15 décembre 2026)**
- **8 forfaits sans équipe précisée** : ils ne sont pas comptés. Lignes 260, 409, 415, 519, 550, 551, 552 et 709. Écrire « forfait domicile » ou « forfait extérieur ».
- **Matchs en double** :
  - football R2 : lignes 164 et 199, 166 et 200 ;
  - football R3 : lignes 233 et 359, 236 et 298, 273 et 331, 285 et 345 ;
  - handball : lignes 816 et 845.
- **Volley-ball** : les calendriers paraissent très incomplets (par exemple 6 matchs sur 42 en poule A féminine). Il faut confirmer la formule du championnat.
- 773 lignes sans journée ; 52 matchs passés encore « à venir ».
- Football et futsal relevés il y a 7 jours.
- **Noms à vérifier** :
  - « A.S.C. ARMIRE » et « A.S.C. REMIRE » : même équipe ?
  - « A.S.C.F.K » et « A.S.C.O » : même équipe ?
  - « ASC ROU..KOU » semble coupé à la source (FFBB) : je ne l'ai pas deviné.
- L'onglet `Equipes` est vide : 147 équipes ont été créées à partir des noms des matchs. Les fichiers proposés sont dans `donnees-a-coller/`.
- **Futsal R1** : le classement du visuel Instagram (marqué « contenu IA », non officiel) ne sert qu'à contrôler le calcul. Il n'est pas utilisé pour l'affichage. Trois points y restent inexpliqués :
  - Agouado a 12 points affichés pour 14 calculés ;
  - « All Stars de la Crick » est peut-être A.S.C.J.Q. ;
  - dans la feuille, les matchs de la 9ᵉ journée sont encore « à venir ».
