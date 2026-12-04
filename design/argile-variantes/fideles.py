# Nori et Momo « fidèles », relevés au pixel sur la référence agrandie (ref-nori.png, ref-momo.png, ×2 du trio).
# Même pâte, lumières et caméra que Tako (tako.blend). Échelle : 0,004 unité par pixel agrandi, ce qui donne
# au trio les mêmes rapports de taille que sur reference-trio.png (Tako fait 3 unités de haut).
# Lancement : blender -b ../argile-blender/tako.blend --python fideles.py -- nori momo
# Les volumes sont des formes pleines et molles (cloche tournée, ovales, nageoire lissée), jamais des tubes
# pliés : la première version faisait des bras « en poignée » et des branchies en bâtons.
import bpy, bmesh, math, sys, os
from mathutils import Vector, Quaternion

ICI = os.path.dirname(os.path.abspath(__file__))
B = Vector
K = 0.004
LENS = bpy.data.objects['Camera'].data.lens

NORI = (0.36, 0.455, 0.80)
MOMO = (0.80, 0.50, 0.56)
MOMO_BRANCHIES = (0.74, 0.30, 0.43)


# ---------- outils ----------

def nettoyer():
    for h in (bpy.app.handlers.frame_change_pre, bpy.app.handlers.frame_change_post, bpy.app.handlers.depsgraph_update_post):
        h.clear()
    for o in bpy.data.objects:
        if o.type not in ('CAMERA', 'LIGHT'):
            o.hide_render = True; o.hide_viewport = True


def collection(nom):
    c = bpy.data.collections.new(nom); bpy.context.scene.collection.children.link(c); return c


def objet(nom, c, bm):
    me = bpy.data.meshes.new(nom)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(nom, me); c.objects.link(o); return o


def ellipsoide(nom, c, centre, taille, quat=None, seg=96):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1)
    o = objet(nom, c, bm); o.location = centre; o.scale = taille
    if quat: o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = quat
    return o


def grille(nom, c, anneaux, haut, bas):
    # anneaux : listes de points de même longueur ; haut et bas : les deux pôles qui ferment la forme
    bm = bmesh.new()
    vs = [[bm.verts.new(p) for p in a] for a in anneaux]
    n = len(anneaux[0]); vh = bm.verts.new(haut); vb = bm.verts.new(bas)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((vh, vs[0][j], vs[0][i]))
        for a, b in zip(vs, vs[1:]): bm.faces.new((a[i], a[j], b[j], b[i]))
        bm.faces.new((vb, vs[-1][i], vs[-1][j]))
    return objet(nom, c, bm)


def lisse_pts(ctrl, n):
    P = [B(p) for p in ctrl]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for k in range(n):
            t = k / n
            out.append(0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3))
    out.append(P[-2]); return out


def gonfle(nom, c, axe, larg, epais, seg=40):
    # forme pleine le long d'un axe : section ovale (larg dans le plan de face, epais en profondeur),
    # bouts arrondis en demi-sphère ; larg et epais sont des fonctions de t ∈ [0, 1]
    pts = lisse_pts(axe, 12); N = len(pts)
    L = [0.0]
    for a, b in zip(pts, pts[1:]): L.append(L[-1] + (b - a).length)
    anneaux = []
    for i, p in enumerate(pts):
        t = L[i] / L[-1]
        T = (pts[min(i + 1, N - 1)] - pts[max(i - 1, 0)]).normalized()
        prof = B((0, 1, 0)); U = T.cross(prof).normalized(); V = U.cross(T).normalized()
        # arrondi des bouts : la section se referme en quart de cercle sur la largeur locale
        w, e = larg(t), epais(t)
        cap = 1.0
        d0, d1 = L[i], L[-1] - L[i]
        for d in (d0, d1):
            if d < w: cap = min(cap, math.sqrt(max(0.0, 1 - ((w - d) / w) ** 2)))
        anneaux.append([p + U * (math.cos(2 * math.pi * k / seg) * w * cap) + V * (math.sin(2 * math.pi * k / seg) * e * cap) for k in range(seg)])
    return grille(nom, c, anneaux[1:-1], pts[0], pts[-1])


