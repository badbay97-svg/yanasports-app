# Les onglets du Google Sheets et leurs colonnes

> **À savoir avant tout** : la feuille est partagée « Tous les utilisateurs disposant du lien ». Tout ce qu'elle contient, **tous onglets confondus**, peut donc être lu par n'importe qui (l'application la lit sans mot de passe). N'y mettez jamais de numéro de téléphone, d'adresse personnelle ou d'e-mail de joueur.

## Votre feuille actuelle

L'application lit directement la feuille de l'association (réglage `feuille.id` dans `js/config.js`). Elle accepte **les noms de colonnes de votre feuille** comme ceux de ce document :

| Onglet | Vos colonnes | Remarques |
|---|---|---|
| `Matchs` | `competition`, `date`, `heure_guyane`, `domicile`, `exterieur`, `score_dom`, `score_ext`, `statut`, `tour_journee`, `sport` | La compétition est reconnue par son **nom** et son **sport**. Pas besoin de colonne `id`. |
| `Equipes` | `id_equipe`, `nom_officiel`, `nom_court`, `sport`, `categorie`, `ville`, `logo_url`, `club` | `categorie` : `masculin` ou `féminin` (voir plus bas). `club` (facultatif) : identifiant commun aux équipes d'un club, ex. `br-kourou` ; vide, le club est reconnu par son nom et par `config/clubs.json`. `logo_url` (ou `logo`) : nom du fichier du logo, rempli par `outils/preparer-logos.mjs` (voir [logos/LISEZMOI.md](../logos/LISEZMOI.md)). |
| `Alias` | `alias`, `id_equipe`, `source` | |
| `Lieux` | `id_lieu`, `nom`, `ville`, `adresse`, `latitude`, `longitude` | |
| `Sportifs_exterieur` | `id_sportif`, `nom`, `prenom`, `sport`, `club_actuel`, `pays`, `ville`, `competition`, `declaration_ecrite_recue`, `date_declaration`, `photo_autorisee`, `statut`, `derniere_maj` | **Chaque ligne devient une fiche** : c'est l'association qui choisit qui elle fiche. Pour cacher une fiche sans l'effacer, écrivez `masqué` (ou `brouillon`) dans `statut`. `declaration_ecrite_recue`, `date_declaration` et `photo_autorisee` restent pour votre suivi : l'application ne les lit pas. Aucune photo n'est affichée. |
| `Actus` | `date_publication`, `titre`, `source`, `url`, `sport`, `resume`, `statut_moderation` | `source` = nom du média. Une actu n'est affichée **que si `statut_moderation` = `validé`** (ou publié, ok, oui, approuvé). `resume` n'est **pas** affiché : seul le titre est repris, avec le lien vers le média. |

**Onglets absents** (Sports, Competitions, Classements, Rencontres, Sources, Evenements) : l'application fonctionne sans eux.
- Sans `Sports` : les 6 sports habituels sont utilisés.
- Sans `Competitions` : chaque nom de compétition trouvé dans `Matchs` devient une compétition, avec le barème par défaut de son sport. Un nom contenant « coupe » est une coupe (pas de classement). Un nom contenant « féminin » est une compétition féminine.
- Sans `Sources` : la source par défaut du sport (`config/sources.json`) est utilisée ; sinon « source non précisée » en bas de la page de compétition et sur la fiche du match.
- Sans `Classements` : le classement est seulement calculé.
- Sans `Evenements` : le bandeau « Événement à venir » de l'accueil vient du fichier `config/evenements.json` (aujourd'hui : « Barrages de la Gold Cup », mars 2027).

**En-têtes collés dans une seule case** : si toute la ligne 1 se retrouve dans la case A1, l'application la redécoupe. Pour que la feuille soit lisible par les bénévoles, corrigez-la quand même : tant que l'onglet est vide, importez un fichier qui ne contient que la ligne d'en-têtes (*Fichier › Importer*, « Remplacer la feuille actuelle »). Voir [GUIDE-FEUILLE.md](GUIDE-FEUILLE.md).

