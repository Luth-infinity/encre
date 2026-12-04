# Planche des variantes : la référence en tête de ligne, puis les trois essais, sur le fond clair de l'app
from PIL import Image, ImageDraw, ImageFont
ref = Image.open('../argile/reference-trio.png').convert('RGBA')
crops = {'nori': ref.crop((410, 70, 770, 560)), 'momo': ref.crop((780, 110, 1190, 560))}
L = {'nori': [('fidele', 'Fidèle'), ('ronde', 'Ronde, bouts en volute'), ('rubans', 'Rubans frisés')],
     'momo': [('fidele', 'Fidèle, debout'), ('assis', 'Assis, compact'), ('chibi', 'Chibi, branchies frangées')]}
c, bas = 420, 50; ft = ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf', 20)
out = Image.new('RGBA', (4 * c, 2 * (c + bas)), '#F6F5FA'); dr = ImageDraw.Draw(out)
for r, perso in enumerate(('nori', 'momo')):
    y = r * (c + bas)
    cases = [(crops[perso], 'Référence')] + [(Image.open(f'rendus/{perso}_{k}.png').convert('RGBA'), n) for k, n in L[perso]]
    for j, (im, nom) in enumerate(cases):
        im = im.copy(); im.thumbnail((c - 20, c - 20)); x = j * c
        out.alpha_composite(im, (x + (c - im.width) // 2, y + (c - im.height) // 2))
        tw = dr.textlength(nom, font=ft); dr.text((x + (c - tw) // 2, y + c + 8), nom, fill='#0B0C0E', font=ft)
out.convert('RGB').save('variantes-planche.png'); print(out.size)
