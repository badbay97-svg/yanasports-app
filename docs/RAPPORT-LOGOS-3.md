# Logos des clubs — 3e série (21 décembre 2026)

Lecture retenue : recherche club par club dans ton Chrome (extension), sans connexion à aucun compte ; une image n'est gardée que si sa page cite le club et la Guyane (nom de la ligue, « Guyane », 🇬🇫, « 973 » ou une commune de Guyane). Un logo déjà prêt pour un autre sport du même club n'a été réutilisé qu'une fois : pour l'ASJM (volley), section de l'AS La Joyeuse de Montjoly. Pour l'ASL Sport Guyanais et le Geldar de Kourou, l'écusson existant porte le mot « Football » : j'ai pris à la place le logo de leur section volley.

## Résultat : 138 équipes sur 148 ont un logo (69 avant)

| Sport | Avant | Après | Équipes |
|---|---|---|---|
| Volley-ball | 0 | 31 | 32 |
| Handball | 2 | 16 | 16 |
| Basket-ball | 3 | 14 | 14 |
| Futsal | 25 | 35 | 38 |
| Football | 39 | 42 | 48 |
| **Total** | **69** | **138** | **148** |

Provenance des 69 nouveaux logos (une ligne par équipe dans `logos/SOURCES.csv`) :

- 23 viennent des sites des fédérations : FFHandball (12 équipes) et FFBB (11 équipes, comité de Guyane), en 250 à 512 px.
- 7 viennent du site officiel du club (VBC Kourou, Ara de Macouria, FC Soula).
- 35 viennent de la photo de profil Instagram du club, lisible sans connexion (150 px, donc un peu flou en grand).
- 3 viennent de miniatures Google Images, marquées « à vérifier » (ASCJQ ×2, ASCS Maripasoula).
- 1 réutilise un logo déjà préparé du même club (ASJM).

Chaque image a été copiée par capture d'écran de l'image ouverte seule dans Chrome. Les originaux sont sur ton PC, dans `logos/originaux/`, qui n'est jamais envoyé sur GitHub.

## Toujours sans logo (initiales) : 10 équipes

| Équipe | Pourquoi |
|---|---|
| Aigles d'Or de Mana (AOM), RC Maroni (football), ASC Phoenix (futsal) | Équipes à ne jamais remettre (consigne du 21 décembre) : les logos trouvés le 21 (site du club AOM, miniature RC Maroni, chaîne YouTube Phoenix) ont été retirés avant la mise en ligne. |
| Elite (volley féminin) | Nom trop vague : impossible de savoir de quel club il s'agit. |
| ASC Arc-en-Ciel Guyanais (futsal) | Le seul logo trouvé est celui de la section volley (il contient un ballon de volley). Rien ne prouve que ce soit la même association. |
| Fenix FC (football et futsal féminin) | Logos retirés précédemment. Aucun logo officiel trouvé. |
| ASCFK, ASC Footibel Kourou (football féminin) | Article de la Ligue trouvé, mais il ne contient que des photos. |
| Celtic SA (football) | Aucune page du club trouvée. |
| US St-Elie (football) | Aucune page du club trouvée. |

Le serveur de logos de la FFF renvoie l'écusson générique de la FFF pour ces clubs. Leur logo n'y est donc pas.

## Les logos à regarder en premier sur la planche (`logos/apercu.html`)

1. **ASCJQ** (futsal F et M) : logo de l'association (« All Star De La Crique »), trouvé sur la page d'un sponsor. À confirmer avec le club.
2. **Union Sportive Amérique du Sud** (basket) : le logo dit « USSAS ». La FFBB l'associe pourtant à ce club.
3. **Cosma Basket** (basket) : texte en relief façon WordArt, image ancienne.
4. **Team Ste Rose Phoenix / United** (volley F) : j'ai supposé que ce sont des équipes de Team Sainte Rose. United est confirmé par la ligue, Phoenix ne l'est pas.
5. **STAF Club** (volley) : fond dégradé noir-orange.
6. **CSVB Matoury** (volley) : emblème des 30 ans (1996-2026), très chargé en petit.
7. **USL Montjoly** (volley) : logo ovale coupé sur les bords.
8. **ASCS Maripasoula** (football) : vient de Pinterest (légende « Maripasoula-GUF »).
9. **AFC Alawone** (football) : la Guyane n'est citée que par « 973 » et une légende.
10. **Legacy SC** (futsal) : doré sur fond noir, ressemble à un modèle d'écusson générique.

Autres points mineurs : fond noir pour Cosma VB, USLM HB, Zénith et AS Mortin ; fond vert pour Loya FC ; logo en largeur, donc petit, pour Remire HK et Ara de Macouria ; logo sans nom du club pour l'US Matoury handball.

## Sites qui ont bloqué

Aucun. Je n'ai rencontré ni contrôle anti-robot, ni CAPTCHA, ni refus 403 ou 429. L'adresse de recherche de clubs de la FFF (epreuves.fff.fr) a répondu vide, même pour Agouado : je ne l'ai pas utilisée.

## Contrôles faits

- `node outils/preparer-logos.mjs --hors-ligne` : 138 équipes avec logo et 0 doute dans `a-verifier.csv`. Tous les fichiers font 8 Ko au plus. Les 69 anciens logos sont restés tels quels.
- Application en local, avec des matchs d'essai pour les 5 sports : classement, fiche de match et page d'équipe, en thème clair et sombre, à 360 et 430 px de large. Résultat : 40 pages, 0 image cassée, et les équipes sans logo gardent leurs initiales.
- Le numéro de cache passe à `yanasports-v12` (main était à v11). Tests : 282 réussis, 0 échec, 2 ignorés (ces 2 tests ont besoin de l'outil d'images).