**Catégorie masculin / féminin** : un même club peut avoir une équipe masculine et une équipe féminine. Ce sont deux lignes dans `Equipes`, avec deux `id_equipe` différents et la bonne `categorie`. Dans une compétition féminine, l'application cherche l'équipe féminine. Ailleurs, elle cherche l'équipe masculine (ou une équipe sans catégorie).

**Écritures des noms** : majuscules, accents, points et espaces ne comptent pas. `A.S.L SPORT`, `ASL Sport` et `A. S. L. SPORT` désignent la même équipe. En revanche, `CLUB 2` (équipe réserve) reste une équipe différente de `CLUB`, sauf si `config/clubs.json` dit que le numéro est à retirer (voir [GUIDE-FEUILLE.md](GUIDE-FEUILLE.md), partie 1 bis).

---

La liste complète des onglets possibles est donnée ci-dessous ; chaque section indique aussi les autres noms de colonnes acceptés.

La feuille peut contenir **12 onglets**. Le nom de chaque onglet doit être écrit **exactement** ainsi :

`Sports` · `Competitions` · `Equipes` · `Alias` · `Lieux` · `Matchs` · `Classements` · `Actus` · `Sportifs` · `Rencontres` · `Sources` · `Evenements`

Pour donner à chaque onglet sa propre adresse de lecture (plus rapide et plus sûre), suivez [PUBLIER-LES-ONGLETS.md](PUBLIER-LES-ONGLETS.md).

