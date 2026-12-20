# Journal de la collecte des logos FFF (football et futsal)

Une section par lancement de `node outils/collecter-logos-fff.mjs`. Heures de Guyane et de Paris.

## Session de préparation du 16/12/2026 (ordinateur de travail dans le cloud, pas le PC de l'association)

Trois requêtes en tout, toutes vers `https://epreuves.fff.fr/robots.txt`, avec l'en-tête « Yanasports-logos/1.0 (association loi 1901; contact : ) ». Aucune requête n'a été envoyée à l'API des clubs ni au serveur des logos.

- 16/12/2026 10:09 (Guyane) / 14:09 (Paris) — robots.txt : refus 403, page FFF « Application momentanément indisponible ». Échec n° 1 : série arrêtée, attente de 15 min.
- 16/12/2026 10:25 (Guyane) / 14:25 (Paris) — requête de test (robots.txt) : refus 403. Échec n° 2 : attente de 60 min.
- 16/12/2026 11:25 (Guyane) / 15:25 (Paris) — requête de test (robots.txt) : refus 403. Échec n° 3 : **arrêt**. Depuis cet ordinateur, ne pas réessayer avant le 17/12/2026 11:25 (Guyane) / 15:25 (Paris).

Le site refuse cet ordinateur de travail avant même de lire la demande : le blocage vise sans doute son adresse de centre de données, pas le rythme des requêtes. La collecte est à lancer depuis le PC de l'association.
