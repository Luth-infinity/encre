# Aperçu des trois humeurs à accessoires : entrée « pouf » puis deux tours de boucle, côte à côte
import glob, os
from PIL import Image, ImageDraw, ImageFont
H = [('reflechit', 'Il réfléchit', '#FF6FA8'), ('bosse', 'Il bosse', '#FF9A3D'), ('note', 'Il prend des notes', '#7C86F0')]
c, bas = 340, 46; ft = ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', 21)
def charge(fs):
    out = []
    for f in fs:
        im = Image.open(f).convert('RGBA'); im.thumbnail((c, c)); out.append(im)
    return out
seqs = {}
for k, _, _ in H:
    e = charge(sorted(glob.glob(f'humeurs/{k}/e_*.png'))); b = charge(sorted(glob.glob(f'humeurs/{k}/f_*.png')))
    seqs[k] = [e[0]]*12 + e + b*(192//len(b))
N = max(len(s) for s in seqs.values()); os.makedirs('humeurs/apercu3', exist_ok=True)
for n in range(N):
    out = Image.new('RGBA', (3*c, c + bas), '#F6F5FA'); dr = ImageDraw.Draw(out)
    for j, (k, nom, col) in enumerate(H):
        s = seqs[k]; im = s[min(n, len(s) - 1)]; x = j*c
        out.alpha_composite(im, (x + (c - im.width)//2, 0))
        tw = dr.textlength(nom, font=ft); x0 = x + (c - tw - 26)//2
        dr.ellipse((x0, c + 10, x0 + 16, c + 26), fill=col); dr.text((x0 + 26, c + 4), nom, fill='#0B0C0E', font=ft)
    out.convert('RGB').save(f'humeurs/apercu3/a_{n:03d}.png')
print(N)
