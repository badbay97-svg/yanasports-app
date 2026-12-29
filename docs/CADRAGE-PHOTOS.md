# Régler le cadrage d’une photo

1. Ouvrez https://www.yana-sports.com/exemples/cadrage.html et cherchez la photo par son nom.
2. Réglez avec les flèches (▲ montre plus le haut ; touche Maj : 5 % au lieu de 1 %) et le zoom, puis touchez « Copier la ligne ».
3. Ouvrez https://github.com/badbay97-svg/yanasports-app/edit/main/config/photos-cadrage.json (connecté à GitHub).
4. Remplacez la ligne de cette photo par la ligne copiée, puis « Commit changes » (gardez la virgule en fin de ligne, sauf sur la dernière photo).
5. Attendez 1 à 2 minutes, le temps de la mise en ligne.
6. Rechargez l’application deux fois pour vider l’ancienne version gardée sur le téléphone.


## Le fichier config/photos-cadrage.json

Cadrage réglé à la main, photo par photo. Page de réglage : exemples/cadrage.html ; mode d’emploi : docs/CADRAGE-PHOTOS.md. x et y : ce qu’il faut garder (visages), en % de la photo entière depuis le coin en haut à gauche. zoom : 1 = plein cadre, 1.3 = 30 % de zoom (3 au plus). Une photo absente garde la valeur de photos/catalogue.json. Une ligne par photo, une virgule entre deux lignes, pas après la dernière.
