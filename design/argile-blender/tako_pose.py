
# Tako : pose recalculée à chaque image (bras = courbes à épaisseur, tête = ellipsoïde),
# fusionnés en une seule pâte par l'objet « Tako » (Geometry Nodes : volume puis maillage).
import bpy, math, os
from mathutils import Vector
P = dict(
    tete=(0.0, 1.92), rt=(1.08, 1.04, 1.08),
    depart=0.42, departY=1.2,  # les bras partent de dessous la tête, pas de sa face
    # par paire, de l'avant vers l'arrière : écart au pied, hauteur du centre de la volute, rayon de la volute, angle d'entrée
    paires=[[0.804, 0.19, 0.248, 0.0], [0.935, 0.3, 0.295, 0.7], [1.066, 0.8, 0.24, 1.6], [0.508, 0.2, 0.248, 0.3]],
    r_haut=0.28, r_coude=0.22, r_volute=0.165, r_bout=0.1, tours=2.4, serre=0.72, souleve=0.26,
    duree=96,
    coucou_bras=6, coucou=(0.12, 0.62), cligne=(0.78, 0.82),
)
NB, NP = 8, 64
def V(x, y, z): return Vector((x, -z, y))
def bez(S, k1, k2, F, v):
    m = 1 - v; return S*m**3 + k1*3*m*m*v + k2*3*m*v*v + F*v**3
from mathutils import Matrix
# Une boucle par humeur de l'app (repos, ecoute, reflechit, bosse, accord, note, fini) : la scène porte
# la propriété « humeur » (sinon TAKO_HUMEUR, pour le rendu en ligne de commande). Tout passe par les
# poignées des bras, par des chemins de bras et par le corps : jamais de clé de maillage.
# Chaque humeur a une entrée (TAKO_ENTREE=1, ENTREE images) : les bras vont en place, un nuage « pouf »
# de BD éclate dans ses mains et l'accessoire en jaillit ; la boucle reprend ensuite à sa première image.
DUREES = dict(repos=96, ecoute=48, reflechit=72, bosse=48, accord=48, note=96, fini=48)
ENTREE = 24
def humeur():
    return bpy.context.scene.get('humeur') or os.environ.get('TAKO_HUMEUR') or 'repos'
def duree(): return DUREES.get(humeur(), P['duree'])
def phase():
    # (x dans la boucle, e dans l'entrée) ; hors entrée, e = 1
    sc = bpy.context.scene; f = sc.frame_current - sc.frame_start
    if (sc.get('entree') or os.environ.get('TAKO_ENTREE')) in (1, '1'):
        return 0.0, min(1.0, max(0.0, f/(ENTREE - 1)))
    return (f % duree())/duree(), 1.0
def lisse(a, b, x):
    x = min(1, max(0, (x - a)/(b - a))); return x*x*(3 - 2*x)
def ressort(v):
    # jaillit, dépasse un peu et se pose : le « boing » des objets qui apparaissent en BD
    if v <= 0: return 0.0
    return 1 - math.exp(-4.2*v)*math.cos(7.5*v)
def saut_fini(x):
    # préparation écrasée, saut, réception écrasée, retour : c'est le saut de joie de « fini »
    if x < 0.2: return 0.0
    if x < 0.62: v = (x - 0.2)/0.42; return 0.62*4*v*(1 - v)
    return 0.0
def anim_bras(i, x):
    h = humeur(); w = 2*math.pi*x; d = l = t = ge = 0.0
    if h == 'reflechit':
        if i in (3, 4): l = 0.05*math.sin(w + i)
    elif h == 'bosse':
        # les bras qui ne tapent pas s'agitent un peu, comme quand on est concentré
        if i not in (0, 7): l = 0.05*math.sin(4*w + i*1.3)
    elif h == 'accord':
        # « hé, j'attends ton accord » : bras levé qui fait signe, sans s'arrêter
        if i == 6: ge = 1.0
        if i == 1: l = 0.1 + 0.05*math.sin(2*w)
    elif h == 'fini':
        # les deux bras de côté montent avec le saut
        if i in (1, 6): ge = lisse(0.12, 0.3, x)*(1 - lisse(0.62, 0.85, x))
    return d, l, t, ge
