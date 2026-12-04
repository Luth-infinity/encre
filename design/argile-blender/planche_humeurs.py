# Planche des humeurs : une ligne par humeur, pastille de sa couleur dans l'app, images clés sur fond clair
import glob, os, sys
from PIL import Image, ImageDraw, ImageFont
H = [('repos', 'Au repos', '#B9A6F5'), ('ecoute', "Il t'écoute", '#3DBEF0'), ('reflechit', 'Il réfléchit', '#FF6FA8'),
     ('bosse', 'Il bosse', '#FF9A3D'), ('accord', 'Il attend ton accord', '#FFD23D'), ('note', 'Il prend des notes', '#7C86F0'),
     ('fini', "C'est fait", '#2FD47A')]
H = [h for h in H if glob.glob(f'humeurs/{h[0]}/f_*.png')]
c = 220; marge = 260
out = Image.new('RGB', (marge + 4*c, len(H)*c), '#F6F5FA'); dr = ImageDraw.Draw(out)
try: ft = ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', 22)
except Exception: ft = None
for r, (k, nom, col) in enumerate(H):
    ims = sorted(glob.glob(f'humeurs/{k}/f_*.png'))
    ims = [ims[int(j*len(ims)/4)] for j in range(4)]
    dr.ellipse((20, r*c + c//2 - 9, 38, r*c + c//2 + 9), fill=col); dr.text((50, r*c + c//2 - 14), nom, fill='#0B0C0E', font=ft)
    for j, f in enumerate(ims):
        im = Image.open(f).convert('RGBA'); im.thumbnail((c, c)); bg = Image.new('RGBA', im.size, '#F6F5FA'); bg.alpha_composite(im)
        out.paste(bg.convert('RGB'), (marge + j*c, r*c))
out.save(sys.argv[1] if len(sys.argv) > 1 else 'tako-humeurs-planche.png'); print(out.size)
