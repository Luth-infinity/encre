# Pose la boucle rendue (transparente) sur les fonds clair et sombre de l'app, côte à côte
import glob, os
from PIL import Image
ims = sorted(glob.glob('boucle/f_*.png'))
os.makedirs('boucle/duo', exist_ok=True)
for k, f in enumerate(ims):
    im = Image.open(f).convert('RGBA'); w, h = im.size
    out = Image.new('RGBA', (w*2, h))
    for i, c in enumerate(((0xF6, 0xF5, 0xFA, 255), (0x0E, 0x0C, 0x15, 255))):
        bg = Image.new('RGBA', (w, h), c); bg.alpha_composite(im); out.paste(bg, (i*w, 0))
    out.convert('RGB').save(f'boucle/duo/d_{k:03d}.png')
print(len(ims), w, h)