def corps(x):
    # saut, inclinaison (roulis), hochement (vers la caméra), écrasement, regard (x, haut), yeux heureux
    h = humeur(); w = 2*math.pi*x
    c = dict(saut=math.sin(w)*0.02, roulis=0.0, hoche=0.0, ecrase=math.sin(2*w)*0.01, regard=(0.0, 0.0), heureux=False)
    if h == 'ecoute':
        c.update(roulis=0.1 + 0.02*math.sin(w), regard=(0.05, 0.0), ecrase=0.012*math.sin(w))
    elif h == 'reflechit':
        c.update(roulis=-0.06 + 0.03*math.sin(w), hoche=-0.06, regard=(-0.06, 0.08))
    elif h == 'bosse':
        c.update(saut=0.02*math.sin(4*w)**2, hoche=0.12, ecrase=0.015*math.sin(4*w), regard=(0.0, -0.06))
    elif h == 'accord':
        c.update(saut=0.03*abs(math.sin(2*w)), hoche=0.07*max(0.0, math.sin(2*w)), regard=(0.0, 0.0))
    elif h == 'note':
        c.update(hoche=0.12, roulis=0.03, regard=(0.05, -0.06), saut=0.008*math.sin(2*w))
    elif h == 'fini':
        prep = lisse(0.0, 0.18, x)*(1 - lisse(0.18, 0.24, x))
        recu = lisse(0.6, 0.66, x)*(1 - lisse(0.7, 0.9, x))
        s = saut_fini(x)
        c.update(saut=s, ecrase=-0.09*(prep + recu) + 0.05*min(1, s/0.3), heureux=0.22 < x < 0.7)
    return c

# --- chemins de bras : une courbe libre de la racine jusqu'à une cible (oreille, tête, touche, stylo) ---
def catmull(pts, n):
    E = [pts[0]] + pts + [pts[-1]]; dense = []
    for s in range(len(pts) - 1):
        p0, p1, p2, p3 = E[s], E[s+1], E[s+2], E[s+3]
        for k in range(16):
            t = k/16
            dense.append(0.5*((2*p1) + (p2 - p0)*t + (2*p0 - 5*p1 + 4*p2 - p3)*t*t + (3*p1 - p0 - 3*p2 + p3)*t**3))
    dense.append(pts[-1].copy())
    L = [0.0]
    for a, b in zip(dense, dense[1:]): L.append(L[-1] + (b - a).length)
    out, j = [], 0
    for k in range(n):
        s = L[-1]*k/(n - 1)
        while j < len(L) - 2 and L[j+1] < s: j += 1
        u = (s - L[j])/max(1e-9, L[j+1] - L[j]); out.append(dense[j].lerp(dense[j+1], min(1, u)))
    return out
_cibles = {}
def depart(i):
    a = i/NB*2*math.pi + math.pi/NB; dx, dz = math.sin(a), math.cos(a); d = P['depart']
    S = Vector((dx*d, P['departY'], dz*d)); return S, [S, S + Vector((dx*0.3, -0.18, dz*0.3))]