Les **fichiers modèles** (en-têtes et 3 lignes d'exemple) se trouvent dans le dossier [`modeles/`](../modeles). Importez-en un par onglet : dans Google Sheets, faites *Fichier › Importer › Importer › choisir le fichier*, puis cochez « Insérer de nouvelles feuilles ».

## Règles communes

| Règle | Détail |
|---|---|
| **Ligne 1 = en-têtes** | Les noms de colonnes de la ligne 1 doivent être recopiés tels quels, en minuscules et sans accents (`date_utc`, pas `Date UTC`). L'ordre des colonnes n'a pas d'importance. |
| **Identifiants (`id`)** | Un mot court, sans espace ni accent, unique dans l'onglet. Exemples : `foot-r1`, `fb-a`, `m001`. Ne le changez plus une fois utilisé : les autres onglets s'y réfèrent. |
| **Dates : deux façons** | **Au choix.** (1) Comme dans votre feuille : une colonne `date` (`2026-12-08` ou `08/12/2026`) et une colonne `heure_guyane` (`19:00` ou `19h00`), en **heure de Guyane** : c'est le plus simple. (2) Une colonne `date_utc` au format `AAAA-MM-JJTHH:MM:SSZ`, détaillé ci-après. |
| **Format UTC (façon 2)** | Format `AAAA-MM-JJTHH:MM:SSZ`. **Heure de Guyane + 3 heures.** Un match à 19:00 en Guyane le 8 décembre s'écrit `2026-12-08T22:00:00Z`. Un match à 21:30 en Guyane le 8 décembre s'écrit `2026-12-09T00:30:00Z` (le lendemain en UTC !). L'application refait le calcul inverse et affiche l'heure de Guyane. |
| **Oui / non** | Écrivez `oui` ou `non` (sont aussi acceptés : `x`, `1`, `vrai`). |
| **Cases vides** | Une case vide est permise si la colonne n'est pas marquée « obligatoire ». |
| **Lignes vides** | Les lignes entièrement vides sont ignorées. |

> **Astuce pour les dates UTC** : dans Google Sheets, vous pouvez ajouter une colonne de travail `heure_guyane` (par exemple en colonne Z, saisie comme une date et heure normale) et calculer `date_utc` avec la formule
> `=TEXT(Z2+3/24;"yyyy-mm-dd")&"T"&TEXT(Z2+3/24;"HH:mm:ss")&"Z"`
> (3/24 = 3 heures). Je n'ai pas pu essayer cette formule dans votre feuille : vérifiez-la sur une ligne avant de la recopier. Les colonnes que l'application ne connaît pas, comme `heure_guyane`, sont ignorées.

---

## 1. `Sports`

Liste des sports affichés.

| Colonne | Obligatoire | Description | Exemple |
|---|---|---|---|
| `id` | oui | Identifiant du sport. Les identifiants `football`, `futsal`, `handball`, `basketball` et `volleyball` activent les barèmes de points par défaut. | `football` |
| `nom` | oui | Nom affiché. | `Football` |
| `emoji` | non | Pictogramme affiché (un emoji, pas d'image). | `⚽` |
| `type` | non | `equipe` (matchs, classements) ou `individuel` (épreuves : voir l'onglet Rencontres). Par défaut : `equipe`. | `individuel` |
| `ordre` | non | Ordre d'affichage (1 = en premier). | `1` |
| `actif` | non | `non` pour masquer un sport sans le supprimer. | `oui` |

## 2. `Competitions`

Un championnat, une coupe ou une série de meetings, pour une saison.

| Colonne | Obligatoire | Description | Exemple |
|---|---|---|---|
| `id` | oui | Identifiant. | `foot-r1` |
| `sport_id` | oui | `id` du sport (onglet Sports). | `football` |
| `nom` | oui | Nom complet. | `Championnat R1 football` |
| `nom_court` | non | Nom court pour les petits écrans. | `R1 football` |
| `saison` | non | Saison affichée. | `2026-2027` |
| `type` | non | `championnat` (avec classement), `coupe` (sans classement) ou `meeting` (athlétisme). Par défaut : `coupe` si le nom contient « coupe ». | `coupe` |
| `categorie` | non | `masculin` ou `féminin`. Par défaut : `féminin` si le nom contient « féminin ». | `féminin` |
| `debut`, `fin` | non | Dates de la saison (`AAAA-MM-JJ`). Utilisées par le script de contrôle pour repérer les dates hors saison. | `2026-09-01` |
| `bareme` | non | `standard` ou `volley` (voir ci-dessous). | `standard` |
| `pts_victoire` | non | Points pour une victoire. | `4` |
| `pts_nul` | non | Points pour un match nul. | `2` |
| `pts_defaite` | non | Points pour une défaite. | `1` |
| `pts_forfait` | non | Points de l'équipe qui déclare forfait (peut être négatif, ex. `-1`). | `0` |
| `pts_penalite` | non | Points de l'équipe qui perd un match par pénalité (sur tapis vert). Par défaut : comme `pts_forfait`. **À vérifier avec le règlement de chaque ligue.** | `0` |
| `pts_victoire_courte` | non | Volley uniquement : points du vainqueur 3-2. | `2` |
| `pts_defaite_courte` | non | Volley uniquement : points du perdant 2-3. | `1` |
| `departage` | non | Critères pour départager les égalités, dans l'ordre, séparés par `;` (liste ci-dessous). | `points;particulier;difference` |
| `source_id` | non | Source par défaut des matchs de cette compétition (onglet Sources). | `src-ligue-foot` |
| `ordre` | non | Ordre d'affichage. | `1` |
| `photo` | non | Nom d'une photo du dossier `photos/` (colonne `photo` de `donnees-a-coller/photos.csv`, ex. `gold-cup-2025`). Jamais une adresse web. Vide : photo de décor du même sport, sinon motif de la charte. Format 16:9 en haut de la page du sport ; sert aussi de fond à la tuile du sport sur l’accueil (première compétition qui a une photo). Voir [photos/LISEZMOI.md](../photos/LISEZMOI.md). | `r1-finale-2026` |

**Barèmes par défaut** (utilisés si les colonnes `pts_…` sont vides) :

| Sport | Victoire | Nul | Défaite | Forfait |
|---|---|---|---|---|
| Football, futsal, handball | 4 | 2 | 1 | 0 |
| Basketball | 2 | — | 1 | 0 |
| Volley-ball (`bareme` = `volley`) | 3-0 ou 3-1 : 3 pts au vainqueur, 0 au perdant ; 3-2 : 2 pts au vainqueur, 1 au perdant | — | | 0 |

**Critères de départage** possibles :

| Critère | Signification |
|---|---|
| `points` | Points au classement (toujours le premier critère). |
| `particulier` | Points obtenus dans les matchs entre les équipes à égalité. |
| `difference_particuliere` | Différence de buts (ou points, sets) dans ces mêmes matchs. |
| `difference` | Différence générale. |
| `marques` | Nombre de buts, points ou sets marqués. |
| `encaisses` | Moins de buts, points ou sets encaissés. |
| `victoires` | Nombre de victoires. |
| `quotient` | Marqués ÷ encaissés (utile au volley pour le quotient de sets). |
| `nom` | Ordre alphabétique (dernier recours, ajouté automatiquement). |

Par défaut : `points;particulier;difference_particuliere;difference;marques`.

## 3. `Equipes`

Une ligne **par équipe, par sport et par catégorie** (le club X en football et le club X en basket sont deux lignes ; l'équipe masculine et l'équipe féminine aussi).

Pour remplir cet onglet sans tout taper : `donnees-a-coller/Equipes.csv` propose une ligne pour chaque équipe écrite dans `Matchs` (voir [donnees-a-coller/LISEZMOI.md](../donnees-a-coller/LISEZMOI.md)).

| Colonne | Obligatoire | Description | Exemple |
|---|---|---|---|
| `id_equipe` | oui | Identifiant. Gardez ceux proposés dans `donnees-a-coller/` : ce sont ceux que l'application utilise déjà (« Mes équipes » reste à jour). | `futsal-m-afc-cayenne` |
| `nom_officiel` | oui | Nom affiché. | `AFC Cayenne` |
| `nom_court` | non | Nom court, pour les petits écrans. | `Montjoly FC` |
| `sport` | oui | Sport (`football`, `futsal`, `handball`, `basketball`, `volleyball`). | `futsal` |
| `categorie` | non | `masculin` ou `feminin`. Vide = masculin. | `masculin` |
| `ville` | non | Commune. | `Cayenne` |
| `logo_url` (ou `logo`) | non | Colonne du logo : nom du fichier dans `logos/`, ex. `football-m-us-matoury.webp` (ou `.svg`). **Remplie par l'outil** `node outils/preparer-logos.mjs` dans `donnees-a-coller/Equipes.csv` : copiez cette colonne dans l'onglet Equipes. `oui` = `logos/<id_equipe>.webp`. Vide, ou fichier absent : pastille avec les initiales (jamais d'image cassée). La feuille garde le nom `logo_url` ; `logo` est accepté aussi. | `football-m-us-matoury.webp` |
| `couleur` | non | Couleur de la pastille (code à 6 chiffres). | `#1d741b` |
| `photo` | non | Nom d'une photo du dossier `photos/` (colonne `photo` de `donnees-a-coller/photos.csv`, ex. `gold-cup-2025`). Jamais une adresse web. Vide : pas de photo (jamais de photo de décor ici : on ne montre pas d’autres personnes à leur place). Voir [photos/LISEZMOI.md](../photos/LISEZMOI.md). | `equipe-a-2026` |
| `credit_photo` | conseillé avec une photo | Nom du photographe : « © nom » s'affiche sous la photo. Vide : rien ne s'affiche. | `Photographe exemple` |

Autres noms de colonnes acceptés : `id`, `nom`, `sport_id`, `commune`, `logo`, `id_lieu` (ou `lieu_id`).

**Onglet vide :** l'application crée les équipes à partir des noms de `Matchs`. Dès que l'onglet contient au moins une équipe, les noms absents sont **signalés** dans *Vérifier la feuille* au lieu d'être créés : importez donc la liste en entier.

## 4. `Alias`

Les autres écritures d'un nom d'équipe. Dans `Matchs` et `Classements`, une équipe peut être écrite avec son `nom_officiel`, son `nom_court`, son `id_equipe` ou un de ses alias. Les majuscules, les accents et la ponctuation ne comptent pas (`A.S.L SPORT`, `ASL Sport` et `A. S. L. SPORT` désignent la même équipe) : un alias ne sert que pour une écriture vraiment différente (`RUBAN NOIR` pour « Le Ruban Noir »).

Quand l'onglet `Equipes` est rempli, une équipe introuvable n'est jamais créée automatiquement : elle est signalée dans *Vérifier la feuille* et par `outils/audit.mjs`.

| Colonne | Obligatoire | Description | Exemple |
|---|---|---|---|
| `alias` | oui | Autre écriture du nom. | `RUBAN NOIR` |
| `id_equipe` | oui | `id_equipe` de l'équipe (onglet Equipes). | `futsal-m-ruban-noir` |
| `source` | non | Où cette écriture a été vue (note pour les bénévoles). | `Nom écrit dans Matchs` |

Autres noms de colonnes acceptés : `equipe_id`, `commentaire`.

## 5. `Lieux`

**Sans cet onglet**, l'application lit `config/lieux.json` : nom, adresse et position des stades et salles. Le lieu de chaque match s'écrit dans `Matchs`, colonne `lieu`.

Stades, gymnases, salles.

| Colonne | Obligatoire | Description | Exemple |
|---|---|---|---|
| `id` | oui | Identifiant. | `stade-exemple` |
| `nom` | oui | Nom affiché. | `Stade exemple` |
| `commune` | non | Commune. | `Cayenne` |
| `adresse` | non | Adresse. | `1 rue Exemple` |
| `latitude`, `longitude` | non | Coordonnées GPS (point décimal), pour le lien « Voir sur la carte ». Dans Google Maps : appui long sur le lieu, puis copier les deux nombres. | `4.9372` / `-52.3260` |

## 6. `Matchs`

Un match par ligne. C'est l'onglet le plus utilisé.

| Colonne | Obligatoire | Description | Exemple |
|---|---|---|---|
| `id` | oui | Identifiant unique. | `m001` |
| `competition_id` ou `competition` | oui | `id` de la compétition, **ou son nom** (colonne `competition`, avec la colonne `sport`). | `Régional 1` |
| `sport` | si `competition` | Sport, quand la compétition est donnée par son nom. | `football` |
| `journee` ou `tour_journee` | non | `J1`, `J2`… (affiché « Journée 1 ») ou texte libre pour les coupes. | `1er tour` |
| `date` + `heure_guyane` | oui (ou `date_utc`) | Date et heure **de Guyane** du coup d'envoi. | `2026-12-08` / `19:00` |
| `date_utc` | ou | Date et heure **UTC** du coup d'envoi (à la place des deux colonnes précédentes). | `2026-12-08T22:00:00Z` |
| `domicile` | oui | Équipe qui reçoit (nom, nom court, id ou alias). | `Équipe A` |
| `exterieur` | oui | Équipe qui se déplace. | `AS Équipe B` |
| `lieu` | non | Nom du stade ou de la salle, écrit comme dans `config/lieux.json` : la fiche ajoute l'adresse et la carte. Un nom inconnu est affiché tel quel. | `Hall Kévin Séraphin` |
| `lieu_id` | non | Lieu du match (identifiant de l'onglet Lieux) ; passe avant `lieu`. | `stade-exemple` |
| `score_dom`, `score_ext` | si joué | Score (au volley : nombre de sets). Pour un match **en cours**, le score du moment. | `2` / `1` |
| `tab_dom`, `tab_ext` | non | Tirs au but (coupes). | `4` / `3` |
| `detail` | non | Détail libre, par exemple les sets au volley. | `25-20 23-25 25-18 25-22` |
| `statut` | oui | Un des mots ci-dessous. | `termine` |
| `forfait` | si forfait | Qui déclare forfait : `dom`, `ext` ou `les_deux`. | `ext` |
| `source_id` | non | D'où vient le score (onglet Sources). Si vide : la source de la compétition. | `src-ligue-foot` |
| `maj_utc` | conseillé | Date et heure UTC de la dernière modification de la ligne. Affichée sous chaque score. | `2026-12-09T00:30:00Z` |
| `commentaire` | non | Explication affichée sur la fiche (raison d'un report…). | `Terrain impraticable` |

**Précisions dans le statut** (format de votre feuille) : entre crochets, le côté concerné (`dom` ou `ext`) et la raison ; entre parenthèses, les tirs au but.

| Écrit dans `statut` | Compris comme |
|---|---|
| `terminé (TAB 4 - 5)` | Terminé, tirs au but 4 à 5 |
| `forfait domicile` ou `forfait extérieur` | **Le plus simple** : forfait de l'équipe qui reçoit (domicile) ou de l'équipe qui se déplace (extérieur). `double forfait` : les deux équipes. |
| `forfait général domicile` ou `forfait général extérieur` | Forfait général de l'équipe indiquée (même effet que la ligne suivante). |
| `forfait [dom:FORFAIT GÉNÉRAL]` | Forfait général de l'équipe à domicile. Ses matchs déjà datés dans le futur ne comptent au classement qu'une fois leur date passée. |
| `terminé [dom:FORFAIT]` ou `forfait [ext:FO]` | Forfait de l'équipe indiquée |
| `terminé [ext:PÉNALITÉ]` ou `forfait [dom:PE]` | Match perdu par pénalité par l'équipe indiquée, **même si le score affiché est 0-0** |
| `reporté [dom:REPORTÉ]` | Reporté |
| `reporté [dom:ARRÊTÉ]` | Reporté, précision « match arrêté » |
| `forfait` seul | Forfait, mais **sans savoir de quelle équipe** : signalé comme erreur et non compté (sauf si le score, par exemple 3-0, permet de le deviner). Écrivez plutôt `forfait domicile` ou `forfait extérieur`. |

Un match dont la date est passée mais qui est encore `à venir` s'affiche « Résultat en attente » dans les résultats.

**Statuts** (avec ou sans accents) :

| Statut | Affichage | Compte au classement ? |
|---|---|---|
| `a_venir` (ou vide) | heure du match | non |
| `en_cours` | ● En cours (rouge) + score | non |
| `termine` | Terminé + score | **oui** |
| `reporte` | ⚠ Reporté (orange) | non |
| `annule` | ⚠ Annulé (orange) | non |
| `forfait` | Forfait + vainqueur | **oui** (colonne `forfait` obligatoire) |
| `remis` | ⚠ Remis (orange) | non |
| `interrompu` | ⚠ Interrompu (orange) | non |

## 7. `Classements`

**Facultatif.** Le classement officiel publié par la ligue. S'il existe pour une compétition, il est affiché **en priorité**. L'application le compare à son propre calcul et affiche un encadré ⚠ en cas d'écart (points, matchs joués ou rang).

| Colonne | Obligatoire | Description | Exemple |
|---|---|---|---|
| `competition_id` | oui | Compétition. | `foot-r1` |
| `rang` | oui | Rang officiel. | `1` |
| `equipe` | oui | Équipe (nom, id ou alias). | `Équipe C` |
| `points` | oui | Points officiels. | `23` |
| `joues`, `gagnes`, `nuls`, `perdus` | non | Matchs joués, gagnés, nuls, perdus. | `6` |
| `pour`, `contre` | non | Buts (points, sets) marqués et encaissés. | `14` / `4` |
| `source_id` | conseillé | Source du classement. | `src-ligue-foot` |
| `maj_utc` | conseillé | Date UTC du classement officiel. | `2026-12-06T12:00:00Z` |

## 8. `Actus`

Titres d'articles avec un lien vers le site du média. **Seul le titre** est repris, jamais le texte de l'article. Ne remplissez cet onglet qu'avec l'accord des médias.

| Colonne | Obligatoire | Description | Exemple |
|---|---|---|---|
| `id` | non | Identifiant. | `a1` |
| `date_utc` | oui | Date de publication (UTC). | `2026-12-08T11:00:00Z` |
| `titre` | oui | Titre de l'article. | `Titre fictif…` |
| `media` | oui | Nom du média. | `Média exemple` |
| `url` | oui | Adresse de l'article (commence par `https://`). | `https://example.com/article-1` |
| `sport_id` | non | Sport concerné (vide = tous sports). | `football` |
| `a_la_une` | non | `oui` pour l'afficher sur l'accueil (les 3 plus récents). | `oui` |
| `photo` | non | Nom d'une photo du dossier `photos/` (colonne `photo` de `donnees-a-coller/photos.csv`, ex. `gold-cup-2025`). Jamais une adresse web. Vide : sur la carte « À la une » de l'accueil, photo de décor du même sport (sinon pictogramme) ; dans la liste des actus, pas de photo. Voir [photos/LISEZMOI.md](../photos/LISEZMOI.md). | `une-futsal` |
| `credit_photo` | conseillé avec une photo | Nom du photographe : « © nom » s'affiche sous la photo. Vide : rien ne s'affiche. | `Photographe exemple` |

## 9. `Sportifs`

Fiches des sportifs guyanais qui jouent hors de Guyane (page Ailleurs). **Chaque ligne devient une fiche** : l'association choisit qui elle fiche. Photo facultative : seulement une photo que l'association a le droit d'utiliser (accord du sportif et du photographe), déposée dans `photos/`. Pas de données personnelles sensibles (pas de date de naissance complète, pas d'adresse).

| Colonne | Obligatoire | Description | Exemple |
|---|---|---|---|
| `id` | oui | Identifiant. | `s1` |
| `nom` | oui | Prénom et nom. | `Alex Exemple` |
| `sport_id` | oui | Sport. | `football` |
| `poste` | non | Poste ou spécialité. | `Milieu de terrain` |
| `club` | non | Club actuel. | `Club exemple FC` |
| `championnat` | non | Championnat ou niveau. | `2e division` |
| `pays` | oui | Pays du club (sert au filtre). | `France` |
| `ville` | non | Ville du club. | `Ville exemple` |
| `commune_origine` | non | Commune d'origine en Guyane. | `Cayenne` |
| `presentation` | non | Deux ou trois phrases écrites par l'association. | `Formé à l'Équipe A.` |
| `lien` | non | Lien vers une fiche officielle (club, fédération). | `https://example.com/fiche-1` |
| `a_la_une` | non | `oui` pour l'afficher sur l'accueil. | `oui` |
| `source_id` | non | Source des informations. | `src-yanasports` |
| `statut` | non | Laissez vide (ou `publié`) pour afficher la fiche. `masqué` ou `brouillon` la cache sans l'effacer. | `publié` |
| `maj_utc` | conseillé | Date UTC de la dernière vérification. | `2026-12-01T12:00:00Z` |
| `prochain_date` | non | Date du prochain match (JJ/MM/AAAA). Sert au bloc « Ailleurs ce week-end ». | `19/12/2026` |
| `prochain_heure_guyane` | non | Heure du coup d'envoi **en heure de Guyane** (HH:MM). | `16:00` |
| `prochain_adversaire` | non | Adversaire. | `Club Y` |
| `lien_direct` | non | Lien officiel pour suivre le match (ligue, club). | `https://…` |
| `photo` | non | Nom d'une photo du dossier `photos/` (colonne `photo` de `donnees-a-coller/photos.csv`, ex. `gold-cup-2025`). Jamais une adresse web. Vide : pas de photo (jamais de photo de décor ici : on ne montre pas d’autres personnes à leur place). Voir [photos/LISEZMOI.md](../photos/LISEZMOI.md). | `alex-exemple` |
| `credit_photo` | conseillé avec une photo | Nom du photographe : « © nom » s'affiche sous la photo. Vide : rien ne s'affiche. | `Photographe exemple` |

## 10. `Rencontres`

Épreuves **sans score d'équipe**, surtout les meetings et cross d'athlétisme.

| Colonne | Obligatoire | Description | Exemple |
|---|---|---|---|
| `id` | oui | Identifiant. | `r1` |
| `nom` | oui | Nom de l'épreuve. | `Meeting exemple de Cayenne` |
| `sport_id` | oui | Sport. | `athletisme` |
| `competition_id` | non | Compétition (type `meeting`). | `athle-meetings` |
| `date_utc` | oui | Date et heure UTC. | `2026-11-22T18:00:00Z` |
| `lieu_id` | non | Lieu. | `stade-exemple` |
| `statut` | oui | Mêmes mots que pour les matchs. | `termine` |
| `resultats` | non | Résumé court des résultats. | `100 m : 1. Athlète A` |
| `lien_resultats` | non | Lien vers les résultats complets. | `https://example.com/resultats-1` |
| `source_id` | non | Source. | `src-ligue-athle` |
| `maj_utc` | conseillé | Dernière mise à jour UTC. | `2026-11-22T23:00:00Z` |

## 11. `Sources`

D'où viennent les informations. Rappelée discrètement : une seule ligne en bas de chaque page de compétition (« Scores : FFF · mis à jour le 15 déc. »), la dernière ligne de la fiche d'un match, et la page Plus › Sources des données.

| Colonne | Obligatoire | Description | Exemple |
|---|---|---|---|
| `id` | oui | Identifiant. | `src-ligue-foot` |
| `nom` | oui | Nom complet (fiche du match, page Sources des données). | `Ligue de football` |
| `nom_court` | non | Nom court du bas de page. Si vide : le sigle de fédération trouvé dans `nom` (FFF, FFBB…), sinon `nom`. | `LFG` |
| `type` | non | `ligue`, `club`, `media`, `association`… | `ligue` |
| `url` | non | Site de la source. | `https://example.com` |

## 12. `Evenements`

Le bandeau « Événement à venir » en haut de l'accueil, avec son compte à rebours. Modèle à importer : [`modeles/Evenements.csv`](../modeles/Evenements.csv) (en-têtes et **une ligne d'exemple** dont le titre commence par « EXEMPLE » : l'application l'ignore, supprimez-la).

| Colonne | Obligatoire | Description | Exemple |
|---|---|---|---|
| `titre` | oui | Nom de l'événement, tel qu'il sera affiché. | `Barrages de la Gold Cup` |
| `sport` | non | Nom ou identifiant du sport (`Football`, `futsal`…). Sert au pictogramme, à la photo de décor et au lien vers la page du sport. | `Football` |
| `date_debut` | non | Premier jour, `AAAA-MM-JJ` (ou `JJ/MM/AAAA`). Vide : pas de compte à rebours. | `2027-03-13` |
| `date_fin` | non | Dernier jour, `AAAA-MM-JJ`. **Vide : même jour que le début.** | `2027-03-15` |
| `date_texte` | non | Date en toutes lettres quand on ne connaît pas le jour exact : affichée **à la place** des dates, sans compte à rebours. | `Mars 2027` |
| `lieu` | non | Lieu, tel qu'il sera affiché. Vide : rien. | `Stade exemple` |
| `lien` | non | Adresse du programme ou de la billetterie (commence par `https://`). Vide : le bouton mène à la page du sport, ou n'apparaît pas. | `https://example.com/programme` |
| `photo` | non | Nom d'une photo préparée (voir [photos/LISEZMOI.md](../photos/LISEZMOI.md)), jamais une adresse web. Vide : photo de décor du sport, sinon motif de la charte. | `gold-cup-2025` |
| `credit_photo` | conseillé avec une photo | « © nom » sous la photo. Vide : rien. | `Photographe exemple` |
| `a_la_une` | oui | `oui` pour afficher l'événement sur l'accueil ; `non` pour le garder en réserve. | `oui` |

**Ce qui s'affiche**
- Un seul événement à la fois : parmi ceux marqués `oui` et pas encore terminés, celui qui a la date de début la plus proche ; un événement sans date précise (`date_texte` seul) passe après ceux qui ont une date.
- Compte à rebours : « J-30 », … « J-1 » (la veille), « Aujourd'hui » le premier jour, « En cours » les jours suivants jusqu'à `date_fin`. Le lendemain de la fin, le bandeau disparaît tout seul (ou laisse la place à l'événement suivant).
- Les jours sont comptés à l'heure de Guyane.
- Une date impossible (31/02, mois 13…) ou une fin avant le début est signalée dans *Plus › Vérifier la feuille*.

**Tant que l'onglet n'existe pas ou est vide**, l'application lit le fichier `config/evenements.json` : un tableau d'objets avec les mêmes colonnes. Il contient aujourd'hui un seul événement : « Barrages de la Gold Cup », Football, `date_texte` « Mars 2027 », `a_la_une` « oui », **sans date précise, sans lieu, sans adversaire** (aucune de ces informations n'est inventée). Dès que l'onglet contient une ligne, c'est l'onglet qui compte. Pour la lecture la plus rapide, publiez-le : [PUBLIER-LES-ONGLETS.md](PUBLIER-LES-ONGLETS.md).
