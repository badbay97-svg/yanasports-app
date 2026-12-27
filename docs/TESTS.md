# Liste de tests sur téléphone

Cochez au fur et à mesure. Adresse : https://www.yana-sports.com/
(une fois GitHub Pages activé, voir `MISE-EN-LIGNE.md`).

## iPhone (Safari)
- [ ] L'accueil s'ouvre en moins de 3 secondes en 4G ; on voit « Aujourd'hui » ou les prochains matchs.
- [ ] **Sports › Football › Régional 1 › Classement** : le tableau s'affiche, le barème « victoire 4 · nul 2 · défaite 1 » est écrit dessous.
- [ ] Toucher un match ouvre sa fiche ; le bouton ‹ en haut revient à la page précédente.
- [ ] **Partager** sur une fiche de match ouvre le partage de l'iPhone (WhatsApp, SMS…).
- [ ] **Partager › Sur l'écran d'accueil** : l'icône verte « Y » apparaît ; l'application s'ouvre en plein écran.
- [ ] **Plus › Taille du texte › Très grande** : tout reste lisible, rien ne déborde sur le côté.
- [ ] Basket et volley affichent leurs matchs et classements ; l'athlétisme n'apparaît pas tant qu'il n'a pas de données.
- [ ] En haut de l'accueil, le bandeau « Événement à venir · Football » annonce les **Barrages de la Gold Cup**, « Mars 2027 », sans compte à rebours (tant que l'onglet `Evenements` est vide).
- [ ] Les textes en blanc ou en jaune sur fond vert nuit (bandeaux, tuiles) se lisent bien, même au soleil.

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
- [ ] **www.yana-sports.com/#/plus/verification** (page « Vérifier la feuille », hors menu) : lire l'audit (calendriers incomplets, matchs en retard, journées, noms, fraîcheur, forfaits sans équipe précisée).
- [ ] Chaque score affiche « Source : … · mis à jour le … ».

## Démonstration avec photos factices
Adresse : https://www.yana-sports.com/?demo&aujourdhui=2026-12-10T10:00
- [ ] Le bandeau montre « Tournoi de futsal de Noël (exemple fictif) », une image marquée « PHOTO FACTICE », **J-17** et « © Photo factice ».
- [ ] À l'ouverture de l'accueil, **3 photos au plus** sont visibles (téléphone et tablette). En faisant défiler, les tuiles des sports prennent leur photo.
- [ ] **Actus** : filtres par sport, vignettes sur les articles qui ont une photo, « © Photo factice » sous la première.
- [ ] **Ailleurs** : filtres par pays et par sport, carte « Prochain match », photo sur la fiche d'Alex Exemple.
- [ ] Même adresse avec `aujourdhui=2026-12-27T09:00` : « Aujourd'hui » ; `2026-12-28T09:00` : « En cours » ; `2026-12-30T09:00` : le bandeau passe à l'événement suivant (« Printemps 2027 »).

## Accessibilité (rapide)
- [ ] iPhone : Réglages › Accessibilité › **VoiceOver** activé : les scores et les statuts sont lus (« Reporté », « À rejouer »…).
- [ ] Les statuts reporté, annulé, à rejouer sont en **orange avec le mot écrit** (pas seulement une couleur).
- [ ] Android : Paramètres › Accessibilité › **TalkBack** : le bandeau d'événement est lu (« dans 17 jours »), les photos sont décrites, les boutons ont un nom.
- [ ] Réglages du téléphone › Accessibilité › **Réduire les animations** : plus aucun mouvement (en-tête, apparition des photos).
- [ ] Chaque bouton et chaque onglet du bas se touche facilement avec le pouce (au moins 44 px).

## Contrôle du 15 décembre 2026 (téléphones simulés)

**Lighthouse** n'est pas installé sur la machine de contrôle, et il n'a pas été téléchargé (règle de l'association : rien sans accord).
Le contrôle a donc été fait avec `outils/controle-navigateur.mjs` : un navigateur Chromium qui **imite** un iPhone 13 et un Pixel 7
(taille d'écran, tactile, densité), avec la vraie feuille. Ce n'est ni un vrai Safari ni un vrai téléphone : la liste ci-dessus reste à cocher à la main.

Résultat : **65 contrôles réussis, 0 à revoir.**

| Contrôle | iPhone 13 (simulé) | Pixel 7 (simulé) |
|---|---|---|
| Premier chargement de l'accueil (connexion normale) | ✓ 1,5 s | ✓ 1,1 s |
| Installation : manifeste (nom, plein écran, icônes 192, 512 et masquable), service worker actif | ✓ | ✓ |
| Lecteur d'écran, sur 8 pages (accueil, sports, classement, résultats, Actus, Ailleurs, Plus, Vérifier la feuille) : langue `fr`, un seul titre principal, pas de niveau de titre sauté, chaque bouton et lien a un nom, chaque image a un texte alternatif | ✓ | ✓ |
| Cibles tactiles ≥ 44 × 44 px sur ces 8 pages (liens dans une phrase exceptés) | ✓ | ✓ |
| Texte « très grand » : rien ne déborde sur le côté, sur ces 8 pages | ✓ | ✓ |
| Mode avion : l'application se rouvre, bandeau « Données du … · Pas de connexion », les 8 pages et une fiche de match restent consultables | ✓ | ✓ |
| Aucune erreur JavaScript ; aucune requête vers un autre site que la feuille Google | ✓ | ✓ |
| Mouvements réduits demandés par le téléphone : aucune animation ni transition | | ✓ |
| Connexion lente (≈ « 3G lente », 400 kbit/s, 400 ms) : « Chargement… » à 3,2 s, accueil à 9,6 s, sans page blanche | | ✓ |
| Connexion lente, 2ᵉ ouverture : accueil en 0,1 s (données enregistrées), puis mise à jour | | ✓ |

Les détecteurs ont été vérifiés avec des témoins : un bouton de 20 px et un lien de 20 px de haut ajoutés à la page sont bien signalés,
et une transition de 2 s ajoutée à la page est bien neutralisée quand le téléphone demande moins de mouvements.

Autres contrôles faits le même jour, en mode démonstration (`?demo`, photos factices) : 3 photos au plus visibles à l'ouverture de l'accueil
sur 5 tailles d'écran (360 × 740, 390 × 844, 430 × 932, tablette 768 × 1024, ordinateur 1280 × 800) ; jamais deux fois la même photo sur un écran ;
« © » seulement quand `credit_photo` est rempli. Captures dans `captures/apres/demo-*.png`.

**À relancer** (sur la machine de contrôle, serveur local démarré) :

```bash
node outils/controle-navigateur.mjs
```

## Tests automatiques

À chaque modification : `node --test tests/*.test.mjs` (**163 tests** au 15 décembre 2026) : barèmes, forfaits, départages,
lecture de la feuille et lecture de secours, audit, contrastes des couleurs (≥ 4,5:1, thèmes clair et sombre, texte sur photo),
colonnes photo, outil de préparation des photos, bandeau d'événement (J-30, J-1, jour J, en cours, passé, date en toutes lettres,
aucun ou deux événements), hors ligne (fichiers gardés par le service worker) et poids de l'accueil (60 Ko au plus).
