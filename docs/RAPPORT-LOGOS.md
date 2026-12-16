# Rapport — logos des clubs (nuit du 16 au 17 décembre 2026)

*Rapport en cours d'écriture : il est complété à chaque partie.*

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

## Collecte faite cette nuit (sur l'ordinateur de travail)

J'ai lancé la collecte une fois, ici, le 16 décembre 2026 vers 01 h (heure de Paris). **Résultat : 0 logo trouvé.** L'ordinateur de travail n'a pas accès à Internet en dehors de la feuille Google et des dépôts de logiciels : les 4 sites fédéraux ont répondu « adresse introuvable » (ENOTFOUND). Cela fait **4 requêtes en tout** : une page en panne n'est demandée qu'une fois. Les 148 équipes sont donc dans `logos/introuvables.csv` avec la raison « page de compétition inaccessible ».

**Ce n'est pas un refus des sites** : c'est la limite de cet ordinateur. La collecte doit être lancée **sur votre PC** (voir `logos/LISEZMOI.md`). Elle reprend tout depuis le début, car le fichier `logos/.etat-collecte.json` n'est pas envoyé sur GitHub.

**À savoir avant de la lancer** : plusieurs sites fédéraux affichent leurs pages avec JavaScript, et l'outil ne lance jamais de programme venu du web : il lit seulement le texte des pages. Sur ces sites, il risque de ne pas voir les liens vers les clubs. Les équipes concernées iront dans `introuvables.csv` avec la raison « club introuvable sur les pages de compétition ». Le plus sûr reste alors de déposer vous-même les logos reçus des clubs, ou d'indiquer leur page officielle dans `logos/pages-officielles.csv`.