def px(x, y, cx, sol, prof=0.0):
    return B(((x - cx) * K, prof, (sol - y) * K))


def matiere(nom, base, joues):
    m = bpy.data.materials['argile'].copy(); m.name = nom; nt = m.node_tree
    for n in nt.nodes:
        if n.type == 'MIX' and not n.inputs['A'].is_linked: n.inputs['A'].default_value = (*base, 1)
        if n.type == 'MAP_RANGE': n.inputs['From Max'].default_value = 0.2; n.inputs['To Min'].default_value = 0.55
    if joues:
        for n, e in zip([n for n in nt.nodes if n.type == 'TEX_COORD' and n.object], joues): n.object = e
    else:
        for n in nt.nodes:
            if n.type == 'MAP_RANGE': n.inputs['To Min'].default_value = 0.0
    m.diffuse_color = (*base, 1); return m


def feutre(m):
    # duvet de la référence : bords qui s'éclaircissent (sheen) et grain fin plus marqué
    b = principled(m); b.inputs['Sheen Weight'].default_value = 0.9; b.inputs['Sheen Roughness'].default_value = 0.5
    for n in m.node_tree.nodes:
        if n.type == 'BUMP': n.inputs['Strength'].default_value = 0.32
    return m


def pate(nom, parties, mat, conge=3, voxel=None, lisse=None):
    ng = bpy.data.node_groups['pate'].copy(); ng.name = f'pate_{nom}'
    N = ng.nodes
    N['Infos de collection'].inputs['Collection'].default_value = parties
    N['matiere'].inputs['Material'].default_value = mat
    N['conge'].inputs['Iterations'].default_value = conge
    if voxel: N['sdf'].inputs['Voxel Size'].default_value = voxel
    if lisse: N['lissage'].inputs['Iterations'].default_value = lisse
    o = bpy.data.objects.new(nom, bpy.data.meshes.new(nom)); bpy.context.scene.collection.objects.link(o)
    o.modifiers.new('pate', 'NODES').node_group = ng; o.data.materials.append(mat)
    for p in parties.objects: p.hide_render = True
    return o


def trait(nom, c, pts, r):
    # petit tube qui suit la surface : retiré de la pâte, il laisse un trait léger
    return gonfle(nom, c, pts, lambda t: r, lambda t: r, seg=16)


def toucher(x, z):
    dg = bpy.context.evaluated_depsgraph_get()
    ok, p, n, *_ = bpy.context.scene.ray_cast(dg, B((x, -12, z)), B((0, 1, 0)))
    return (p, n) if ok else (None, None)


