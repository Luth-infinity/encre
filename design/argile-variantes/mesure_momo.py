# Sépare les branchies (rose plus soutenu) du reste sur ref-momo.png et relève les contours
import colorsys
from PIL import Image, ImageFilter
im = Image.open('ref-momo.png').convert('RGB'); W, H = im.size; px = im.load()
g = Image.new('L', im.size); c = Image.new('L', im.size); gp = g.load(); cp = c.load()
for y in range(H):
    for x in range(W):
        h, s, v = colorsys.rgb_to_hsv(*[q / 255 for q in px[x, y]])
        if s > 0.1: cp[x, y] = 255
        if s > 0.36: gp[x, y] = 255
g = g.filter(ImageFilter.MedianFilter(5)); c = c.filter(ImageFilter.MedianFilter(5))
g.save('masque-branchies.png'); c.save('masque-momo.png')
print(W, H)
# largeur du corps ligne par ligne (hors branchies), de 400 à 880
cp = c.load(); gp = g.load()
for y in range(20, 880, 20):
    xs = [x for x in range(W) if cp[x, y] and not gp[x, y]]
    gs = [x for x in range(W) if gp[x, y]]
    seg = []
    if xs:
        a = xs[0]; p = xs[0]
        for x in xs[1:]:
            if x != p + 1: seg.append((a, p)); a = x
            p = x
        seg.append((a, p))
    print(y, 'corps', seg, 'branchies', (gs[0], gs[-1]) if gs else None)
