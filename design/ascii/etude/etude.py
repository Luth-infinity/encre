"""Planche de comparaison : plusieurs façons de mettre les persos en caractères."""
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
ICI = Path(__file__).resolve().parent
FONT = str(ICI.parent / 'cascadia-mono.ttf')
FOND = (19, 19, 24)

def charger(p):
    im = np.asarray(Image.open(ICI / f'{p}-src.png').convert('RGBA'), np.float32) / 255
    a = im[..., 3]; ys, xs = np.where(a > 0.1)
    y0, y1, x0, x1 = ys.min() - 6, ys.max() + 6, xs.min() - 6, xs.max() + 6
    c = max(y1 - y0, x1 - x0); cy, cx = (y0 + y1) / 2, (x0 + x1) / 2
    y0, x0 = int(max(0, cy - c / 2)), int(max(0, cx - c / 2))
    return im[y0:y0 + int(c), x0:x0 + int(c)]

def cellules(im, cols):
    """moyennes par case (case 2x plus haute que large)"""
    h, w = im.shape[:2]; rows = cols // 2
    pim = Image.fromarray((im * 255).astype(np.uint8), 'RGBA')
    pre = np.asarray(pim, np.float32) / 255; pre = pre.copy(); pre[..., :3] *= pre[..., 3:4]
    r = np.asarray(Image.fromarray((pre * 255).astype(np.uint8), 'RGBA').resize((cols, rows), Image.BOX), np.float32) / 255
    a = r[..., 3]; rgb = np.where(a[..., None] > 0.01, r[..., :3] / np.maximum(a[..., None], 1e-3), 0)
    # part de pixels sombres (yeux, bouche) dans chaque case
    lum = (0.3 * im[..., 0] + 0.59 * im[..., 1] + 0.11 * im[..., 2])
    sombre = ((lum < 0.28) & (im[..., 3] > 0.5)).astype(np.float32)
    s = np.asarray(Image.fromarray((sombre * 255).astype(np.uint8)).resize((cols, rows), Image.BOX), np.float32) / 255
    return a, rgb, s

def rendu(grille, taille, titre):
    f = ImageFont.truetype(FONT, taille); cw = f.getlength('M'); lh = int(taille * 1.2)
    rows, cols = len(grille), len(grille[0])
    img = Image.new('RGB', (int(cols * cw) + 20, rows * lh + 44), FOND); d = ImageDraw.Draw(img)
    d.text((10, 8), titre, font=ImageFont.truetype(FONT, 14), fill=(200, 196, 230))
    for y, l in enumerate(grille):
        for x, (ch, col) in enumerate(l):
            if ch != ' ': d.text((10 + x * cw, 36 + y * lh), ch, font=f, fill=col)
    return img