def chemin(i, x, e):
    # (points de passage, poids) ou None ; le poids monte au début de l'entrée : les bras vont en place
    # avant que le « pouf » éclate
    h = humeur(); w = 2*math.pi*x; poids = lisse(0.0, 0.45, e); S, base = depart(i)
    if h == 'ecoute' and i == 1:
        # un seul arc souple : le bras s'écarte, monte en s'inclinant vers la tête et la main se pose en
        # cornet au-dessus de l'oreille (« je t'écoute »), sans coude marqué
        r = 0.02*math.sin(w)
        pts = [Vector(p) for p in ((1.1, 1.2, 0.3), (1.5, 1.4, 0.34), (1.72, 1.8, 0.36), (1.66, 2.25 + r, 0.36),
                                   (1.44, 2.55 + r, 0.34), (1.18, 2.62 + r, 0.3))]
        return base + pts, poids
    if h == 'reflechit' and i == 1:
        # il se gratte le haut du crâne : le bout fait des allers-retours rapides, par salves
        g = math.sin(2*math.pi*x*9)*lisse(0.05, 0.15, x)*(1 - lisse(0.55, 0.65, x))
        g += math.sin(2*math.pi*x*9)*lisse(0.72, 0.8, x)*(1 - lisse(0.9, 0.98, x))
        pts = [Vector(p) for p in ((1.1, 1.2, 0.3), (1.52, 1.9, 0.3), (1.44, 2.46, 0.25), (1.3, 2.84, 0.23), (1.02 + 0.04*g, 3.0, 0.22),
                                   (0.72 + 0.12*g, 2.94, 0.26), (0.54 + 0.14*g, 2.84, 0.3))]
        return base + pts, poids
    if h == 'bosse' and i in (0, 7) and ('touche', i) in _cibles:
        T, haut = _cibles[('touche', i)]
        sx = 1 if i == 0 else -1
        pts = [Vector((sx*0.55, 0.95, 0.85)), T + haut*0.45 + Vector((sx*0.1, 0, -0.25)), T + haut*0.18, T]
        return base + pts, poids
    if h == 'note' and i == 0 and 'prise' in _cibles:
        G, a = _cibles['prise']
        pts = [Vector((0.65, 0.95, 0.85)), G + Vector((0.18, 0.12, -0.12)), G + Vector((0.02, 0.02, 0.02)),
               G - a*0.08 + Vector((-0.1, 0, 0.06))]
        return base + pts, poids
    return None
def courbes(ob):
    ad = ob.animation_data if ob else None
    if not ad or not ad.action: return []
    try:
        from bpy_extras.anim_utils import action_get_channelbag_for_slot
        cb = action_get_channelbag_for_slot(ad.action, ad.action_slot); return list(cb.fcurves) if cb else []
    except Exception:
        return list(getattr(ad.action, 'fcurves', []))
def poignees(i):
    # lu sur la courbe d'animation à l'image demandée : au changement d'image, le script passe avant
    # que Blender ait appliqué l'animation, et la valeur stockée aurait une image de retard
    ob = bpy.data.objects.get(f'bras{i}'); fc = {c.data_path: c for c in courbes(ob)}
    f = bpy.context.scene.frame_current
    def g(k):
        if not ob: return 0.0
        c = fc.get(f'["{k}"]')
        return float(c.evaluate(f)) if c else float(ob.get(k, 0.0))
    d, l, t, ge = g('deroule'), g('leve'), g('tourne'), g('geste')
    x, e = phase()
    a = [v*lisse(0.0, 0.45, e) for v in anim_bras(i, x)]
    return d + a[0], l + a[1], t + a[2], ge + a[3]
def deroulement(v, d):
    # le bras se déroule de la base vers le bout, comme une crosse de fougère : le bout reste roulé le plus longtemps
    x = min(1, max(0, (d*1.3 - v)/0.3)); return x*x*(3 - 2*x)
def volute(F, c, n, th0, R0, tours, deroule, rad, N=240):
    # la volute est intégrée le long du tube (courbure = 1/rayon) : dérouler, c'est retirer de la courbure,
    # donc le bras garde sa longueur et ne passe jamais à travers lui-même
    Y = Vector((0, 1, 0)); Q = F.copy(); out = [Q.copy()]; th = th0
    dphi = tours*math.pi/N
    coude = max(0.0, math.pi/2 + 0.45 - th0)  # déplié, il garde un coude court qui le tend vers l'extérieur et un peu vers le haut
    for k in range(N):
        v = (k + 0.5)/N; R = R0*(1 - v*P['serre']); g = deroulement(v, deroule)
        th += dphi*(1 - g) + (g*coude/(0.12*N) if v < 0.12 else 0)
        # roulé, la volute est de profil vers la caméra ; déplié, le bras se tend dans sa propre direction
        ce = (c*(1 - g) + rad*g).normalized()
        t = ce*math.sin(th) - Y*math.cos(th)
        # le bout passe devant le tour extérieur au lieu de s'y fondre
        leve = lambda x: P['souleve']*(1 - deroule)*min(1, max(0, (x - 0.45)/0.4))
        Q = Q + t*R*dphi + n*(leve(v) - leve(v - 1/N))
        out.append(Q.copy())
    return out
