# Référence et rendu côte à côte, à la même hauteur, sur le fond clair de l'app
import sys
from PIL import Image
paires = [('ref-nori.png', 'rendus/nori_v2.png'), ('ref-momo.png', 'rendus/momo_v2.png')]
H = 560; cases = []
for ref, ren in paires:
    for f in (ref, ren):
        im = Image.open(f).convert('RGBA')
        if f == ren: im = im.crop(im.getbbox())
        im = im.resize((int(im.width * H / im.height), H), Image.LANCZOS); cases.append(im)
W = sum(i.width for i in cases) + 30 * (len(cases) + 1)
out = Image.new('RGBA', (W, H + 40), '#F6F5FA'); x = 30
for im in cases: out.alpha_composite(im, (x, 20)); x += im.width + 30
out.convert('RGB').save(sys.argv[1] if len(sys.argv) > 1 else 'fideles-vs-reference.png'); print(out.size)
