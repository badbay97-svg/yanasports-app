# Noms des équipes et pages de club : compte rendu (22 décembre 2026)

Contrôle fait sur les 1 131 lignes de l'onglet `Matchs`, relues le 22 décembre. **La feuille n'a pas été modifiée** : aucune écriture, donc pas de copie de sauvegarde.

## Où se fait la traduction

Dans `config/clubs.json`, lu par l'application et par les outils. L'onglet `Alias` ne convenait pas seul : il est vide, non publié, et l'application l'ignore tant que `Equipes` est vide.
Un nouveau relevé peut ramener « BR KOUROU 3 » : l'application affiche toujours « BR KOUROU ». Mode d'emploi : [GUIDE-FEUILLE.md](GUIDE-FEUILLE.md), partie 1 bis.
`donnees-a-coller/Equipes.csv` (colonne `club`) et `Alias.csv` sont à jour ; importés dans la feuille, ils donnent les mêmes équipes (vérifié sur tous les matchs).

## Noms modifiés

| Sport, genre | Écriture de la fédération | Nom affiché | Raison |
|---|---|---|---|
| Futsal féminin | BR KOUROU 3 | BR KOUROU | une seule équipe |
| Futsal féminin | F.C. FAMILY 2 | F.C. FAMILY | une seule équipe |
| Futsal féminin | FC SOULA 2 | FC SOULA | une seule équipe |
| Futsal féminin | LOYA F.C. 2 | LOYA F.C. | une seule équipe |
| Futsal féminin | MONTJOLY F.C. 3 | MONTJOLY F.C. | une seule équipe |
| Futsal féminin | NST51 FUTSAL 3 | NST51 FUTSAL | une seule équipe |
| Futsal féminin | REGINA A. C. 2 | REGINA A. C. | une seule équipe |
| Futsal féminin | YANA SPORT ELITE 2 | YANA SPORT ELITE | une seule équipe |
| Futsal masculin | A.S MORTIN 2 | A.S MORTIN | aucune équipe première trouvée |
| Futsal masculin | A.S. ET. MATOURY 2 | A.S. ET. MATOURY | aucune équipe première au futsal (l'équipe première connue joue au football) |
| Futsal masculin | DIALYZ TEAM 2 | DIALYZ TEAM | aucune équipe première trouvée |
| Futsal masculin | BR KOUROU 4 | BR KOUROU 2 | réserve : BR KOUROU joue en Régional 1 |
| Volley féminin | Ste Rose Phoenix (coupe) | TEAM STE Rose Phoenix | même équipe, écrite autrement en championnat |
| Volley féminin | Ste Rose UNITED (coupe) | TEAM STE Rose UNITED | même équipe, écrite autrement en championnat |
| Volley masculin | VOLLEY-BALL CLUB DE KOUROU (coupe) | VBC KOUROU | même équipe, écrite autrement en championnat |

**Réserves confirmées, nom inchangé** : MONTJOLY F.C. 2 (futsal Régional 2), A.S.C. REMIRE 2 et ASL SPORT GUYANAIS 2 (football Régional 3).

**Volley, numéros de la ligue gardés** : AECG 1 et 2, CSVBM 1 et 2 (masculin) ; ASLSG 1 et 2 (masculin et féminin) ; USLM 1 et 2 (masculin), USLM 1, 2 et 3 (féminin).

Les nombres de « ASC MATOURY 88 », « A.S.C. 316 » et « NST51 FUTSAL » font partie du nom.

## Contrôles

- 146 équipes au lieu de 149 dans l'application (3 doublons de volley réunis) ; 81 clubs, dont 34 à plusieurs équipes.
- Rangs, points et matchs joués identiques avant et après dans toutes les compétitions.
- Aucun match n'oppose une équipe à elle-même ; les liens de matchs n'ont pas changé.
- Équipe suivie sous son ancien nom : toujours suivie après la mise à jour (essai dans un navigateur). Les anciens liens d'équipe ouvrent la bonne page.
- 305 tests réussis. Cache : `yanasports-v14`. Accueil hors photos : 75 Ko environ (limite du test passée de 72 à 76 Ko).

## Pages de club

Adresse : `#/club/br-kourou`. Une partie par équipe, triée par sport puis masculin et féminin, avec un bloc par compétition : place au classement, 3 prochains matchs, 3 derniers résultats.
« Suivre tout le club » suit aussi les équipes qui arriveront plus tard. Suivre une seule équipe reste possible.
On y arrive depuis la page d'une équipe (carte « Club ») et depuis « Nos clubs en photos ». Un appui sur une équipe dans un match ouvre toujours la page de cette équipe.

## Logos

Fichiers renommés pour les 12 équipes de futsal ; 3 doublons de volley retirés. Une équipe sans logo prend celui d'une autre équipe de son club (ASLSG 2 masculin).
Les logos déjà distincts par sport sont gardés (USL Montjoly, COSMA, US Matoury, ASL Sport Guyanais). Les cinq équipes à ne pas rajouter n'ont toujours pas de logo ; celles qui ont des matchs dans la feuille restent affichées avec leurs initiales.
Les originaux du PC gardent leur ancien nom : `logos/correspondances.csv` fait le lien.

## Points posés à Miky (réponses du 22 décembre : [RAPPORT-22-DECEMBRE.md](RAPPORT-22-DECEMBRE.md))

1. **ELITE** (volley féminin, coupe) : est-ce CSVBM ELITE ? Les deux n'apparaissent jamais dans la même compétition. Laissées séparées.
2. **BLUE ONE et BLUE BIRDS** (volley) : leur logo porte « Geldar de Kourou ». Les rattacher au club Le Geldar de Kourou ? Laissées à part.
3. **COSMA** : réunit COSMA FOOT, COSMA HAND, COSMA (volley) et COS MARONI BASKET BALL (logo « Cosma Basket »). Est-ce un seul club ?
4. **Rapprochements faits sur le sigle ou le logo** : USL Montjoly = USLM = Union Sportive et Littéraire de Montjoly ; ASL Sport Guyanais = ASLSG ; U.S. Matoury = Union Sportive de Matoury ; Le Geldar (football et handball).
5. **A.S MORTIN, DIALYZ TEAM, A.S. ET. MATOURY** (futsal Régional 2) : le « 2 » est retiré faute d'équipe première dans la feuille. À corriger si elle existe.

Une correction = une ligne à changer dans `config/clubs.json`.
