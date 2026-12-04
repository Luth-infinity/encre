# Agrandit une zone de la référence avec un quadrillage tous les 20 px (coordonnées lisibles)
import sys
from PIL import Image, ImageDraw
src, x0, y0, x1, y1, z, out = sys.argv[1], *map(int, sys.argv[2:7]), sys.argv[7]
im = Image.open(src).convert('RGB').crop((x0, y0, x1, y1)); im = im.resize((im.width * z, im.height * z), Image.LANCZOS)
d = ImageDraw.Draw(im)
for x in range((x0 // 20 + 1) * 20, x1, 20):
    X = (x - x0) * z; d.line([(X, 0), (X, im.height)], fill=(0, 120, 255) if x % 100 else (255, 0, 0), width=1)
    if x % 100 == 0 or x % 20 == 0 and z >= 3: d.text((X + 2, 2), str(x), fill=(0, 0, 0))
for y in range((y0 // 20 + 1) * 20, y1, 20):
    Y = (y - y0) * z; d.line([(0, Y), (im.width, Y)], fill=(0, 120, 255) if y % 100 else (255, 0, 0), width=1)
    d.text((2, Y + 2), str(y), fill=(0, 0, 0))
im.save(out)
