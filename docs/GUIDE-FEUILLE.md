# Que faire dans la feuille Google Sheets, et pourquoi

Ce guide est écrit pour quelqu'un qui ne code pas. Le détail de chaque colonne se trouve dans [COLONNES.md](COLONNES.md).

## Comment l'application et la feuille travaillent ensemble

L'application ne contient **aucun résultat**. À chaque ouverture, elle **lit votre feuille** (sans jamais la modifier) puis affiche ce qu'elle y trouve. Les adresses de lecture sont dans `config/sources.json` : voir [MISE-EN-LIGNE.md](MISE-EN-LIGNE.md) pour brancher un nouvel onglet.

- Quand vous changez la feuille, l'application change aussi : chez le public, dans les 5 minutes.
- Pour voir le changement tout de suite : dans l'application, ouvrez **www.yana-sports.com/#/plus/verification** (page « Vérifier la feuille », hors menu), puis touchez **Relire la feuille maintenant**.
- Cette même page liste **tout ce qui ne va pas** dans la feuille, avec le numéro de la ligne concernée. C'est votre tableau de bord.

## 1. L'onglet `Equipes` (facultatif pour la V0)

**Tant que l'onglet est vide**, l'application crée chaque équipe à partir du nom écrit dans `Matchs`. Tout fonctionne : pages d'équipe, classements, équipes suivies.

**Le risque :** une faute de frappe crée une fausse équipe (« A.S.C. KARIB » et « A.S.C. KARIBE », par exemple). La page **www.yana-sports.com/#/plus/verification** (page « Vérifier la feuille », hors menu) liste les **noms qui se ressemblent** : corrigez l'écriture dans `Matchs` si c'est la même équipe.

**Quand vous remplirez `Equipes`** (plus tard, avec le fichier `Equipes-a-importer.csv`), l'application ne créera plus rien toute seule : chaque nom inconnu sera signalé, avec sa ligne. Colonnes utiles en plus :

- `logo` : `oui` si un logo autorisé est déposé dans le dossier `logos/` (voir `logos/LISEZMOI.md`) ;
- `couleur` : couleur de la pastille, ex. `#0b5137` (facultatif).

## 1 ter. Lieu des matchs

Fichier `config/lieux.json` : Stades et salles : nom, adresse, commune, latitude, longitude (sans coordonnées, la carte cherche par le nom). Le lieu de chaque match est écrit dans la feuille, onglet Matchs, colonne « lieu », avec le même nom qu'ici ; un nom absent d'ici est affiché tel quel, sans adresse. autres_noms : anciennes écritures encore présentes dans la feuille, remplacées à l'affichage par « nom ». Relevé sur les sites des fédérations le 22 décembre 2026.

Colonne `lieu` de l'onglet `Matchs` : le nom du stade ou de la salle. Les noms connus, avec leur adresse, sont dans `config/lieux.json`. **À chaque relevé** : ajoutez le lieu des nouveaux matchs, et corrigez ou videz celui d'un match reporté ou déplacé.

Où le lire : fiche du match sur le site de la FFF et de la FFHandball ; calendrier de la FFBB ; export du calendrier de la FFvolley (il donne aussi la salle des matchs joués). Même lieu, plusieurs écritures : « Vieux Chemin », « Hall de Montjoly » et « Hardjopawiro » = Hall Freddie et Yvane Hardjopawiro ; « CSD » = Centre sportif départemental Georges Donzenac ; « PEB » = Gymnase Paul-Émile Bienvenu ; « Complexe Kourou » et « Gymnase du complexe omnisports » = Complexe omnisports de Kourou.

## 1 quater. Classements : coller aux classements officiels

Décision du 22 décembre 2026. À chaque relevé, comparez points, buts et ordre avec le classement officiel. S'il reste un écart, il se règle dans `config/regles-classement.json`, partie `competitions` : `points_retires` (points enlevés à une équipe, chiffre du site officiel) et `resultats_retenus` (match compté autrement que son score). L'application le dit sous le tableau, sans motif. Notez chaque supposition dans la page Notion « Infos à préciser auprès des ligues ».

## 1 quinquies. Matchs passés sans résultat : « reporté »

Match qui n'a pas eu lieu, sans décision connue de la ligue (nouvelle date ou forfait) : écrire « non joué ». Il ne compte pas au classement.

