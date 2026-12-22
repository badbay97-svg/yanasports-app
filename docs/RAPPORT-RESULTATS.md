# Rapport du relevé des résultats — 21 décembre 2026

**Lecture retenue.** J'ai relevé les 5 sports sur les sites officiels, une page à la fois, avec une pause de 6 à 10 secondes entre deux pages. Seules les compétitions déjà présentes dans l'onglet `Matchs` ont été mises à jour. Les compétitions masquées (Excellence masculine et féminine de handball) n'ont pas été touchées. Aucune ligne n'a été supprimée. Avant toute écriture, une copie de la feuille a été faite dans votre Drive : « yanasports-donnees - sauvegarde avant relevé du 2026-12-21 ».

La feuille est passée de 1 051 à 1 131 lignes de matchs : 93 lignes corrigées, 80 lignes ajoutées. Après l'écriture, j'ai relu la feuille entière et je l'ai comparée ligne par ligne au résultat attendu : aucune différence.

Aucun site n'a bloqué la lecture (pas de « 403 », pas de « 429 », pas de contrôle anti-robot).

## Par sport

**Football** (site des épreuves de la FFF). 26 scores ajoutés sur des matchs déjà inscrits : Régional 1, Régional 2, Régional 3, Coupe de Guyane. 5 matchs passés en « reporté » ou « arrêté ». 6 dates déplacées : 3 matchs de Coupe de Guyane au 23 janvier, 2 matchs du Féminin Régional 1 au 9 janvier, 1 match de Régional 1 au 9 janvier. 1 match ajouté : Régional 2, A.O.M – A.S.L Sport Guyanais, 9 janvier.

**Futsal** (FFF). 38 scores ajoutés sur des matchs déjà inscrits. 6 forfaits ou matchs arrêtés inscrits. 5 matchs du 24 au 27 septembre (Futsal Régional 1) manquaient dans la feuille : je les ai ajoutés. 6 matchs à venir ajoutés (Futsal Régional 1, 6 au 10 janvier).

**Basket-ball** (FFBB). 4 scores de quarts de finale de la Coupe de la CTG masculine. 6 dates ou heures déplacées, dont ASL Sport Guyanais – USL Montjoly (Pré-Nationale masculine), reporté au 22 décembre à 21 h. ASC Le Cygne – ASL Sport Guyanais (24 novembre) est inscrit comme perdu par pénalité par Le Cygne (voir « Points à décider »).

**Handball** (FFHandball). Aucun changement. Le site n'a pas été mis à jour depuis le 13 décembre : les matchs du 17 au 19 décembre n'ont pas encore de score officiel et restent « à venir ».

**Volley-ball** (FFvolley). 1 score ajouté : AECG 2 – CSVBM 1, 3-2. 68 matchs à venir ajoutés (janvier et février) dans les 4 poules seniors, qui n'avaient jusqu'ici que les matchs déjà joués.

## Écarts de classement (notre calcul comparé au classement officiel)

Les écarts ci-dessous restent après la mise à jour. Je n'ai rien forcé.

> **Périmé depuis le 22 décembre 2026.** Tout le football est en 3-1-0 (Régional 1, 2 et 3, Féminin Régional 1, Coupe de Guyane) ; le futsal et le handball restent en 4-2-1. Les points retirés et les matchs comptés autrement sont appliqués : les classements correspondent aux classements officiels. Règle en vigueur : `config/regles-classement.json` et [GUIDE-FEUILLE.md](GUIDE-FEUILLE.md), partie 1 quater. Les écarts ci-dessous sont gardés pour mémoire.

