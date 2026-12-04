import bpy
sc=bpy.context.scene
print("VERSION", bpy.app.version_string, "moteur", sc.render.engine, sc.render.resolution_x, sc.render.resolution_y, "cam", sc.camera.name, tuple(sc.camera.location))
for o in bpy.data.objects:
    print("OBJ", o.name, o.type, "parent=",o.parent.name if o.parent else None, "cols=",[c.name for c in o.users_collection], "cache=",o.hide_render, tuple(round(v,3) for v in o.location), tuple(round(v,3) for v in o.scale), [m.name+":"+m.type for m in o.modifiers], [s.material.name for s in o.material_slots if s.material])
for m in bpy.data.materials:
    if m.use_nodes:
        b=m.node_tree.nodes.get('Principled BSDF')
        print("MAT", m.name, [n.type for n in m.node_tree.nodes], tuple(round(x,3) for x in b.inputs['Base Color'].default_value) if b else None)
for ng in bpy.data.node_groups: print("NG", ng.name, [n.name for n in ng.nodes])
print("WORLD", sc.world.name if sc.world else None)
