# Aperçu dans l'app : la boucle « repos » en argile aux formats des boucles dessinées,
# pour reprendre leurs repères dans poulpe2d.ts sans rien recalculer.
# coin (954 × 858) : la tête centrée là où était celle du dessin (603, 169), large de 308.
# bulle (264) : la fenêtre de 132 (×2) ; le visage en gros plan, coupé au bord intérieur de l'anneau.
# Repères de l'image source (400 px, rendu à 40 %) : tête centrée en (200, 135), large de 200.
import glob, os, shutil, subprocess
from PIL import Image, ImageDraw
import numpy as np

ICI = os.path.dirname(os.path.abspath(__file__))
A = os.path.join(ICI, '..', '..', 'src', 'renderer', 'src', 'assets')
src = sorted(glob.glob(os.path.join(ICI, 'humeurs', 'repos', 'f_*.png')))
TX, TY, TL = 200, 135, 200

def rond(W, r):
    # Masque doux du rond de la bulle, centré dans la vidéo (suréchantillonné pour un bord net).
    m = Image.new('L', (W * 4, W * 4), 0)
    ImageDraw.Draw(m).ellipse((W * 2 - r * 4, W * 2 - r * 4, W * 2 + r * 4, W * 2 + r * 4), fill=255)
    return m.resize((W, W), Image.LANCZOS)

def boucle(nom, W, H, k, cx, cy, masque=None):
    tmp = os.path.join(ICI, 'ex_' + nom); shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp)
    for i, f in enumerate(src):
        im = Image.open(f).convert('RGBA')
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        # Avec un masque, le fond est le noir de la bulle peint jusqu'à l'anneau : un seul disque,
        # sans la bande transparente entre le rond CSS (48 px) et l'anneau (51 px).
        fond = Image.new('RGBA', (W, H), (11, 12, 14, 255) if masque else (0, 0, 0, 0))
        fond.paste(im, (round(cx - TX * k), round(cy - TY * k)), im)
        if masque: fond.putalpha(masque)
        fond.save(os.path.join(tmp, f'{i + 1:03d}.png'))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '24', '-i', os.path.join(tmp, '%03d.png'),
                    '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', '30', '-auto-alt-ref', '0',
                    '-row-mt', '1', os.path.join(A, f'tako-argile-{nom}.webm')], check=True)
    return tmp

boucle('coin', 954, 858, 308 / TL, 603, 169)
# La vidéo (264) couvre la fenêtre de 132 : ×2. Le bord intérieur de l'anneau est à 51 px du centre,
# donc 102 ici ; découpé à 103 pour fermer le liseré sans manger l'anneau d'humeur.
# Croquis du 04/12 : le visage, la tête couvre tout le disque, presque rien des tentacules.
# Visage (191,5 ; 176), un peu de trois-quarts, posé en (132, 148) ; à 1,35 les yeux gardent
# 19 px de marge dans le rond de 96 de la barre d'appel. Vérifié sur toute la boucle.
tmp = boucle('bulle', 264, 264, 1.35, 132 + (TX - 191.5) * 1.35, 148 - (176 - TY) * 1.35, rond(264, 103))

# Portrait : rond noir, la tête et le haut des bras, coupé au rond.
R = 192
im = Image.open(src[0]).convert('RGBA'); k = 150 / TL
im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
p = Image.new('RGBA', (R, R), (11, 12, 14, 255))
p.paste(im, (round(R / 2 - TX * k), round(R / 2 + 12 - TY * k)), im)
masque = Image.new('L', (R * 4, R * 4), 0)
from PIL import ImageDraw
ImageDraw.Draw(masque).ellipse((0, 0, R * 4 - 1, R * 4 - 1), fill=255)
p.putalpha(masque.resize((R, R), Image.LANCZOS))
p.save(os.path.join(A, 'tako-argile-portrait.png'))
for d in glob.glob(os.path.join(ICI, 'ex_*')): shutil.rmtree(d)
print('ok')
