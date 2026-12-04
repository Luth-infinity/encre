import bpy
for mn in ['argile','oeil','bouche']:
    m=bpy.data.materials[mn]
    print("== MAT", mn)
    for n in m.node_tree.nodes:
        vals={i.name:(tuple(round(x,3) for x in i.default_value) if hasattr(i.default_value,'__len__') else round(i.default_value,3)) for i in n.inputs if hasattr(i,'default_value') and not i.is_linked and i.enabled}
        extra=getattr(n,'object',None)
        print("  N", n.name, n.type, getattr(n,'operation',''), getattr(n,'data_type',''), extra.name if extra else '', {k:v for k,v in vals.items() if k in ('Base Color','Roughness','Scale','Strength','Distance','From Min','From Max','To Min','To Max','Factor','A','B','Detail','Coat Weight','Specular IOR Level','Sheen Weight','Subsurface Weight','Emission Strength')})
    for l in m.node_tree.links: print("  L", l.from_node.name, l.from_socket.name, "->", l.to_node.name, l.to_socket.name)
ng=bpy.data.node_groups['pate']
for n in ng.nodes:
    print("GN", n.name, n.bl_idname, {i.name:(i.default_value if not hasattr(i.default_value,'__len__') else '') for i in n.inputs if hasattr(i,'default_value') and not i.is_linked})
o=bpy.data.objects['Tako']; md=o.modifiers['pate']
print("MOD", [(k, md[k]) for k in md.keys()] )
b=bpy.data.objects['bouche']; print("BOUCHE", b.data.bevel_depth, b.data.dimensions, [ (len(s.points), [tuple(round(c,3) for c in p.co) for p in s.points][:5]) for s in b.data.splines])
print("TEXTS", [t.name for t in bpy.data.texts])
sc=bpy.context.scene; print("RENDER", sc.cycles.samples, sc.view_settings.view_transform, sc.render.film_transparent, sc.camera.data.lens, sc.camera.rotation_euler[:])
for l in [o for o in bpy.data.objects if o.type=='LIGHT']: print("LIGHT", l.name, l.data.type, l.data.energy, getattr(l.data,'size',None), l.rotation_euler[:])
w=sc.world; print("WORLD", [(n.type, [round(x,3) for x in n.inputs[0].default_value] if n.type=='BACKGROUND' else '') for n in w.node_tree.nodes])
