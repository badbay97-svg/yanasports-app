# Rapport — logos des clubs (nuit du 15 au 16 décembre 2026)

## En bref

| | |
|---|---|
| Équipes attendues | **148** (`logos/ATTENDUS.csv`) : 48 football, 38 futsal, 32 volley-ball, 16 handball, 14 basket-ball |
| Logos trouvés | **0** : 0 sur les sites des fédérations, 0 sur des sites de clubs, 0 sur Facebook ou Instagram, 0 déposé par vous |
| Rapprochements douteux | **0** (aucun fichier dans `logos/originaux/`) |
| Équipes introuvables | **148**, toutes pour la même raison : « page de compétition inaccessible » (`logos/introuvables.csv`) |
| Erreurs réseau | **4** : une par site fédéral (epreuves.fff.fr, ffhandball.fr, competitions.ffbb.com, ffvb.org), « adresse introuvable » |
| Sites qui ont refusé l'accès | **aucun site n'a refusé** : c'est l'ordinateur de travail qui n'a pas accès à ces sites |
| Durée totale | environ 25 minutes selon l'horloge de l'ordinateur de travail (collecte : moins d'une minute, 4 requêtes) |
| Commits | 4, un par partie (A, B, C, D), plus ce rapport. **Rien n'a été envoyé sur GitHub.** |
| Tests | 218 réussis, 0 échec (`node --test tests/*.test.mjs`) ; contrôle dans le navigateur : 65 sur 65 |

**Ce qu'il vous reste à faire** : lancer la collecte et la préparation sur votre PC (voir `logos/LISEZMOI.md`), puis contrôler la planche `logos/apercu.html`. L'application est prête : dès qu'un logo est en place, il s'affiche. Sinon, les initiales restent.

## Décisions prises sans vous demander

1. **Une ligne par équipe de l'application, pas par club.** L'application distingue déjà les équipes par sport et par catégorie (`handball-f-asc-le-geldar-de-kourou` et `handball-m-asc-le-geldar-de-kourou`). Le nom de fichier attendu est donc l'identifiant de l'équipe (déjà en minuscules, sans accent). Une équipe présente dans plusieurs compétitions n'a qu'une ligne.
2. **Liste des équipes** : l'onglet `Equipes` de la feuille est vide (seulement la ligne d'en-têtes). J'ai utilisé `donnees-a-coller/Equipes.csv` (148 équipes), complété par les noms de l'onglet `Matchs` (lecture seule) et `donnees-a-coller/Alias.csv`. Aucune équipe de plus n'est apparue : les 148 équipes jouent toutes dans au moins une compétition.
3. **Compétitions masquées** (handball Excellence) : comptées dans la liste. Si elles reviennent dans l'application, leurs équipes auront déjà leur logo.
4. **Équipes de démonstration** (`donnees/`, « Équipe A »…) : écartées.
5. **Collecte : seulement des pages officielles, jamais de recherche.** L'outil part de la page de compétition déjà indiquée pour chaque sport dans `config/sources.json` (FFF, FFHandball, FFBB, FFvolley). Il suit seulement les liens **du même site fédéral** dont le texte porte le nom du club. Si la page de départ ne cite pas le club, il descend d'un seul niveau, vers les pages de **ses** compétitions (ou « Guyane »), 2 au plus, lues une seule fois pour toutes les équipes. Il ne devine jamais l'adresse d'un site de club ni d'une page Facebook ou Instagram : ces pages ne sont visitées que si vous les écrivez dans `logos/pages-officielles.csv` (colonnes `id_equipe,type,url`, type = `federation`, `club`, `facebook` ou `instagram`). Le fichier est créé vide.
6. **Image retenue sur une page de club** : d'abord une image dont le texte alternatif porte le nom du club, puis une image marquée « logo », « blason » ou « écusson », sinon l'image de partage de la page (`og:image`). Les images déjà présentes sur la page de départ (bandeau, logo de la fédération) sont écartées. Sur Facebook et Instagram, seule l'image de partage est prise, et seulement si la page s'affiche sans connexion.
7. **Vérification du club** : tous les mots significatifs du nom du club doivent figurer sur la page de l'image. Sinon : rien n'est téléchargé, l'équipe va dans `logos/introuvables.csv` avec la raison.
8. **Politesse** : une requête par seconde au plus, 3 pages de club au plus par équipe, 2 images au plus par équipe. Une source est abandonnée après 5 erreurs de suite. Une page en panne n'est demandée qu'une fois par collecte. En-tête « Yanasports logo import, contact : … » avec l'adresse de `config/contact.json`, sinon simplement « Yanasports ». J'ai créé `config/contact.json` **avec une adresse vide** : je ne publie pas une adresse sans votre accord.
9. **Aucune API fédérale** : les sites de résultats de la FFBB ont des accès techniques (API) ouverts depuis cet ordinateur de travail. J'ai renoncé à les utiliser : ce ne sont pas des pages publiques, et la règle demande des pages publiques. Une première requête de lecture a été bloquée par le contrôle de sécurité de cet ordinateur ; je n'ai pas insisté.
10. **Un fichier déjà présent n'est jamais remplacé** : si `logos/originaux/` contient déjà un fichier au nom de l'équipe, l'équipe est sautée.

