# Nori et Momo animés par humeur, avec la même mécanique que Tako (argile-blender/tako_pose.py) :
# mêmes humeurs, mêmes durées, même entrée de 24 images où les membres vont en place et où un « pouf »
# de BD fait jaillir l'accessoire, mêmes accessoires (« ? » rose, clavier, carnet et stylo), mêmes
# mouvements du corps (corps()) et même caméra que le trio (champ de 4,31 unités : les trois gardent
# leurs tailles relatives).
# Tout passe par des poignées : pivots (tête, cloche, queue, chaque branchie, yeux) et chemins des
# membres recalculés à chaque image (bras de Momo, filaments de Nori). Jamais de clé de maillage.
# Lancement : blender -b momo.blend --python anime.py -- momo planche|rendu [humeurs] [taille]
import bpy, bmesh, math, os, sys, json
from mathutils import Vector as B, Matrix, Euler
from bpy_extras.object_utils import world_to_camera_view

ICI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, ICI)
import fideles as F
K = F.K

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['momo', 'planche']
ESPECE = ARGS[0]
HUMEURS = ['repos', 'ecoute', 'reflechit', 'bosse', 'accord', 'note', 'fini']
DUREES = dict(repos=96, ecoute=48, reflechit=72, bosse=48, accord=48, note=96, fini=48)
ENTREE = 24
AVEC_ENTREE = ('ecoute', 'reflechit', 'bosse', 'accord', 'note')   # comme Tako : ni repos ni fini
ETAT = dict(h='repos', entree=False)
CHAMP = 36 / 376.0396 * 45   # hauteur vue à la distance de la caméra (même optique que Tako repassé)


# ---------- outils repris de tako_pose.py ----------

def lisse(a, b, x):
    x = min(1, max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x)
def ressort(v):
    if v <= 0: return 0.0
    return 1 - math.exp(-4.2 * v) * math.cos(7.5 * v)
def apparition(e): return ressort((e - 0.42) / 0.58)
def saut_fini(x):
    if x < 0.2: return 0.0
    if x < 0.62: v = (x - 0.2) / 0.42; return 0.62 * 4 * v * (1 - v)
    return 0.0
def duree(): return DUREES[ETAT['h']]
def phase(f):
    # (x dans la boucle, e dans l'entrée) ; hors entrée, e = 1 ; f part de 1
    if ETAT['entree']: return 0.0, min(1.0, max(0.0, (f - 1) / (ENTREE - 1)))
    return ((f - 1) % duree()) / duree(), 1.0