RAMPE = " .,:;-=+*oxO#%@"
def actuel(im, cols=56):
    a, rgb, s = cellules(im, cols)
    lum = rgb.mean(-1); v = a * (0.12 + 0.88 * lum)
    return [[(RAMPE[int(round(v[y, x] * 14))], tuple((rgb[y, x] * 255).astype(int))) for x in range(cols)] for y in range(cols // 2)]

def contour(im, cols=64):
    """aplat léger + contour en traits orientés + yeux pleins"""
    a, rgb, s = cellules(im, cols); rows = cols // 2
    m = a > 0.45
    g = []
    for y in range(rows):
        l = []
        for x in range(cols):
            col = tuple((np.clip(rgb[y, x] * 1.05, 0, 1) * 255).astype(int))
            if s[y, x] > 0.28:
                l.append(('@', (245, 242, 255) if s[y, x] > 0.5 else (170, 160, 200))); continue
            if not m[y, x]: l.append((' ', None)); continue
            n = lambda dy, dx: m[y + dy, x + dx] if 0 <= y + dy < rows and 0 <= x + dx < cols else False
            haut, bas, g_, d_ = n(-1, 0), n(1, 0), n(0, -1), n(0, 1)
            if haut and bas and g_ and d_:
                l.append(('·' if (x + y) % 2 else ' ', tuple(int(c * 0.75) for c in col)) if a[y, x] > 0.9 else ('·', col))
                # aplat : relief par trois niveaux seulement
                lum = rgb[y, x].mean()
                l[-1] = ((':' if lum > 0.8 else '.' if lum > 0.62 else ' '), col)
            else:
                if not haut and not bas: c = '-'
                elif not haut: c = '_' if (g_ and d_) else ('/' if not g_ else '\\')
                elif not bas: c = '_' if (g_ and d_) else ('\\' if not g_ else '/')
                else: c = '|' if (not g_ or not d_) else '+'
                if not haut and g_ and d_: c = '_'
                l.append((c, tuple(min(255, int(v * 1.2)) for v in col)))
        g.append(l)
    return g

def plein(im, cols=72):
    """remplissage dense, couleur de l'argile, yeux en creux"""
    a, rgb, s = cellules(im, cols)
    g = []
    for y in range(cols // 2):
        l = []
        for x in range(cols):
            col = tuple((rgb[y, x] * 255).astype(int))
            if s[y, x] > 0.3: l.append((' ', None)); continue
            if a[y, x] < 0.25: l.append((' ', None)); continue
            lum = rgb[y, x].mean()
            ch = '@' if lum > 0.82 else '%' if lum > 0.72 else '#' if lum > 0.6 else '*' if lum > 0.45 else '+'
            if a[y, x] < 0.7: ch = '.'
            l.append((ch, col))
        g.append(l)
    return g

def demiblocs(im, cols=48):
    """terminal : ▀ avec couleur du haut en texte et du bas en fond"""
    h = cols
    r = np.asarray(Image.fromarray((im * 255).astype(np.uint8), 'RGBA').resize((cols, h), Image.LANCZOS), np.float32) / 255
    f = ImageFont.truetype(FONT, 14); cw = f.getlength('M'); lh = int(cw * 2)
    img = Image.new('RGB', (int(cols * cw) + 20, (h // 2) * lh + 44), FOND); d = ImageDraw.Draw(img)
    d.text((10, 8), 'D · demi-blocs ▀ (façon terminal)', font=f, fill=(200, 196, 230))
    for y in range(h):
        for x in range(cols):
            p = r[y, x]
            if p[3] < 0.4: continue
            c = tuple(int(v) for v in p[:3] * 255)
            x0 = 10 + x * cw; y0 = 36 + y * lh / 2
            d.rectangle([x0, y0, x0 + cw, y0 + lh / 2], fill=c)
    return img

def braille(im, cols=60):
    """2x4 points par caractère : silhouette fine, yeux en creux"""
    rows = cols // 2; W, H = cols * 2, rows * 4
    r = np.asarray(Image.fromarray((im * 255).astype(np.uint8), 'RGBA').resize((W, H), Image.LANCZOS), np.float32) / 255
    lum = r[..., :3].mean(-1); on = (r[..., 3] > 0.5) & (lum > 0.3)
    BITS = [(0, 0, 1), (0, 1, 2), (0, 2, 4), (1, 0, 8), (1, 1, 16), (1, 2, 32), (0, 3, 64), (1, 3, 128)]
    g = []
    for y in range(rows):
        l = []
        for x in range(cols):
            v = 0
            for dx, dy, b in BITS:
                if on[y * 4 + dy, x * 2 + dx]: v |= b
            blk = r[y * 4:y * 4 + 4, x * 2:x * 2 + 2]
            al = blk[..., 3:4]; col = (blk[..., :3] * al).sum((0, 1)) / max(al.sum(), 1e-3)
            l.append((chr(0x2800 + v) if v else ' ', tuple(int(c) for c in col * 255)))
        g.append(l)
    return g

planches = []
for p in ['tako', 'nori', 'momo']:
    im = charger(p)
    ligne = [rendu(actuel(im), 9, 'A · actuel (56 col.)'), rendu(contour(im), 9, 'B · contour + aplat (64)'),
             rendu(plein(im), 8, 'C · plein, yeux en creux (72)'), demiblocs(im), rendu(braille(im), 9, 'E · braille (60)')]
    h = max(i.height for i in ligne); w = sum(i.width for i in ligne)
    L = Image.new('RGB', (w, h), FOND); x = 0
    for i in ligne: L.paste(i, (x, 0)); x += i.width
    planches.append(L)
W = max(i.width for i in planches); H = sum(i.height for i in planches)
P = Image.new('RGB', (W, H), FOND); y = 0
for i in planches: P.paste(i, (0, y)); y += i.height
P.save(ICI / 'planche.png'); print(P.size)

def fondteinte(im, cols=72, taille=8, titre='F · caractère + fond teinté (72)'):
    a, rgb, s = cellules(im, cols); rows = cols // 2
    f = ImageFont.truetype(FONT, taille); cw = f.getlength('M'); lh = cw * 2
    img = Image.new('RGB', (int(cols * cw) + 20, int(rows * lh) + 44), FOND); d = ImageDraw.Draw(img)
    d.text((10, 8), titre, font=ImageFont.truetype(FONT, 14), fill=(200, 196, 230))
    lum = rgb.mean(-1)
    for y in range(rows):
        for x in range(cols):
            if a[y, x] < 0.25: continue
            c = rgb[y, x]; x0 = 10 + x * cw; y0 = 36 + y * lh
            oeil = s[y, x] > 0.22
            fond = (np.array(FOND) / 255 * (1 - 0.45 * a[y, x]) + c * 0.45 * a[y, x]) if not oeil else np.array(FOND) / 255
            d.rectangle([x0, y0, x0 + cw, y0 + lh], fill=tuple(int(v * 255) for v in fond))
            l = lum[y, x]
            ch = '@' if oeil else '%' if l > 0.82 else '#' if l > 0.7 else '*' if l > 0.58 else '+' if l > 0.45 else ':'
            col = (240, 236, 255) if oeil else tuple(int(min(1, v * 1.15) * 255) for v in c)
            if oeil: ch = '·' if s[y, x] < 0.5 else ' '
            d.text((x0, y0), ch, font=f, fill=col)
    return img

rangs = []
for p in ['tako', 'nori', 'momo']:
    im = charger(p)
    ligne = [rendu(plein(im), 8, 'C · plein (72)'), fondteinte(im), fondteinte(im, 48, 11, 'F · fond teinté (48, lettres lisibles)')]
    h = max(i.height for i in ligne); w = sum(i.width for i in ligne)
    L = Image.new('RGB', (w, h), FOND); x = 0
    for i in ligne: L.paste(i, (x, 0)); x += i.width
    rangs.append(L)
W = max(i.width for i in rangs); H = sum(i.height for i in rangs)
P = Image.new('RGB', (W, H), FOND); y = 0
for i in rangs: P.paste(i, (0, y)); y += i.height
P.save(ICI / 'planche-f.png'); print(P.size)
