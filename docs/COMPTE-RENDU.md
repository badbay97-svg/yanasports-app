# Compte rendu — mise à niveau de décembre 2026 (étapes 1 à 5, puis photos, logo et sources)

15 décembre 2026. **Rien n'a été envoyé sur GitHub** : les 5 étapes sont enregistrées sur l'ordinateur de travail, une par étape, et attendent votre accord. Le site en ligne n'a pas changé.

---

## 0. Mise à jour du 16 décembre 2026 : photos, logo, sources

Trois points, un commit chacun, sur la branche de travail. **Rien n'est envoyé sur GitHub sans votre accord.**
Tests : `node --test tests/*.test.mjs` → **182 réussis**. Contrôle téléphone simulé (`node outils/controle-navigateur.mjs`) → **65/65**.

**Point 1 — Les photos décrites et placées**
- J'ai regardé les **31 photos** une par une et rempli `photos/catalogue.json` : sport visible, type de plan, point d'intérêt (visages et ballon dans le cadre), usages, texte alternatif factuel (aucun nom dans ce texte).
- Répartition : football 6, handball 16, basket 4, athlétisme 5 (dont 3 portraits de studio de Gemima Joseph, réservés à sa fiche). La 3ᵉ photo de Gemima Joseph ne montre aucun sport : elle est marquée « autre » et ne sert jamais de décor.
- **Rattachements proposés d'après le nom des fichiers**, jamais d'après un visage (`equipe_suggeree`, `sportif_suggere`), avec l'identifiant de l'équipe dans l'application. Par exemple `geldar-handball-6` → ASC LE GELDAR DE KOUROU, handball féminin ; `la-tours-feminines-*` → **ASC TOURS** (basket féminin, Pré-Nationale), un club de Guyane trouvé dans la feuille.
- `yanasports-logo` n'est plus une photo : retiré du catalogue et de `photos/web/`. L'outil de préparation le laisse désormais de côté.
- **Photos sombres** (6) : jamais dans un bandeau avec du texte dessus (événement, compétition, équipe) ; possibles en vignette, en tuile ou en tête de la page Plus.
- **Photos petites** (Gemima Joseph, sélection de Guyane) : jamais en bandeau, seulement en vignette ou en portrait.
- Les emplacements de l'étape 3 étaient déjà en place : bandeau « Événement à venir », « À la une », bandes de sport, tuiles, états vides, fiches. Une photo de décor est toujours du sport de la page. Le futsal et le volley n'ont pas encore de photo : ils gardent le motif de la charte.
- `photos/web/` (7,1 Mo) et le catalogue sont versionnés ; `photos/originaux/` reste exclu (`.gitignore`, vérifié).
- Captures 390 × 844 : `captures/apres/p1-*` (accueil, handball, football, équipe, Ailleurs, basket, athlétisme, Plus).
- ⚠ **Les recadrages en ligne sont encore ceux de votre ordinateur, centrés au milieu.** Dans certains bandeaux (le foot par exemple), le haut de la tête est coupé. Les nouveaux points d'intérêt les corrigent, mais seul votre ordinateur, qui a les originaux, peut refaire les images (voir « À votre charge »).

**Point 2 — Le logo officiel**
- `charte/logo.png` (910 × 860 px) est le fichier déposé, **intact** : il est contrôlé par un test.
- Dans l'en-tête, il remplace le logotype en texte « YANA SPORTS » et son trait de pinceau. Il est affiché tel quel, à 40 px de haut, dans une tuile blanche à coins arrondis (son fond blanc fait partie du logo). Texte alternatif : « Yanasports ». Le rendu est vérifié en mode clair et en mode sombre (`captures/apres/p2-*`).
- Nouvel outil `node outils/preparer-logo.mjs` : versions WebP de 80 et 160 px, icônes 180, 192 et 512 px, icône masquable (logo dans les 80 % du centre), favicons 32 et 48 px.
- Le logo apparaît aussi sur les pages À propos et Plus. Manifeste, `index.html` et `sw.js` sont mis à jour (cache **`yanasports-v5`**).

