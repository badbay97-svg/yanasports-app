# Quelle photo va où

Le choix est écrit dans **`config/photos-choix.json`**. Pour changer une photo, on change une ligne de ce fichier :
pas besoin de toucher au code. Dans une liste, la première photo qui respecte les règles est prise ; une liste vide `[]` = motif de la charte.
Un emplacement absent du fichier = choix automatique (même sport, même équipe, jamais de doublon à l’écran).

## Les règles (vérifiées par `tests/photos-choix.test.mjs`)

1. **Barrages de la Gold Cup** : le bandeau prend `selection-guyane-football`. Tout match ou événement de la sélection de Guyane prend la même photo.
   Un titre qui contient « Coupe de Guyane », « Championnat de Guyane » ou « Ligue de Guyane » n’est **pas** la sélection.
2. **Une photo = un sport et une équipe.** Jamais de photo de handball sur le football, jamais une équipe féminine sur une compétition masculine.
3. **Page d’une équipe** : seulement ses propres photos. Sans photo : motif de la charte (jamais la photo d’un autre club).
4. **Tuile d’un sport** : la photo d’action ou de groupe la plus lisible. Sport sans photo : motif.
5. **Variété** : jamais deux fois la même photo sur un écran ; les photos sombres ne vont pas sous du texte.
6. **Un sportif nommé** (Mickael Colino, Guy Anakaba, Victor De Melo Montelo, Gemima Joseph) n’apparaît que sur sa fiche et sur la page de son équipe.
   `gemima-joseph-3` (catégorie « autre ») : seulement sur la fiche de Gemima Joseph.
7. Les photos de la page Ailleurs (Gemima Joseph) ne sont pas découpées pour servir ailleurs.

## Ajouts du 21 décembre 2026

- **Cadrage** : `config/photos-cadrage.json`, voir [CADRAGE-PHOTOS.md](CADRAGE-PHOTOS.md).
- **Bandes des pages de sport** : photo en demi arrière-plan, à droite. Handball masculin : joueurs découpés (`decoupes`), handball seulement.
- **Affiches de la semaine** (accueil) : photo d’une des deux équipes, sinon liste `bandes` du sport ; jamais la photo de la sélection pour un match de club.
  Pour choisir les matchs : `affiches_semaine`, identifiants copiés à la fin de l’adresse d’une fiche de match.
