# Liste de tests sur téléphone (avant de montrer la V0)

Cochez au fur et à mesure. Adresse : https://badbay97-svg.github.io/yanasports-app/
(une fois GitHub Pages activé, voir `MISE-EN-LIGNE.md`).

## iPhone (Safari)
- [ ] L'accueil s'ouvre en moins de 3 secondes en 4G ; on voit « Aujourd'hui » ou les prochains matchs.
- [ ] **Sports › Football › Régional 1 › Classement** : le tableau s'affiche, le barème « victoire 4 · nul 2 · défaite 1 » est écrit dessous.
- [ ] Toucher un match ouvre sa fiche ; le bouton ‹ en haut revient à la page précédente.
- [ ] **Partager** sur une fiche de match ouvre le partage de l'iPhone (WhatsApp, SMS…).
- [ ] **Partager › Sur l'écran d'accueil** : l'icône verte « Y » apparaît ; l'application s'ouvre en plein écran.
- [ ] **Plus › Taille du texte › Très grande** : tout reste lisible, rien ne déborde sur le côté.
- [ ] Basket et volley affichent leurs matchs et classements ; l'athlétisme n'apparaît pas tant qu'il n'a pas de données.

## Android (Chrome)
- [ ] Mêmes vérifications que sur iPhone.
- [ ] Menu ⋮ › **Installer l'application** (ou le bouton dans **Plus › Installer l'application**).
- [ ] Le bouton retour du téléphone revient à la page précédente de l'application.

## Mode avion
- [ ] Ouvrir l'application une fois avec internet, puis passer en **mode avion**.
- [ ] Fermer complètement l'application et la rouvrir : elle s'affiche quand même.
- [ ] Un bandeau jaune indique **« Données du [date] à [heure] · Pas de connexion »**.
- [ ] Les classements et les fiches de match restent consultables.
- [ ] Désactiver le mode avion et toucher **Réessayer** : le bandeau disparaît.

## Connexion lente
- [ ] Sur ordinateur (Chrome) : clic droit › Inspecter › onglet **Network** › choisir **Slow 3G** (ou « 3G »), puis recharger.
- [ ] Le texte « Chargement des données… » s'affiche, puis l'accueil arrive (sans page blanche).
- [ ] Au 2ᵉ chargement, l'application s'affiche tout de suite avec les données enregistrées, puis se met à jour.

## Données
- [ ] Un score modifié dans la feuille apparaît dans l'application après environ 5 minutes
      (le temps que Google republie le lien), puis en touchant **Plus › Vérifier la feuille › Relire la feuille maintenant**.
- [ ] **Plus › Vérifier la feuille** : lire l'audit (calendriers incomplets, matchs en retard, journées, noms, fraîcheur, forfaits sans équipe précisée).
- [ ] Chaque score affiche « Source : … · mis à jour le … ».

## Accessibilité (rapide)
- [ ] iPhone : Réglages › Accessibilité › **VoiceOver** activé : les scores et les statuts sont lus (« Reporté », « À rejouer »…).
- [ ] Les statuts reporté, annulé, à rejouer sont en **orange avec le mot écrit** (pas seulement une couleur).

Tests automatiques déjà faits à chaque modification : 53 tests de calcul (barèmes, forfaits, départages,
lecture de la feuille, contrastes des couleurs ≥ 4,5:1) et un parcours complet dans un navigateur de téléphone
(simulé), avec la vraie feuille et en mode avion.
