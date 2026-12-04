# Planche de contrôle des humeurs animées : une ligne par humeur (fin d'entrée, puis trois moments de la boucle).
import sys, os
from PIL import Image, ImageDraw
ICI = os.path.dirname(os.path.abspath(__file__))
esp = sys.argv[1]; H = ['repos', 'ecoute', 'reflechit', 'bosse', 'accord', 'note', 'fini']
cols = ['p_e15', 'p_10', 'p_40', 'p_70']; T = 200
out = Image.new('RGB', (T * 4 + 90, T * len(H)), (236, 238, 242)); d = ImageDraw.Draw(out)
for r, h in enumerate(H):
    d.text((6, r * T + T // 2), h, fill=(40, 40, 60))
    for c, n in enumerate(cols):
        f = os.path.join(ICI, 'humeurs', esp, h, n + '.png')
        if os.path.exists(f):
            im = Image.open(f).convert('RGBA').resize((T, T)); out.paste(im, (90 + c * T, r * T), im)
out.save(os.path.join(ICI, f'planche-{esp}.png')); print(out.size)