- **Nos collaborations** (accueil) : liste `vignettes_clubs`, avec les photos de la liste `equipes`. Un carré par club (« Multisport » s'il a plusieurs sports). Équipes masculine et féminine citées toutes les deux : leurs photos alternent chaque jour. Le carré ouvre la page du club sur le sport de la photo.

## Tableau

| Emplacement | Photo | Pourquoi |
|---|---|---|
| Bandeau d’accueil · Barrages de la Gold Cup | `selection-guyane-football` | Règle 1 : c’est la sélection |
| Carte d’un match « Guyane » / « Sélection de Guyane » | `selection-guyane-football` (en haut de la carte, sans texte) | Règle 1 |
| Tuile Football | `etoile-matoury-foot` | Joie d’un but, groupe, bien lisible |
| Tuile Handball | `geldar-handball-11` | Trois joueurs face caméra, fond simple |
| Tuile Basket-ball | `us-sinnamary-basket` | Action de match, tribunes |
| Tuile Athlétisme | `athletisme-1` | Deux médaillées, drapeau de la Guyane |
| Tuiles Futsal, Volley-ball | motif | Aucune photo de ces sports |
| Bande Football (Régional 1, 2, 3, Coupe) | `etoile-matoury-foot` | Seule photo de match de football non nominative |
| Bande Handball masculine | `geldar-handball-11`, puis `geldar-handball-3` | Équipe masculine |
| Bande Handball féminine | `ara-handball-4`, puis `ara-handball-3` | Équipe féminine |
| Bande Basket féminine | `us-sinnamary-basket`, puis `la-tours-feminines-1` | Équipes féminines |
| Bande Basket masculine | motif | Aucune photo d’équipe masculine de basket |
| Bande Football féminin | motif | Aucune photo de football féminin |
| Bande Athlétisme | `athletisme-2`, puis `athletisme-1` | |
| Bandes Futsal, Volley-ball | motif | Aucune photo |
| Équipe Le Geldar · football | `1-mickael-colino-foot-geldar`, `2-guy-anakaba-foot-geldar`, `gardien-geldar-football` | Ses joueurs (règle 6 : leur propre équipe) |
| Équipe AS Ét. Matoury · football | `etoile-matoury-foot` | Sa photo |
| Équipe Le Geldar · handball masculin | `geldar-handball-3`, `-11`, `-2`, `-10`, `-8` | Ses photos, la plus lisible d’abord |
| Équipe Le Geldar · handball féminin | `geldar-handball-6` | Sa photo |
| Équipe ARA de Macouria · handball féminin | `ara-handball-4`, `-3`, `-5`, `-1`, `-2` | Ses photos |
| Équipe ASC Tours · basket féminin | `la-tours-feminines-1`, `-3`, `-2` | Ses photos |
| Équipe US Sinnamary · basket féminin | `us-sinnamary-basket` | Sa photo |
| Toutes les autres équipes | motif | Pas de photo de ces clubs |
| Fiche Gemima Joseph | `gemima-joseph-2`, `-1`, `-3` | Ses photos seulement |
| Page Plus | `athletisme-1` | Photo de groupe, décor |
| Page À propos | `athletisme-1`, puis `geldar-handball-11` | |
| Écran vide Football | `etoile-matoury-foot` | |
| Écran vide Handball | `geldar-handball-2`, puis `ara-handball-3` | |
| Écran vide Basket-ball | `la-tours-feminines-3`, puis `us-sinnamary-basket` | |
| Écran vide Athlétisme | `athletisme-2`, puis `athletisme-1` | |
| Écrans vides Actus, Ailleurs, Futsal, Volley-ball | motif / dessin | Pas de photo adaptée |

Quand deux emplacements du même écran voudraient la même photo, le second prend la suivante de sa liste
(exemple : à l’accueil, le bandeau a la sélection, donc la tuile football ne peut pas la reprendre).

## Emplacements sans photo adaptée (à combler si Miky a des photos)

- Futsal, volley-ball : aucune photo.
- Football féminin, basket masculin : aucune photo d’équipe de cette catégorie.
- Les clubs autres que Le Geldar, ARA, ASC Tours, US Sinnamary et Ét. Matoury.
- Actus et Ailleurs quand ils sont vides.

Pour en ajouter : déposer la photo dans `photos/originaux/` avec un nom clair (ex. `cosma-futsal-1.jpg`), lancer
`node outils/preparer-photos.mjs`, puis ajouter son nom dans la bonne liste de `config/photos-choix.json`.

## Montage du futsal (23 décembre 2026)

`photos/web/decoupes/montage-futsal.webp` réunit quatre joueurs détourés, envoyés par Miky : BR Kourou à gauche, Montjoly F.C. (un joueur et une joueuse) au centre, Golden Stars à droite. Il sert de bande de titre à toutes les compétitions de futsal, masculines et féminines (`decoupes.futsal`), et au carré Futsal de l'accueil (`tuiles_decoupees`). Dans le catalogue, `decoupe_large` donne ses dimensions : le montage prend toute la largeur et le titre passe dessous.


## Media Days 2026-2027 (29 décembre 2026)

Photos ajoutées depuis le disque dur de Miky, accord des clubs et des joueurs donné par Miky : RHK, US Matoury (handball), ARA de Macouria (masculins), Étoile de Matoury (futsal), US Sinnamary, Golden Stars, BR Kourou, Montjoly F.C., Geldar (football). Aucun nom de joueur, ni dans l'application ni dans les noms de fichiers.

- Page d'un club : toujours la première photo de la liste « equipes » (les photos choisies avant restent en place).
- Page d'une équipe et bande d'un sport : une photo différente chaque jour, dans l'ordre de la liste.
- Bande du football masculin : toujours la photo de l'Étoile de Matoury, une seule photo dans la liste (décision de Miky, 31 décembre).
- Accueil : une vignette par club, dans l'ordre de « vignettes_clubs » ; deux équipes d'un même club alternent chaque jour.
- « club_en_avant » (config/photos-choix.json) : équipe dont la photo passe en premier sur la page d'un club. ARA de Macouria : toujours les joueuses (décision de Miky, 29 décembre).
- « hors_tour » : photos en hauteur, mal cadrées dans une bande large, jamais prises par le tour du jour.
- US Matoury (handball) : photos du premier Media Day (juillet) seulement, celles de nuit sont retirées (décision de Miky, 29 décembre).
- Titre du bloc de l'accueil : « Nos collaborations » (avant : « Nos clubs partenaires »).
- « vignettes_photos » : photo préférée d'une équipe dans « Nos collaborations ». US Matoury : toujours le duo de joueuses (décision de Miky, 29 décembre). Carré du volley : la joueuse au service.
- Carré d'un sport sur l'accueil : la dernière photo de sa liste (« tuiles ») n'est jamais prise par une affiche, pour que le carré ne soit pas vide.
- « club_en_avant » : page d'un club, équipe dont la photo passe en premier.
