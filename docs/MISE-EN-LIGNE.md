# Mettre l'application en ligne (et brancher d'autres onglets)

Rien ici ne coûte d'argent. Aucune étape n'est faite sans votre accord.

---

## 1. Choisir l'hébergeur

| | GitHub Pages | Cloudflare Pages | Netlify |
|---|---|---|---|
| Prix pour notre usage | Gratuit | Gratuit | Gratuit (offre avec quota mensuel) |
| Nouveau compte à créer | **Non** : votre compte GitHub suffit | Oui (compte Cloudflare) | Oui (compte Netlify) |
| Mise à jour du site | Automatique à chaque envoi sur `main` | Automatique (relié à GitHub) | Automatique (relié à GitHub) |
| Adresse fournie | `badbay97-svg.github.io/yanasports-app` | `nom-choisi.pages.dev` | `nom-choisi.netlify.app` |
| Nom de domaine à vous (plus tard) | Possible | Possible | Possible |
| Mesure d'audience sans cookie | Non incluse | Incluse (Web Analytics) | Payante |
| Condition | Dossier GitHub **public** (c'est le cas) | — | — |

> ⚠ Je n'ai pas pu relire aujourd'hui les pages officielles de ces trois services
> (elles sont bloquées depuis mon environnement de travail). Ce tableau vient de
> ce que je connais d'eux : vérifiez les tarifs sur leurs sites avant un choix définitif.

**Proposition : GitHub Pages pour la V0.** C'est gratuit, sans nouveau compte, et l'application
est déjà dans votre dossier GitHub. On pourra passer à Cloudflare Pages plus tard
(par exemple pour la mesure d'audience sans cookie), sans rien changer à l'application.

---

## 2. Activer GitHub Pages (5 clics, une seule fois)

1. Ouvrez https://github.com/badbay97-svg/yanasports-app (connecté à votre compte).
2. Cliquez sur **Settings** (en haut à droite du dossier, icône engrenage).
3. Dans la colonne de gauche, cliquez sur **Pages**.
4. Sous **Build and deployment** › **Source**, choisissez **Deploy from a branch**.
5. Sous **Branch**, choisissez **main**, puis le dossier **/ (root)**, puis **Save**.

Attendez 1 à 2 minutes, puis rechargez la page : l'adresse du site s'affiche en haut
(« Your site is live at… ») :

**https://www.yana-sports.com/**

Ensuite, chaque modification envoyée sur `main` met le site à jour toute seule (1 à 2 minutes).

### L'installer sur votre téléphone
- **iPhone** : ouvrez l'adresse dans **Safari** › bouton Partager › **Sur l'écran d'accueil**.
- **Android** : ouvrez l'adresse dans **Chrome** › menu ⋮ › **Installer l'application**
  (ou « Ajouter à l'écran d'accueil »).

---

## 3. Comment l'application lit la feuille

L'application ne modifie jamais la feuille : elle la lit seulement.

Les adresses de lecture sont dans le fichier **`config/sources.json`** (pas dans le code) :

```json
"onglets": {
  "Matchs":  "https://docs.google.com/spreadsheets/d/e/…/pub?gid=0&single=true&output=csv",
  "Equipes": "",
  "Actus":   ""
}
```

- Un onglet **avec** une adresse est lu.
- Un onglet **sans** adresse (`""`) est ignoré : l'application fonctionne sans lui
  (les pages Actus et Ailleurs affichent alors « Bientôt disponible »).

**Lecture de secours** : si l'adresse publiée ne répond pas, l'application relit le même onglet
directement dans la feuille partagée (bloc `secours` du fichier). Cela ne marche que si la feuille
reste partagée en « Tous les utilisateurs disposant du lien : Lecteur ».

---

## 4. Brancher un nouvel onglet (ex. `Actus`)

Pas à pas complet pour tous les onglets (dont `Evenements`) : **[PUBLIER-LES-ONGLETS.md](PUBLIER-LES-ONGLETS.md)**. En bref :

### Dans Google Sheets (2 minutes)
1. Ouvrez la feuille › menu **Fichier** › **Partager** › **Publier sur le Web**.
2. Dans la première liste, choisissez l'onglet (ex. **Actus**), pas « Document entier ».
3. Dans la deuxième liste, choisissez **Valeurs séparées par des virgules (.csv)**.
4. Cliquez sur **Publier**, confirmez, puis **copiez le lien** affiché.
   Il ressemble à `https://docs.google.com/spreadsheets/d/e/2PACX-…/pub?gid=123456&single=true&output=csv`.
5. Laissez cochée la case « Republier automatiquement en cas de modification ».

Google met à jour ce lien environ **5 minutes** après une modification de la feuille.

### Dans GitHub (2 minutes, sans rien installer)
1. Ouvrez https://github.com/badbay97-svg/yanasports-app/blob/main/config/sources.json
2. Cliquez sur l'icône **crayon** (Edit this file).
3. Collez le lien entre les guillemets de l'onglet concerné :
   `"Actus": "https://docs.google.com/…output=csv",`
   (gardez les guillemets et la virgule en fin de ligne).
4. Cliquez sur **Commit changes…** puis **Commit changes**.

Le site se met à jour en 1 à 2 minutes. Vérifiez sur le téléphone : **www.yana-sports.com/#/plus/verification** (page « Vérifier la feuille », hors menu)
indique comment chaque onglet a été lu.

> Ou envoyez-moi simplement le lien : je l'ajoute pour vous.

---

## 5. Les autres réglages (sans coder)

| Fichier | Ce qu'on y règle |
|---|---|
| `config/sources.json` | Adresses des onglets ; source officielle affichée pour chaque sport, avec sa date de relevé ; `competitions_masquees` : compétitions de la feuille à ne pas afficher (aujourd'hui : Excellence masculine et féminine en handball) ; `equipes_retirees` : équipes en forfait général |
| `config/regles-classement.json` | Points (victoire, nul, défaite), forfaits, ordre de départage, par sport ou par compétition |
| `js/config.js` | E-mail de signalement, mentions légales, mesure d'audience (désactivée) |
