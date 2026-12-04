# Superpose le contour du rendu (rouge) sur la référence : on aligne les deux boîtes englobantes
import sys, colorsys
from PIL import Image, ImageChops, ImageFilter
def masque_ref(im):
    # le perso se distingue du fond gris par sa saturation
    m = Image.new('L', im.size)
    px = im.load(); mp = m.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b = [v / 255 for v in px[x, y][:3]]
            mp[x, y] = 255 if colorsys.rgb_to_hsv(r, g, b)[1] > 0.1 else 0
    return m.filter(ImageFilter.MedianFilter(5))
for nom in sys.argv[1:]:
    ref = Image.open(f'ref-{nom}.png').convert('RGB'); mr = masque_ref(ref); bb = mr.getbbox()
    ren = Image.open(f'rendus/{nom}_v2.png'); a = ren.split()[3].point(lambda v: 255 if v > 128 else 0)
    # une seule échelle (la hauteur), centré sur la boîte : un étirement séparé cachait les écarts de proportion
    a = a.crop(a.getbbox()); h = bb[3] - bb[1]; w = round(a.width * h / a.height); a = a.resize((w, h))
    ma = Image.new('L', ref.size); ma.paste(a, ((bb[0] + bb[2] - w) // 2, bb[1]))
    print('largeur rendu', w, 'référence', bb[2] - bb[0])
    bord = ImageChops.subtract(ma, ma.filter(ImageFilter.MinFilter(5)))
    out = ref.copy(); out.paste((230, 0, 40), mask=bord)
    out.save(f'calque-{nom}.png'); print(nom, bb)
