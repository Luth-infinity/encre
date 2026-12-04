# Les vidéos des avatars en argile pour l'app : par humeur, la boucle et (s'il y en a une) l'entrée
# « pouf » qui la précède. Images brutes, 400 px, transparentes : c'est l'app qui cadre
# (gros plan au repos, recul pendant une action, voir `cadres` dans poulpe2d.ts).
# python export_humeurs.py [tako] [nori] [momo] (par défaut : les trois)
# Tako : design/argile-blender/humeurs ; Nori et Momo : design/argile-variantes/humeurs/<perso>
# (anime.py). fini et accord de Tako ont été rendus à 50 % : ramenés à 400 pour garder un seul repère.
# Pour Nori et Momo, le script calcule aussi les cadrages de la bulle (cadres-<perso>.json) et le portrait.
import glob, json, os, shutil, subprocess, sys
from PIL import Image, ImageDraw

ICI = os.path.dirname(os.path.abspath(__file__))
A = os.path.join(ICI, '..', '..', 'src', 'renderer', 'src', 'assets')
HUMEURS = ['repos', 'ecoute', 'reflechit', 'bosse', 'accord', 'note', 'fini']
SOURCES = {'tako': os.path.join(ICI, 'humeurs'),
           'nori': os.path.join(ICI, '..', 'argile-variantes', 'humeurs', 'nori'),
           'momo': os.path.join(ICI, '..', 'argile-variantes', 'humeurs', 'momo')}

def video(images, sortie):
    tmp = os.path.join(ICI, 'ex_tmp'); shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp)
    for i, f in enumerate(images):
        im = Image.open(f).convert('RGBA')
        if im.size != (400, 400): im = im.resize((400, 400), Image.LANCZOS)
        im.save(os.path.join(tmp, f'{i + 1:03d}.png'))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-framerate', '24', '-i', os.path.join(tmp, '%03d.png'),
                    '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-b:v', '0', '-crf', '30', '-auto-alt-ref', '0',
                    '-row-mt', '1', os.path.join(A, sortie)], check=True)
    shutil.rmtree(tmp)

# ---------- cadrages (Nori, Momo) ----------
# Même optique que dans anime.py : caméra à 45 unités, focale 376,04, capteur de 36, image de 400.
K, F, D = 0.004, 376.0396, 45.0
CAM = {'momo': -0.24 + 36 / F * D / 2, 'nori': (960 + 100) * K - 36 / F * D / 2 + 0.08}
REF = {'momo': (418, 876), 'nori': (345, 960)}
ACCESSOIRES = {   # centres des accessoires (monde), repris de anime.py
    'momo': dict(reflechit=(232, 30, 'px'), bosse=(0, -1.0, 1.08), note=(0.3, -1.02, 1.1)),
    'nori': dict(reflechit=(100, 80, 'px'), bosse=(0.0, -1.05, 1.3), note=(0.3, -1.05, 1.3)),
}
GESTE = {   # repères de anime.py qui montrent le geste de chaque humeur
    'momo': dict(ecoute=['main1'], reflechit=['main1'], bosse=['main-1', 'main1'], accord=['main1'], note=['main1'],
                 fini=['main-1', 'main1', 'haut']),
    'nori': dict(ecoute=['fil5'], reflechit=['fil5'], bosse=['fil1', 'fil4'], accord=['fil5'], note=['fil4'],
                 fini=['haut', 'bas']),
}
def projeter(p, esp):
    if p[2] == 'px':
        cx, sol = REF[esp]; p = ((p[0] - cx) * K, -0.3, (sol - p[1]) * K)
    x, y, z = p; k = F / (y + D) / 36
    return 200 + x * k * 400, 200 - (z - CAM[esp]) * k * 400