def sur_volute(vol, v):
    x = v*(len(vol) - 1); k = min(int(x), len(vol) - 2); return vol[k].lerp(vol[k+1], x - k)
def arc_geste(S, h, L, n, salut):
    # bras levé : un seul arc souple dans le plan (h, haut), qui part vers l'extérieur, remonte à côté
    # de la tête et finit en crochet tourné vers l'extérieur (jamais vers la tête, sinon la pâte les soude) ;
    # « salut » fait battre le crochet
    Y = Vector((0, 1, 0)); out = []; Q = S.copy(); th0 = 0.9; th = th0; ds = L/(n - 1)
    for k in range(n):
        out.append(Q.copy()); u = k/(n - 1)
        if u < 0.6: dth = (math.pi*0.93 - th0)/(0.6*(n - 1))
        else: dth = -(2.4 + 0.7*salut)/(0.4*(n - 1))*min(1, (u - 0.6)/0.15)
        th += dth; Q = Q + (h*math.sin(th) - Y*math.cos(th))*ds
    return out
def bras_points(i, t):
    deroule, leve, tourne, geste = poignees(i)
    w = 2*math.pi*t
    a = i/NB*2*math.pi + math.pi/NB; dx, dz = math.sin(a), math.cos(a); ph = w + i*0.85
    rf, cy, R0, th0 = P['paires'][min(i, NB-1-i)]
    sx = math.copysign(1, dx); cl = math.hypot(1, 0.3*dz); cx, cz = sx/cl, 0.3*dz/cl
    nx, nz = -cz*sx, cx*sx
    R = R0*(1 + math.sin(ph)*0.05); tours = P['tours'] + math.sin(ph + 1)*0.05
    C = Vector((dx*rf + cx*R*math.cos(th0), cy, dz*rf + cz*R*math.cos(th0)))
    pt = lambda th, rr: Vector((C.x - cx*rr*math.cos(th), C.y - rr*math.sin(th), C.z - cz*rr*math.cos(th)))
    F = pt(th0, R); tg = Vector((cx*math.sin(th0), -math.cos(th0), cz*math.sin(th0)))
    d = P['depart']; S = Vector((dx*d, P['departY'], dz*d)); k1 = S + Vector((dx*0.14, -0.38, dz*0.14)); k2 = F - tg*0.3
    vol = volute(F, Vector((cx, 0, cz)), Vector((nx, 0, nz)), th0, R, tours, deroule, Vector((dx, 0, dz)))
    G = None
    if geste > 0:
        h = Vector((dx, 0, dz + 0.35)).normalized()
        L = (F - S).length*1.15 + R*tours*math.pi*(1 - P['serre']/2)
        G = arc_geste(S, h, L*0.62, NP, math.sin(ph*3))
        eg = min(1, geste); eg = eg*eg*(3 - 2*eg)
    CH = None; ch = chemin(i, *phase())
    if ch and ch[1] > 0: CH = catmull(ch[0], NP); pc = ch[1]
    pts, ray = [], []
    for k in range(NP):
        u = k/(NP-1)
        if u <= 0.4:
            Q = bez(S, k1, k2, F, u/0.4); r = P['r_haut'] + (P['r_coude'] - P['r_haut'])*(u/0.4)
        else:
            v = (u-0.4)/0.6
            Q = sur_volute(vol, v)
            r = P['r_coude'] + (P['r_volute'] - P['r_coude'])*min(1, v*3) + (P['r_bout'] - P['r_volute'])*max(0, (v-0.33)/0.67)**1.3
        if G: Q = Q.lerp(G[k], eg)
        if CH: Q = Q.lerp(CH[k], pc)
        lat = math.sin(ph - u*2.5)*0.03*u; Q.x += dz*lat; Q.z -= dx*lat
        if leve or tourne:
            poids = min(1, u * 2.4) ** 1.2; rel = Q - S
            rel = Matrix.Rotation(-leve * poids, 3, Vector((dz, 0, -dx))) @ rel
            rel = Matrix.Rotation(tourne * poids, 3, 'Y') @ rel; Q = S + rel
        pts.append(V(Q.x, Q.y, Q.z)); ray.append(r)
    # racine évasée : la pâte du bras se fond dans la tête comme un congé
    for k in range(min(8, len(ray))): ray[k] += 0.05 * (1 - k / 8) ** 2
    pts.insert(0, pts[0] + (pts[0] - Vector((0, 0, P['tete'][1]))).normalized() * -0.35); ray.insert(0, ray[0])
    # bout arrondi : quelques points en demi-sphère dans le prolongement du tube (le bouchon plat faisait un trou)
    d = (pts[-1] - pts[-2]).normalized(); r0 = ray[-1]; B = pts[-1].copy()
    for k in range(1, 7):
        a = k / 7 * math.pi / 2; pts.append(B + d * r0 * math.sin(a)); ray.append(max(0.004, r0 * math.cos(a)))
    return pts, ray
