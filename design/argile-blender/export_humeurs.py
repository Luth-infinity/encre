# Les vidéos de Tako en argile pour l'app : par humeur, la boucle et (s'il y en a une) l'entrée
# « pouf » qui la précède. Images brutes, 400 px, transparentes : c'est l'app qui cadre
# (gros plan au repos, recul pendant une action, voir CADRAGES dans poulpe2d.ts).
# fini et accord ont été rendus à 50 % : ramenés à 400 pour garder un seul repère.
import glob, os, shutil, subprocess
from PIL import Image

ICI = os.path.dirname(os.path.abspath(__file__))
A = os.path.join(ICI, '..', '..', 'src', 'renderer', 'src', 'assets')
HUMEURS = ['repos', 'ecoute', 'reflechit', 'bosse', 'accord', 'note', 'fini']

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

for h in HUMEURS:
    d = os.path.join(ICI, 'humeurs', h)
    video(sorted(glob.glob(os.path.join(d, 'f_*.png'))), f'tako-argile-{h}.webm')
    e = sorted(glob.glob(os.path.join(d, 'e_*.png')))
    if e: video(e, f'tako-argile-{h}-entree.webm')
    print(h, 'entrée' if e else '')
