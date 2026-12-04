# Aperçu des humeurs de Nori et Momo côte à côte (entrée puis boucle), pour validation.
import glob, os, shutil, subprocess
from PIL import Image, ImageDraw, ImageFont
ICI = os.path.dirname(os.path.abspath(__file__))
H = [('repos','Au repos'),('ecoute',"Il t'écoute"),('reflechit','Il réfléchit'),('bosse','Il bosse'),
     ('accord','Il attend ton accord'),('note','Il prend des notes'),('fini',"C'est fait")]
tmp = os.path.join(ICI, 'apercu_tmp'); shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp)
f = ImageFont.truetype('C:/Windows/Fonts/segoeui.ttf', 30)
n = 0
for h, nom in H:
    seq = {}
    for e in ('nori', 'momo'):
        d = os.path.join(ICI, 'humeurs', e, h)
        seq[e] = sorted(glob.glob(os.path.join(d, 'e_*.png'))) + sorted(glob.glob(os.path.join(d, 'f_*.png')))
    for i in range(max(len(s) for s in seq.values())):
        im = Image.new('RGB', (840, 470), (11, 12, 14))
        for k, e in enumerate(('nori', 'momo')):
            s = seq[e]; fr = Image.open(s[min(i, len(s) - 1)]).convert('RGBA')
            im.paste(fr, (20 + k * 420, 60), fr)
        ImageDraw.Draw(im).text((420, 30), nom, font=f, fill=(235, 235, 240), anchor='mm')
        n += 1; im.save(os.path.join(tmp, f'{n:04d}.png'))
mp4 = os.path.join(ICI, 'apercu-humeurs.mp4'); gif = os.path.join(ICI, 'apercu-humeurs.gif')
subprocess.run(['ffmpeg','-v','error','-y','-framerate','24','-i',os.path.join(tmp,'%04d.png'),
                '-c:v','libx264','-pix_fmt','yuv420p','-crf','18',mp4], check=True)
subprocess.run(['ffmpeg','-v','error','-y','-i',mp4,'-vf',
                'fps=15,scale=560:-1:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse',gif], check=True)
shutil.rmtree(tmp); print(n, 'images')