_base = {}
def regarder(dx, dz):
    # les yeux glissent sur la tête (rayon gardé) ; les paupières suivent du même écart
    for n in ('oeil_g', 'oeil_d', 'paupiere_g', 'paupiere_d'):
        o = bpy.data.objects.get(n)
        if not o: continue
        b = _base.setdefault(n, o.location.copy())
        if n.startswith('oeil'):
            r = b.length; x, z = b.x + dx, b.z + dz
            o.location = (x, -math.sqrt(max(0.01, r*r - x*x - z*z)), z)
        else:
            o.location = (b.x + dx, b.y, b.z + dz)
def PB(b): return Vector((b.x, b.z, -b.y))  # repère Blender → repère de pose (x, haut, vers la caméra)
def montrer(nom, vu):
    o = bpy.data.objects.get(nom)
    if not o: return None
    for c in [o] + list(o.children_recursive): c.hide_render = c.hide_viewport = not vu
    return o
def apparition(e):
    # l'accessoire jaillit du nuage un peu après lui
    return ressort((e - 0.42)/0.58)
def pouf(e, centre, taille):
    # nuage de BD : les boules gonflent en s'écartant puis fondent ; centre en repère de pose
    t = (e - 0.2)/0.6; f = montrer('pouf', 0 < t < 1)
    if not f or not 0 < t < 1: return
    f.location = V(*centre); f.rotation_euler = (0, 0, 0); f.scale = (1, 1, 1)
    gonfle = math.sin(math.pi/2*min(1, t*2.5))**0.5*(1 - lisse(0.4, 1.0, t)); R = taille*(0.25 + 0.55*t)
    for j in range(11):
        n = bpy.data.objects.get(f'nuage{j}')
        if not n: continue
        a = j/11*2*math.pi + 0.3*t
        n.location = (math.cos(a)*R, -0.08*(j % 2) - 0.1, math.sin(a)*R*0.85)
        z = 2.3*taille*gonfle*(1.0 + 0.3*((j*7) % 3)/2)*(1 - 0.15*(j % 2)); n.scale = (z, z, z)
def carnet_vers_lui(pente, lacet):
    # couché devant lui comme le clavier, tourné d'un demi-tour sur lui-même : il le lit et y écrit de son
    # côté (dressé face à nous, il écrivait « derrière », pas naturel) ; le stylo penche vers lui
    return (Matrix.Rotation(pente, 3, 'X') @ Matrix.Rotation(math.pi + lacet, 3, 'Z')).to_euler()