def catmull(pts, n):
    E = [pts[0]] + pts + [pts[-1]]; dense = []
    for s in range(len(pts) - 1):
        p0, p1, p2, p3 = E[s], E[s + 1], E[s + 2], E[s + 3]
        for k in range(16):
            t = k / 16
            dense.append(0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    dense.append(pts[-1].copy())
    L = [0.0]
    for a, b in zip(dense, dense[1:]): L.append(L[-1] + (b - a).length)
    out, j = [], 0
    for k in range(n):
        s = L[-1] * k / (n - 1)
        while j < len(L) - 2 and L[j + 1] < s: j += 1
        u = (s - L[j]) / max(1e-9, L[j + 1] - L[j]); out.append(dense[j].lerp(dense[j + 1], min(1, u)))
    return out
def longueur(pts): return sum((b - a).length for a, b in zip(pts, pts[1:]))

def corps(x):
    # copie de tako_pose.corps : saut, roulis, hochement, écrasement, regard, yeux heureux
    h = ETAT['h']; w = 2 * math.pi * x
    c = dict(saut=math.sin(w) * 0.02, roulis=0.0, hoche=0.0, ecrase=math.sin(2 * w) * 0.01, regard=(0.0, 0.0), heureux=False)
    if h == 'ecoute':
        c.update(roulis=0.1 + 0.02 * math.sin(w), regard=(0.05, 0.0), ecrase=0.012 * math.sin(w))
    elif h == 'reflechit':
        c.update(roulis=-0.06 + 0.03 * math.sin(w), hoche=-0.06, regard=(-0.06, 0.08))
    elif h == 'bosse':
        c.update(saut=0.02 * math.sin(4 * w) ** 2, hoche=0.12, ecrase=0.015 * math.sin(4 * w), regard=(0.0, -0.06))
    elif h == 'accord':
        c.update(saut=0.03 * abs(math.sin(2 * w)), hoche=0.07 * max(0.0, math.sin(2 * w)), regard=(0.0, 0.0))
    elif h == 'note':
        c.update(hoche=0.12, roulis=0.03, regard=(0.05, -0.06), saut=0.008 * math.sin(2 * w))
    elif h == 'fini':
        prep = lisse(0.0, 0.18, x) * (1 - lisse(0.18, 0.24, x))
        recu = lisse(0.6, 0.66, x) * (1 - lisse(0.7, 0.9, x))
        s = saut_fini(x)
        c.update(saut=s, ecrase=-0.09 * (prep + recu) + 0.05 * min(1, s / 0.3), heureux=0.22 < x < 0.7)
    return c


# ---------- scène ----------

def vide(nom, parent=None, loc=(0, 0, 0)):
    o = bpy.data.objects.new(nom, None); bpy.context.scene.collection.objects.link(o)
    o.parent = parent; o.location = loc; return o
def accrocher(o, parent):
    # garde la place de repos : l'inverse du parent est pris tel qu'il est au repos
    bpy.context.view_layer.update()
    o.parent = parent; o.matrix_parent_inverse = parent.matrix_world.inverted()
def regonfle(ob, axe, larg, epais, seg=32):
    # refait le maillage du membre sur place (l'objet reste dans sa collection, lue par la pâte)
    tmp = F.gonfle('_tmp', bpy.context.scene.collection, axe, larg, epais, seg)
    bm = bmesh.new(); bm.from_mesh(tmp.data); bm.to_mesh(ob.data); bm.free(); ob.data.update()
    me = tmp.data; bpy.data.objects.remove(tmp); bpy.data.meshes.remove(me)
def montrer(nom, vu):
    o = bpy.data.objects.get(nom)
    if not o: return None
    for c in [o] + list(o.children_recursive): c.hide_render = c.hide_viewport = not vu
    return o
def matrice(o): return Matrix.LocRotScale(o.location, o.rotation_euler, o.scale)

def arches(fid, f, yeux, oeil_h, oeil_l, mat, cx, sol, parent):
    # yeux fermés en arche (∩), jamais un ovale écrasé : clignement et yeux heureux de « fini »
    caches = [o for o in fid.objects if o.name.startswith(('oeil_', 'lisere_', 'reflet_'))]
    for o in caches: o.hide_viewport = True
    bpy.context.view_layer.update(); out = []
    for (ex, ey) in yeux:
        pts = []
        for k in range(13):
            t = k / 12 * 2 - 1
            q = F.px(ex + t * oeil_l * 0.62, ey - oeil_h * 0.2 * (1 - t * t) + oeil_h * 0.08, cx, sol)
            p, n = F.toucher(q.x, q.z); pts.append(p + n * 0.004)
        cu = bpy.data.curves.new(f'arche_{ex}', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.022; cu.bevel_resolution = 6
        cu.use_fill_caps = False; s = cu.splines.new('POLY'); s.points.add(len(pts) - 1)
        for a, b in zip(s.points, pts): a.co = (*b, 1)
        o = bpy.data.objects.new(f'arche_{ex}', cu); bpy.context.scene.collection.objects.link(o); cu.materials.append(mat)
        bouts = [F.ellipsoide(f'arche_{ex}_bout{j}', bpy.context.scene.collection, b, (0.022,) * 3, seg=16) for j, b in enumerate((pts[0], pts[-1]))]
        for b in bouts: b.data.materials.append(mat)
        for x in [o] + bouts: accrocher(x, parent); out.append(x)
    for o in caches: o.hide_viewport = False
    return out

def cacher_le_reste(prefixe):
    for o in bpy.data.objects:
        if o.type in ('CAMERA', 'LIGHT'): continue
        if o.modifiers.get('pate'):
            vu = o.name.startswith(prefixe); o.hide_render = o.hide_viewport = not vu
        elif o.name in ('Tako', 'sol') or o.name.startswith(('paupiere', 'joue_g', 'joue_d')) or o.name == 'bouche':
            o.hide_render = o.hide_viewport = True
    for o in bpy.data.collections['Accessoires'].objects: o.hide_render = o.hide_viewport = True
    for n in ('stylo', 'stylo_mine'): montrer(n, False)


# ---------- accessoires (même pâte et même logique que Tako, à l'échelle du perso) ----------

CIBLES = {}
def pouf(e, centre, taille):
    t = (e - 0.2) / 0.6; f = montrer('pouf', 0 < t < 1)
    if not f or not 0 < t < 1: return
    f.location = centre; f.rotation_euler = (0, 0, 0); f.scale = (1, 1, 1)
    gonfle = math.sin(math.pi / 2 * min(1, t * 2.5)) ** 0.5 * (1 - lisse(0.4, 1.0, t)); R = taille * (0.25 + 0.55 * t)
    for j in range(11):
        n = bpy.data.objects.get(f'nuage{j}')
        if not n: continue
        a = j / 11 * 2 * math.pi + 0.3 * t
        n.location = (math.cos(a) * R, -0.08 * (j % 2) - 0.1, math.sin(a) * R * 0.85)
        z = 2.3 * taille * gonfle * (1.0 + 0.3 * ((j * 7) % 3) / 2) * (1 - 0.15 * (j % 2)); n.scale = (z, z, z)

def ondes(x):
    # comme Tako : l'arc le plus loin d'abord, puis les suivants, et ils se rétractent ensemble
    p = (2 * x) % 1
    for j in range(3):
        n = bpy.data.objects.get(f'onde{j}')
        if not n: continue
        k = 2 - j; v = min(1.0, ressort((p - 0.08 * k) / 0.3)) * (1 - lisse(0.72, 0.9, p))
        n.hide_render = n.hide_viewport = v <= 0.02; n.scale = (max(v, 0.01),) * 3

def carnet_vers_lui(pente, lacet):
    # couché devant lui et tourné vers lui (dressé face à nous, il écrivait « derrière »)
    return (Matrix.Rotation(pente, 3, 'X') @ Matrix.Rotation(math.pi + lacet, 3, 'Z')).to_euler()

def accessoires(x, e, A):
    # A : réglages du perso (places et échelle des accessoires, en coordonnées du monde)
    h = ETAT['h']; w = 2 * math.pi * x; CIBLES.clear(); g = A['echelle']
    montrer('pouf', False)
    o = montrer('ondes', h == 'ecoute')
    if o and h == 'ecoute':
        s = apparition(e) * g; o.location = A['ondes']; o.rotation_euler = (0, 0, 0); o.scale = (-s, s, s)
        ondes(x)
        pouf(e, A['ondes'] + B((-0.1 * g, -0.1, 0)), 0.45 * g)
    q = montrer('interro', h == 'reflechit')
    if q and h == 'reflechit':
        s = apparition(e) * 0.85 * g; q.location = A['interro'] + B((0, 0, 0.05 * math.sin(w)))
        q.rotation_euler = (0, 0.18 * math.sin(w) - 0.1, 0); q.scale = (s, s, s)
        pouf(e, A['interro'] + B((0, -0.1, -0.08)), 0.4 * g)
    k = montrer('clavier', h == 'bosse')
    if k and h == 'bosse':
        s = apparition(e) * g; k.location = A['clavier']; k.rotation_euler = (0.5, 0, 0); k.scale = (s, s, s)
        M = matrice(k); R3 = M.to_3x3().normalized()
        for i, sx, dec in ((0, 1, 0.0), (1, -1, 0.5)):
            p = 4 * x + dec; n = int(math.floor(p)); p -= n
            haut_tape = 0.24 * (1 - math.exp(-((p - 0.5) / 0.13) ** 2))
            kx = sx * (0.22 + 0.18 * ((n * 5 + i) % 3)); ky = 0.17 * (((n * 7 + i) % 3) - 1) * -1
            CIBLES[('touche', sx)] = (M @ B((kx, ky, 0.2 + haut_tape)), R3 @ B((0, 0, 1)))
        pouf(e, A['clavier'] + B((0, -0.1, 0.08)), 0.6 * g)
    n = montrer('carnet', h == 'note'); st = montrer('stylo', h == 'note')
    if n and h == 'note':
        s = apparition(e) * g; n.location = A['carnet']; n.rotation_euler = carnet_vers_lui(0.5, 0.1); n.scale = (s, s, s)
        M = matrice(n)
        # les lignes s'écrivent une à une, puis s'effacent en glissant à la fin de la boucle
        # (chez Tako elles disparaissaient d'un coup au retour de boucle)
        efface = lisse(0.88, 0.98, x)
        for j in range(3):
            a0 = 0.05 + j * 0.28; ecrit = min(1, max(0, (x - a0) / 0.2))
            l = bpy.data.objects.get(f'ligne{j}')
            if l:
                l.data.bevel_factor_end = ecrit; l.data.bevel_factor_start = min(efface, ecrit)
                l.hide_render = l.hide_viewport = ecrit <= 0.001 or efface >= 0.999
        def sur_page(j, u, lev):
            y = 0.2 - j * 0.17
            return M @ B((0.07 + u * 0.4, y + 0.012 * math.sin(u * 31 + j), 0.1 + u * 0.026 + lev))
        j = min(2, max(0, int((x - 0.05) / 0.28))); a0 = 0.05 + j * 0.28
        if x < a0: W = sur_page(j, 0, 0.12 * (1 - lisse(a0 - 0.05, a0, x)))
        elif x < a0 + 0.2: W = sur_page(j, (x - a0) / 0.2, 0.0)
        else:
            v = min(1, (x - a0 - 0.2) / 0.08); suivant = sur_page(min(2, j + 1), 0, 0) if j < 2 else sur_page(2, 1, 0.25)
            W = sur_page(j, 1, 0).lerp(suivant, lisse(0, 1, v)) + B((0, 0, 0.14 * g * math.sin(math.pi * v)))
        if e < 1: W = W + B((0, 0, 0.25 * g * (1 - e)))
        # même axe de stylo que Tako, passé dans le repère du monde (pose → Blender : x, -z, y)
        a = B((0.3, 0.8, -0.5)); a.rotate(Matrix.Rotation(0.06 * math.sin(6 * w), 3, 'Z')); a.normalize()
        ab = B((a.x, -a.z, a.y)); ss = 0.85 * s
        st.scale = (ss, ss, ss); st.rotation_euler = ab.to_track_quat('Z', 'Y').to_euler()
        st.location = W + ab * 0.43 * s
        CIBLES['prise'] = (W + ab * 0.5 * s, ab)
        pouf(e, A['carnet'] + B((0.1, -0.1, 0.1)), 0.55 * g)


# ---------- Momo ----------

class Momo:
    prefixe = 'Momo'; cx, sol = 418, 876
    def P(self, x, y, prof=0.0): return F.px(x, y, self.cx, self.sol, prof)
    def __init__(self):
        cacher_le_reste('Momo')
        P = self.P
        self.racine = vide('racine')
        self.cou = P(416, 460, -0.05)
        self.tete = vide('pivot_tete', self.racine, self.cou)
        accrocher(bpy.data.collections['Momo_tete'].objects[0], self.tete)
        fid = bpy.data.collections['Momo_fidele']
        self.yeux = {}
        for ex in (300, 530):
            e = vide(f'regard_{ex}', self.tete, P(ex, 290) - self.cou)
            for o in fid.objects:
                if o.name.endswith(f'_{ex}') and o.name.startswith(('oeil_', 'lisere_', 'reflet_')): accrocher(o, e)
            self.yeux[ex] = e
        for o in fid.objects:
            if not o.parent: accrocher(o, self.tete)
        self.arches = arches(fid, bpy.data.objects['Momo'], [(300, 290), (530, 290)], 70, 48,
                             bpy.data.materials['bouche_Momo_fidele'], self.cx, self.sol, self.tete)
        # branchies : chacune pivote sur son pied (mêmes pieds que fideles.momo)
        doigts = [(246, 178), (236, 236), (228, 300), (232, 348)]
        self.branchies = []
        for cote in (-1, 1):
            for j, (bx, by) in enumerate(doigts):
                if cote == 1: bx = 2 * self.cx - bx
                pv = vide(f'pivot_br{cote}{j}', self.tete, P(bx, by, 0.12) - self.cou)
                for nom in (f'Momo_branchie{cote}{j}', f'Momo_branchie{cote}{j}_creux'):
                    for o in bpy.data.collections[nom].objects: accrocher(o, pv)
                self.branchies.append((cote, j, pv))
        self.queue = vide('pivot_queue', self.racine, P(520, 720, 0.3))
        self.bras = {}
        for o in bpy.data.collections['Momo_parties'].objects:
            if o.name.startswith('queue'): accrocher(o, self.queue)
            elif o.name.startswith('bras'):
                cote = -1 if o.name.startswith('bras-1') else 1; self.bras[cote] = o; accrocher(o, self.racine)
            else: accrocher(o, self.racine)
        self.repos = {c: [P(X, y, p) for X, y, p in self.axe_repos(c)] for c in (-1, 1)}
        self.encoches = []
        for o in bpy.data.collections['Momo_creux'].objects:
            accrocher(o, self.racine)
            if o.name.startswith('encoche_main'):
                cote = -1 if o.name.startswith('encoche_main-1') else 1
                self.encoches.append((o, cote, o.matrix_basis.copy()))
        # accessoires : mêmes objets que Tako, à 0,85 (Momo est plus étroit que Tako)
        self.A = dict(echelle=0.85, interro=P(232, 30, -0.3), ondes=P(790, 330, -0.8), clavier=B((0, -1.0, 1.08)), carnet=B((0.3, -1.02, 1.1)))
        self.zc = -0.24 + CHAMP / 2
    def axe_repos(self, cote):
        m = lambda x: 2 * self.cx - x if cote == 1 else x
        return [(m(318), 440, 0.0), (m(284), 510, -0.2), (m(264), 575, -0.36), (m(256), 652, -0.48)]
    def chemin(self, cote, x, Hloc):
        # chemin de bras pour l'humeur (en px de la référence, « t » = suit la tête), sinon None
        h = ETAT['h']; w = 2 * math.pi * x; P = self.P
        m = lambda X: 2 * self.cx - X if cote == 1 else X
        def pts(L):
            return [Hloc @ P(m(a), b, c) if t else P(m(a), b, c) for a, b, c, t in L]
        if h == 'ecoute' and cote == 1:
            # main en cornet contre les branchies, du côté où il penche la tête
            r = 4 * math.sin(w)
            return pts([(318, 440, 0, 0), (240, 470, -0.24, 0), (150, 420, -0.32, 1), (128, 330 + r, -0.32, 1), (156, 262 + r, -0.3, 1), (206, 240 + r, -0.27, 1)])
        if h == 'reflechit' and cote == 1:
            # bras trop courts pour le crâne : la main au menton, qui tapote par salves (même rythme que Tako)
            g = math.sin(2 * math.pi * x * 9) * lisse(0.05, 0.15, x) * (1 - lisse(0.55, 0.65, x))
            g += math.sin(2 * math.pi * x * 9) * lisse(0.72, 0.8, x) * (1 - lisse(0.9, 0.98, x))
            return pts([(318, 440, 0, 0), (318, 492, -0.42, 0), (352, 462, -0.74, 1), (366, 438 - 6 * g, -0.84, 1)])
        if h == 'bosse' and ('touche', cote) in CIBLES:
            # chaque main tape sur sa moitié du clavier (sx du clavier : + à droite de l'image)
            T, haut = CIBLES[('touche', cote)]; T = self.Mr_inv @ T; haut = self.Mr_inv.to_3x3() @ haut
            return pts([(318, 440, 0, 0), (300, 530, -0.4, 0)]) + [T + haut * 0.16, T]
        if h == 'accord' and cote == 1:
            # bras levé qui fait coucou à côté de la tête
            s = 26 * math.sin(3 * w)
            return pts([(318, 440, 0, 0), (236, 440, -0.24, 0), (180, 372, -0.3, 1), (156 - s, 300, -0.3, 1)])
        if h == 'note' and cote == 1 and 'prise' in CIBLES:
            G, a = CIBLES['prise']; G = self.Mr_inv @ G
            return pts([(318, 440, 0, 0), (290, 520, -0.42, 0)]) + [G + B((0.04, -0.05, 0.08)), G]
        if h == 'fini':
            # bras ouverts sur les côtés, sous les branchies (levés, ils passaient derrière la tête)
            return pts([(318, 440, 0, 0), (252, 450, -0.16, 0), (196, 432, -0.2, 0), (160, 402, -0.2, 0)])
        return None
    def poids_chemin(self, x, e):
        p = lisse(0.0, 0.45, e)
        if ETAT['h'] == 'fini': p *= lisse(0.12, 0.3, x) * (1 - lisse(0.62, 0.85, x))
        return p
    def poser(self, x, e):
        h = ETAT['h']; w = 2 * math.pi * x; c = corps(x); a = lisse(0.0, 0.45, e)
        for k in ('saut', 'roulis', 'hoche', 'ecrase'): c[k] *= a
        s = c['ecrase']
        self.racine.location = (0, 0, c['saut']); self.racine.scale = (1 + s, 1 + s, 1 - s)
        self.tete.rotation_euler = (c['hoche'], c['roulis'], 0)
        Mr = Matrix.LocRotScale(B((0, 0, c['saut'])), None, B((1 + s, 1 + s, 1 - s))); self.Mr_inv = Mr.inverted()
        R = Euler((c['hoche'], c['roulis'], 0)).to_matrix().to_4x4()
        Hloc = Matrix.Translation(self.cou) @ R @ Matrix.Translation(-self.cou)
        for ex, o in self.yeux.items():
            o.location = self.P(ex, 290) - self.cou + B((c['regard'][0] * a * 0.6, 0, c['regard'][1] * a * 0.6))
        ferme = c['heureux'] or (h != 'fini' and e >= 1 and 0.78 <= x < 0.78 + 4 / duree())
        for o in self.yeux.values():
            for k in o.children: k.hide_render = k.hide_viewport = ferme
        for o in self.arches: o.hide_render = o.hide_viewport = not ferme
        # branchies : ondulent doucement, plus vite quand il bosse, s'ouvrent quand il écoute ou saute
        v, amp, ouvre = 1, 0.06, 0.0
        if h == 'bosse': v, amp = 4, 0.05
        elif h == 'accord': v, amp = 2, 0.07
        elif h == 'ecoute': ouvre = 0.08
        elif h == 'fini': ouvre = 0.16 * min(1, saut_fini(x) / 0.3)
        for cote, j, pv in self.branchies:
            ang = amp * math.sin(v * w + j * 0.7) + ouvre * a * (j - 1.5) / 1.5
            pv.rotation_euler = (0, cote * ang, 0)
        self.queue.rotation_euler = (0, 0.04 * math.sin(w + 1), 0.1 * math.sin(w))
        accessoires(x, e, self.A)
        for cote, o in self.bras.items():
            rep = self.repos[cote]; S = rep[0]
            # au repos, le bras se balance un peu autour de l'épaule
            Rb = Matrix.Rotation(cote * 0.035 * math.sin(w + cote), 3, 'Y')
            base = catmull([S + Rb @ (q - S) for q in rep], 10)
            ch = self.chemin(cote, x, Hloc); p = self.poids_chemin(x, e)
            pts = [q.lerp(r, p) for q, r in zip(base, catmull(ch, 10))] if ch and p > 0 else base
            regonfle(o, pts, lambda t: (24 + 18 * t ** 0.7) * K, lambda t: (22 + 6 * t) * K)
            # encoches de la main : elles suivent le bout du bras
            E0, T0 = rep[-1], (rep[-1] - rep[-2]).normalized(); E1, T1 = pts[-1], (pts[-1] - pts[-2]).normalized()
            D = Matrix.Translation(E1) @ T0.rotation_difference(T1).to_matrix().to_4x4() @ Matrix.Translation(-E0)
            for enc, ce, m0 in self.encoches:
                if ce == cote: enc.matrix_basis = D @ m0
    def reperes(self):
        # points à projeter pour les cadrages de l'app (tête, visage, mains)
        P = self.P
        d = dict(visage=self.tete.matrix_world @ (P(415, 300) - self.cou), haut=self.tete.matrix_world @ (P(416, 75) - self.cou),
                 bas=self.tete.matrix_world @ (P(416, 465) - self.cou))
        for c, o in self.bras.items():
            me = o.data; d[f'main{c}'] = self.racine.matrix_world @ me.vertices[len(me.vertices) - 1].co
        return d


# ---------- Nori ----------

TRACES = [
    ([(194, 445), (194, 500), (184, 540), (150, 600), (119, 660), (124, 715), (146, 742)], -0.1),
    ([(250, 445), (250, 540), (236, 600), (218, 660), (224, 720), (252, 780), (258, 840), (244, 884)], -0.28),
    ([(307, 445), (306, 540), (295, 600), (280, 660), (281, 720), (304, 780), (340, 840), (348, 880), (344, 922)], -0.04),
    ([(372, 445), (370, 540), (367, 600), (375, 660), (403, 720), (439, 780), (452, 840), (446, 880), (434, 918)], -0.3),
    ([(432, 445), (431, 540), (433, 600), (454, 660), (497, 720), (522, 780), (512, 848)], -0.05),
    ([(496, 445), (508, 540), (548, 600), (590, 660), (599, 720), (590, 752)], -0.16),
    ([(340, 445), (330, 540), (345, 620), (372, 700), (380, 780)], 0.3),
]

class Nori:
    prefixe = 'Nori'; cx, sol = 345, 960
    def P(self, x, y, prof=0.0): return F.px(x, y, self.cx, self.sol, prof)
    def __init__(self):
        cacher_le_reste('Nori')
        P = self.P
        self.racine = vide('racine')
        self.centre = P(345, 430)   # bord de la cloche : elle se resserre et penche autour de ce point
        self.cloche = vide('pivot_cloche', self.racine, self.centre)
        accrocher(bpy.data.objects['cloche'], self.cloche)
        fid = bpy.data.collections['Nori_fidele']
        self.yeux = {}
        for ex in (225, 460):
            e = vide(f'regard_{ex}', self.cloche, P(ex, 252) - self.centre)
            for o in fid.objects:
                if o.name.endswith(f'_{ex}') and o.name.startswith(('oeil_', 'lisere_', 'reflet_')): accrocher(o, e)
            self.yeux[ex] = e
        for o in fid.objects:
            if not o.parent: accrocher(o, self.cloche)
        self.arches = arches(fid, bpy.data.objects['Nori'], [(225, 252), (460, 252)], 72, 52,
                             bpy.data.materials['bouche_Nori_fidele'], self.cx, self.sol, self.cloche)
        self.fil = [bpy.data.objects[f'filament{i}'] for i in range(len(TRACES))]
        for o in self.fil: accrocher(o, self.racine)
        self.A = dict(echelle=0.8, interro=P(100, 80, -0.3), ondes=P(805, 380, -0.3), clavier=B((0.0, -1.05, 1.3)), carnet=B((0.3, -1.05, 1.3)))
        self.zc = (self.sol + 100) * K - CHAMP / 2 + 0.08   # le saut (réduit de moitié : elle flotte) reste dans le cadre
    def chemin(self, i, x, Cl):
        h = ETAT['h']; w = 2 * math.pi * x; P = self.P
        tr, prof = TRACES[i]
        def pts(L): return [Cl @ P(a, b, c) if t else P(a, b, c) for a, b, c, t in L]
        if h == 'ecoute' and i == 5:
            r = 4 * math.sin(w)
            return pts([(496, 385, prof, 1), (500, 452, -0.2, 1), (590, 500, -0.26, 0), (705, 450, -0.3, 0), (738, 400 + r, -0.3, 1),
                        (722, 345 + r, -0.28, 1), (672, 325 + r, -0.24, 1)])
        if h == 'reflechit' and i == 5:
            # le bout gratte le haut de la cloche, par salves (comme Tako)
            g = math.sin(2 * math.pi * x * 9) * lisse(0.05, 0.15, x) * (1 - lisse(0.55, 0.65, x))
            g += math.sin(2 * math.pi * x * 9) * lisse(0.72, 0.8, x) * (1 - lisse(0.9, 0.98, x))
            return pts([(496, 385, prof, 1), (502, 452, -0.2, 1), (590, 500, -0.26, 0), (692, 440, -0.3, 1), (716, 320, -0.3, 1),
                        (684, 196, -0.28, 1), (622 + 10 * g, 128 - 6 * g, -0.26, 1)])
        if h == 'bosse' and i in (1, 4):
            sx = -1 if i == 1 else 1
            if ('touche', sx) in CIBLES:
                T, haut = CIBLES[('touche', sx)]; T = self.Mr_inv @ T; haut = self.Mr_inv.to_3x3() @ haut
                x0 = tr[0][0]
                return pts([(x0, 385, prof, 1), (x0, 452, prof, 1), (x0 + sx * 10, 540, -0.5, 0)]) + [T + haut * 0.16, T]
        if h == 'accord' and i == 5:
            s = 30 * math.sin(3 * w)
            return pts([(496, 385, prof, 1), (502, 452, -0.2, 1), (590, 490, -0.26, 0), (690, 440, -0.3, 1), (736, 340, -0.3, 1), (752 - s, 252, -0.3, 1)])
        if h == 'note' and i == 4 and 'prise' in CIBLES:
            G, a = CIBLES['prise']; G = self.Mr_inv @ G
            return pts([(432, 385, prof, 1), (432, 452, prof, 1), (450, 540, -0.5, 0)]) + [G + B((0.04, -0.05, 0.08)), G]
        if h == 'fini' and i in (0, 5):
            m = (lambda X: X) if i == 5 else (lambda X: 2 * self.cx - X)
            x0 = tr[0][0]
            return pts([(x0, 385, prof, 1), (x0, 452, prof, 1), (m(586), 486, -0.2, 0), (m(672), 440, -0.2, 0), (m(712), 360, -0.2, 0)])
        return None
    def poser(self, x, e):
        h = ETAT['h']; w = 2 * math.pi * x; c = corps(x); a = lisse(0.0, 0.45, e)
        # Nori flotte : la cloche se resserre et se relâche deux fois par boucle et remonte un peu à chaque
        # poussée (comme sa boucle dessinée) ; l'écrasement de Tako s'y ajoute
        pousse = max(0.0, math.sin(2 * w)) ** 2 if h in ('repos', 'ecoute', 'reflechit', 'note') else 0.0
        for k in ('saut', 'roulis', 'hoche', 'ecrase'): c[k] *= a
        s = c['ecrase'] + 0.035 * pousse
        saut = c['saut'] * (0.5 if h == 'fini' else 1) + 0.03 * math.sin(2 * w - 1.2) * (h in ('repos', 'ecoute', 'reflechit', 'note'))
        self.racine.location = (0, 0, saut)
        self.cloche.rotation_euler = (c['hoche'], c['roulis'], 0); self.cloche.scale = (1 - s, 1 - s, 1 + 0.6 * s)
        Mr = Matrix.Translation(B((0, 0, saut))); self.Mr_inv = Mr.inverted()
        Cl = (Matrix.Translation(self.centre) @ Euler((c['hoche'], c['roulis'], 0)).to_matrix().to_4x4()
              @ Matrix.Diagonal((1 - s, 1 - s, 1 + 0.6 * s, 1)) @ Matrix.Translation(-self.centre))
        for ex, o in self.yeux.items():
            o.location = self.P(ex, 252) - self.centre + B((c['regard'][0] * a * 0.6, 0, c['regard'][1] * a * 0.6))
        ferme = c['heureux'] or (h != 'fini' and e >= 1 and 0.78 <= x < 0.78 + 4 / duree())
        for o in self.yeux.values():
            for k in o.children: k.hide_render = k.hide_viewport = ferme
        for o in self.arches: o.hide_render = o.hide_viewport = not ferme
        accessoires(x, e, self.A)
        # filaments : une onde descend le long de chaque brin ; plus vive quand elle bosse
        v, amp = (3, 14) if h == 'bosse' else (1, 18)
        for i, o in enumerate(self.fil):
            tr, prof = TRACES[i]
            tr = [(tr[0][0], 385)] + tr
            base = [self.P(X, Y, prof) for X, Y in tr]
            Lt = [0.0]
            for q, r in zip(base, base[1:]): Lt.append(Lt[-1] + (r - q).length)
            pts = []
            for q, l in zip(base, Lt):
                u = l / Lt[-1]; ond = amp * K * lisse(0.12, 0.5, u) * math.sin(v * w - u * 5 + i * 1.3)
                q = q + B((ond, 0.3 * ond, 0))
                # la racine suit la cloche (elle reste dedans), le reste suit le corps
                pts.append((Cl @ q).lerp(q, lisse(0.0, 0.25, u)))
            pts = catmull(pts, 14)
            ch = self.chemin(i, x, Cl); p = lisse(0.0, 0.45, e)
            if h == 'fini': p *= lisse(0.12, 0.3, x) * (1 - lisse(0.62, 0.85, x))
            if ch and p > 0: pts = [q.lerp(r, p) for q, r in zip(pts, catmull(ch, 14))]
            L = longueur(pts); sortie = min(0.5, 75 * K / L)
            ev = lambda t, s=sortie: 9 * min(1.0, max(0.0, 1 - (t - s) / 0.14))
            regonfle(o, pts, lambda t, e=ev: (24 - 7 * t + e(t)) * K, lambda t, e=ev: (23 - 6 * t + e(t)) * K, seg=24)
    def reperes(self):
        P = self.P; M = self.cloche.matrix_world
        d = dict(visage=M @ (P(342, 262) - self.centre), haut=M @ (P(345, 14) - self.centre), bas=M @ (P(345, 450) - self.centre))
        for i in (1, 4, 5):
            me = self.fil[i].data; d[f'fil{i}'] = self.racine.matrix_world @ me.vertices[len(me.vertices) - 1].co
        return d


# ---------- rendu ----------

def camera(zc):
    cam = bpy.context.scene.camera; cam.data.lens = 376.0396
    cam.location = (0, -45, zc); cam.rotation_mode = 'QUATERNION'
    cam.rotation_quaternion = (B((0, 0, zc)) - cam.location).to_track_quat('-Z', 'Y')

def gpu():
    p = bpy.context.preferences.addons['cycles'].preferences
    try:
        p.compute_device_type = 'HIP'; p.get_devices()
        for d in p.devices: d.use = d.type != 'CPU'
        bpy.context.scene.cycles.device = 'GPU'
    except Exception as e: print('GPU indisponible', e)

def projeter(pts):
    sc = bpy.context.scene; out = {}
    for k, p in pts.items():
        u = world_to_camera_view(sc, sc.camera, p); out[k] = (round(u.x * 400, 1), round((1 - u.y) * 400, 1))
    return out

if __name__ == '__main__':
    perso = Momo() if ESPECE == 'momo' else Nori()
    camera(perso.zc); gpu()
    sc = bpy.context.scene; sc.render.film_transparent = True
    mode = ARGS[1] if len(ARGS) > 1 else 'planche'
    humeurs = ARGS[2].split(',') if len(ARGS) > 2 and ARGS[2] != 'tout' else HUMEURS
    sc.render.resolution_percentage = int(ARGS[3]) if len(ARGS) > 3 else (40 if mode == 'rendu' else 20)
    racine = os.path.join(ICI, 'humeurs', ESPECE)
    def image(f, chemin):
        x, e = phase(f); perso.poser(x, e); bpy.context.view_layer.update()
        sc.render.filepath = chemin; bpy.ops.render.render(write_still=True)
    reperes = {}
    for h in humeurs:
        ETAT['h'] = h; d = os.path.join(racine, h); os.makedirs(d, exist_ok=True)
        if mode == 'planche':
            # pour juger la pose : fin d'entrée et trois moments de la boucle
            if h in AVEC_ENTREE:
                ETAT['entree'] = True; image(15, os.path.join(d, 'p_e15.png'))
            ETAT['entree'] = False
            for fr in (0.1, 0.4, 0.7):
                image(1 + int(fr * duree()), os.path.join(d, f'p_{int(fr * 100):02d}.png'))
        else:
            if h in AVEC_ENTREE:
                ETAT['entree'] = True
                for f in range(1, ENTREE + 1): image(f, os.path.join(d, f'e_{f:03d}.png'))
            ETAT['entree'] = False; pts = {}
            for f in range(1, duree() + 1):
                image(f, os.path.join(d, f'f_{f:03d}.png'))
                for k, v in projeter(perso.reperes()).items(): pts.setdefault(k, []).append(v)
            reperes[h] = pts
            print('humeur', ESPECE, h, 'fait', flush=True)
    if reperes:
        f = os.path.join(racine, 'reperes.json'); ancien = json.load(open(f)) if os.path.exists(f) else {}
        ancien.update(reperes); json.dump(ancien, open(f, 'w'))