11. **Ordre de priorité pour une équipe** (préparation) : d'abord un fichier nommé exactement par son identifiant (déposé ou collecté). Ensuite une ligne de `logos/correspondances.csv` que vous avez écrite. En dernier, un rapprochement de nom **certain**. Si deux fichiers « certains » visent la même équipe, aucun n'est pris : les deux vont dans `logos/a-verifier.csv`.
12. **Un même logo pour les équipes masculine et féminine d'un club** quand le nom du fichier ne précise pas la catégorie (« ASC Tours.png » → `basketball-f-asc-tours` et `basketball-m-asc-tours`). Le même club dans deux sports (football et futsal) est **ambigu** : à vérifier, sauf si le nom du fichier cite le sport (« geldar-futsal.png »).
13. **Colonne du logo** : la feuille a déjà la colonne `logo_url`, que l'application lit comme « logo ». Je l'ai gardée, plutôt que d'ajouter une colonne `logo` qui ne correspondrait plus à l'onglet au moment de coller. `donnees-a-coller/Equipes.csv` reçoit le nom du fichier (`football-m-us-matoury.webp`). Une colonne `logo` n'est ajoutée que si aucune des deux n'existe. Les équipes vues dans Matchs mais absentes de ce fichier ne sont pas ajoutées : l'outil le signale.
14. **Fabrication** : marges blanches ou transparentes retirées, logo centré dans un carré transparent de 96 px (`<id>.webp`) et de 192 px (`<id>-192.webp`, pour les écrans nets et la page d'équipe). Ni couleur ni proportion changée. L'outil prend le plus léger entre « sans perte » et « qualité 90 ». Il ne baisse la qualité que si le fichier dépasse 8 Ko, et le signale s'il n'y arrive pas. Une image de moins de 128 px déposée par vous est utilisée quand même, avec un avertissement. Le SVG est copié après nettoyage, ou refusé.
15. **Aucun fichier à vous n'est modifié ni supprimé** : l'outil ne remplace ou ne supprime que les fichiers qu'il a lui-même fabriqués (colonne `logo` de `ATTENDUS.csv`). Un `logos/<id>.webp` ou `.svg` déposé directement est utilisé tel quel. Les anciens dépôts `logos/<id>.png` servent d'original.
16. **Refus** : la planche ne propose « refuser » que pour les logos venus du web. Les logos que vous avez déposés sont à vous, et vous les retirez simplement de `logos/originaux/`. Un refus enlève le logo affiché et remet les initiales. L'original reste dans `logos/originaux/`, et la collecte ne le retélécharge donc pas. La planche garde les refus déjà faits dans le `refus.csv` qu'elle télécharge.
17. **Essai de la préparation** : je l'ai essayée avec 5 images **factices** (cercles « TEST »), que j'ai supprimées ensuite. Résultat : 1 rattachement par identifiant, 1 rattachement certain (M et F), 1 douteux, 1 ambigu, 1 SVG copié, puis 1 refus appliqué. Aucun de ces fichiers n'est enregistré.

18. **Pastille du logo** : rond clair (blanc, même en thème sombre), trait fin, 4 px de marge. Elle mesure 44 px sur les cartes de match, 64 px sur la fiche d'un match (taille déjà en place) et 96 px sur la page d'une équipe. Le texte alternatif est le nom de l'équipe. La pastille reste cachée aux lecteurs d'écran, car le nom est déjà écrit à côté : sans cela, il serait lu deux fois.
19. **Classements** : petit logo de 24 px devant le nom, seulement si au moins une équipe du classement a un logo. Les équipes sans logo gardent une place vide, pour que les noms restent alignés. Pas d'initiales dans les tableaux : la colonne doit rester étroite sur téléphone.
20. **Jamais d'image cassée** : si la version 192 px manque, l'application garde la 96 px ; si le fichier manque, l'image est retirée et les initiales reviennent. Vérifié dans un vrai navigateur.
21. **Démonstration** (`?demo`, captures) : 8 écussons **fictifs** dessinés exprès (formes géométriques sans texte) dans `logos/demo/`. Équipes E et F sans logo, pour montrer les initiales.
22. **Phrase sur les logos** (page Plus, en bas) : cachée, car l'adresse de `config/contact.json` est vide. Pour l'afficher, écrivez votre adresse dans ce fichier. Une adresse e-mail devient un lien.
23. **Hors ligne** : le service worker passe en version 6. Les logos suivent la règle « réseau d'abord » de tous les fichiers : un logo vu une fois reste visible sans connexion. Je n'ai pas mis les 148 logos dans la liste préchargée, pour ne pas alourdir la première ouverture.

## Collecte faite cette nuit (sur l'ordinateur de travail)

J'ai lancé la collecte une fois, ici, le 16 décembre 2026 vers 2 h (heure de Paris). **Résultat : 0 logo trouvé.** L'ordinateur de travail n'a pas accès à Internet en dehors de la feuille Google et des dépôts de logiciels : les 4 sites fédéraux ont répondu « adresse introuvable » (ENOTFOUND). Cela fait **4 requêtes en tout** : une page en panne n'est demandée qu'une fois. Les 148 équipes sont donc dans `logos/introuvables.csv` avec la raison « page de compétition inaccessible ».

**Ce n'est pas un refus des sites** : c'est la limite de cet ordinateur. La collecte doit être lancée **sur votre PC** (voir `logos/LISEZMOI.md`). Elle reprend tout depuis le début, car le fichier `logos/.etat-collecte.json` n'est pas envoyé sur GitHub.

**À savoir avant de la lancer** : plusieurs sites fédéraux affichent leurs pages avec JavaScript, et l'outil ne lance jamais de programme venu du web : il lit seulement le texte des pages. Sur ces sites, il risque de ne pas voir les liens vers les clubs. Les équipes concernées iront dans `introuvables.csv` avec la raison « club introuvable sur les pages de compétition ». Le plus sûr reste alors de déposer vous-même les logos reçus des clubs, ou d'indiquer leur page officielle dans `logos/pages-officielles.csv`.

## Ce qui a été fait, partie par partie

- **A — liste des équipes** : `outils/preparer-logos.mjs` écrit `logos/ATTENDUS.csv` (équipe, nom court, sport, compétitions, fichier attendu, statut).
- **B — collecte** : `outils/collecter-logos.mjs` (à lancer sur votre PC), `config/contact.json`, `logos/pages-officielles.csv`, `logos/SOURCES.csv`, `logos/introuvables.csv`, `logos/COLLECTE.md` (compte rendu de la dernière collecte).
- **C — préparation** : rattachement des fichiers (`a-verifier.csv`, `correspondances.csv`), logos de 96 et 192 px, colonne `logo_url` de `donnees-a-coller/Equipes.csv`, refus (`refus.csv`), planche `logos/apercu.html`.
- **D — affichage** : pastilles des cartes de match, de la fiche du match, de la page d'équipe et des classements ; phrase de la page Plus ; service worker v6 ; tests (`tests/logos.test.mjs`, contrastes) ; captures 390 × 844 en clair et en sombre dans `captures/apres/logos-*.png`, avec les logos fictifs de démonstration.

## Points à vérifier par vous

- **Adresse de contact** : `config/contact.json` est vide. La phrase « Retrait sur simple demande » ne s'affiche donc pas, et l'outil de collecte se présente simplement comme « Yanasports ».
- **Résultat probable sur votre PC** : certains sites fédéraux construisent leurs pages avec JavaScript, et l'outil n'exécute jamais de programme venu du web. Il est donc possible que peu de logos soient trouvés. Dans ce cas, le plus simple et le plus sûr reste de déposer les logos reçus des clubs.
- La feuille Google n'a pas été modifiée. `charte/logo.*` n'a pas été touché.

## Après la première collecte sur le PC (16 décembre 2026)

Résultat sur le PC : 0 logo, 148 équipes introuvables, aucune erreur et aucun refus d'accès. Analyse :

- **Basket (FFBB)** : les pages des clubs ont bien été trouvées. Les images y sont servies au format AVIF, que l'outil refusait. Correction : l'outil demande au même serveur la même image en WebP, un réglage que ce serveur prévoit. Autre point : la même image apparaissait pour 11 clubs. C'est une image générique (image par défaut ou logo de la ligue), pas leur logo. Correction : une image trouvée chez plusieurs clubs est maintenant refusée pour tous. J'ai aussi corrigé une erreur : une page sans image de partage était prise pour une image.
- **Football et futsal (FFF)** : le site des épreuves construit ses pages avec JavaScript. Depuis l'ordinateur de travail, il renvoie même une page « Momentanément indisponible » : c'est un blocage des outils automatiques. **Je n'insiste pas** (règle : aucun contournement). Pas de collecte automatique possible pour ces 86 équipes.
- **Handball (FFHandball)** : la page de la ligue ne contient pas la liste des compétitions ni des clubs. Elle les charge ensuite par un accès technique (API). J'applique la même règle que pour la FFBB : pas d'API. Pas de collecte automatique possible pour ces 16 équipes.
- **Volley (FFvolley)** : les résultats régionaux sont sur un autre site officiel de la FFvolley (ffvbbeach.org, ligue de Guyane). Ces pages de résultats ne montrent en principe pas de logo de club. Je ne l'ai pas ajouté à l'outil.
- Pour regarder ces sites, j'ai demandé et obtenu l'accès en lecture à epreuves.fff.fr, www.ffhandball.fr et www.ffvb.org depuis l'ordinateur de travail. J'ai lu une seule page par site.

**Conséquence** : la collecte automatique ne peut servir que pour le basket. Pour les autres sports, il reste deux voies : les logos que les clubs vous envoient (à déposer dans `logos/originaux/`), ou l'adresse de leur site officiel dans `logos/pages-officielles.csv`.
