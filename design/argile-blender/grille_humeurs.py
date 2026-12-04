# Grille vidéo des 7 humeurs : chaque boucle tourne à son rythme sur 288 images (multiple de 48, 72, 96),
# libellé et pastille comme dans l'app, fond clair de l'app
import glob, os
from PIL import Image, ImageDraw, ImageFont
H = [('repos', 'Au repos', '#B9A6F5', None), ('ecoute', "Il t'écoute", '#3DBEF0', None),
     ('reflechit', 'Il réfléchit', '#FF6FA8', None), ('bosse', 'Il bosse', '#FF9A3D', None),
     ('accord', 'Il attend ton accord', '#FFD23D', None), ('note', 'Il prend des notes', '#7C86F0', None),
     ('fini', "C'est fait", '#2FD47A', None)]
c, bas, N = 300, 44, 24 + 288
ft = ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', 20)
# l'entrée « pouf » (e_) se joue une fois, puis la boucle (f_) tourne ; sans entrée, la première image attend
imgs, entrees = {}, {}
def charge(fs):
    out = []
    for f in fs:
        im = Image.open(f).convert('RGBA'); im.thumbnail((c, c)); out.append(im)
    return out
for k, _, _, motif in H:
    imgs[k] = charge(sorted(glob.glob(motif or f'humeurs/{k}/f_*.png')))
    entrees[k] = charge(sorted(glob.glob(f'humeurs/{k}/e_*.png'))) or [imgs[k][0]]*24
os.makedirs('humeurs/grille', exist_ok=True)
for n in range(N):
    out = Image.new('RGBA', (4*c, 2*(c + bas)), '#F6F5FA'); dr = ImageDraw.Draw(out)
    for j, (k, nom, col, _) in enumerate(H):
        x, y = (j % 4)*c, (j // 4)*(c + bas)
        im = entrees[k][n] if n < 24 else imgs[k][(n - 24) % len(imgs[k])]
        out.alpha_composite(im, (x + (c - im.width)//2, y))
        tw = dr.textlength(nom, font=ft); x0 = x + (c - tw - 26)//2
        dr.ellipse((x0, y + c + 8, x0 + 16, y + c + 24), fill=col); dr.text((x0 + 26, y + c + 3), nom, fill='#0B0C0E', font=ft)
    out.convert('RGB').save(f'humeurs/grille/g_{n:03d}.png')
print({k: len(v) for k, v in imgs.items()})
