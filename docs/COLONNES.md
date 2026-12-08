# Les onglets du Google Sheets et leurs colonnes

La feuille contient **11 onglets**. Le nom de chaque onglet doit être écrit **exactement** ainsi :

`Sports` · `Competitions` · `Equipes` · `Alias` · `Lieux` · `Matchs` · `Classements` · `Actus` · `Sportifs` · `Rencontres` · `Sources`

Les **fichiers modèles** (en-têtes et 3 lignes d'exemple) se trouvent dans le dossier [`modeles/`](../modeles). Importez-en un par onglet : dans Google Sheets, faites *Fichier › Importer › Importer › choisir le fichier*, puis cochez « Insérer de nouvelles feuilles ».

## Règles communes

| Règle | Détail |
|---|---|
| **Ligne 1 = en-têtes** | Les noms de colonnes de la ligne 1 doivent être recopiés tels quels, en minuscules et sans accents (`date_utc`, pas `Date UTC`). L'ordre des colonnes n'a pas d'importance. |
| **Identifiants (`id`)** | Un mot court, sans espace ni accent, unique dans l'onglet. Exemples : `foot-r1`, `fb-a`, `m001`. Ne le changez plus une fois utilisé : les autres onglets s'y réfèrent. |
| **Dates en UTC** | Format `AAAA-MM-JJTHH:MM:SSZ`. **Heure de Guyane + 3 heures.** Un match à 19:00 en Guyane le 8 décembre s'écrit `2026-12-08T22:00:00Z`. Un match à 21:30 en Guyane le 8 décembre s'écrit `2026-12-09T00:30:00Z` (le lendemain en UTC !). L'application refait le calcul inverse et affiche l'heure de Guyane. |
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
| `type` | non | `championnat` (avec classement), `coupe` (sans classement) ou `meeting` (athlétisme). | `coupe` |
| `debut`, `fin` | non | Dates de la saison (`AAAA-MM-JJ`). Utilisées par le script de contrôle pour repérer les dates hors saison. | `2026-09-01` |
| `bareme` | non | `standard` ou `volley` (voir ci-dessous). | `standard` |
| `pts_victoire` | non | Points pour une victoire. | `4` |
| `pts_nul` | non | Points pour un match nul. | `2` |
| `pts_defaite` | non | Points pour une défaite. | `1` |
| `pts_forfait` | non | Points de l'équipe qui déclare forfait (peut être négatif, ex. `-1`). | `0` |
| `pts_victoire_courte` | non | Volley uniquement : points du vainqueur 3-2. | `2` |
| `pts_defaite_courte` | non | Volley uniquement : points du perdant 2-3. | `1` |
| `departage` | non | Critères pour départager les égalités, dans l'ordre, séparés par `;` (liste ci-dessous). | `points;particulier;difference` |
| `source_id` | non | Source par défaut des matchs de cette compétition (onglet Sources). | `src-ligue-foot` |
| `ordre` | non | Ordre d'affichage. | `1` |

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

Une ligne **par équipe et par sport** (le club X en football et le club X en basket sont deux lignes).

| Colonne | Obligatoire | Description | Exemple |
|---|---|---|---|
| `id` | oui | Identifiant. | `fb-a` |
| `sport_id` | oui | `id` du sport. | `football` |
| `nom` | oui | Nom officiel affiché. | `Équipe A` |
| `nom_court` | non | Nom court. | `Éq. A` |
| `commune` | non | Commune. | `Cayenne` |
| `lieu_id` | non | Stade ou salle habituel (onglet Lieux). | `stade-exemple` |

## 4. `Alias`

Les autres écritures d'un nom d'équipe. Dans `Matchs` et `Classements`, une équipe peut être écrite avec son `nom`, son `nom_court`, son `id` ou un de ses alias. Les majuscules, les accents et la ponctuation ne comptent pas (`EQUIPE A`, `équipe a` et `Équipe A` désignent la même équipe).

**Une équipe introuvable n'est jamais créée automatiquement** : elle s'affiche avec ⚠ « équipe non reconnue » et le script de contrôle la signale.

| Colonne | Obligatoire | Description | Exemple |
|---|---|---|---|
| `alias` | oui | Autre écriture du nom. | `AS Équipe B` |
| `equipe_id` | oui | `id` de l'équipe (onglet Equipes). | `fb-b` |
| `commentaire` | non | Note pour les bénévoles. | `Nom utilisé par la ligue` |

## 5. `Lieux`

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
| `competition_id` | oui | `id` de la compétition. | `foot-r1` |
| `journee` | non | `J1`, `J2`… (affiché « Journée 1 ») ou texte libre pour les coupes. | `1er tour` |
| `date_utc` | oui | Date et heure **UTC** du coup d'envoi. | `2026-12-08T22:00:00Z` |
| `domicile` | oui | Équipe qui reçoit (nom, nom court, id ou alias). | `Équipe A` |
| `exterieur` | oui | Équipe qui se déplace. | `AS Équipe B` |
| `lieu_id` | non | Lieu du match (onglet Lieux). | `stade-exemple` |
| `score_dom`, `score_ext` | si joué | Score (au volley : nombre de sets). Pour un match **en cours**, le score du moment. | `2` / `1` |
| `tab_dom`, `tab_ext` | non | Tirs au but (coupes). | `4` / `3` |
| `detail` | non | Détail libre, par exemple les sets au volley. | `25-20 23-25 25-18 25-22` |
| `statut` | oui | Un des mots ci-dessous. | `termine` |
| `forfait` | si forfait | Qui déclare forfait : `dom`, `ext` ou `les_deux`. | `ext` |
| `source_id` | non | D'où vient le score (onglet Sources). Si vide : la source de la compétition. | `src-ligue-foot` |
| `maj_utc` | conseillé | Date et heure UTC de la dernière modification de la ligne. Affichée sous chaque score. | `2026-12-09T00:30:00Z` |
| `commentaire` | non | Explication affichée sur la fiche (raison d'un report…). | `Terrain impraticable` |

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

## 9. `Sportifs`

Fiches des sportifs guyanais qui jouent hors de Guyane (page Ailleurs). Pas de photo. Pas de données personnelles sensibles (pas de date de naissance complète, pas d'adresse).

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
| `maj_utc` | conseillé | Date UTC de la dernière vérification. | `2026-12-01T12:00:00Z` |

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

D'où viennent les informations. Affichée sous chaque score et chaque classement.

| Colonne | Obligatoire | Description | Exemple |
|---|---|---|---|
| `id` | oui | Identifiant. | `src-ligue-foot` |
| `nom` | oui | Nom affiché. | `Ligue de football` |
| `type` | non | `ligue`, `club`, `media`, `association`… | `ligue` |
| `url` | non | Site de la source. | `https://example.com` |