**Point 3 — Des sources beaucoup plus discrètes**
- Plus aucune ligne « Source » sous les cartes de match, de rencontre ou de résultat, ni sur l'accueil, Actus, Ailleurs, Sports ou un écran vide.
- **Une seule ligne par page de compétition, tout en bas**, en petit (12 px), en couleur atténuée (contraste vérifié ≥ 4,5:1). Par exemple « Scores : FFF · mis à jour le 8 déc. », ou « Classement calculé d'après les scores · mis à jour le 8 déc. ». Le lien « Site officiel » est au bout de cette ligne.
- « relevé il y a plus de 3 jours » ne s'ajoute que si c'est le cas. « Résultat en attente » reste sur la carte concernée.
- Fiche d'un match ou d'un sportif : la source est la dernière ligne des détails, en petit.
- Page « Sources des données » gardée, mais retirée du menu Plus. On y accède par un lien discret en bas de Plus et dans À propos.
- Rien ne change dans les données : `m.source` et `m.maj` restent dans le modèle et dans l'audit. Les noms courts (FFF, FFBB…) sont dans `config/sources.json` (`nom_court`).
- Nouveau test : l'accueil, Actus, Ailleurs et une page de sport vide ne contiennent pas le mot « Source ».
- **Pages qui changent** (captures `captures/avant/p3-*` et `captures/apres/p3-*`, page entière) : pages de compétition (Matchs, Classement, Résultats), athlétisme, accueil (cartes), page d'une équipe (cartes), fiche d'un match, fiche d'un sportif, Plus, À propos, Sources des données, mentions légales (texte), page d'un sport sans données (le lien « Site officiel » est retiré). **Actus et Ailleurs ne changent pas** : elles n'avaient pas de ligne de source. Les captures du point 3 ont été prises avant le changement de logo.

---

## 1. Ce qui est fait (étapes 1 à 5)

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

1. **Me donner votre accord pour envoyer les commits sur GitHub** (points 1, 2 et 3, et ce compte rendu), puis les faire passer sur `main`, comme pour les étapes précédentes.
2. **Refaire les recadrages des photos** sur votre ordinateur, une fois la nouvelle version récupérée :
   `git pull`, puis `node outils/preparer-photos.mjs`, puis envoyer `photos/web` et `photos/catalogue.json` (`git add`, `git commit`, `git push`). L'outil garde mes descriptions et retire aussi `yanasports-logo` de votre dossier `photos/web/`.
3. **Relier les photos dans la feuille** : le fichier `donnees-a-coller/photos.csv` (refait à l'étape 2) indique pour chaque photo l'équipe ou le sportif proposé. Écrivez le nom de la photo dans la colonne `photo` de l'onglet `Equipes` ou `Sportifs`. **Vérifiez chaque proposition**, en particulier :
   - pour `etoile-matoury-foot`, je ne sais pas laquelle des deux équipes est l'Étoile ;
   - `geldar-handball-6` et `-7` (joueuses) vont à l'équipe féminine, les autres photos Geldar à l'équipe masculine.
4. **Crédits photo** : écrivez le nom du photographe dans `credit_photo`. Sinon, rien ne s'affiche.
5. **Fiche de Gemima Joseph** : l'onglet `Sportifs_exterieur` est vide. Ses 3 portraits attendent sa fiche, avec la photo autorisée.
6. **Publier les onglets** en suivant [PUBLIER-LES-ONGLETS.md](PUBLIER-LES-ONGLETS.md), puis **m'envoyer les 8 adresses**. Je les mets dans `config/sources.json`.
7. **Créer l'onglet `Evenements`** quand la date et le lieu des barrages seront connus. D'ici là, rien à faire.
8. **Confirmer les règles** :
   - forfaits : un forfait sans équipe précisée **n'est pas compté** dans le classement, et il est listé sous le classement. Est-ce bien ce que vous voulez ?
   - départage : points, puis confrontations directes, puis différence, puis buts ou points marqués. À confirmer pour chaque sport ;
   - barèmes du basket (victoire 2, défaite 1) et du volley (3-0 ou 3-1 : 3 points ; 3-2 : 2 et 1 point) : à confirmer.
9. **Corriger la feuille** (je ne la modifie jamais), surtout les points ci-dessous.
10. **Tester sur vos téléphones** avec la liste de [TESTS.md](TESTS.md). Après la mise en ligne, vérifiez aussi que la nouvelle icône apparaît : il faut parfois supprimer l'application de l'écran d'accueil puis la réinstaller.
11. Les logos des clubs : ce sera votre prochain message (je n'y ai pas touché).

---

## 3. Écarts constatés

**Par rapport à la demande**
- (15 déc.) Aucune photo trouvée : la démonstration utilisait des photos factices. C'est réglé le 16 déc. avec vos 31 photos.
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
