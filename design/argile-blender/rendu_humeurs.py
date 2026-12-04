# Rendu des humeurs en tâche de fond. TAKO_HUMEURS = liste ; pour chacune, l'entrée (« pouf », e_###.png)
# si elle est dans TAKO_ENTREES, puis la boucle (f_###.png). TAKO_TAILLE = pourcentage de la résolution.
import bpy, sys, os
dos = os.path.dirname(bpy.data.filepath); sys.path.insert(0, dos)
import tako_pose
p = bpy.context.preferences.addons['cycles'].preferences
p.compute_device_type = 'HIP'; p.get_devices()
for d in p.devices: d.use = d.type != 'CPU'
sc = bpy.context.scene
for k in ('humeur', 'entree'):
    if k in sc: del sc[k]
sc.cycles.device = 'GPU'; sc.render.resolution_percentage = int(os.environ.get('TAKO_TAILLE', '60'))
entrees = os.environ.get('TAKO_ENTREES', '').split(',')
def rendre(images, prefixe, sortie):
    for f in images:
        sc.frame_set(f); sc.render.filepath = os.path.join(sortie, f'{prefixe}{f:03d}.png')
        bpy.ops.render.render(write_still=True)
for h in os.environ.get('TAKO_HUMEURS', 'ecoute').split(','):
    os.environ['TAKO_HUMEUR'] = h; sortie = os.path.join(dos, 'humeurs', h); os.makedirs(sortie, exist_ok=True)
    if h in entrees:
        os.environ['TAKO_ENTREE'] = '1'; rendre(range(1, tako_pose.ENTREE + 1), 'e_', sortie)
        os.environ.pop('TAKO_ENTREE')
    rendre(range(1, tako_pose.duree() + 1), 'f_', sortie)
    print('humeur', h, 'fait', flush=True)
