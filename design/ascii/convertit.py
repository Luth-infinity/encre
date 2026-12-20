"""Transforme les vidéos d'avatars en argile en images ASCII colorées.

Pourquoi ce rendu (planche etude/planche.png, 20/12) : la version « relief »
(rampe de luminosité sur toute l'argile) donnait une texture où l'on ne
reconnaissait ni les yeux ni la forme. Ce qui se lit : un remplissage dense,
la couleur de l'argile, une silhouette nette et des yeux à part. Les cases
d'yeux et de bouche reçoivent le code « y » : la page les peint en creux sur
fond sombre et à l'encre sur papier.

Usage : python convertit.py [colonnes] -> frames.js
"""
import json, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image

ICI = Path(__file__).resolve().parent
ASSETS = ICI.parent.parent / 'src' / 'renderer' / 'src' / 'assets'
COLS = int(sys.argv[1]) if len(sys.argv) > 1 else 72
ROWS = COLS // 2
FPS = 12
CODES = "0123456789abcdefghijklmnopqrstuvwxyz"
OEIL = 'y'


def images(chemin):
    cmd = ['ffmpeg', '-v', 'error', '-c:v', 'libvpx-vp9', '-i', str(chemin),
           '-vf', f'fps={FPS}', '-pix_fmt', 'rgba', '-f', 'rawvideo', '-']
    brut = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(brut, np.uint8).reshape(-1, 400, 400, 4)


def cadrage(videos):
    """Un carré commun à toutes les humeurs du perso : le geste le plus large
    tient dedans, et le perso ne saute pas d'une humeur à l'autre."""
    a = np.zeros((400, 400), bool)
    for imgs in videos:
        a |= (imgs[..., 3] > 25).any(0)
    ys, xs = np.where(a)
    c = max(ys.max() - ys.min(), xs.max() - xs.min()) + 12
    cy, cx = (ys.min() + ys.max()) / 2, (xs.min() + xs.max()) / 2
    y0 = int(np.clip(cy - c / 2, 0, 400 - c)) if c < 400 else 0
    x0 = int(np.clip(cx - c / 2, 0, 400 - c)) if c < 400 else 0
    return x0, y0, int(min(c, 400))


def reduire(im, box):
    """moyennes par case 2:1, couleurs prémultipliées (bords sans liseré noir)"""
    x0, y0, c = box
    f = im[y0:y0 + c, x0:x0 + c].astype(np.float32) / 255
    pre = f.copy(); pre[..., :3] *= pre[..., 3:4]
    r = np.asarray(Image.fromarray((pre * 255).astype(np.uint8), 'RGBA').resize((COLS, ROWS), Image.BOX), np.float32) / 255
    a = r[..., 3]
    rgb = np.where(a[..., None] > 0.01, r[..., :3] / np.maximum(a[..., None], 1e-3), 0)
    lum = 0.3 * f[..., 0] + 0.59 * f[..., 1] + 0.11 * f[..., 2]
    sombre = ((lum < 0.3) & (f[..., 3] > 0.5)).astype(np.float32)
    s = np.asarray(Image.fromarray((sombre * 255).astype(np.uint8)).resize((COLS, ROWS), Image.BOX), np.float32) / 255
    return a, rgb, s


def convertir(imgs, box):
    reds = [reduire(im, box) for im in imgs]
    # luminosité étirée sur la vidéo : Tako lavande et Momo rose n'ont pas la même
    toutes = np.concatenate([(r[1].mean(-1))[r[0] > 0.7] for r in reds]) if reds else np.zeros(1)
    bas, haut = (np.percentile(toutes, 3), np.percentile(toutes, 98)) if toutes.size else (0, 1)
    opaque = np.concatenate([r[1][r[0] > 0.5] for r in reds]).astype(np.float32)
    if len(opaque) == 0:
        opaque = np.zeros((1, 3), np.float32)
    q = Image.fromarray((opaque[None] * 255).astype(np.uint8), 'RGB').quantize(24)
    pal = np.array(q.getpalette()[:72], np.float32).reshape(-1, 3) / 255
    sortie = []
    for a, rgb, s in reds:
        l = np.clip((rgb.mean(-1) - bas) / max(haut - bas, 1e-3), 0, 1)
        ch = np.full(a.shape, ' ', '<U1')
        ch[l > -1] = '+'
        ch[l > 0.25] = '*'
        ch[l > 0.45] = '#'
        ch[l > 0.65] = '%'
        ch[l > 0.85] = '@'
        ch[a < 0.7] = '.'
        ch[a < 0.25] = ' '
        ci = ((rgb[..., None, :] - pal[None, None]) ** 2).sum(-1).argmin(-1)
        co = np.array([CODES[i] for i in ci.ravel()]).reshape(ci.shape)
        # un œil est un trou sombre entouré d'argile pleine et claire ; une ombre
        # entre deux bras ou sous la cloche touche le vide ou d'autres ombres
        pad_a = np.pad(a, 2); pad_l = np.pad(l, 2)
        voisins_a = np.min([pad_a[dy:dy + ROWS, dx:dx + COLS] for dy in range(5) for dx in range(5)], 0)
        anneau = [(dy, dx) for dy in range(5) for dx in range(5) if max(abs(dy - 2), abs(dx - 2)) == 2]
        autour = np.mean([pad_l[dy:dy + ROWS, dx:dx + COLS] for dy, dx in anneau], 0)
        oeil = (s > 0.22) & (a > 0.5) & (voisins_a > 0.8) & (autour > 0.3)
        ch[oeil] = '@'; co[oeil] = OEIL
        sortie.append([''.join(ch.ravel()), ''.join(co.ravel())])
    return {'fps': FPS, 'pal': ['#%02x%02x%02x' % tuple(int(x * 255) for x in c) for c in pal], 'f': sortie}


def visage(rep):
    """centre des yeux et de la bouche au repos, pour le gros plan de la bulle"""
    co = rep['f'][0][1]
    k = [i for i, c in enumerate(co) if c == OEIL]
    if not k:
        return [COLS / 2, ROWS / 2]
    return [round(float(np.mean([i % COLS for i in k])), 1), round(float(np.mean([i // COLS for i in k])), 1)]


donnees = {'cols': COLS, 'rows': ROWS}
for perso in ['tako', 'nori', 'momo']:
    fichiers = sorted(ASSETS.glob(f'{perso}-argile-*.webm'))
    vids = {f.stem.replace(f'{perso}-argile-', ''): images(f) for f in fichiers}
    box = cadrage(vids.values())
    donnees[perso] = {nom: convertir(imgs, box) for nom, imgs in vids.items()}
    donnees[perso]['face'] = visage(donnees[perso]['repos'])
    print(perso, 'cadre', box, 'visage', donnees[perso]['face'])
(ICI / 'frames.js').write_text('window.ASCII = ' + json.dumps(donnees, separators=(',', ':')) + ';\n', encoding='utf-8')
print('taille', (ICI / 'frames.js').stat().st_size // 1024, 'Ko')
