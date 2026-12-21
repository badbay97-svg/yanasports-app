# Logos des clubs — 3e série (21 décembre 2026)

Lecture retenue : recherche club par club dans ton Chrome (extension), sans connexion à aucun compte ; une image n'est gardée que si sa page cite le club et la Guyane (nom de la ligue, « Guyane », 🇬🇫, « 973 » ou une commune de Guyane). Un logo déjà prêt pour un autre sport du même club n'a été réutilisé qu'une fois : pour l'ASJM (volley), section de l'AS La Joyeuse de Montjoly. Pour l'ASL Sport Guyanais et le Geldar de Kourou, l'écusson existant porte le mot « Football » : j'ai pris à la place le logo de leur section volley.

## Résultat : 141 équipes sur 148 ont un logo (69 avant)

| Sport | Avant | Après | Équipes |
|---|---|---|---|
| Volley-ball | 0 | 31 | 32 |
| Handball | 2 | 16 | 16 |
| Basket-ball | 3 | 14 | 14 |
| Futsal | 25 | 36 | 38 |
| Football | 39 | 44 | 48 |
| **Total** | **69** | **141** | **148** |

Provenance des 72 nouveaux logos (une ligne par équipe dans `logos/SOURCES.csv`) :

- 23 viennent des sites des fédérations : FFHandball (12 équipes) et FFBB (11 équipes, comité de Guyane), en 250 à 512 px.
- 8 viennent du site officiel du club (VBC Kourou, Ara de Macouria, FC Soula, Aigles d'Or de Mana).
- 35 viennent de la photo de profil Instagram du club, lisible sans connexion (150 px, donc un peu flou en grand).
- 1 vient de la chaîne YouTube du club (ASC Phoenix).
- 4 viennent de miniatures Google Images, marquées « à vérifier » (ASCJQ ×2, ASCS Maripasoula, RC Maroni).
- 1 réutilise un logo déjà préparé du même club (ASJM).

Chaque image a été copiée par capture d'écran de l'image ouverte seule dans Chrome. Les originaux sont sur ton PC, dans `logos/originaux/`, qui n'est jamais envoyé sur GitHub.

## Toujours sans logo (initiales) : 7 équipes

| Équipe | Pourquoi |
|---|---|
| Elite (volley féminin) | Nom trop vague : impossible de savoir de quel club il s'agit. |
| ASC Arc-en-Ciel Guyanais (futsal) | Le seul logo trouvé est celui de la section volley (il contient un ballon de volley). Rien ne prouve que ce soit la même association. |
| Fenix FC (football et futsal féminin) | Logos retirés précédemment. Aucun logo officiel trouvé. |
| ASCFK, ASC Footibel Kourou (football féminin) | Article de la Ligue trouvé, mais il ne contient que des photos. |
| Celtic SA (football) | Aucune page du club trouvée. |
| US St-Elie (football) | Aucune page du club trouvée. |

Le serveur de logos de la FFF renvoie l'écusson générique de la FFF pour ces clubs. Leur logo n'y est donc pas.

## Les 10 logos à regarder en premier sur la planche (`logos/apercu.html`)

1. **RC Maroni** (football) : miniature très floue sur fond gris, le texte est illisible. C'est pourtant le même écusson que sur l'affiche officielle de la Ligue.
2. **ASCJQ** (futsal F et M) : logo de l'association (« All Star De La Crique »), trouvé sur la page d'un sponsor. À confirmer avec le club.
3. **Union Sportive Amérique du Sud** (basket) : le logo dit « USSAS ». La FFBB l'associe pourtant à ce club.
4. **Aigles d'Or de Mana, AOM** (football) : écusson du site officiel du club. Un premier logo avait été refusé, donc à revérifier.
5. **Cosma Basket** (basket) : texte en relief façon WordArt, image ancienne.
6. **Team Ste Rose Phoenix / United** (volley F) : j'ai supposé que ce sont des équipes de Team Sainte Rose. United est confirmé par la ligue, Phoenix ne l'est pas.
7. **ASC Phoenix** (futsal) : des flammes sont visibles dans les coins. Il remplace l'image Shutterstock retirée.
8. **STAF Club** (volley) : fond dégradé noir-orange.
9. **CSVB Matoury** (volley) : emblème des 30 ans (1996-2026), très chargé en petit.
10. **USL Montjoly** (volley) : logo ovale coupé sur les bords.

Autres points mineurs : fond noir pour Cosma VB, USLM HB, Legacy SC, Zénith et AS Mortin ; fond vert pour Loya FC ; logo en largeur, donc petit, pour Remire HK et Ara de Macouria ; logo sans nom du club pour l'US Matoury handball ; « Guyane » citée seulement par « 973 » pour l'AFC Alawone ; ASCS Maripasoula vient de Pinterest (légende « Maripasoula-GUF »).

## Sites qui ont bloqué

Aucun. Je n'ai rencontré ni contrôle anti-robot, ni CAPTCHA, ni refus 403 ou 429. L'adresse de recherche de clubs de la FFF (epreuves.fff.fr) a répondu vide, même pour Agouado : je ne l'ai pas utilisée.

## Contrôles faits

- `node outils/preparer-logos.mjs --hors-ligne` : 141 équipes avec logo et 0 doute dans `a-verifier.csv`. Tous les fichiers font 8 Ko au plus. Les 69 anciens logos sont restés tels quels.
- Application en local, avec des matchs d'essai pour les 5 sports : classement, fiche de match et page d'équipe, en thème clair et sombre, à 360 et 430 px de large. Résultat : 40 pages, 0 image cassée, et les équipes sans logo gardent leurs initiales.
- Le numéro de cache passe de `yanasports-v9` à `yanasports-v10`. Tests : 282 réussis, 0 échec, 2 ignorés (ces 2 tests ont besoin de l'outil d'images).
