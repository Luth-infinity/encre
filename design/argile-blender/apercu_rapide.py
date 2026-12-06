# Aperçu express d'humeurs avant le vrai rendu Cycles : EEVEE, petite taille, une image sur deux.
# Tako : blender -b tako.blend -P apercu_rapide.py -- tako <sortie> ecoute,reflechit
# Nori/Momo : blender -b momo.blend -P apercu_rapide.py -- momo <sortie> ecoute,reflechit
import bpy, sys, os
a = sys.argv[sys.argv.index('--') + 1:]; perso, sortie, humeurs = a[0], a[1], a[2].split(',')
sc = bpy.context.scene
for moteur in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE'):
    try: sc.render.engine = moteur; break
    except TypeError: pass
try: sc.eevee.taa_render_samples = 16
except Exception: pass
sc.render.film_transparent = True; sc.render.resolution_percentage = 25 if perso == 'tako' else 50
def rendre(chemin): sc.render.filepath = chemin; bpy.ops.render.render(write_still=True)
if perso == 'tako':
    dos = os.path.dirname(bpy.data.filepath); sys.path.insert(0, dos)
    for k in ('humeur', 'entree'):
        if k in sc: del sc[k]
    import tako_pose
    for h in humeurs:
        os.environ['TAKO_HUMEUR'] = h; d = os.path.join(sortie, perso, h); os.makedirs(d, exist_ok=True)
        os.environ['TAKO_ENTREE'] = '1'
        for f in range(1, tako_pose.ENTREE + 1, 4): sc.frame_set(f); rendre(os.path.join(d, f'e_{f:03d}.png'))
        os.environ.pop('TAKO_ENTREE')
        for f in range(1, tako_pose.duree() + 1, 3): sc.frame_set(f); rendre(os.path.join(d, f'f_{f:03d}.png'))
else:
    sys.argv = ['', '--', perso, 'aucun']
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'argile-variantes'))
    import anime
    p = anime.Momo() if perso == 'momo' else anime.Nori(); anime.camera(p.zc)
    for h in humeurs:
        anime.ETAT['h'] = h; d = os.path.join(sortie, perso, h); os.makedirs(d, exist_ok=True)
        def image(f, chemin):
            x, e = anime.phase(f); p.poser(x, e); bpy.context.view_layer.update(); rendre(chemin)
        anime.ETAT['entree'] = True
        for f in range(1, anime.ENTREE + 1, 4): image(f, os.path.join(d, f'e_{f:03d}.png'))
        anime.ETAT['entree'] = False
        for f in range(1, anime.duree() + 1, 3): image(f, os.path.join(d, f'f_{f:03d}.png'))
    print('fini', perso, flush=True)
