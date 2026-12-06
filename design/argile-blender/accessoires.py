# Accessoires en pâte des humeurs : ondes (écoute), « ? » (réfléchit), clavier (bosse), carnet et lignes d'encre (note).
# blender -b x.blend -P accessoires.py -- retoucher : refait « ? », touches et ondes sans toucher au reste.
# Chacun pend à un vide (interro, clavier, carnet) que tako_pose place, fait apparaître et cache.
# Relancer ce script refait tout (les anciens objets sont retirés).
import bpy, bmesh, math
from mathutils import Vector

COL = 'Accessoires'
def collection():
    c = bpy.data.collections.get(COL)
    if not c:
        c = bpy.data.collections.new(COL); bpy.context.scene.collection.children.link(c)
    for o in list(c.objects): bpy.data.objects.remove(o, do_unlink=True)
    return c

def pate(nom, rgb, rugo=0.88):
    # même grain feutré que Tako : bruit fin en relief, mat
    m = bpy.data.materials.get(nom) or bpy.data.materials.new(nom)
    m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    sortie = nt.nodes.new('ShaderNodeOutputMaterial'); bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bruit = nt.nodes.new('ShaderNodeTexNoise'); relief = nt.nodes.new('ShaderNodeBump')
    bsdf.inputs['Base Color'].default_value = (*rgb, 1); bsdf.inputs['Roughness'].default_value = rugo
    bruit.inputs['Scale'].default_value = 420; relief.inputs['Strength'].default_value = 0.18
    relief.inputs['Distance'].default_value = 0.002
    nt.links.new(bruit.outputs['Fac'], relief.inputs['Height'])
    nt.links.new(relief.outputs['Normal'], bsdf.inputs['Normal'])
    nt.links.new(bsdf.outputs[0], sortie.inputs['Surface'])
    m.diffuse_color = (*rgb, 1)
    return m

def vide(nom, c):
    o = bpy.data.objects.new(nom, None); c.objects.link(o); o.empty_display_size = 0.3; return o

def boite(nom, c, parent, taille, loc, mat, arrondi, segments=4):
    # la taille est mise dans le maillage (pas en échelle d'objet) : le biseau garde des coins ronds réguliers
    me = bpy.data.meshes.new(nom); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x*taille[0], v.co.y*taille[1], v.co.z*taille[2]))
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(nom, me); c.objects.link(o); o.parent = parent
    o.location = loc; o.data.materials.append(mat)
    b = o.modifiers.new('arrondi', 'BEVEL'); b.width = arrondi; b.segments = segments; b.limit_method = 'NONE'
    for p in o.data.polygons: p.use_smooth = True
    return o

def tube(nom, c, parent, pts, rayon, mat, rayons=None):
    cu = bpy.data.curves.new(nom, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = rayon; cu.bevel_resolution = 6
    cu.use_fill_caps = True; sp = cu.splines.new('POLY'); sp.points.add(len(pts) - 1)
    for k, (p, q) in enumerate(zip(sp.points, pts)):
        p.co = (*q, 1); p.radius = rayons[k] if rayons else 1
    o = bpy.data.objects.new(nom, cu); c.objects.link(o); o.parent = parent; cu.materials.append(mat)
    return o

def boule(nom, c, parent, r, loc, mat):
    me = bpy.data.meshes.new(nom); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=r)
    bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(nom, me); c.objects.link(o); o.parent = parent
    o.location = loc; o.data.materials.append(mat)
    for p in me.polygons: p.use_smooth = True
    return o

def tube_rond(nom, c, parent, pts, rayon, mat):
    # bouts en demi-sphère (le bouchon plat de Blender coupait le trait net, « ça s'arrête d'un coup »)
    pts = [Vector(p) for p in pts]; ray = [1.0]*len(pts)
    for bout in (0, -1):
        a, b = (pts[0], pts[1]) if bout == 0 else (pts[-1], pts[-2])
        d = (a - b).normalized(); cap = [a + d*rayon*math.sin(k/7*math.pi/2) for k in range(1, 8)]
        rc = [max(0.02, math.cos(k/7*math.pi/2)) for k in range(1, 8)]
        if bout == 0: pts = cap[::-1] + pts; ray = rc[::-1] + ray
        else: pts = pts + cap; ray = ray + rc
    return tube(nom, c, parent, [tuple(p) for p in pts], rayon, mat, ray)

def faire_interro(c, q, mat):
    # « ? » : un crochet de pâte roulée, arc puis descente qui s'incurve doucement, bouts ronds, et un point
    pts = []
    for k in range(40):
        a = math.pi*1.05 - k/39*math.pi*1.45
        pts.append(Vector((0.2*math.cos(a), 0, 0.2 + 0.2*math.sin(a))))
    t = (pts[-1] - pts[-2]).normalized(); Q = pts[-1].copy()
    for k in range(1, 10):   # la tangente tourne peu à peu vers le bas : pas de cassure
        u = k/9; d = t.lerp(Vector((0, 0, -1)), min(1, u*1.4)).normalized(); Q = Q + d*0.026; pts.append(Q.copy())
    tube_rond('interro_crochet', c, q, [tuple(p) for p in pts], 0.062, mat)
    boule('interro_point', c, q, 0.075, (pts[-1].x, 0, -0.38), mat)