- **Règle de l'association (22 décembre 2026) :** un match de septembre à novembre passé, sans score ni autre mention, est affiché « Reporté ». Sa fiche dit « Match reporté à une date ultérieure. La nouvelle date n'est pas encore connue. » Décembre n'est pas concerné. Un match qui porte déjà une mention (« score à vérifier », forfait…) n'est pas touché.
- **Le mieux :** écrire `reporté` dans la colonne `statut` de la feuille. Quand la nouvelle date est connue, changer la date et remettre `à venir`.
- **Sans toucher la feuille :** une ligne dans `config/corrections.json` (compétition, date et équipes écrites comme dans la feuille). Elle ne sert que si la feuille dit encore « à venir » : un score, un statut ou une nouvelle date dans la feuille l'emporte toujours. Un nouveau relevé qui réécrit « à venir » ne la défait pas.
- Le même fichier accepte un score reçu avant la mise à jour de la feuille : `"statut": "terminé", "score_dom": 20, "score_ext": 32`. À recopier ensuite dans la feuille.
- Il corrige aussi un `forfait` sans équipe précisée. Montjoly F.C. au futsal, 23 octobre et 15 novembre : reports confirmés par Miky le 22 décembre (le club jouait au niveau national).
- Scores de handball du 17 au 19 décembre : visuels de la ligue, envoyés par Miky le 22 décembre.
- **Match dont le jour n'est pas fixé** (liste `ajouts` de `config/corrections.json`) : `"date": ""`, `"date_texte": "7, 8 ou 9 janvier 2027"` (affiché) et `"date_approx": "2027-01-07"` (premier jour possible, pour le tri). Quand la date est connue : remplir `date` et `heure_guyane`, retirer les deux autres, garder `id`. Heure vide : « Heure ? ».
- La liste est visible dans **www.yana-sports.com/#/plus/verification** (page « Vérifier la feuille », hors menu).

## 1 sexies. Noms affichés des compétitions

La feuille garde les noms des fédérations (« Régional 1 », « Féminin Régional 1 »). L'application affiche « Régional 1 masculine » et « Régional 1 féminine », ou « Régional 1 M » et « Régional 1 F » là où la place manque. **Équité (décision de Miky, 23 décembre 2026) :** le genre est écrit pour tout le monde, dans tous les sports et toutes les coupes : « Handball masculin » comme « Handball féminin », « Coupe de Guyane masculine ». Dans les menus, le féminin vient juste après le masculin du même niveau.

Réglage : `noms_competitions` dans `config/sources.json`. Écriture : `"nom de la feuille": ["nom complet", "nom court", "nom développé"]`. Le nom développé est facultatif : il s'affiche sous le titre de la compétition et dans la fiche du match (exemple : « Coupe de la CTG masculine » s'affiche « Coupe de Guyane masculine », et « Coupe de Guyane de la CTG masculine » dans le détail). `[]` si le nom de la feuille convient ; sans nom court, « masculine » devient M et « féminine » devient F à la fin. L'ordre des lignes est l'ordre des menus.

**Coupes de France :** seul le parcours des clubs guyanais est saisi (US Sinnamary au basket féminin, Montjoly F.C. au futsal masculin). Heure de Guyane dans la feuille : pour un match dans l'Hexagone, retirer 4 heures en hiver, 5 en été. Ne renommez pas les compétitions dans la feuille : les barèmes et les liens des matchs s'appuient sur ces noms.

## 1 septies. « Aller et retour chez la même équipe » n'est pas un doublon

**Vérifier la feuille** signale à part les affiches prévues deux fois chez la même équipe (exemple : C.S.C. de Cayenne – E.J. Balate, 14 novembre et 13 mars). Ce sont deux matchs différents : ne supprimez rien. Un vrai surplus apparaît sous « Matchs en trop ».

## 1 bis. Noms des équipes : pas de numéro