def matrice(o):
    return Matrix.LocRotScale(o.location, o.rotation_euler, o.scale)
def ondes(x):
    # l'arc le plus loin d'abord, puis les deux suivants (le son arrive vers l'oreille) ; ils restent un
    # moment puis se rétractent ensemble
    p = (2*x) % 1
    for j in range(3):
        n = bpy.data.objects.get(f'onde{j}')
        if not n: continue
        k = 2 - j; v = min(1.0, ressort((p - 0.08*k)/0.3))*(1 - lisse(0.72, 0.9, p))
        n.hide_render = n.hide_viewport = v <= 0.02; n.scale = (max(v, 0.01),)*3
def placer_accessoires(x, e, c):
    h = humeur(); w = 2*math.pi*x; _cibles.clear()
    montrer('pouf', False)
    # écoute : trois arcs arrivent un à un vers la main en cornet, deux fois par boucle
    o = montrer('ondes', h == 'ecoute')
    if o and h == 'ecoute':
        s = apparition(e); o.location = V(2.05, 2.1, 0.5); o.rotation_euler = (0, 0, 0); o.scale = (-0.8*s, 0.8*s, 0.8*s)  # « ((( » : le son vient de l'extérieur
        ondes(x)
        pouf(e, (1.75, 2.1, 0.5), 0.35)
    # « ? » au-dessus de la tête, du côté opposé au bras qui gratte
    q = montrer('interro', h == 'reflechit')
    if q and h == 'reflechit':
        s = apparition(e); q.location = V(-1.3, 2.78 + 0.05*math.sin(w), 0.3)
        q.rotation_euler = (0, 0.18*math.sin(w) - 0.1, 0); s *= 0.85; q.scale = (s, s, s)
        pouf(e, (-1.3, 2.7, 0.4), 0.4)
    # clavier posé devant lui ; deux bras tapent à tour de rôle sur des touches qui changent
    k = montrer('clavier', h == 'bosse')
    if k and h == 'bosse':
        s = apparition(e); k.location = V(0, 0.42, 1.72); k.rotation_euler = (0.5, 0, 0); k.scale = (s, s, s)
        M = matrice(k); R3 = M.to_3x3().normalized()
        for i, sx, dec in ((0, 1, 0.0), (7, -1, 0.5)):
            p = 4*x + dec; n = int(math.floor(p)); p -= n
            haut_tape = 0.24*(1 - math.exp(-((p - 0.5)/0.13)**2))
            kx = sx*(0.22 + 0.18*((n*5 + i) % 3)); ky = 0.17*(((n*7 + i) % 3) - 1)*-1
            T = M @ Vector((kx, ky, 0.2 + haut_tape)); _cibles[('touche', i)] = (PB(T), PB(R3 @ Vector((0, 0, 1))))
        pouf(e, (0, 0.6, 1.8), 0.6)
    # carnet ouvert devant lui, le stylo écrit trois lignes l'une après l'autre
    n = montrer('carnet', h == 'note'); st = montrer('stylo', h == 'note')
    if n and h == 'note':
        s = apparition(e); n.location = V(0.3, 0.4, 1.68); n.rotation_euler = carnet_vers_lui(0.5, 0.1); n.scale = (s, s, s)
        M = matrice(n); ecrit = []
        for j in range(3):
            a0 = 0.05 + j*0.28; ecrit.append(min(1, max(0, (x - a0)/0.2)))
            l = bpy.data.objects.get(f'ligne{j}')
            if l: l.data.bevel_factor_end = ecrit[j]; l.hide_render = l.hide_viewport = ecrit[j] <= 0.001
        def sur_page(j, u, lev):
            y = 0.2 - j*0.17
            return M @ Vector((0.07 + u*0.4, y + 0.012*math.sin(u*31 + j), 0.1 + u*0.026 + lev))
        # où est la mine : sur la ligne en cours, sinon en l'air entre deux lignes
        j = min(2, max(0, int((x - 0.05)/0.28)))
        a0 = 0.05 + j*0.28
        if x < a0: W = sur_page(j, 0, 0.12*lisse(a0 - 0.08, a0, x)*0 + 0.12*(1 - lisse(a0 - 0.05, a0, x)))
        elif x < a0 + 0.2: W = sur_page(j, (x - a0)/0.2, 0.0)
        else:
            v = min(1, (x - a0 - 0.2)/0.08); suivant = sur_page(min(2, j + 1), 0, 0) if j < 2 else sur_page(2, 1, 0.25)
            W = sur_page(j, 1, 0).lerp(suivant, lisse(0, 1, v)) + Vector((0, 0, 0.14*math.sin(math.pi*v)))
        if e < 1: W = W + Vector((0, 0, 0.25*(1 - e)))
        a = Vector((0.3, 0.8, -0.5)); a.rotate(Matrix.Rotation(0.06*math.sin(6*w), 3, 'Z')); a.normalize()
        ab = V(*a); ss = 0.85*s
        st.scale = (ss, ss, ss); st.rotation_euler = ab.to_track_quat('Z', 'Y').to_euler()
        st.location = W + ab*0.43*s
        _cibles['prise'] = (PB(W) + a*0.5*s, a)
        pouf(e, (0.55, 0.75, 1.75), 0.55)