def faire_touches(c, k, mat):
    # rangées vues du perso : barre d'espace de son côté (+y, loin de la caméra), comme un vrai clavier posé
    # devant lui (avant, elle était de notre côté : « le clavier est à l'envers »)
    me = bpy.data.meshes.new('clavier_touches'); bm = bmesh.new()
    for r, (n, dx) in enumerate(((9, 0), (8, 0.06), (6, 0.0))):
        for j in range(n):
            larg = 0.13
            x = (j - (n - 1)/2)*0.17 + dx
            if r == 2: x = [-0.62, -0.45, -0.05, 0.37, 0.55, 0.0][j]; larg = 0.13 if j != 2 else 0.48
            if r == 2 and j == 5: continue
            g = bmesh.ops.create_cube(bm, size=1)['verts']
            for v in g: v.co = Vector((-(v.co.x*larg + x), v.co.y*0.13 - 0.17*(1 - r), v.co.z*0.07 + 0.07))
    bm.to_mesh(me); bm.free()
    t = bpy.data.objects.new('clavier_touches', me); c.objects.link(t); t.parent = k; me.materials.append(mat)
    b = t.modifiers.new('arrondi', 'BEVEL'); b.width = 0.025; b.segments = 3
    for p in me.polygons: p.use_smooth = True

def faire_ondes(c, mat):
    # écoute : trois arcs « ))) » centrés sur l'oreille ; tako_pose / anime les font arriver un à un
    o = vide('ondes', c)
    for j, r in enumerate((0.26, 0.42, 0.58)):
        ouv = 0.7 - 0.08*j
        pts = [(r*math.cos(a), 0, r*math.sin(a)) for a in (ouv*(2*m/23 - 1) for m in range(24))]
        tube_rond(f'onde{j}', c, o, pts, 0.045, mat)
    return o

def retoucher():
    # refait seulement le « ? », les touches et les ondes dans un .blend existant (le reste ne bouge pas)
    c = bpy.data.collections[COL]
    for nom in ('interro_crochet', 'interro_point', 'clavier_touches', 'ondes', 'onde0', 'onde1', 'onde2'):
        o = bpy.data.objects.get(nom)
        if o: bpy.data.objects.remove(o, do_unlink=True)
    rose = bpy.data.materials['pate_rose']; creme = bpy.data.materials['pate_creme']
    faire_interro(c, bpy.data.objects['interro'], rose)
    faire_touches(c, bpy.data.objects['clavier'], creme)
    o = faire_ondes(c, pate('pate_bleu', (0.45, 0.66, 0.96)))
    for x in [o] + list(o.children): x.hide_render = x.hide_viewport = True
    bpy.ops.wm.save_mainfile()

def construire():
    c = collection()
    rose = pate('pate_rose', (0.95, 0.42, 0.62))
    creme = pate('pate_creme', (0.93, 0.88, 0.80))
    menthe = pate('pate_menthe', (0.52, 0.80, 0.72))
    corail = pate('pate_corail', (0.96, 0.55, 0.50))
    encre = pate('pate_encre', (0.16, 0.12, 0.32), 0.7)

    q = vide('interro', c); faire_interro(c, q, rose)

    # clavier : socle menthe aux coins ronds, touches crème en trois rangées
    k = vide('clavier', c)
    boite('clavier_socle', c, k, (1.7, 0.62, 0.12), (0, 0, 0), menthe, 0.05)
    faire_touches(c, k, creme)

    # carnet ouvert : couverture corail, deux pages crème un peu relevées au milieu
    n = vide('carnet', c)
    boite('carnet_couverture', c, n, (1.12, 0.74, 0.05), (0, 0, 0), corail, 0.02)
    for s, nom in ((-1, 'carnet_page_g'), (1, 'carnet_page_d')):
        p = boite(nom, c, n, (0.52, 0.68, 0.035), (s*0.275, 0, 0.045), creme, 0.012, 2)
        p.rotation_euler = (0, -s*0.06, 0)
    # lignes d'encre de la page droite, un peu ondulées comme une écriture ; tako_pose les « écrit »
    for j in range(3):
        y = 0.2 - j*0.17; pts = []
        for m in range(30):
            u = m/29; pts.append((0.07 + u*0.4, y + 0.012*math.sin(u*31 + j), 0.072 + u*0.026))
        l = tube(f'ligne{j}', c, n, pts, 0.014, encre)
        l.data.bevel_factor_mapping_end = 'SPLINE'
    # « pouf » de BD : des boules de pâte blanche en couronne, qui gonflent puis s'évanouissent pendant
    # que l'accessoire jaillit ; tako_pose les anime (taille et écart)
    blanc = pate('pate_nuage', (0.97, 0.96, 0.99))
    f = vide('pouf', c)
    for j in range(11):
        a = j/11*2*math.pi; r = 0.16 + 0.05*(j % 3)
        boule(f'nuage{j}', c, f, r, (math.cos(a), 0, math.sin(a)), blanc)
    faire_ondes(c, pate('pate_bleu', (0.45, 0.66, 0.96)))
    for o in c.objects: o.hide_render = o.hide_viewport = False
    return c

if __name__ == '__main__':
    import sys
    retoucher() if 'retoucher' in sys.argv else construire()
