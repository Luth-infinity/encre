# Nori et Momo en argile, dans la même pâte que Tako (tako.blend : matière, lumières, caméra, nœuds « pate »).
# Lancement : blender -b ../argile-blender/tako.blend --python personnages.py -- <variante> [<variante>…]
# Chaque variante est rendue en PNG transparent dans rendus/, et la scène est gardée dans <perso>.blend.
# Les parties restent des objets séparés (cloche, filaments, branchies…) : comme pour Tako, rien n'est figé,
# chaque membre pourra recevoir ses poignées de geste.
import bpy, bmesh, math, sys, os
from mathutils import Vector

ICI = os.path.dirname(os.path.abspath(__file__))
B = Vector

# couleurs linéaires : relevées sur reference-trio.png puis ×0,9, comme Tako (le rendu éclaircit d'autant)
NORI = (0.36, 0.455, 0.80)
MOMO = (0.76, 0.47, 0.53)
MOMO_BRANCHIES = (0.74, 0.29, 0.42)
JOUE = (0.95, 0.45, 0.6)


# ---------- scène ----------

def nettoyer():
    # tako.blend installe son script de pose : on le débranche, puis on cache Tako et ses accessoires
    for h in (bpy.app.handlers.frame_change_pre, bpy.app.handlers.frame_change_post, bpy.app.handlers.depsgraph_update_post):
        h.clear()
    for o in bpy.data.objects:
        if o.type not in ('CAMERA', 'LIGHT'):
            o.hide_render = True; o.hide_viewport = True
    for c in list(bpy.data.collections):
        if c.name.startswith(('Nori', 'Momo')):
            for o in list(c.objects): bpy.data.objects.remove(o, do_unlink=True)
            bpy.data.collections.remove(c)


def collection(nom):
    c = bpy.data.collections.new(nom)
    bpy.context.scene.collection.children.link(c)
    return c


def lier(o, c):
    for u in list(o.users_collection): u.objects.unlink(o)
    c.objects.link(o)
    return o


def ellipsoide(nom, c, centre, taille, rot=(0, 0, 0), seg=128):
    # finement découpée : la pâte (voxels de 0,012) recopie les facettes d'une sphère grossière en bandes
    me = bpy.data.meshes.new(nom); bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(nom, me); c.objects.link(o)
    o.location = centre; o.scale = taille; o.rotation_euler = rot
    return o


def revolution(nom, c, profil, centre, seg=64):
    # surface de révolution fermée : profil (r, z) qui part de l'axe et y revient
    me = bpy.data.meshes.new(nom); bm = bmesh.new()
    vs = [bm.verts.new((r, 0, z)) for r, z in profil]
    for a, b in zip(vs, vs[1:]): bm.edges.new((a, b))
    bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1), angle=2 * math.pi, steps=seg, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(nom, me); c.objects.link(o); o.location = centre
    return o


def tube(nom, c, pts, rayons, bouts=True):
    # même construction que les bras de Tako : courbe POLY à épaisseur, rayon par point, bouts en boule
    cu = bpy.data.curves.new(nom, 'CURVE'); cu.dimensions = '3D'
    cu.bevel_depth = 1.0; cu.bevel_resolution = 8; cu.use_fill_caps = True
    s = cu.splines.new('POLY'); s.points.add(len(pts) - 1)
    for p, q, r in zip(s.points, pts, rayons):
        p.co = (*q, 1); p.radius = r
    o = bpy.data.objects.new(nom, cu); c.objects.link(o)
    if bouts:
        for k, (q, r) in enumerate(((pts[0], rayons[0]), (pts[-1], rayons[-1]))):
            ellipsoide(f'{nom}_bout{k}', c, q, (r, r, r), seg=24)
    return o