def poser(t, e=1.0):
    w = 2*math.pi*t; c = corps(t); s = c['ecrase']
    for k in ('saut', 'roulis', 'hoche', 'ecrase'): c[k] *= lisse(0.0, 0.45, e)
    c['regard'] = tuple(v*lisse(0.0, 0.45, e) for v in c['regard'])
    s = c['ecrase']
    tete = bpy.data.objects.get('tete')
    if tete:
        tete.location = (0, 0, P['tete'][1] + c['saut'])
        tete.rotation_euler = (c['hoche'], c['roulis'], 0)
        rx, ry, rz = P['rt']; tete.scale = (rx*(1+s), ry*(1+s), rz*(1-s))
    regarder(*c['regard'])
    # clignement : les yeux laissent place à une arche (jamais un ovale écrasé) ; heureux = arches tout le saut
    a = P['cligne'][0]; ferme = c['heureux'] or (humeur() != 'fini' and e >= 1 and a <= t < a + 4/duree())
    for n, cache in (('oeil_g', ferme), ('oeil_d', ferme), ('paupiere_g', not ferme), ('paupiere_d', not ferme)):
        o = bpy.data.objects.get(n)
        if o: o.hide_render = o.hide_viewport = cache
    placer_accessoires(t, e, c)
    haut = Vector((0, 0, c['saut']))
    for i in range(NB):
        ob = bpy.data.objects.get(f'bras{i}')
        if not ob: continue
        pts, ray = bras_points(i, t); pts = [Q + haut for Q in pts]; sp = ob.data.splines[0]
        if len(sp.points) != len(pts): sp.points.add(len(pts) - len(sp.points))
        for p, Q, r in zip(sp.points, pts, ray): p.co = (*Q, 1); p.radius = r
        ob.data.update_tag()
def au_changement(scene, *a):
    poser(*phase())
_vu = {}
def au_reglage(scene, depsgraph):
    cle = tuple(poignees(i) for i in range(NB))
    if _vu.get('cle') == cle: return
    _vu['cle'] = cle; au_changement(scene)
def installer():
    bpy.app.handlers.depsgraph_update_post[:] = [h for h in bpy.app.handlers.depsgraph_update_post if getattr(h, '__name__', '') != 'au_reglage']
    bpy.app.handlers.depsgraph_update_post.append(au_reglage)
    bpy.app.handlers.frame_change_pre[:] = [h for h in bpy.app.handlers.frame_change_pre if getattr(h, '__name__', '') != 'au_changement']
    bpy.app.handlers.frame_change_pre.append(au_changement)

installer()
