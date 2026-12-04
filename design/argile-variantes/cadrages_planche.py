# Planche des cadrages de la bulle (cadres-<perso>.json, calculés par export_humeurs.py) : pour chaque
# humeur, l'image à mi-boucle avec son cercle, puis ce que montre la bulle (disque noir, 192 px).
import glob, json, os, sys
from PIL import Image, ImageDraw
ICI = os.path.dirname(os.path.abspath(__file__))
esp = sys.argv[1]; H = ['repos', 'ecoute', 'reflechit', 'bosse', 'accord', 'note', 'fini']
C = json.load(open(os.path.join(ICI, '..', 'argile-blender', f'cadres-{esp}.json')))
T, R = 240, 192
out = Image.new('RGB', (len(H) * T, T + R + 30), (236, 238, 242)); d = ImageDraw.Draw(out)
for i, h in enumerate(H):
    fs = sorted(glob.glob(os.path.join(ICI, 'humeurs', esp, h, 'f_*.png'))); im = Image.open(fs[len(fs) // 2]).convert('RGBA')
    cx, cy, r = C[h]; k = T / 400
    a = Image.new('RGBA', (400, 400), (255, 255, 255, 255)); a.alpha_composite(im)
    a = a.resize((T, T)); out.paste(a, (i * T, 0))
    d.ellipse((i * T + (cx - r) * k, (cy - r) * k, i * T + (cx + r) * k, (cy + r) * k), outline=(220, 60, 120), width=2)
    q = R / 2 / r; b = Image.new('RGBA', (R, R), (11, 12, 14, 255))
    z = im.resize((round(400 * q), round(400 * q))); b.paste(z, (round(R / 2 - cx * q), round(R / 2 - cy * q)), z)
    m = Image.new('L', (R, R), 0); ImageDraw.Draw(m).ellipse((0, 0, R - 1, R - 1), fill=255)
    out.paste(b, (i * T + (T - R) // 2, T + 6), m); d.text((i * T + 8, T + R + 10), h, fill=(40, 40, 60))
out.save(os.path.join(ICI, f'cadrages-{esp}.png')); print(out.size)