def lisse_pts(ctrl, n):
    # Catmull-Rom : des points de contrôle aux points serrés de la courbe
    P = [B(p) for p in ctrl]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for k in range(n):
            t = k / n
            out.append(0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(P[-2])
    return out


def matiere(nom, base, joues=None):
    # copie de l'argile de Tako : même grain, même velours ; seule la couleur et les joues changent
    m = bpy.data.materials['argile'].copy(); m.name = nom
    nt = m.node_tree
    mix = [n for n in nt.nodes if n.type == 'MIX']
    coords = [n for n in nt.nodes if n.type == 'TEX_COORD' and n.object]
    for n in mix:
        if not n.inputs['A'].is_linked: n.inputs['A'].default_value = (*base, 1)
    if joues:
        for n, e in zip(coords, joues): n.object = e
    m.diffuse_color = (*base, 1)
    return m


def pate(nom, parties, mat):
    # même chaîne SDF que Tako (congé + lissage) : les morceaux se fondent en une seule pâte
    ng = bpy.data.node_groups['pate'].copy(); ng.name = f'pate_{nom}'
    ng.nodes['Infos de collection'].inputs['Collection'].default_value = parties
    ng.nodes['matiere'].inputs['Material'].default_value = mat
    me = bpy.data.meshes.new(nom); o = bpy.data.objects.new(nom, me)
    bpy.context.scene.collection.objects.link(o)
    md = o.modifiers.new('pate', 'NODES'); md.node_group = ng
    o.data.materials.append(mat)
    return o


def cacher_parties(c):
    lc = bpy.context.view_layer.layer_collection.children[c.name]
    c.hide_render = True
    for o in c.objects: o.hide_render = True


# ---------- visage (même visage pour les trois) ----------

def toucher(x, z, y0=-12.0):
    # point de la surface vu de face : on vise depuis l'avant, comme la caméra
    dg = bpy.context.evaluated_depsgraph_get()
    ok, p, n, *_ = bpy.context.scene.ray_cast(dg, B((x, y0, z)), B((0, 1, 0)))
    return (p, n) if ok else (None, None)


def visage(c, cx, cz, ecart, taille_oeil, bouche_l, couleur_bouche, joue_ecart, joue_bas, reflet=True):
    noir = bpy.data.materials['oeil']
    blanc = bpy.data.materials.get('reflet') or bpy.data.materials.new('reflet')
    blanc.use_nodes = True
    bs = [n for n in blanc.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]
    bs.inputs['Base Color'].default_value = (1, 1, 1, 1); bs.inputs['Emission Color'].default_value = (1, 1, 1, 1)
    bs.inputs['Emission Strength'].default_value = 1.2; bs.inputs['Roughness'].default_value = 0.4
    bouche = bpy.data.materials['bouche'].copy(); bouche.name = f'bouche_{c.name}'
    [n for n in bouche.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0].inputs['Base Color'].default_value = (*couleur_bouche, 1)

    for cote in (-1, 1):
        p, n = toucher(cx + cote * ecart, cz)
        o = ellipsoide(f'oeil_{c.name}_{cote}', c, p + n * (-0.01), (taille_oeil * 0.75, taille_oeil * 0.55, taille_oeil), seg=32)
        o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = B((0, -1, 0)).rotation_difference(n)
        o.data.materials.append(noir)
        if reflet:
            # petit reflet blanc en haut à gauche : la bille noire seule restait plate (écart relevé sur Tako)
            q = p + n * (taille_oeil * 0.5) + B((-0.32 * taille_oeil, 0, 0.38 * taille_oeil))
            r = ellipsoide(f'reflet_{c.name}_{cote}', c, q, (taille_oeil * 0.2,) * 3, seg=16)
            r.data.materials.append(blanc)
        p, n = toucher(cx + cote * joue_ecart, cz - joue_bas)
        e = bpy.data.objects.new(f'joue_{c.name}_{cote}', None); c.objects.link(e); e.location = p

    # bouche : petit arc posé sur la surface, bouts arrondis
    pts = []
    for k in range(13):
        t = k / 12 * 2 - 1
        x = cx + t * bouche_l; z = cz - 0.05 - 0.07 * (1 - t * t)
        p, n = toucher(x, z); pts.append(p + n * 0.004)
    b = tube(f'bouche_{c.name}', c, pts, [0.016] * len(pts))
    for o in [b] + [o for o in c.objects if o.name.startswith(f'bouche_{c.name}_bout')]:
        o.data.materials.append(bouche)
    return [o for o in c.objects if o.name.startswith('joue_')]


# ---------- Nori ----------

def nori(v):
    c = collection(f'Nori_{v}'); parties = collection(f'Nori_{v}_parties')
    R, H, z0 = dict(fidele=(1.22, 1.6, 2.2), ronde=(1.12, 1.75, 2.0), rubans=(1.36, 1.3, 2.25))[v]
    # cloche : dôme puis flancs presque droits jusqu'au bord, dessous à plat
    prof = [(0, H)]
    for k in range(1, 15):
        a = k / 14 * math.pi / 2
        prof.append((R * math.sin(a), H * 0.35 + H * 0.65 * math.cos(a)))
    prof += [(R * 0.99, 0.12), (R * 0.95, 0.0), (R * 0.5, -0.02), (0, -0.02)]
    revolution('cloche', parties, prof, (0, 0, z0))
    # festons : un bourrelet par bosse autour du bord
    # festons : des lobes larges qui se chevauchent et pendent sous le bord, comme une jupe
    nf = dict(fidele=13, ronde=12, rubans=15)[v]
    for k in range(nf):
        a = 2 * math.pi * k / nf
        ellipsoide(f'feston{k}', parties, (R * 1.0 * math.cos(a), R * 1.0 * math.sin(a), z0 - 0.02), (0.3, 0.17, 0.13), rot=(0, 0, a + math.pi / 2), seg=48)

    if v == 'fidele':
        # sept filaments fins et longs, ondulés comme sur la référence
        xs = [-0.72, -0.48, -0.24, 0.0, 0.24, 0.48, 0.72]
        for i, x in enumerate(xs):
            L = 2.5 - 0.35 * abs(i - 3) / 3; ph = i * 1.3
            yf = -0.25 + 0.12 * (i % 2)
            ctrl = [(x * 0.9, yf, z0 - 0.05)]
            for k in range(1, 7):
                t = k / 6
                ctrl.append((x + 0.2 * math.sin(ph + t * 6.5) * (0.3 + t) + 0.18 * x * t, yf, z0 - L * t))
            pts = lisse_pts(ctrl, 10)
            tube(f'filament{i}', parties, pts, [0.085 - 0.02 * k / len(pts) for k in range(len(pts))])
    elif v == 'ronde':
        # filaments courts et dodus qui finissent en petite volute : un air de famille avec Tako
        xs = [-0.6, -0.3, 0.0, 0.3, 0.6]
        for i, x in enumerate(xs):
            sens = -1 if x < 0 else 1
            if x == 0: sens = 1
            L = 1.25; ctrl = [(x, -0.05, z0 - 0.05)]
            for k in range(1, 5):
                t = k / 4; ctrl.append((x + sens * 0.12 * math.sin(t * 3.2), -0.05, z0 - L * t))
            pts = lisse_pts(ctrl, 10)
            fin = pts[-1]; r0 = 0.17
            for k in range(1, 40):
                a = k / 39 * 1.8 * math.pi; r = r0 * (1 - 0.6 * k / 39)
                pts.append(B((fin.x + sens * (r0 - r * math.cos(a)), fin.y, fin.z + r * math.sin(a) - 0.0)))
            n = len(pts)
            tube(f'filament{i}', parties, pts, [0.13 - 0.06 * k / n for k in range(n)])
    else:
        # quatre bras-rubans frisés au centre, filaments fins sur les côtés
        for i, x in enumerate([-0.36, -0.12, 0.12, 0.36]):
            ctrl = [(x, -0.2, z0 - 0.02)]
            for k in range(1, 9):
                t = k / 8; ctrl.append((x + 0.16 * math.sin(t * 9 + i), -0.2 + 0.1 * math.cos(t * 9 + i), z0 - 1.9 * t))
            pts = lisse_pts(ctrl, 10)
            tube(f'ruban{i}', parties, pts, [0.11 - 0.04 * k / len(pts) for k in range(len(pts))])
        for i, x in enumerate([-0.95, -0.7, 0.7, 0.95]):
            ctrl = [(x, 0.1, z0 - 0.02)]
            for k in range(1, 6):
                t = k / 5; ctrl.append((x + 0.08 * math.sin(t * 6 + i), 0.1, z0 - 2.4 * t))
            pts = lisse_pts(ctrl, 10)
            tube(f'fil{i}', parties, pts, [0.05 - 0.015 * k / len(pts) for k in range(len(pts))])

    cacher_parties(parties)
    m = matiere(f'argile_nori_{v}', NORI)
    o = pate(f'Nori_{v}', parties, m)
    zc = z0 + H * 0.42
    joues = visage(c, 0, zc, dict(fidele=0.5, ronde=0.42, rubans=0.5)[v], 0.13, 0.13, (0.1, 0.1, 0.3), 0.66, 0.14)
    for n, e in zip([n for n in m.node_tree.nodes if n.type == 'TEX_COORD' and n.object], joues): n.object = e
    for n in m.node_tree.nodes:
        if n.type == 'MAP_RANGE': n.inputs['From Max'].default_value = 0.19
    return o


# ---------- Momo ----------

def momo(v):
    c = collection(f'Momo_{v}'); parties = collection(f'Momo_{v}_parties'); bp = collection(f'Momo_{v}_branchies')
    if v == 'fidele':
        tete_c, tete_t = (0, 0, 2.55), (1.15, 0.95, 0.92)
        ellipsoide('corps', parties, (0, 0.05, 1.2), (0.72, 0.62, 0.85))
        jambes = [((-0.36, -0.05, 0.42), (0.24, 0.26, 0.42)), ((0.36, -0.05, 0.42), (0.24, 0.26, 0.42))]
        pieds = [((-0.38, -0.14, 0.1), (0.27, 0.3, 0.12)), ((0.38, -0.14, 0.1), (0.27, 0.3, 0.12))]
        bras = [[(-0.6, -0.15, 1.6), (-0.72, -0.25, 1.25), (-0.66, -0.36, 1.0)], [(0.6, -0.15, 1.6), (0.72, -0.25, 1.25), (0.66, -0.36, 1.0)]]
        queue = [(0.45, 0.45, 0.6), (1.1, 0.55, 0.55), (1.6, 0.6, 0.75), (1.85, 0.6, 1.05)]
        br_long, br_r = 0.95, 0.17
    elif v == 'assis':
        # assis, compact : tient mieux dans une bulle carrée qu'un Momo debout
        tete_c, tete_t = (0, 0, 2.05), (1.2, 1.0, 0.95)
        ellipsoide('corps', parties, (0, 0.1, 0.8), (0.85, 0.75, 0.75))
        jambes = [((-0.48, -0.45, 0.28), (0.3, 0.42, 0.24)), ((0.48, -0.45, 0.28), (0.3, 0.42, 0.24))]
        pieds = [((-0.52, -0.82, 0.18), (0.24, 0.16, 0.18)), ((0.52, -0.82, 0.18), (0.24, 0.16, 0.18))]
        bras = [[(-0.62, -0.2, 1.2), (-0.5, -0.55, 0.95), (-0.28, -0.72, 0.85)], [(0.62, -0.2, 1.2), (0.5, -0.55, 0.95), (0.28, -0.72, 0.85)]]
        queue = [(0.5, 0.4, 0.3), (1.15, 0.2, 0.22), (1.45, -0.25, 0.25), (1.3, -0.6, 0.3)]
        br_long, br_r = 0.95, 0.17
    else:
        # chibi : grosse tête, tout petit corps, branchies plus longues
        tete_c, tete_t = (0, 0, 2.15), (1.35, 1.1, 1.08)
        ellipsoide('corps', parties, (0, 0.05, 0.82), (0.55, 0.48, 0.6))
        jambes = [((-0.26, -0.05, 0.3), (0.2, 0.22, 0.3)), ((0.26, -0.05, 0.3), (0.2, 0.22, 0.3))]
        pieds = [((-0.28, -0.12, 0.09), (0.22, 0.25, 0.1)), ((0.28, -0.12, 0.09), (0.22, 0.25, 0.1))]
        bras = [[(-0.45, -0.12, 1.08), (-0.56, -0.25, 0.85), (-0.5, -0.33, 0.7)], [(0.45, -0.12, 1.08), (0.56, -0.25, 0.85), (0.5, -0.33, 0.7)]]
        queue = [(0.35, 0.35, 0.45), (0.85, 0.45, 0.4), (1.2, 0.5, 0.58), (1.35, 0.5, 0.82)]
        br_long, br_r = 1.15, 0.19

    ellipsoide('tete', parties, tete_c, tete_t)
    for k, (p, s) in enumerate(jambes): ellipsoide(f'jambe{k}', parties, p, s)
    for k, (p, s) in enumerate(pieds): ellipsoide(f'pied{k}', parties, p, s)
    for k, ctrl in enumerate(bras):
        pts = lisse_pts(ctrl, 8); n = len(pts)
        tube(f'bras{k}', parties, pts, [0.2 - 0.04 * i / n for i in range(n)])
    # queue : une nageoire aplatie (des œufs écrasés en chapelet, que la pâte fond en une seule pièce)
    pts = lisse_pts(queue, 6)
    for i, p in enumerate(pts):
        t = i / (len(pts) - 1)
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        o = ellipsoide(f'queue{i}', parties, p, (0.34 - 0.2 * t, 0.12 - 0.05 * t, 0.42 - 0.28 * t), seg=24)
        o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = B((1, 0, 0)).rotation_difference(d)

    # branchies : trois de chaque côté, en éventail, d'une couleur plus soutenue (leur propre pâte)
    tx, tz = tete_c[0], tete_c[2]
    for cote in (-1, 1):
        for j, ang in enumerate((32, 2, -28)):
            a = math.radians(ang)
            base = B((tx + cote * tete_t[0] * 0.78, 0.15, tz + 0.35 + 0.3 * math.sin(a)))
            d = B((cote * math.cos(a), 0, math.sin(a)))
            L = br_long * (0.85 if j == 1 else 0.78)
            bout = base + d * L + B((0, 0, 0.12 * (1 - j)))
            mil = base + d * (L * 0.55) + B((0, -0.05, 0.08))
            pts = lisse_pts([base, mil, bout], 10); n = len(pts)
            tube(f'branchie{cote}_{j}', bp, pts, [br_r * (0.85 + 0.25 * math.sin(math.pi * i / n)) for i in range(n)])
            if v == 'chibi':
                # franges : de petites boules le long de la branchie, comme de vraies plumes d'axolotl
                for f in range(1, 4):
                    q = pts[int(n * f / 4)]
                    ellipsoide(f'frange{cote}_{j}_{f}', bp, q + B((0, 0, br_r * 0.9)), (0.09, 0.09, 0.11), seg=16)

    cacher_parties(parties); cacher_parties(bp)
    m = matiere(f'argile_momo_{v}', MOMO)
    mb = matiere(f'argile_branchies_{v}', MOMO_BRANCHIES)
    o = pate(f'Momo_{v}', parties, m)
    pate(f'Momo_{v}_branchies', bp, mb)
    zc = tz - 0.05
    ecart = 0.5 * tete_t[0] / 1.15
    joues = visage(c, 0, zc, ecart, 0.115 * tete_t[0] / 1.15, 0.13, (0.32, 0.08, 0.14), ecart + 0.18, 0.16)
    for n, e in zip([n for n in m.node_tree.nodes if n.type == 'TEX_COORD' and n.object], joues): n.object = e
    for n in m.node_tree.nodes:
        if n.type == 'MAP_RANGE': n.inputs['From Max'].default_value = 0.2
    return o


# ---------- cadrage et rendu ----------

def cadrer(objs):
    # même distance que Tako (13,6) : les trois gardent la même échelle ; on vise le milieu du perso
    dg = bpy.context.evaluated_depsgraph_get()
    zs, xs = [], []
    for o in objs:
        e = o.evaluated_get(dg)
        for v in e.data.vertices:
            w = e.matrix_world @ v.co; zs.append(w.z); xs.append(w.x)
    cam = bpy.context.scene.camera
    zc = (min(zs) + max(zs)) / 2
    cam.location = (0, -13.6, zc + 1.2)
    d = B((0, 0, zc)) - cam.location
    cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = d.to_track_quat('-Z', 'Y')
    print('cadre', round(min(zs), 2), round(max(zs), 2), round(min(xs), 2), round(max(xs), 2))


def rendre(nom):
    p = bpy.context.preferences.addons['cycles'].preferences
    try:
        p.compute_device_type = 'HIP'; p.get_devices()
        for d in p.devices: d.use = d.type != 'CPU'
        bpy.context.scene.cycles.device = 'GPU'
    except Exception as e:
        print('GPU indisponible', e)
    sc = bpy.context.scene
    sc.render.resolution_percentage = 60
    sc.render.film_transparent = True
    os.makedirs(os.path.join(ICI, 'rendus'), exist_ok=True)
    sc.render.filepath = os.path.join(ICI, 'rendus', f'{nom}.png')
    bpy.ops.render.render(write_still=True)


def principal():
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['nori_fidele']
    for a in args:
        nettoyer()
        perso, v = a.split('_', 1)
        o = nori(v) if perso == 'nori' else momo(v)
        objs = [x for x in bpy.data.objects if x.name.startswith(o.name) and x.type == 'MESH' and x.modifiers]
        bpy.context.view_layer.update()
        cadrer(objs)
        rendre(a)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ICI, f'{a}.blend'), copy=True)
        print('fait', a)


principal()