**Règle (décision de l'association, 21 décembre 2026).** On raisonne par club, sport et genre (féminin si le nom de la compétition contient « féminin », sinon masculin).

1. Le club n'a **qu'une équipe** dans ce sport et ce genre : son nom **sans numéro**. `BR KOUROU 3` au futsal féminin s'affiche « BR KOUROU ».
2. Le club a **une équipe première et une réserve** dans deux divisions : la première garde le nom, la réserve prend **2**. `BR KOUROU 4` au futsal Régional 2 s'affiche « BR KOUROU 2 ».
3. **Volley** : la ligue numérote des équipes distinctes dans la même catégorie. Les numéros restent (`USLM 1`, `USLM 2`, `USLM 3`).

**Pour un relevé des résultats : recopiez les noms des fédérations tels quels dans `Matchs`.** Ne renommez rien dans la feuille. La traduction se fait dans l'application, avec le fichier `config/clubs.json` : un nouveau relevé qui ramène « BR KOUROU 3 » donne toujours « BR KOUROU ». Les liens de matchs déjà partagés ne changent pas non plus.

**Un nom numéroté nouveau** (nouvelle saison, nouvelle équipe) est affiché tel quel et signalé dans **www.yana-sports.com/#/plus/verification** (page « Vérifier la feuille », hors menu) : « Nom numéroté … pas encore classé ». Ajoutez alors une ligne dans `config/clubs.json`, partie `noms`, au bon sport et au bon genre :

- numéro à retirer : `"BR KOUROU 3": "BR KOUROU"` ;
- vraie réserve : `"MONTJOLY F.C. 2": "MONTJOLY F.C. 2"` (la même écriture des deux côtés).

Si un nom affiché change, ajoutez aussi l'ancien et le nouvel identifiant dans `anciens_identifiants` : les personnes qui suivent l'équipe continuent de la suivre.

**Clubs.** Les équipes qui portent le même nom sont réunies sur une page de club. Si un club s'écrit autrement selon le sport (`USLM` au volley, `USL MONTJOLY` au basket), la partie `clubs` du même fichier les réunit. La colonne facultative `club` de l'onglet `Equipes` passe avant ce fichier.

**Onglet `Alias`.** Il reste vide pour l'instant : l'application ne s'en sert que si `Equipes` est rempli aussi. `donnees-a-coller/Alias.csv` contient déjà les écritures des fédérations, prêtes à importer avec `Equipes.csv`.

## 2. Les forfaits : défaite à 0 point

**Règle (décision de l'association, 15 décembre 2026) :** un forfait compte comme une **défaite à 0 point** pour l'équipe qui a déclaré forfait. L'autre équipe gagne le match (3 points en football ; 4 points en futsal et handball).

**Pour que le match compte, la feuille doit dire quelle équipe a déclaré forfait.** Sinon le match n'est **pas compté**, et un encadré sous le classement le liste : « Classement calculé sans N matchs (forfait sans équipe précisée) ». La liste complète est dans **www.yana-sports.com/#/plus/verification** (page « Vérifier la feuille », hors menu) et dans le rapport de `outils/audit.mjs`.

Une compétition peut suivre une autre règle (match « à rejouer », non compté) : une ligne dans `config/regles-classement.json`, partie `competitions` (`"forfait_compte": false`).

**Comment préciser le côté** (colonne `statut`) :

| Ce qui s'est passé | Ce qu'il faut écrire |
|---|---|
| L'équipe de la colonne `domicile` (celle qui reçoit) a déclaré forfait | `forfait domicile` |
| L'équipe de la colonne `exterieur` (celle qui se déplace) a déclaré forfait | `forfait extérieur` |
| Les deux équipes ont déclaré forfait | `double forfait` |
| Forfait général d'une équipe | `forfait général domicile` ou `forfait général extérieur` |

**Astuce pour trouver une ligne :** la colonne `statut` est la colonne **H**. En haut à gauche de la feuille, à gauche de « fx », cliquez dans la petite case. Tapez par exemple `H260`, puis appuyez sur Entrée : vous êtes sur la bonne case.

### Une équipe en forfait général : la retirer

Quand la ligue déclare une équipe en forfait général, ajoutez une ligne dans `config/sources.json`, partie `equipes_retirees` : le nom exact de la compétition et le nom de l'équipe écrit dans la feuille. Tous ses matchs dans cette compétition disparaissent de l'application, joués compris, et ne comptent plus au classement, comme à la FFF. Rien n'est à effacer dans `Matchs`, et ses prochains forfaits ne sont plus à saisir.

Une équipe engagée aussi en coupe a une ligne par compétition. Pour remettre une équipe, retirez ses lignes.

Retirées au 22 décembre 2026 : Regina A.C. (futsal masculin : Futsal Régional 2 et Coupe de Guyane futsal) et Loya F.C. (football, Régional 3). Leurs autres équipes restent.

## 3. Avant de remplir `Actus` ou `Sportifs_exterieur`

**Pourquoi ?** Dans ces onglets, tous les titres de colonnes sont collés dans la seule case A1. L'application arrive à les lire, mais vous ne voyez pas les colonnes où taper.

**Comment faire :** tant que l'onglet est vide, importez le fichier d'en-têtes correspondant : `Actus-entetes.csv` ou `Sportifs_exterieur-entetes.csv`. Procédez comme pour `Equipes`, avec **Remplacer la feuille actuelle**.

### Les fiches des sportifs (onglet `Sportifs_exterieur`)

- **Chaque ligne devient une fiche.** C'est vous qui choisissez qui vous fichez.
- **Prochain match** (pour « Ailleurs ce week-end ») : colonnes `prochain_date` (JJ/MM/AAAA), `prochain_heure_guyane` (HH:MM, heure de **Guyane**), `prochain_adversaire`, et `lien_direct` (lien officiel pour suivre le match). Facultatif.
- Pour cacher une fiche sans l'effacer, écrivez `masqué` dans `statut`.
- L'accueil montre, dans « Ailleurs ce week-end », jusqu'à 3 sportifs dont le prochain match tombe entre vendredi et dimanche.
- `sport` : n'importe quel sport est accepté (rugby, judo…), pas seulement les 6 de l'application.
- Aucune photo n'est affichée.

### Les actus (onglet `Actus`)

- Une actu ne s'affiche **que si `statut_moderation` = `validé`**. Vous pouvez donc préparer une actu, puis la publier en écrivant « validé ».
- `url` doit commencer par `https://`. C'est le lien vers l'article sur le site du média.
- `resume` n'est pas affiché : l'application ne montre que le titre, puis renvoie vers le média.
- N'ajoutez que des articles de médias qui sont d'accord.
- **Sans la feuille :** `config/actus.json` contient les mêmes colonnes. Ses articles s'ajoutent à ceux de l'onglet ; si le même lien est dans les deux, la feuille passe avant. Copiez un bloc `{ … }`, changez les valeurs et gardez une virgule entre deux blocs.
- L'article le plus récent apparaît aussi sur l'accueil, dans « À la une ».

## Ce qu'il ne faut pas changer

- **Le nom des onglets** : `Matchs`, `Equipes`, `Alias`, `Lieux`, `Actus`, `Sportifs_exterieur`.
- **Les titres de la ligne 1** : ce sont les noms des colonnes.
- **La publication** de l'onglet `Matchs` (Fichier › Partager › Publier sur le Web). C'est l'adresse principale de lecture.
- **Le partage** de la feuille (« Tous les utilisateurs disposant du lien », en **Lecteur**) : il sert de lecture de secours. Vous pouvez le retirer si vous préférez que la feuille reste privée : l'application lira alors seulement les onglets publiés.

⚠ Toute personne qui a le lien peut lire la feuille entière. N'y mettez **jamais** un numéro de téléphone, une adresse personnelle ou l'e-mail d'un joueur.

## Pas nécessaire pour l'instant

- **Onglet `Competitions`** : inutile. L'application crée les compétitions à partir des noms de `Matchs`, avec le bon barème : 3-1-0 pour le football ; 4-2-1 pour le futsal et le handball.
- **Source et date de mise à jour** : réglées par sport dans `config/sources.json` (ex. « Site des épreuves de la FFF », relevé le 8 décembre). Une colonne `maj_utc` dans `Matchs` permettra plus tard une date par match.

## Règles de classement (`config/regles-classement.json`)

- Règles de calcul des classements. Un jeu par sport, et si besoin un jeu par compétition (nom exact de la compétition) qui remplace celui du sport. a_confirmer = règle à vérifier dans le règlement officiel.
- Décision du 15 décembre 2026 : un forfait compte comme une défaite à 0 point (forfait_compte = true, forfait_points = 0). L'équipe forfait doit être précisée dans la colonne statut (« forfait domicile », « forfait extérieur ») ou déduite du score ; sinon le match n'est pas compté et il est listé sous le classement. Pour une compétition où un forfait ne doit pas compter : "competitions": { "Nom exact": { "forfait_compte": false } } (le match s'affiche alors « à rejouer »).
- Ordre de départage : points, particulier (points en confrontations directes), difference_particuliere, difference, marques, encaisses, victoires, quotient, nom.
- Pour coller au classement officiel (relevé du 22 décembre 2026) : points_retires = points enlevés à une équipe (chiffre du site officiel) ; resultats_retenus = match compté autrement que le score affiché, dom et ext valant V, N, D, F ou P (pénalité), buts_dom et buts_ext = [pour, contre]. Noms écrits comme dans la feuille. À revoir à chaque relevé ; suppositions à confirmer : page Notion « Infos à préciser auprès des ligues ».

## Adresse de contact (`config/contact.json`)

Adresse de contact de l'association. Elle sert à deux choses : (1) la phrase « Logos : propriété de leurs clubs… Retrait sur simple demande à … » de la page Plus (cachée tant que l'adresse est vide) ; (2) l'en-tête de politesse de l'outil de collecte des logos (outils/collecter-logos.mjs). Laisser "" si vous ne voulez pas la publier.

## Calendriers attendus (audit) (`config/calendriers-attendus.json`)

Nombre de matchs attendus par compétition, pour l'audit (outils/audit.mjs et page « Vérifier la feuille »). Par défaut : aller-retour, chaque équipe reçoit chaque autre équipe une fois, soit n × (n − 1) matchs pour n équipes. Les coupes ne sont pas contrôlées.