def cadres(esp):
    # Repos : gros plan du visage, rapporté sur Tako (rayon 76 pour une tête de 200 de large et 173 de
    # haut, centre 12 px au-dessus du visage). Action : le cercle qui garde le visage et englobe le geste,
    # « juste assez » (demande du 04/12), entre 1,7 et 2,3 fois le gros plan.
    R = json.load(open(os.path.join(SOURCES[esp], 'reperes.json')))
    moy = lambda l: (sum(p[0] for p in l) / len(l), sum(p[1] for p in l) / len(l))
    rep = R['repos']; vx, vy = moy(rep['visage']); haut, bas = moy(rep['haut'])[1], moy(rep['bas'])[1]
    larg = {'momo': 486, 'nori': 620}[esp] * K * F / D / 36 * 400
    # la tête remplit le rond sans le dépasser en hauteur (Nori : jusqu'aux festons, sans filament)
    r0 = min(0.38 * larg, 0.98 * (bas - haut) / 2)
    out = {'repos': [round(vx, 1), round(vy - 12, 1), round(r0, 1)],
           '_tete': [round(vx, 1), round((haut + bas) / 2, 1), round(haut, 1), round(bas, 1), round(larg, 1)]}
    for h in HUMEURS[1:]:
        pts = []
        for f in range(len(R[h]['visage'])):
            x, y = R[h]['visage'][f]; pts += [(x - r0, y - r0), (x + r0, y + r0)]
            for k in GESTE[esp][h]:
                x, y = R[h][k][f]; pts += [(x - 34, y - 34), (x + 34, y + 34)]
        if h in ACCESSOIRES[esp]:
            x, y = projeter(ACCESSOIRES[esp][h], esp); m = 70 if h != 'reflechit' else 40
            pts += [(x - m, y - m), (x + m, y + m)]
        xs = sorted(p[0] for p in pts); ys = sorted(p[1] for p in pts)
        x0, x1, y0, y1 = xs[0], xs[-1], ys[0], ys[-1]
        r = min(2.3 * r0, max(1.7 * r0, max(x1 - x0, y1 - y0) / 2))
        out[h] = [round((x0 + x1) / 2, 1), round((y0 + y1) / 2, 1), round(r, 1)]
    json.dump(out, open(os.path.join(ICI, f'cadres-{esp}.json'), 'w'), indent=1)
    return out

def portrait(esp, c):
    # rond noir de 192 et le gros plan du repos, comme la bulle
    im = Image.open(sorted(glob.glob(os.path.join(SOURCES[esp], 'repos', 'f_*.png')))[0]).convert('RGBA')
    R = 192; k = (R / 2) / c[2]
    im = im.resize((round(400 * k), round(400 * k)), Image.LANCZOS)
    p = Image.new('RGBA', (R, R), (11, 12, 14, 255)); p.paste(im, (round(R / 2 - c[0] * k), round(R / 2 - c[1] * k)), im)
    m = Image.new('L', (R * 4, R * 4), 0); ImageDraw.Draw(m).ellipse((0, 0, R * 4 - 1, R * 4 - 1), fill=255)
    p.putalpha(m.resize((R, R), Image.LANCZOS)); p.save(os.path.join(A, f'{esp}-argile-portrait.png'))

TAKO_REPOS = (191.5, 164, 76)
# --cadres : recalcule seulement les cadrages et le portrait, sans refaire les vidéos
seul = '--cadres' in sys.argv
for esp in [a for a in sys.argv[1:] if not a.startswith('--')] or ['tako', 'nori', 'momo']:
    for h in ([] if seul else HUMEURS):
        d = os.path.join(SOURCES[esp], h)
        video(sorted(glob.glob(os.path.join(d, 'f_*.png'))), f'{esp}-argile-{h}.webm')
        e = sorted(glob.glob(os.path.join(d, 'e_*.png')))
        if e: video(e, f'{esp}-argile-{h}-entree.webm')
        print(esp, h, 'entrée' if e else '')
    c = cadres(esp) if esp != 'tako' else {'repos': TAKO_REPOS}
    portrait(esp, c['repos'])
    print(esp, json.dumps(c))