- **Football, toutes compétitions.** La FFF compte 3 points la victoire, 1 le nul, 0 la défaite. L'application applique votre barème 4-2-1. Tous les points diffèrent donc ; c'est voulu. Avec le barème de la FFF, nos victoires, nuls et défaites redonnent ses points, sauf pour les équipes ci-dessous.
- **Régional 2** : F.C. Oyapock (19 chez nous avec le barème FFF, 18 officiel), A.O.M (12 / 11), E.J. Balate (3 / 1). Cause probable : points retirés par la ligue (sanction ou forfait), sans trace dans les matchs.
- **Régional 3** : la FFF retire du classement tous les matchs de Loya F.C. (forfait général) ; nous les comptons comme victoires de l'adversaire, d'où 1 match et 4 points de plus chez nous pour chaque équipe. Une fois cet effet retiré, restent : A.S. Toto-Noto (18 / 16), E. Filante Iracoubo (10 / 7), U.S. St-Elie (6 / 5), Yana Sport Elite (3 / 2). Cause probable : points retirés par la ligue.
- **Féminin Régional 1** : Loyola O.C (10 / 7), Yana Sport Elite (1 / −1). Cause probable : points retirés par la ligue.
- **Futsal Régional 1** : Ruban Noir, 32 chez nous, 30 officiel (6 victoires, 4 nuls). Cause probable : 2 points retirés. Les autres équipes concordent (le barème 4-2-1 est aussi celui de la FFF en futsal).
- **Futsal Régional 2** : la FFF retire du classement tous les matchs de Regina A.C. (forfait général). Une fois cet effet retiré, tout concorde.
- **Futsal féminin Régional 1** : points identiques ; seul l'ordre de deux équipes à égalité de points (Fenix F.C. et A.S. Golden Stars) diffère.
- **Basket Pré-Nationale masculine** : points identiques.
- **Basket Pré-Nationale féminine** : US Sinnamary, 3 chez nous, −2 officiel. Cause probable : pénalité de la ligue.
- **Handball** : les deux Prénationales concordent.
- **Volley seniors féminins (poules A et B)** : écarts sur 10 équipes. La ligue donne 3 points à toute victoire, même 3-2, et 1 point à toute défaite. Notre barème volley donne 2 points au vainqueur d'un 3-2 et 0 au perdant d'un 3-0 ou d'un 3-1.
- **Volley seniors masculins** : poule A conforme. Poule B : 4 équipes sans match joué (CSD Iracoubo, ASLSG 1, ASLSG 2, S.T.A.F. Club) n'apparaissent pas encore dans le classement officiel.

## Noms d'équipes nouveaux

L'onglet `Equipes` est vide : l'application crée les équipes à partir des noms écrits dans `Matchs`. Je n'ai donc rien ajouté dans `Alias`. Les noms nouveaux sont recopiés tels que la fédération les écrit :

- Volley, seniors masculins poule B : **CSD IRACOUBO** (nouvelle équipe) ; **ASLSG 1**, **ASLSG 2** et **S.T.A.F. CLUB** apparaissent pour la première fois chez les hommes (ces noms existaient déjà chez les femmes).

## Points à décider

1. **Forfait au futsal.** Inscrits cette fois : Regina A.C. – Legacy SC (forfait domicile, 6 décembre), F.C. Oyapock – Regina A.C. (forfait extérieur, 13 décembre), Regina A.C. en forfait général (matchs des 20 décembre, 10 et 17 janvier). Page : https://epreuves.fff.fr/competition/engagement/449781-regional-2-futsal/phase/1/1/resultats-et-calendrier
2. **Forfait général.** La FFF retire tous les matchs de l'équipe du classement (Loya F.C. en Régional 3, Regina A.C. en Futsal Régional 2). **Tranché le 22 décembre 2026 : l'application les retire aussi** (`equipes_retirees` dans `config/sources.json`).
3. **Barème du volley féminin.** Constaté sur les classements de la ligue : 3 points pour toute victoire, 1 point pour toute défaite. Pages : https://www.ffvbbeach.org/ffvbapp/resu/vbspo_calendrier.php?saison=2026%2F2027&codent=LIGY&poule=CFA&calend=COMPLET et la même adresse avec `poule=CFB`.
4. **Pénalité au basket.** La FFBB affiche 0-0 pour ASC Le Cygne – ASL Sport Guyanais (24 novembre). Son classement compte ce match à ASL Sport Guyanais et une pénalité au Cygne : je l'ai inscrit ainsi (ligne 948). À confirmer avec la ligue. Page : https://competitions.ffbb.com/ligues/guy/competitions/pnm/classement
5. **4 forfaits sans équipe précisée**, non comptés. La FFF n'indique pas non plus le côté : lignes 260 (U.S. St-Elie – Yana Sport Elite), 415 (Montjoly F.C. – A.S.C. Agouado), 519 (Montjoly F.C. 2 – BR Kourou 4), 552 (Yana Sport Elite – F.C. Oyapock).
6. **Ligne 223, Coupe de Guyane** : « CELTIC SA – A.S.C.O » n'existe plus, puisque A.S.C. Karib a battu A.S.C.O (5-1) et affrontera Celtic SA (ligne 224). Je ne l'ai pas supprimée : à retirer à la main si vous êtes d'accord.
7. **Régional 3, poule B.** Elle existe sur le site de la FFF mais pas dans la feuille. Je ne l'ai pas ajoutée.
8. **Futsal Régional 1, ligne 409.** A.S. Golden Stars – Montjoly F.C. était inscrit le 8 novembre comme « forfait ». La FFF le donne joué le 20 décembre (2-3) : j'ai mis à jour la ligne.

## Application

- Date du dernier relevé (`maj` dans `config/sources.json`) : 21 décembre 2026 pour les 5 sports.
- Numéro de cache : `yanasports-v10` (le test qui vérifie ce numéro a été mis à jour).
- Tests : 282 réussis, 0 échec, 2 ignorés (outil d'images absent sur la machine de test).