def principled(m):
    return [n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'][0]


def mat_simple(nom, rgb, rugo=0.5, emis=0.0):
    m = bpy.data.materials.get(nom) or bpy.data.materials['bouche'].copy(); m.name = nom
    b = principled(m); b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rugo
    if emis: b.inputs['Emission Color'].default_value = (*rgb, 1); b.inputs['Emission Strength'].default_value = emis
    return m


def visage(c, f, cx, sol, yeux, oeil_h, oeil_l, bouche, bouche_l, bouche_creux, joues_px, couleur_bouche, epais_bouche=0.018):
    # tout en pixels de la référence agrandie ; posé sur la surface vue de face, comme la caméra
    noir = bpy.data.materials['oeil']
    lise = mat_simple('liseré', (0.78, 0.78, 0.86), 0.6)
    blanc = mat_simple('reflet', (1, 1, 1), 0.4, 1.2)
    mb = mat_simple(f'bouche_{c.name}', couleur_bouche, 0.8)
    for (ex, ey) in yeux:
        q = px(ex, ey, cx, sol); p, n = toucher(q.x, q.z)
        h, l = oeil_h * K / 2, oeil_l * K / 2
        rot = B((0, -1, 0)).rotation_difference(n)
        o = ellipsoide(f'oeil_{c.name}_{ex}', c, p - n * 0.012, (l, h * 0.42, h), rot, seg=48); o.data.materials.append(noir)
        # liseré clair autour de la bille, comme sur la référence
        o = ellipsoide(f'lisere_{c.name}_{ex}', c, p - n * 0.03, (l * 1.13, h * 0.3, h * 1.1), rot, seg=48); o.data.materials.append(lise)
        o = ellipsoide(f'reflet_{c.name}_{ex}', c, p + n * (h * 0.36) + B((-0.3 * l, 0, 0.36 * h)), (h * 0.2,) * 3, seg=16)
        o.data.materials.append(blanc)
    pts = []
    for k in range(15):
        t = k / 14 * 2 - 1
        q = px(bouche[0] + t * bouche_l, bouche[1] + bouche_creux * (1 - t * t) - bouche_creux * 0.3, cx, sol)
        p, n = toucher(q.x, q.z); pts.append(p + n * 0.003)
    cu = bpy.data.curves.new(f'bouche_{c.name}', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = epais_bouche; cu.bevel_resolution = 6
    s = cu.splines.new('POLY'); s.points.add(len(pts) - 1)
    for a, b in zip(s.points, pts): a.co = (*b, 1)
    o = bpy.data.objects.new(f'bouche_{c.name}', cu); c.objects.link(o); o.data.materials.append(mb)
    for k, b in enumerate((pts[0], pts[-1])):
        o = ellipsoide(f'bouche_{c.name}_bout{k}', c, b, (epais_bouche,) * 3, seg=16); o.data.materials.append(mb)
    joues = []
    for (jx, jy) in joues_px:
        q = px(jx, jy, cx, sol); p, n = toucher(q.x, q.z)
        e = bpy.data.objects.new(f'joue_{c.name}_{jx}', None); c.objects.link(e); e.location = p; joues.append(e)
    for n in f.data.materials[0].node_tree.nodes:
        if n.type == 'TEX_COORD': n.object = joues.pop(0)


# ---------- Nori ----------

def nori():
    c = collection('Nori_fidele'); P = collection('Nori_parties')
    cx, sol = 345, 960
    # demi-largeur de la cloche ligne par ligne, relevée sur le masque de ref-nori.png (pas à l'œil : la première
    # mesure à l'œil donnait un chapeau carré) ; dans la zone des festons, un peu en retrait (les lobes ajoutent)
    profil = [(34, 16), (60, 20), (97, 30), (123, 40), (159, 60), (191, 85), (206, 100), (222, 120), (242, 150),
              (256, 180), (267, 210), (275, 240), (280, 270), (285, 300), (294, 330), (302, 350), (308, 370),
              (310, 390), (308, 405), (303, 420), (294, 433), (280, 443), (256, 450), (210, 452), (150, 444), (80, 436)]
    M = 224; lobes = 14
    anneaux = []
    for r, y in profil:
        w = min(1.0, max(0.0, (y - 345) / 95)); w = w * w * (3 - 2 * w)
        a = []
        for k in range(M):
            th = 2 * math.pi * k / M - math.pi / 2
            f = abs(math.cos(lobes / 2 * (th + math.pi / 2))) ** 0.55   # 1 au milieu d'un feston, 0 dans l'encoche
            rr = r + w * (14 * f - 22 * (1 - f))
            yy = y + w * 16 * (f - 0.55) * (1.0 if y > 400 else 0.6)
            a.append(B((rr * math.cos(th) * K, rr * math.sin(th) * K, (sol - yy) * K)))
        anneaux.append(a)
    grille('cloche', P, anneaux, px(cx, 14, cx, sol), px(cx, 430, cx, sol))

    # filaments décalqués sur le masque de la référence (centre de chaque brin, ligne par ligne) ;
    # six se voient, un septième passe derrière, au milieu
    traces = [
        ([(194, 445), (194, 500), (184, 540), (150, 600), (119, 660), (124, 715), (146, 742)], -0.1),
        ([(250, 445), (250, 540), (236, 600), (218, 660), (224, 720), (252, 780), (258, 840), (244, 884)], -0.28),
        ([(307, 445), (306, 540), (295, 600), (280, 660), (281, 720), (304, 780), (340, 840), (348, 880), (344, 922)], -0.04),
        ([(372, 445), (370, 540), (367, 600), (375, 660), (403, 720), (439, 780), (452, 840), (446, 880), (434, 918)], -0.3),
        ([(432, 445), (431, 540), (433, 600), (454, 660), (497, 720), (522, 780), (512, 848)], -0.05),
        ([(496, 445), (508, 540), (548, 600), (590, 660), (599, 720), (590, 752)], -0.16),
        ([(340, 445), (330, 540), (345, 620), (372, 700), (380, 780)], 0.3),
    ]
    # chaque brin part de l'intérieur de la cloche et s'évase en sortant : la pâte les soude au dessous,
    # sinon ils butaient sous la cloche comme des pièces collées
    for i, (tr, prof) in enumerate(traces):
        tr = [(tr[0][0], 385)] + tr
        L = sum(math.dist(p, q) for p, q in zip(tr, tr[1:]))
        sortie = 75 / L   # là où le brin quitte la cloche
        evase = lambda t, s=sortie: 9 * min(1.0, max(0.0, 1 - (t - s) / 0.14))
        gonfle(f'filament{i}', P, [px(x, y, cx, sol, prof) for x, y in tr],
               lambda t, e=evase: (24 - 7 * t + e(t)) * K, lambda t, e=evase: (23 - 6 * t + e(t)) * K, seg=24)

    f = pate('Nori', P, matiere('argile_nori', NORI, [None, None]))
    bpy.context.view_layer.update()
    visage(c, f, cx, sol, [(225, 252), (460, 252)], 72, 52, (342, 290), 30, 12, [(193, 307), (490, 307)], (0.12, 0.12, 0.32))
    return f


# ---------- Momo ----------

def revolution(nom, c, profil, cx, sol, prof=0.0, ovale=0.85, M=128):
    # profil (demi-largeur, y) en pixels, lissé et rééchantillonné serré : avec dix anneaux, le corps
    # sortait en tranches (des bandes visibles) et en cylindre
    pts = lisse_pts([(r, y, 0) for r, y in profil], 8)
    anneaux = [[B(((cx - cx + r * math.cos(2 * math.pi * k / M)) * K, prof + r * ovale * math.sin(2 * math.pi * k / M) * K, (sol - y) * K))
                for k in range(M)] for r, y, _ in pts[1:-1]]
    return grille(nom, c, anneaux, B((0, prof, (sol - pts[0].y) * K)), B((0, prof, (sol - pts[-1].y) * K)))


def chapelet(nom, c, axe, larg, epais, p0, p1, cx, sol, pas=6):
    # suite de disques (rayon larg dans le plan de face, epais en profondeur) le long d'un axe en pixels
    pts = lisse_pts([(x, y, 0) for x, y in axe], 16)
    L = [0.0]
    for a_, b_ in zip(pts, pts[1:]): L.append(L[-1] + (b_ - a_).length)
    k = 0; dernier = -1e9
    for p, l in zip(pts, L):
        if l - dernier < pas and l < L[-1]: continue
        t = l / L[-1]; dernier = l
        w, e = larg(t), epais(t)
        ellipsoide(f'{nom}{k}', c, px(p.x, p.y, cx, sol, p0 + (p1 - p0) * math.sin(math.pi * t)), (w * K, e * K, w * K), seg=48); k += 1


def cache(c):
    for o in c.objects: o.hide_render = True; o.hide_viewport = True


def momo():
    c = collection('Momo_fidele'); P = collection('Momo_parties'); T = collection('Momo_tete')
    # pâtes séparées : la tête (pli sous le menton), chaque branchie (soudées ensemble, elles faisaient
    # une seule main) et le corps avec bras, jambes et queue fondus dedans
    cx, sol = 418, 876

    # tête : relevée sur le masque (75 → 465 en hauteur, 486 de large)
    hc = px(416, 272, cx, sol, -0.07); a, h, d = 242 * K, 193 * K, 186 * K
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=160, v_segments=80, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        n = 2.05 + 0.3 * max(0.0, -z)   # crâne en dôme, bas plus plein (continu : un saut faisait une couture)
        s_ = (abs(x) ** n + abs(y) ** n + abs(z) ** n) ** (-1 / n)
        x, y, z = x * s_, y * s_, z * s_
        # le bas de la tête avance et recouvre le haut du torse (sinon on voyait le cou monter devant le menton)
        bas = max(0.0, -z)
        v.co = B((x * a, y * d * (0.86 if y < 0 else 1.0) - 0.36 * d * bas ** 1.6, z * h))
    o = objet('tete', T, bm); o.location = hc

    # buste large et moelleux ; il s'arrête à 800 pour laisser les jambes prolonger son contour
    # (la référence : côtés presque droits jusqu'aux pieds, arche entre les jambes à 793)
    revolution('corps', P, [(10, 330), (60, 345), (92, 380), (106, 430), (122, 480), (138, 530), (152, 590),
                            (160, 650), (164, 700), (160, 740), (152, 768), (138, 786), (100, 796), (10, 799)],
               cx, sol, prof=0.05, ovale=0.95)

    # bras sans épaule : le haut part sous le menton, dans le buste, et le bras sort du corps en pente
    # douce (285 → 233 → 215 sur la référence) ; la main est une moufle, sans doigts en boules
    for cote in (-1, 1):
        X = lambda x: cx + cote * (cx - x)
        axe = [px(X(318), 440, cx, sol, 0.0), px(X(284), 510, cx, sol, -0.2), px(X(264), 575, cx, sol, -0.36), px(X(256), 652, cx, sol, -0.48)]
        gonfle(f'bras{cote}', P, axe, lambda t: (24 + 18 * t ** 0.7) * K, lambda t: (22 + 6 * t) * K)

    # jambes : colonnes de 57 de rayon (bord extérieur dans le prolongement du buste), pied rond qui avance
    for cote in (-1, 1):
        xj = cx + cote * 93
        # colonne en chapelet qui monte dans le buste : son bord extérieur prolonge le flanc sans rebord,
        # et assez profonde pour que le ventre ne fasse pas d'avancée au-dessus
        chapelet(f'jambe{cote}', P, [(xj, 720), (xj, 770), (xj, 812)], lambda t: 57, lambda t: 78, -0.08, -0.08, cx, sol)
        ellipsoide(f'pied{cote}', P, px(xj, 838, cx, sol, -0.09), (57 * K, 66 * K, 36 * K))   # même largeur que la jambe, il avance seulement

    # queue : feuille dont le bout remonte, en deux lobes (bourrelet du haut, nageoire plus fine dessous) ;
    # le creux entre les deux fait le pli intérieur de la référence
    # assez épaisses : le congé de la pâte ronge ce qui est plus fin que lui (le lobe plat disparaissait)
    # en chapelet de disques qui se chevauchent : en tube, les lobes se recoupaient dans les virages
    # et la pâte prenait l'intérieur pour du vide (une queue creuse, en boucle)
    chapelet('queue_haut', P, [(520, 690), (610, 692), (690, 672), (742, 634)], lambda t: 47 - 11 * t, lambda t: 36 - 8 * t, 0.3, 0.36, cx, sol)
    chapelet('queue_bas', P, [(530, 768), (610, 756), (688, 724), (742, 672)], lambda t: 50 - 24 * t, lambda t: 30 - 8 * t, 0.32, 0.38, cx, sol)

    # branchies : doigts serrés mais séparés, un peu courbés, plus larges au milieu qu'au pied et au bout
    # (bout légèrement en pointe) ; (pied, centre du bout, largeur, courbure : + vers le haut)
    # courbure négative partout : le milieu se creuse et tous les bouts remontent (Lucas, 04/12)
    doigts = [((246, 178), (140, 76), 38, -18), ((236, 236), (66, 163), 38, -20), ((228, 300), (70, 298), 39, -20), ((232, 348), (136, 390), 37, -20)]
    branchies = []
    for cote in (-1, 1):
        for j, ((bx, by), (tx, ty), w, cb) in enumerate(doigts):
            if cote == 1: bx, tx = 2 * cx - bx, 2 * cx - tx
            dx, dy = tx - bx, ty - by; L = math.hypot(dx, dy); ux, uy = dx / L, dy / L
            nx, ny = (uy, -ux) if uy * 0 - ux > 0 else (-uy, ux)   # normale qui pointe vers le haut de l'image
            if ny > 0: nx, ny = -nx, -ny
            ex, ey = tx + ux * w * 0.62, ty + uy * w * 0.62
            mx, my = (bx + ex) / 2 + nx * cb, (by + ey) / 2 + ny * cb
            G = collection(f'Momo_branchie{cote}{j}')
            gonfle(f'branchie{cote}{j}', G, [px(bx, by, cx, sol, 0.12), px(mx, my, cx, sol, 0.15), px(ex, ey, cx, sol, 0.17)],
                   lambda t, w=w: w * K * (0.8 + 0.22 * math.sin(math.pi * t)), lambda t, w=w: w * K * 0.62)
            branchies.append((G, (bx, by), (mx, my), (ex, ey)))

    m = feutre(matiere('argile_momo', MOMO, [None, None]))
    f = pate('Momo', T, m, conge=3)
    corps = pate('Momo_corps', P, feutre(matiere('argile_momo_corps', MOMO, None)), conge=6, voxel=0.008, lisse=3)
    mb = feutre(matiere('argile_branchies', MOMO_BRANCHIES, None))
    pg = [pate(f'Momo_{G.name[5:]}', G, mb, conge=3, voxel=0.006, lisse=3) for G, *_ in branchies]
    bpy.context.view_layer.update()

    # traits gravés, posés sur la surface vue de face (lancer de rayons)
    def sur(x, y, dedans=0.004, devant=False):
        # devant : refuser un impact derrière le corps (une main peut viser la queue)
        q = px(x, y, cx, sol); p, n = toucher(q.x, q.z)
        return p - n * dedans if p is not None and (not devant or p.y < 0) else None
    for (G, b0, m0, e0), o in zip(branchies, pg):
        # rainure légère au milieu de la branchie, du tiers jusqu'avant le bout
        C = collection(f'{G.name}_creux'); pts = []
        for t in (0.42, 0.55, 0.68, 0.8):
            # point de la courbe pied → milieu → bout (Bézier quadratique)
            x = (1 - t) ** 2 * b0[0] + 2 * t * (1 - t) * m0[0] + t * t * e0[0]
            y = (1 - t) ** 2 * b0[1] + 2 * t * (1 - t) * m0[1] + t * t * e0[1]
            p = sur(x, y, 0.001)
            if p: pts.append(p)
        if len(pts) >= 2: trait(f'rainure_{G.name}', C, pts, 0.007)
        cache(C)
        pate_creux(o, C)
    # encoches : deux sur chaque main, deux sur chaque pied, courtes, qui mordent le bord
    C = collection('Momo_creux')
    for cote in (-1, 1):
        X = lambda x: cx + cote * (cx - x)
        for dx in (-9, 9):
            p = sur(X(256 + dx), 634, 0.006, devant=True)
            if p: trait(f'encoche_main{cote}{dx}', C, [p, p + B((0, 0.03, -0.045)), p + B((0, 0.09, -0.08))], 0.011)
        for dx in (-11, 11):
            xj = cx + cote * 93
            p = sur(xj + dx, 846, devant=True)
            if p: trait(f'encoche_pied{cote}{dx}', C, [p + B((0, 0, 0.012)), p + B((0, 0.05, -0.07))], 0.009)
    # (le pli de la queue vient du creux entre ses deux lobes : un trait lancé de face touchait le ventre)
    cache(C); pate_creux(corps, C)

    visage(c, f, cx, sol, [(300, 290), (530, 290)], 70, 48, (412, 318), 34, 14, [(268, 340), (556, 340)], (0.42, 0.15, 0.22), 0.02)
    return f


def pate_creux(o, C):
    # branche après coup une collection « creux » sur une pâte déjà construite (les traits se posent
    # par lancer de rayons sur la pâte, il faut donc qu'elle existe avant)
    ng = o.modifiers['pate'].node_group; N = ng.nodes; L = ng.links
    ci = N.new('GeometryNodeCollectionInfo'); ci.transform_space = N['Infos de collection'].transform_space
    ci.inputs['Collection'].default_value = C
    re = N.new('GeometryNodeRealizeInstances'); sd = N.new('GeometryNodeMeshToSDFGrid')
    sd.inputs['Voxel Size'].default_value = N['sdf'].inputs['Voxel Size'].default_value
    sd.inputs['Band Width'].default_value = N['sdf'].inputs['Band Width'].default_value
    bo = N.new('GeometryNodeSDFGridBoolean'); bo.operation = 'DIFFERENCE'
    mo = N.new('GeometryNodeSDFGridMean'); mo.inputs['Width'].default_value = 1; mo.inputs['Iterations'].default_value = 1
    for l in list(L):
        if l.from_node.name == 'lissage': L.remove(l)
    L.new(ci.outputs['Instances'], re.inputs['Geometry']); L.new(re.outputs['Geometry'], sd.inputs['Mesh'])
    L.new(N['lissage'].outputs['Grid'], bo.inputs['Grid 1']); L.new(sd.outputs['SDF Grid'], bo.inputs['Grid 2'])
    L.new(bo.outputs['Grid'], mo.inputs['Grid']); L.new(mo.outputs['Grid'], N['maillage'].inputs['Grid'])


# ---------- cadrage et rendu ----------

def cadrer(objs):
    dg = bpy.context.evaluated_depsgraph_get(); zs = []
    for o in objs:
        e = o.evaluated_get(dg); zs += [(e.matrix_world @ v.co).z for v in e.data.vertices]
    # téléobjectif : la référence est prise de loin ; à 13,6 unités, la cloche et la tête, plus près, gonflaient de 10 %
    cam = bpy.context.scene.camera; zc = (min(zs) + max(zs)) / 2
    # et à niveau : vue d'en haut, la cloche paraissait plus haute et carrée, les filaments plus courts
    cam.data.lens = LENS * 45 / 13.6
    cam.location = (0, -45, zc + 0.15)
    cam.rotation_mode = 'QUATERNION'; cam.rotation_quaternion = (B((0, 0, zc)) - cam.location).to_track_quat('-Z', 'Y')
    print('cadre', round(min(zs), 2), round(max(zs), 2))


def rendre(nom):
    p = bpy.context.preferences.addons['cycles'].preferences
    try:
        p.compute_device_type = 'HIP'; p.get_devices()
        for d in p.devices: d.use = d.type != 'CPU'
        bpy.context.scene.cycles.device = 'GPU'
    except Exception as e:
        print('GPU indisponible', e)
    sc = bpy.context.scene; sc.render.resolution_percentage = 60; sc.render.film_transparent = True
    os.makedirs(os.path.join(ICI, 'rendus'), exist_ok=True)
    sc.render.filepath = os.path.join(ICI, 'rendus', f'{nom}.png')
    bpy.ops.render.render(write_still=True)


# importé par anime.py pour ses outils : ne construit ni ne rend rien
if __name__ == '__main__':
  for a in (sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['nori', 'momo']):
        nettoyer()
        f = nori() if a == 'nori' else momo()
        objs = [o for o in bpy.data.objects if o.name.startswith(f.name) and o.modifiers]
        bpy.context.view_layer.update(); cadrer(objs)
        rendre(f'{a}_v2')
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ICI, f'{a}.blend'), copy=True)
        print('fait', a)
