# Mascottes en argile 3D

Chantier ouvert le 03/12/2026. Rien n'est encore branché dans l'app.

## Pourquoi

Les mascottes dessinées détonnaient avec la DA pro d'Encre. On garde les persos (Tako, Nori, Momo), mais en **argile** : mats, pastel, simples et mignons.

Parmi les trois pistes (`../argile/`) :
- A : argile mate pastel ;
- B : pâte à modeler artisanale ;
- C : argile sombre avec liseré.

C'est la **A** qui a été retenue, avec des **yeux noirs en volume** (des billes brillantes) : les yeux plats faisaient « trop 2D ».

La référence à suivre au plus près est `../argile/reference-tako.png`.

## À voir

| Fichier | Ce que c'est |
|---|---|
| `tako-argile.mp4` | La boucle animée actuelle (4 s, 24 i/s, 600 px) |
| `tako-argile.gif` | La même boucle en GIF, pour l'envoyer facilement |
| `tako-argile.png` | Une image fixe |
| `tako-cote-a-cote.png` | La référence à gauche, le rendu à droite, à la même échelle |
| `tako-apercu.gif` / `.mp4` | Ancienne version en morceaux (`scene.html`), refusée : on voyait les jonctions |

![Référence et rendu](tako-cote-a-cote.png)

![Tako animé](tako-argile.gif)

## Comment c'est fait

**Pas de modèle 3D, pas d'IA payante.** Tako est modelé en code dans `sdf.html` :

- **Une seule pâte.** La forme est un champ de distance : la tête (un ellipsoïde) et les huit bras (des chapelets de cônes arrondis) sont fondus ensemble par des unions lissées. On n'a donc aucune jonction visible.
- **Le rendu** se fait par lancer de rayons dans un shader GLSL, avec three.js pour afficher un simple plan. La lumière imite une argile veloutée : diffuse douce, ciel, occlusion, léger velours sur les bords et grain de feutre.
- **Fond transparent** : seules l'ombre et le contact au sol sont dessinés. Les vidéos d'aperçu sont posées sur `#E8EAEC`.

### Où régler quoi dans `sdf.html`

| Réglage | Où |
|---|---|
| Taille et forme de la tête | `RT` (rayons x, y, z) |
| Hauteur de la tête | `teteY` (uniform et `anim()`) |
| Yeux : écart et hauteur | `oeil()` |
| Yeux : taille, liseré clair | dans `carte()`, `sdEll(e, …)` et `dl` |
| Reflets des yeux | `main()`, branche `m.y > 1.5` |
| Bouche | `dBouche()` (centre, rayon) |
| Joues | `main()`, `vec2(float(s) * 0.6, -0.26)` |
| Couleur de l'argile | `alb` dans `main()` |
| Lumière | `LUM` |
| Caméra | `cam` (position, cible) et `focale` (17°) |
| Bras | `PAIRES` dans `anim()` |

`PAIRES` liste les quatre paires de bras, de l'avant vers l'arrière. Pour chacune, on règle :
- l'écart du pied ;
- la hauteur du centre de la volute ;
- le rayon de la volute ;
- l'angle d'entrée : 0 veut dire que le bras arrive d'en haut et s'enroule au sol, π/2 qu'il arrive à plat et se relève (les bras du fond).

Les volutes roulent vers l'extérieur, presque dans le plan de l'écran, comme sur la référence.

### Animation (`anim()`)

La boucle dure 4 s. On y trouve :
- la tête qui respire et monte un peu ;
- chaque bras qui ondule, décalé dans le temps ;
- les volutes qui se serrent et se desserrent un peu ;
- un clignement à 2,7 s.

L'œil fermé est une **arche** (trait arrondi courbé), jamais un ellipsoïde écrasé : celui-ci faussait la distance et dessinait une bande sur la tête.

Les yeux sont exclus des ombres et de l'occlusion (`avecYeux`). Sinon, une traînée sombre apparaissait sous l'œil pendant le clignement.

## Refaire le rendu

Il faut avoir lancé une fois `npm install` à la racine du dépôt (Electron et three.js sont déjà dans le projet). On a aussi besoin de `ffmpeg`, et de Python avec PIL et numpy pour la comparaison.

```bash
cd design/argile-3d

# 96 images PNG transparentes en 1000 px (4 s à 24 i/s)
SCENE=sdf.html ../../node_modules/.bin/electron capture.cjs tako /tmp/argile/s 96 1000

# Une seule image pour régler vite
SCENE=sdf.html ../../node_modules/.bin/electron capture.cjs tako /tmp/argile/c 1 1000

# Aperçu MP4 sur fond gris, réduit en 600 px (anticrénelage)
ffmpeg -y -f lavfi -i color=0xE8EAEC:s=1000x1000:r=24 -framerate 24 -i /tmp/argile/s/%03d.png \
  -filter_complex "[0][1]overlay=shortest=1,scale=600:600:flags=lanczos" \
  -c:v libx264 -pix_fmt yuv420p -crf 18 tako-argile.mp4

# Même chose en GIF
ffmpeg -y -f lavfi -i color=0xE8EAEC:s=1000x1000:r=24 -framerate 24 -i /tmp/argile/s/%03d.png \
  -filter_complex "[0][1]overlay=shortest=1,scale=600:600:flags=lanczos,split[a][b];[a]palettegen=max_colors=192[p];[b][p]paletteuse=dither=sierra2_4a" \
  -loop 0 tako-argile.gif

# Comparer avec la référence : référence | rendu | les deux superposés
python3 -I compare.py ../argile/reference-tako.png /tmp/argile/c/000.png /tmp/comparaison.png
```

Pièges :
- `capture.cjs` charge `scene.html` par défaut : ne pas oublier `SCENE=sdf.html`.
- Toujours rendre en grand (1000 à 1200 px), puis réduire.

## Décisions à garder

- **Pas de WebGL dans l'app.** La bulle s'était figée en 3D (0.7.2). La 3D sert seulement à produire des boucles vidéo WebM VP9 avec transparence, comme les boucles actuelles (`ANIMES` dans `poulpe2d.ts`).
- **Champ de distance plutôt que maillages** : c'est la seule façon d'avoir une pâte continue, sans trait aux jonctions.
- Toujours montrer un aperçu animé avant de brancher quoi que ce soit.

## Reste à faire

- [ ] Retour de Lucas sur la version calée sur la référence.
- [ ] Petits écarts restants :
  - bras un peu plus épais à la racine ;
  - grain de feutre plus visible ;
  - le bras du fond qu'on aperçoit entre les deux bras de devant.
- [ ] Nori (cloche festonnée, filaments) et Momo (branchies, pattes, queue) : même méthode, mêmes yeux et même visage.
- [ ] Exporter en WebM VP9 avec transparence aux formats de l'app :
  - bulle 264 × 264 ;
  - coin ;
  - portrait 192 px.
- [ ] Remplacer les assets, puis vérifier en captures (clair et sombre, petit panneau et plein écran).
