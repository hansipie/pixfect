# Pixfect : guide de l'interface

Pixfect transforme une image « façon pixel art » générée par une IA (pixels flous, de tailles
irrégulières, couleurs qui bavent) en vrai pixel art : un pixel logique = un pixel, une couleur
franche par case, une palette réduite.

Ce guide décrit chaque écran et chaque option de l'interface, dans l'ordre où ils apparaissent.

---

## 1. Navigation

Toute l'interface est faite de **menus façon borne d'arcade**.

| Action | Clavier | Souris |
|--------|---------|--------|
| Aller à l'option suivante / précédente d'une ligne | `←` / `→` | — |
| Changer de ligne de menu | `↑` / `↓` | — |
| Activer une option | `Entrée` ou `Espace` | clic |
| Changer une valeur `◀ valeur ▶` | `←` / `→` quand elle a le focus | clic sur `◀` ou `▶` |

- La flèche orange **◀** à droite d'une option indique l'option qui a le focus ou celle qui est
  sélectionnée.
- Une option grisée est indisponible pour le moment (par exemple EXPORT tant que le calcul
  n'est pas terminé).
- **Glisser-déposer** : vous pouvez déposer un fichier image n'importe où sur la fenêtre, à tout
  moment. Le message `DROP TO LOAD` apparaît pendant le survol. L'image déposée remplace
  l'image en cours. Cela marche aussi pour une image glissée depuis un navigateur ou une
  application isolée (Flatpak, portail Wayland), même sans fichier sur disque.

---

## 2. Écran titre

![Écran titre](screenshot-title.png)

En haut, `PIXFECT V1` et `NO IMAGE` : aucune image n'est chargée, les cœurs sont vides.

| Option | Effet |
|--------|-------|
| **OPEN** | Ouvre une image (PNG, JPEG ou WEBP). |
| **SCAN DIR** | Demande un dossier et liste les images à réparer, sous-dossiers compris (voir ci-dessous). |
| **SET** | Ouvre plusieurs images d'un coup pour les traiter comme un **lot** (voir §6). Avec un seul fichier choisi, cela revient à OPEN. |
| **PASTE** | Colle l'image du presse-papiers. Elle est nommée `pasted-1.png`, `pasted-2.png`… Si le presse-papiers ne contient pas d'image : message `EMPTY / NO IMAGE IN CLIPBOARD`. |
| **ABOUT** (coin en bas à droite) | Affiche la version de l'application et son auteur. Se ferme avec **OK** ou `Échap`. |

Pendant le chargement, le message `LOADING...` clignote.

### SCAN DIR : trouver les images à réparer

Choisissez un dossier : Pixfect vérifie toutes les images qu'il contient, sous-dossiers compris
(sauf les dossiers cachés et `node_modules`), sans modifier aucun fichier. La fenêtre liste les
images à réparer, avec la raison :

| Raison | Signification |
|--------|---------------|
| `MIXED COLORS` | Plusieurs couleurs dans un même pixel logique (flou, bruit, compression). |
| `UNEVEN PIXELS` | Pixels logiques de tailles différentes. |
| `SEMI-TRANSPARENT` | Pixels en partie transparents. |

- Sélectionnez une image pour l'ouvrir. **CLOSE** dans l'espace de travail ramène ensuite à la liste.
- **STOP** arrête un scan trop long : les images déjà trouvées peuvent être ouvertes.
- Sous la liste, `UNCERTAIN` compte les images sans grille de pixels fiable (photos, illustrations,
  pixel art très abîmé) et `UNREADABLE` celles que Pixfect ne peut pas ouvrir.

### Fichiers acceptés

| Contrainte | Message si elle n'est pas respectée |
|------------|-------------------------------------|
| Formats PNG, JPEG, WEBP | `UNSUPPORTED` : USE PNG, JPEG OR WEBP |
| Image fixe (pas d'animation) | `ANIMATED FILE`, avec le bouton **LOAD AS SET** pour charger plutôt les images de l'animation, exportées séparément, comme un lot |
| 50 Mo maximum | `TOO LARGE` : MAX 50 MB |
| 4096 × 4096 pixels maximum | `TOO LARGE` : MAX 4096X4096 |
| Fichier lisible | `CORRUPT FILE` |

Le format est reconnu d'après le contenu du fichier, pas d'après son extension : un `.txt`
renommé en `.png` est refusé. Après une erreur, l'application reste utilisable : appuyez sur
**OK**.

---

## 3. Espace de travail

![Espace de travail](screenshot-workspace.png)

Dès qu'une image est chargée, Pixfect détecte automatiquement sa grille de pixels et affiche
le résultat. Chaque modification de réglage relance le calcul en moins d'une seconde.

### 3.1 Bandeau du haut (HUD)

| Élément | Signification |
|---------|---------------|
| `GRID 8.4PX` | Taille d'un pixel logique dans l'image d'origine, en pixels écran. Elle peut ne pas être entière (les IA produisent souvent 8,4 px au lieu de 8). Si la largeur et la hauteur diffèrent : `8.4×9.0PX`. |
| `64×64` | Résolution du résultat, en pixels logiques. |
| `16 COLORS` | Nombre de couleurs dans le résultat. |
| nom du fichier + taille | Fichier d'origine et ses dimensions. `PROCESSING...` clignote pendant un calcul. |
| **RELOAD** (à droite du nom du fichier) | Relit l'image depuis le disque, par exemple après l'avoir retouchée dans un autre logiciel. Les réglages sont conservés. Présent seulement pour une image ouverte ou déposée depuis un fichier (pas pour une image collée ni pour un lot). |
| **CLOSE** | Ferme l'image et revient à l'écran titre, ou à la liste de SCAN DIR s'il y en a une. |
| **Cœurs** (5) | **Confiance dans la grille détectée.** 5 cœurs pleins : grille très sûre. 2 cœurs ou moins : le message clignotant `LOW CONFIDENCE - ADJUST GRID` invite à régler la grille à la main (§4.1). Le bouton **?** à côté en donne les raisons : contraste faible aux bords des cases, découpe qui ne suit pas les changements de couleur, image qui ressemble à une photo, ou trop de couleurs pour se fier à une grille 1×1, avec les valeurs mesurées et quoi essayer. C'est normal sur une photo ou une image qui n'est pas du pixel art. |

### 3.2 Panneaux ORIGINAL et RESULT

- **ORIGINAL** : l'image d'origine.
- **RESULT** : le pixel art nettoyé, à sa résolution réelle (un pixel logique = un pixel).
- Un **damier blanc et gris pâle** sous chaque image montre les zones transparentes.
- **Déplacer la vue** : cliquer-glisser dans un panneau. La position revient au centre quand
  le zoom change.
- La zone sans image affiche `NO IMAGE`.

### 3.3 Ligne d'affichage

| Option | Effet |
|--------|-------|
| **ZOOM ◀ FIT ▶** | `FIT` agrandit l'image pour remplir le panneau. Sinon, zoom entier de `1X` à `32X`, pour que tous les pixels aient exactement la même taille. Le même zoom s'applique aux deux panneaux. |
| **GRID: OFF / ON** | Superpose la grille sur les deux panneaux : sur l'ORIGINAL, la grille utilisée pour découper les pixels (pour vérifier que les lignes tombent bien entre les « gros pixels ») ; sur le RESULT, une case par pixel logique. |
| **COMPARE: SIDE** | Les deux panneaux côte à côte. |
| **COMPARE: FLIP** | Un seul grand panneau. Le bouton **SHOWING RESULT / SHOWING ORIGINAL** bascule entre les deux images au même endroit, pour repérer les différences. |
| **COMPARE: DIFF** | Un seul panneau **DIFF** qui montre ce que Pixfect a changé. L'original apparaît en gris atténué ; chaque pixel dont la couleur a changé est surligné en **rouge**, d'autant plus vif que l'écart est grand (un fond retiré compte comme un changement). Le titre indique la part de pixels modifiés, par exemple `8.5% CHANGED`. Les écarts imperceptibles (bruit de compression) sont ignorés. **GRID: ON** fonctionne aussi dans cette vue. |

---

## 4. Réglages (SETTINGS)

Tous les réglages s'appliquent immédiatement. **RESET** revient à l'état de départ.

### 4.1 GRID : la grille de pixels

| Option | Effet |
|--------|-------|
| **AUTO** | Grille détectée automatiquement (par défaut). |
| **MANUAL** | Fige la grille actuelle pour la corriger à la main. Modifier CELL ou OFFSET passe automatiquement en MANUAL. |
| **CELL ◀ 8.4 ▶** | Taille d'un pixel logique dans l'original, de `1.0` à `64.0`, par pas de `0.1`. Augmentez-la si le résultat contient des pixels « doublés », diminuez-la s'il manque des détails. |
| **OFFSET X ◀ ▶** / **Y ◀ ▶** | Décalage de la grille (par pas de `0.5`, toujours inférieur à CELL). Corrige une grille de la bonne taille mais qui coupe les pixels en deux. Activez **GRID: ON** pour voir l'effet. |

Revenir sur **AUTO** abandonne les corrections manuelles.

### 4.2 PALETTE : les couleurs

| Option | Effet |
|--------|-------|
| **COLORS ◀ 32 ▶** | Nombre maximum de couleurs de la palette automatique, de `2` à `256`. Pixfect fusionne d'abord les nuances presque identiques produites par l'IA, puis réduit jusqu'à ce nombre. Le réglage n'est actif qu'en mode AUTO. |
| **AUTO** | Palette calculée à partir de l'image (par défaut). |
| **PICO-8**, **DB16**, **DB32**, **ENDESGA 32**, **GAME BOY**, **1-BIT** | Palettes prédéfinies : chaque pixel prend la couleur la plus proche de la palette choisie. |
| *(nom d'une palette importée)* | Apparaît après un IMPORT ou une modification de couleur. Permet d'y revenir après avoir essayé une autre palette. |
| **IMPORT** | Charge votre propre palette (voir ci-dessous). Un fichier invalide affiche `BAD PALETTE` avec la raison. |

**Formats de palette acceptés à l'import**

| Format | Contenu |
|--------|---------|
| `.hex` | Une couleur hexadécimale par ligne (format Lospec), par exemple `ff9f1c`. |
| `.gpl` | Palette GIMP / Aseprite. |
| `.png` | Chaque pixel opaque est une couleur. Les doublons sont ignorés. |

La palette peut contenir de 1 à 256 couleurs.

### 4.3 Nuancier (sous les réglages)

Les carrés de couleur montrent la palette **réellement utilisée** par le résultat.

- **Cliquer sur un carré** ouvre le sélecteur de couleur `COLOR n` pour la remplacer. Tous
  les pixels qui avaient cette couleur prennent la nouvelle.
- Une palette modifiée devient une palette personnalisée nommée **EDITED**. Elle apparaît dans
  la ligne PALETTE et peut être enregistrée avec SAVE PALETTE.
- Cliquer à nouveau sur le même carré ferme le sélecteur.

### 4.4 BACKGROUND : fond et nettoyage

| Option | Effet |
|--------|-------|
| **OFF** | Le fond est gardé tel quel (par défaut). |
| **AUTO** | Rend transparent le fond **relié aux bords** de l'image, comme un pot de peinture lancé depuis les bords. Les zones de même couleur à l'intérieur du sprite sont conservées. |
| **PICK** | Choisir la couleur de fond à la pipette. Le bouton affiche `PICK... CLICK THE ORIGINAL` : cliquez sur le fond dans le panneau ORIGINAL. Le bouton affiche ensuite la couleur retenue, par exemple `PICK #FFFFFF`. Cette couleur devient transparente **partout** dans l'image, y compris dans les trous du sprite. Recliquer sur PICK pendant la sélection l'annule. |
| **STRAY CLEANUP: ON / OFF** | Supprime les pixels parasites : un pixel isolé, entouré d'une seule couleur dont il n'est qu'une **légère nuance**, prend cette couleur. Les pixels isolés très contrastés (yeux, reflets) et les lignes de 1 pixel sont conservés. Activé par défaut. |

La transparence est toujours **binaire** : un pixel est entièrement opaque ou entièrement
transparent, jamais semi-transparent.

### 4.5 Actions sur les réglages

| Option | Effet |
|--------|-------|
| **RESET** | Remet tous les réglages par défaut : grille AUTO, palette AUTO à 32 couleurs, fond OFF, nettoyage ON. L'image reste chargée. |
| **SAVE PALETTE: HEX / GPL / PNG** | Enregistre la palette du résultat dans le format choisi (`<image>-palette.hex`, `.gpl` ou `.png`), pour la réutiliser dans Aseprite, GIMP, Lospec… ou la réimporter dans Pixfect. |

---

## 5. Export

| Option | Effet |
|--------|-------|
| **EXPORT 1X** | Enregistre le résultat à sa taille réelle : un pixel logique = un pixel. Fichier `<image>-pixfect.png`. |
| **SCALE ◀ 8X ▶** | Facteur d'agrandissement de l'export agrandi, de `1X` à `32X`. Pixfect retient la dernière valeur utilisée au-delà de 1X. |
| **EXPORT X8** | Enregistre le résultat agrandi sans flou : chaque pixel devient un bloc de 8 × 8 pixels de la même couleur. Fichier `<image>-pixfect-x8.png`. |

La fenêtre d'enregistrement s'ouvre dans le dossier de l'image ouverte (pour une image collée : le
dernier dossier utilisé). Après l'enregistrement, la boîte `SAVED` indique le chemin du fichier. Les exports sont
toujours en PNG, avec la transparence si un fond a été retiré.

---

## 6. Lots d'images (SET)

Un lot sert pour les sprites qui doivent rester cohérents entre eux : les images d'une
animation, les variantes d'un personnage, un tileset découpé…

1. Choisissez **SET** sur l'écran titre et sélectionnez au moins 2 images. Les fichiers
   illisibles sont ignorés et listés dans la boîte `SKIPPED`.
2. Une bande **SET n IMAGES** affiche les miniatures du résultat. Cliquez sur une miniature
   pour l'afficher dans les panneaux.
3. Les réglages s'appliquent **à toutes les images du lot** :
   - même taille de pixel (CELL) pour toutes, avec un décalage détecté pour chaque image ;
   - **une seule palette commune**, calculée sur l'ensemble du lot ou choisie parmi les
     palettes prédéfinies ou importées.
4. Deux boutons s'ajoutent à la ligne d'export :
   - **EXPORT ALL** : choisissez un dossier (celui de la première image est proposé), toutes les images y sont enregistrées en 1X ;
   - **EXPORT ALL X8** : idem, au facteur SCALE.

   Ils restent grisés tant que tout le lot n'est pas calculé. La boîte `SAVED` indique le
   nombre de fichiers écrits.

---

## 7. Messages

| Titre | Signification |
|-------|---------------|
| `SAVED` | Fichier(s) enregistré(s), avec le chemin ou le nombre de fichiers. |
| `UNSUPPORTED`, `TOO LARGE`, `CORRUPT FILE`, `ANIMATED FILE` | Image refusée (voir §2). |
| `NO IMAGES` | Aucun fichier du lot n'a pu être chargé. |
| `SKIPPED` | Certains fichiers du lot ont été ignorés. |
| `EMPTY` | Le presse-papiers ne contient pas d'image. |
| `BAD PALETTE` | Le fichier de palette est invalide. La raison est affichée, par exemple la ligne fautive. |
| `LOW CONFIDENCE` | Ouverte par le bouton **?** : pourquoi la confiance dans la grille est faible (voir §3.1). |
| `GAME OVER` | Erreur inattendue (écriture impossible, etc.). Le message en donne la cause. |

Toutes les boîtes se ferment avec **OK**.

---

## 8. Confidentialité

Pixfect fonctionne **entièrement hors ligne** : aucune image ni aucune donnée ne quitte votre
ordinateur. Les images restent en mémoire et ne sont jamais enregistrées sans action de votre
part. Seuls deux réglages sont mémorisés entre deux sessions : le dernier facteur d'export utilisé et
le **dernier dossier ouvert**. Les fenêtres Ouvrir, Scan dir et Importer une palette
s'ouvrent directement dans le dernier dossier où vous avez ouvert, déposé ou enregistré un fichier.
Les fenêtres Enregistrer et Exporter tout s'ouvrent dans le dossier de l'image ouverte.

---

## 9. Conseils rapides

- **Beaucoup d'images à trier** : utilisez **SCAN DIR** pour ne lister que celles à réparer.
- **Le résultat a des pixels doublés ou des lignes en escalier** : activez `GRID: ON` puis
  ajustez **CELL**, puis **OFFSET**.
- **Trop de nuances presque identiques** : baissez **COLORS** (8 à 16 suffisent souvent).
- **Fond blanc ou uni autour du sprite** : `BACKGROUND: AUTO`. S'il reste des zones de fond
  enfermées dans le sprite, utilisez plutôt **PICK**.
- **Pour une plateforme précise** (PICO-8, Game Boy) : choisissez la palette prédéfinie
  correspondante.
- **Pour publier ou partager** : exportez en x4 ou x8, car les images de pixel art en 1X sont
  minuscules.
- **Vous avez retouché l'image dans un autre logiciel** : appuyez sur **RELOAD** pour traiter
  la nouvelle version avec les mêmes réglages.
