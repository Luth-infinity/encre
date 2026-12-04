# Rendu de la boucle de base en tâche de fond : le script de pose doit être installé avant le rendu
import bpy, sys, os
sys.path.insert(0, os.path.dirname(bpy.data.filepath))
import tako_pose
p = bpy.context.preferences.addons['cycles'].preferences
p.compute_device_type = 'HIP'; p.get_devices()
for d in p.devices: d.use = d.type != 'CPU'
sc = bpy.context.scene
sc.cycles.device = 'GPU'; sc.render.resolution_percentage = 60
sc.render.filepath = os.path.join(os.path.dirname(bpy.data.filepath), 'boucle', 'f_')
