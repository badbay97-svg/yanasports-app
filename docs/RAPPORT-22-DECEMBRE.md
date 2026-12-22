# Photos recadrées, logos reçus, noms, Régional 1 et première actu (22 décembre 2026)

Cache : `yanasports-v15`, puis `yanasports-v16` (encart sur les points retiré du Régional 1). La feuille Google n'a pas été modifiée. Le PC a seulement été lu.

## Photos

- Les 31 photos ont été recadrées depuis les originaux, avec les réglages de `config/photos-cadrage.json`. La photo entière (1200 et 480 px) est en ligne pour chacune : la page `exemples/cadrage.html` fonctionne complètement.
- `etoile-matoury-foot` : point déplacé de 58 à 50 % en largeur. À 58 %, le groupe passait sous le dégradé blanc de la page Football.
- Outil : le voile est calculé sur la luminosité arrondie, celle qui est écrite dans le catalogue. Une photo change pour cette raison (`la-tours-feminines-2`, 0,35 → 0,40).
- Photos publiées : 11,4 Mo sur 15.

## Régional 1 de football : 3-1-0

> **Étendu le même jour à tout le football** (cache v20) : Régional 1, 2 et 3, Féminin Régional 1 et Coupe de Guyane sont en 3-1-0. Seuls le futsal et le handball restent en 4-2-1. Le texte ci-dessous décrit la première étape.

Victoire 3, nul 1, défaite 0, forfait 0. Seul le Régional 1 masculin change. L'ordre des 12 équipes est le même qu'en 4-2-1.
Régional 2, Régional 3, Coupe de Guyane, Féminin Régional 1, futsal et handball restent en 4-2-1. Pour changer une autre compétition : une ligne dans `config/regles-classement.json`, partie `competitions`.

## Noms et clubs

| Réponse de Miky | Résultat |
|---|---|
| Étoile de Matoury : une seule équipe de futsal | A.S. ET. MATOURY, sans numéro (inchangé) |
| AS Mortin et Dialyz Team ont une équipe première en Vétérans | A.S MORTIN 2 et DIALYZ TEAM 2 en Futsal Régional 2 |
| ELITE = CSVBM ELITE | une seule équipe |
| COSMA : un seul club, même nom partout | COSMA au football, au handball, au basket et au volley ; chaque section garde son logo |
| Le Geldar est aussi au volley | BLUE ONE et BLUE BIRDS rattachés au club Le Geldar de Kourou, noms d'équipe inchangés |

BLUE ONE et BLUE BIRDS : leur logo porte « Geldar de Kourou » et vient du compte Instagram `geldarvolleyball`. Aucune page trouvée ne cite les deux noms d'équipe.
Les anciens liens et les équipes suivies sont redirigés. Exception : A.S MORTIN et DIALYZ TEAM suivis entre la v14 et la v15 (quelques heures) sont à suivre de nouveau ; l'identifiant sans numéro est réservé à l'équipe première.

## Logos reçus par mail le 20 décembre

12 images reçues, 10 utilisées pour 16 équipes : FC Charvein, Legacy SC, ASC Arc-en-Ciel (futsal, sans logo jusqu'ici), Loya FC (3), Zénith, FC Soula (2), ASCJQ (2), AS Mortin 2, ASC Kouté Mo, AECG volley (3).

Pas mis en ligne : **ASC Phoenix** et **Aigles d'Or de Mana (AOM)**. Ils font partie des équipes à ne jamais remettre (consigne du 21 décembre).

Les originaux du mail ne sont pas dans `logos/originaux/` sur le PC. Avant d'y relancer `outils/preparer-logos.mjs`, il faut les y copier sous le nom de l'équipe (colonne `original` de `logos/ATTENDUS.csv`), sinon les anciens logos reviennent.

## Actus

- Premier article : « Océane Francillonne est championne de France d'escrime », France-Guyane, 19 décembre 2026. Seuls le titre, le média et la date sont affichés, avec le lien.
- L'article est dans `config/actus.json`, qui s'ajoute à l'onglet `Actus`. Mode d'emploi : [GUIDE-FEUILLE.md](GUIDE-FEUILLE.md), partie 3.
- Il apparaît aussi sur l'accueil, « À la une ». Le titre peut prendre 3 lignes au lieu de 2.
- Corrigé : une actu datée d'un jour sans heure s'affichait à la veille.

## Équipes en forfait général retirées (cache v17)

| Équipe | Compétitions | Lignes ignorées |
|---|---|---|
| Regina A.C., futsal masculin | Futsal Régional 2 et Coupe de Guyane futsal | 25 |
| Loya F.C., football | Régional 3 | 22 |

- Leurs matchs joués ne comptent plus non plus : 7 pour Regina A.C. au total, dont la coupe perdue 2-20 contre Zénith. Ce résultat n'est donc plus affiché pour Zénith. Pour le remettre : retirer la ligne « Coupe de Guyane futsal » de `equipes_retirees` dans `config/sources.json`.
- Les lignes restent dans la feuille. Les forfaits affichés passent de 37 à 9.
- Les classements du Régional 3 et du Futsal Régional 2 changent, dans le même sens que la FFF, qui retire aussi ces matchs.
- Restent dans l'application : Regina A.C. au futsal féminin (8 matchs joués) et Loya F.C. au futsal masculin et féminin.
- Quatre forfaits n'indiquent toujours pas l'équipe fautive : US St-Elie – Yana Sport Elite (Régional 3, 3 octobre), Montjoly F.C. – ASC Agouado (Futsal Régional 1, 15 novembre), Montjoly F.C. 2 – BR Kourou 2 (Futsal Régional 2, 23 octobre), Yana Sport Elite – F.C. Oyapock (Futsal Régional 2, 6 décembre).
