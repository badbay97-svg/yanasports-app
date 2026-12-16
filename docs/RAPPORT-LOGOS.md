# Rapport — logos des clubs (nuit du 16 au 17 décembre 2026)

*Rapport en cours d'écriture : il est complété à chaque partie.*

## Décisions prises sans vous demander

1. **Une ligne par équipe de l'application, pas par club.** L'application distingue déjà les équipes par sport et par catégorie (`handball-f-asc-le-geldar-de-kourou` et `handball-m-asc-le-geldar-de-kourou`). Le nom de fichier attendu est donc l'identifiant de l'équipe (déjà en minuscules, sans accent). Une équipe présente dans plusieurs compétitions n'a qu'une ligne.
2. **Liste des équipes** : l'onglet `Equipes` de la feuille est vide (seulement la ligne d'en-têtes). J'ai utilisé `donnees-a-coller/Equipes.csv` (148 équipes), complété par les noms de l'onglet `Matchs` (lecture seule) et `donnees-a-coller/Alias.csv`. Aucune équipe de plus n'est apparue : les 148 équipes jouent toutes dans au moins une compétition.
3. **Compétitions masquées** (handball Excellence) : comptées dans la liste. Si elles reviennent dans l'application, leurs équipes auront déjà leur logo.
4. **Équipes de démonstration** (`donnees/`, « Équipe A »…) : écartées.
