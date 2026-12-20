import type { Espece, Humeur } from '@shared/types'

/**
 * Les avatars du style ASCII (design/ascii/persos.html, validé le 20/12) : un vrai volume
 * (champs de distance), lancé rayon par rayon sur une grille de cases, deux échantillons par
 * case. La lumière choisit le caractère (░▒▓█), ▀ et ▄ affinent les bords et le visage.
 * Canvas 2D seulement : pas de WebGL dans l'interface depuis la bulle figée (0.7.1).
 * Mêmes gestes et accessoires que l'argile : ondes à l'oreille, « ? », clavier, carnet, salut, saut.
 */

type V3 = [number, number, number]
type Theme = 'sombre' | 'clair'
type Vue = 'entier' | 'bulle' | 'gros' | 'portrait'

/* ---------- vecteurs ---------- */
const V = (x: number, y: number, z: number): V3 => [x, y, z]
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const mul = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s]
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const len = (a: V3): number => Math.hypot(a[0], a[1], a[2])
const norm = (a: V3): V3 => mul(a, 1 / (len(a) || 1))
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x)
const mix = (a: number, b: number, t: number): number => a + (b - a) * t
const mixV = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
const doux = (u: number): number => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u) }
const smin = (a: number, b: number, k: number): number => { const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1); return mix(b, a, h) - k * h * (1 - h) }
const miroir = (pts: V3[]): V3[] => pts.map((p) => V(-p[0], p[1], p[2]))

function ellipsoide(p: V3, c: V3, r: V3): number {
  const x = (p[0] - c[0]) / r[0], y = (p[1] - c[1]) / r[1], z = (p[2] - c[2]) / r[2]
  return (Math.hypot(x, y, z) - 1) * Math.min(r[0], r[1], r[2])
}
function boite(p: V3, c: V3, h: V3): number {
  const qx = Math.abs(p[0] - c[0]) - h[0], qy = Math.abs(p[1] - c[1]) - h[1], qz = Math.abs(p[2] - c[2]) - h[2]
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - 0.012
}
function bras(p: V3, a: V3, b: V3, ra: number, rb: number): number {
  const pa = sub(p, a), ba = sub(b, a)
  const h = clamp(dot(pa, ba) / dot(ba, ba), 0, 1)
  return len(sub(pa, mul(ba, h))) - mix(ra, rb, h)
}

interface Membre { m: string; k: number; c: V3; r: number; seg: Float64Array }
// Un membre = une suite de points, ramenée à une sphère englobante pour l'écarter vite.
function membre(pts: V3[], rs: number[], m: string, k: number): Membre {
  let c = V(0, 0, 0)
  for (const p of pts) c = add(c, p)
  c = mul(c, 1 / pts.length)
  let r = 0
  for (let i = 0; i < pts.length; i++) r = Math.max(r, len(sub(pts[i], c)) + rs[i])
  // Segments rangés à plat : a, b - a, 1 / |b - a|², rayon de départ, écart de rayon.
  const seg = new Float64Array((pts.length - 1) * 9)
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1]
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2]
    seg.set([a[0], a[1], a[2], bx, by, bz, 1 / (bx * bx + by * by + bz * bz || 1e-9), rs[i], rs[i + 1] - rs[i]], i * 9)
  }
  return { m, k, c, r, seg }
}
function chaineS(x: number, y: number, z: number, seg: Float64Array): number {
  let d = 1e9
  for (let o = 0; o < seg.length; o += 9) {
    const px = x - seg[o], py = y - seg[o + 1], pz = z - seg[o + 2]
    const bx = seg[o + 3], by = seg[o + 4], bz = seg[o + 5]
    let h = (px * bx + py * by + pz * bz) * seg[o + 6]
    h = h < 0 ? 0 : h > 1 ? 1 : h
    const dx = px - bx * h, dy = py - by * h, dz = pz - bz * h
    const e = Math.sqrt(dx * dx + dy * dy + dz * dz) - (seg[o + 7] + seg[o + 8] * h)
    if (e < d) d = e
  }
  return d
}

/* ---------- accessoires (les mêmes que dans l'argile) ---------- */
interface Solide { m: string; c: V3; r: number; sdf: (p: V3) => number }
const clavier = (c: V3, s: number): Solide => ({ m: 'clavier', c, r: 0.9 * s, sdf: (p) => boite(p, c, V(0.62 * s, 0.05 * s, 0.22 * s)) })
const carnet = (c: V3, s: number): Solide => ({ m: 'carnet', c, r: 0.7 * s, sdf: (p) => boite(p, c, V(0.4 * s, 0.03 * s, 0.26 * s)) })
const crayon = (a: V3, b: V3, s: number): Solide => ({ m: 'crayon', c: mixV(a, b, 0.5), r: 0.4, sdf: (p) => bras(p, a, mixV(a, b, s), 0.035, 0.035) })

interface Acc { k: 'ondes' | 'question' | 'clavier' | 'carnet' | 'crayon' | 'exclam' | 'etoile' | 'tape'; at?: V3; de?: V3; a?: V3; sens?: number; ph?: number }
/** Les membres remplacés par un geste (index → points) ; `acc` : ses accessoires. */
interface Geste { [i: number]: V3[]; acc?: Acc[] }
interface Pose { t: number; yaw: number; pitch: number; roll: number; dy: number; regardX: number; regardY: number; cligne: number; joie: number; fermes?: number }
interface Perso {
  tete: { c: V3; r: V3 }
  visage: { ex: number; ey: number; ew: number; eh: number; by: number; jx: number; jy: number }
  cadre: { y: number; demi: number }; gros: { y: number; demi: number }
  couleurs: Record<string, [string, string, string]>
  corps(p: V3, a: Pose): { d: number; m: string }
  repos(t: number): (V3[] | null)[]
  rayons: number[] | ((k: number) => number[])
  matieres?: (k: number) => string
  gestes: Partial<Record<Humeur, (t: number) => Geste>>
}

/* ---------- les trois persos ----------
   Repos : la pose de l'argile. Les gestes remplacent un ou deux membres
   (même nombre de points), et le passage de l'un à l'autre est un fondu. */
const TAKO_REPOS = [[0.3, -0.12], [0.52, -0.42], [0.7, -0.7], [0.92, -0.8], [1.06, -0.66], [1.0, -0.52], [0.9, -0.58], [0.93, -0.66]]
const TAKO: Perso = {
  tete: { c: V(0, 0.4, 0), r: V(0.8, 0.76, 0.76) },
  visage: { ex: 0.36, ey: -0.02, ew: 0.12, eh: 0.2, by: -0.22, jx: 0.6, jy: -0.17 },
  cadre: { y: 0.1, demi: 1.35 }, gros: { y: 0.36, demi: 0.8 },
  couleurs: { corps: ['#2A1C5E', '#A58BF0', '#E6DCFF'], bras: ['#24184F', '#9C82EC', '#DED2FF'] },
  corps(p) { return { d: ellipsoide(p, this.tete.c, this.tete.r), m: 'corps' } },
  repos(t) {
    const L: V3[][] = []
    for (let i = 0; i < 8; i++) {
      const th = (i * Math.PI) / 4 + Math.PI / 8, cx = Math.cos(th), cz = Math.sin(th)
      L.push(TAKO_REPOS.map(([r, y], k) => {
        const o = k > 3 ? Math.sin(t * 1.6 + i * 1.3) * 0.03 * (k - 3) : 0
        return V(r * cx, y + o, r * cz)
      }))
    }
    return L
  },
  rayons: [0.2, 0.19, 0.17, 0.15, 0.13, 0.11, 0.09, 0.07],
  // Index des bras : 0 droite, 1 avant-droite, 2 avant-gauche, 3 gauche.
  gestes: {
    ecoute: () => ({ 0: [V(0.35, -0.1, 0.15), V(0.66, -0.25, 0.25), V(0.9, -0.05, 0.25), V(0.98, 0.25, 0.2), V(0.92, 0.5, 0.18), V(0.84, 0.6, 0.2), V(0.8, 0.55, 0.24), V(0.82, 0.48, 0.26)],
      acc: [{ k: 'ondes', at: V(0.94, 0.6, 0.2), sens: 1 }] }),
    reflechit: (t) => ({ 0: [V(0.35, -0.1, 0.15), V(0.75, -0.2, 0.2), V(1.0, 0.15, 0.15), V(1.05, 0.6, 0.1), V(0.92, 1.05, 0.05), V(0.6, 1.28 + Math.sin(t * 2) * 0.03, 0.05), V(0.3, 1.25, 0.1), V(0.2, 1.1, 0.15)],
      acc: [{ k: 'question', at: V(-0.95, 0.98, 0) }] }),
    bosse: (t) => {
      const f = (ph: number): number => Math.max(0, Math.sin(t * 12 + ph)) * 0.06
      const d = [V(0.2, -0.12, 0.33), V(0.3, -0.16, 0.58), V(0.35, -0.22, 0.78), V(0.33, -0.32, 0.92), V(0.28, -0.4, 0.98), V(0.25, -0.43 + f(0), 0.96), V(0.22, -0.45 + f(0), 0.92), V(0.2, -0.45 + f(0), 0.9)]
      const g = miroir(d).map((p, k) => (k > 4 ? V(p[0], -0.45 + f(Math.PI), p[2]) : p))
      return { 1: d, 2: g, acc: [{ k: 'clavier', at: V(0, -0.55, 0.86) }] }
    },
    accord: (t) => {
      const o = Math.sin(t * 5) * 0.07
      return { 3: [V(-0.35, -0.1, 0.15), V(-0.7, -0.2, 0.25), V(-1.0, -0.15, 0.3), V(-1.22, -0.04, 0.3), V(-1.38, 0.1 + o * 0.5, 0.28), V(-1.45, 0.26 + o, 0.25), V(-1.4, 0.36 + o, 0.25), V(-1.32, 0.32 + o, 0.25)] }
    },
    note: (t) => {
      const w = Math.sin(t * 7) * 0.07
      const d = [V(0.2, -0.12, 0.33), V(0.3, -0.16, 0.58), V(0.3, -0.2, 0.76), V(0.24, -0.26, 0.88), V(0.18 + w, -0.32, 0.92), V(0.14 + w, -0.36, 0.92), V(0.11 + w, -0.38, 0.92), V(0.1 + w, -0.39, 0.92)]
      return { 1: d, acc: [{ k: 'carnet', at: V(-0.05, -0.5, 0.95) }, { k: 'crayon', de: V(0.06 + w, -0.44, 0.98), a: V(0.24 + w, -0.16, 0.94) }] }
    }
  }
}

const NORI: Perso = {
  tete: { c: V(0, 0.42, 0), r: V(0.95, 0.8, 0.95) },
  visage: { ex: 0.36, ey: -0.02, ew: 0.12, eh: 0.19, by: -0.22, jx: 0.6, jy: -0.17 },
  cadre: { y: -0.05, demi: 1.4 }, gros: { y: 0.4, demi: 0.85 },
  couleurs: { corps: ['#16285E', '#7FA6FF', '#DCE8FF'], bras: ['#132350', '#7097F2', '#CFDDFF'] },
  corps(p, a) {
    const s = 1 + Math.sin(a.t * 1.2) * 0.035
    const c = this.tete.c, r = V(this.tete.r[0] * s, this.tete.r[1] / s, this.tete.r[2] * s)
    const d = Math.max(ellipsoide(p, c, r), c[1] - 0.26 - p[1])
    // La jupe festonnée : un anneau dont l'épaisseur ondule tout autour.
    const ph = Math.atan2(p[2], p[0])
    const q = Math.hypot(p[0], p[2]) - 0.86 * s
    const jupe = Math.hypot(q, p[1] - (c[1] - 0.24)) - 0.13 * (1 + 0.3 * Math.cos(ph * 10))
    return { d: smin(d, jupe, 0.07), m: 'corps' }
  },
  repos(t) {
    const L: V3[][] = []
    for (let i = 0; i < 8; i++) {
      const th = (i * Math.PI) / 4 + Math.PI / 8, cx = Math.cos(th), cz = Math.sin(th)
      const pts: V3[] = []
      for (let k = 0; k < 7; k++) {
        const o = Math.sin(t * 1.8 - k * 0.8 + i * 1.7) * 0.035 * k
        const r = 0.5 + k * 0.02
        pts.push(V(r * cx + o * cz, 0.12 - k * 0.23, r * cz - o * cx))
      }
      L.push(pts)
    }
    return L
  },
  rayons: [0.075, 0.07, 0.066, 0.062, 0.058, 0.054, 0.05],
  gestes: {
    ecoute: () => ({ 0: [V(0.46, 0.12, 0.19), V(0.7, -0.18, 0.3), V(1.0, -0.2, 0.3), V(1.18, 0.0, 0.26), V(1.2, 0.22, 0.24), V(1.12, 0.3, 0.26), V(1.06, 0.22, 0.28)],
      acc: [{ k: 'ondes', at: V(1.02, 0.42, 0.2), sens: 1 }] }),
    // Comme l'argile : le bras remonte le long de la cloche et le bout gratte le haut, par salves.
    // (Arrêté à mi-hauteur, il finissait dans le vide et se lisait comme un bras coupé.)
    reflechit: (t) => {
      const g = Math.sin(t * 18) * clamp((Math.sin(t * 1.4) - 0.2) * 3, 0, 1)
      return { 0: [V(0.46, 0.12, 0.19), V(0.78, -0.22, 0.3), V(1.12, -0.18, 0.28), V(1.3, 0.18, 0.22), V(1.2, 0.64, 0.2), V(0.96, 0.98, 0.2), V(0.64 + g * 0.06, 1.1 - g * 0.03, 0.2)],
        acc: [{ k: 'question', at: V(-1.0, 1.0, 0) }] }
    },
    bosse: (t) => {
      const f = (ph: number): number => Math.max(0, Math.sin(t * 12 + ph)) * 0.06
      const d = [V(0.19, 0.12, 0.46), V(0.24, -0.08, 0.58), V(0.28, -0.26, 0.7), V(0.28, -0.38, 0.8), V(0.25, -0.44 + f(0), 0.84), V(0.22, -0.46 + f(0), 0.82), V(0.2, -0.47 + f(0), 0.8)]
      const g = miroir(d).map((p, k) => (k > 3 ? V(p[0], -0.46 + f(Math.PI), p[2]) : p))
      return { 1: d, 2: g, acc: [{ k: 'clavier', at: V(0, -0.57, 0.8) }] }
    },
    accord: (t) => {
      const o = Math.sin(t * 5) * 0.08
      return { 0: [V(0.46, 0.12, 0.19), V(0.76, -0.16, 0.3), V(1.08, -0.1, 0.3), V(1.28, 0.14, 0.26), V(1.36, 0.44, 0.22), V(1.34 + o * 0.5, 0.7, 0.2), V(1.28 + o, 0.84, 0.2)] }
    },
    note: (t) => {
      const w = Math.sin(t * 7) * 0.07
      const d = [V(0.19, 0.12, 0.46), V(0.24, -0.08, 0.58), V(0.26, -0.24, 0.7), V(0.2 + w, -0.32, 0.8), V(0.14 + w, -0.36, 0.84), V(0.11 + w, -0.38, 0.84), V(0.1 + w, -0.39, 0.84)]
      return { 1: d, acc: [{ k: 'carnet', at: V(-0.05, -0.5, 0.88) }, { k: 'crayon', de: V(0.06 + w, -0.44, 0.9), a: V(0.24 + w, -0.16, 0.86) }] }
    }
  }
}

const MOMO: Perso = {
  tete: { c: V(0, 0.5, 0), r: V(0.78, 0.58, 0.62) },
  visage: { ex: 0.42, ey: -0.02, ew: 0.12, eh: 0.2, by: -0.24, jx: 0.68, jy: -0.19 },
  cadre: { y: 0.0, demi: 1.4 }, gros: { y: 0.5, demi: 0.95 },
  couleurs: { corps: ['#5A1832', '#F59ABA', '#FFE2EC'], bras: ['#5A1832', '#F59ABA', '#FFE2EC'], branchie: ['#5C0A2E', '#EE5E92', '#FFB8D2'], ventre: ['#6A2A40', '#FFC6D8', '#FFF0F5'] },
  corps(p) {
    let d = ellipsoide(p, this.tete.c, this.tete.r)
    d = smin(d, ellipsoide(p, V(0, -0.3, -0.02), V(0.46, 0.55, 0.42)), 0.16)
    for (const sx of [-1, 1]) d = smin(d, bras(p, V(sx * 0.24, -0.68, 0.02), V(sx * 0.26, -1.0, 0.1), 0.16, 0.15), 0.06)
    return { d, m: p[1] < 0 && p[1] > -0.72 && p[2] > 0.2 ? 'ventre' : 'corps' }
  },
  repos(t) {
    const w = Math.sin(t * 1.4) * 0.06
    const L: (V3[] | null)[] = [
      [V(0.38, -0.02, 0.1), V(0.5, -0.18, 0.14), V(0.55, -0.36, 0.16), V(0.53, -0.48, 0.18), V(0.5, -0.53, 0.2)],
      null, null,
      [V(-0.38, -0.02, 0.1), V(-0.5, -0.18, 0.14), V(-0.55, -0.36, 0.16), V(-0.53, -0.48, 0.18), V(-0.5, -0.53, 0.2)],
      // La queue, qui balance.
      [V(0.22, -0.72, -0.28), V(0.55, -0.82, -0.36), V(0.88, -0.74, -0.34 + w), V(1.08, -0.5, -0.3 + w * 1.6), V(1.12, -0.32, -0.26 + w * 2)]
    ]
    // Trois branchies de chaque côté, en pétales qui ondulent.
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) {
      const an = [0.95, 0.25, -0.4][k] + Math.sin(t * 1.5 + k + sx) * 0.08
      const b = V(sx * 0.6, 0.78 - k * 0.2, -0.08)
      const dir = V(sx * Math.cos(an), Math.sin(an), 0)
      L.push([b, add(b, mul(dir, 0.24)), add(b, mul(dir, 0.46))])
    }
    return L
  },
  rayons: (k) => (k === 4 ? [0.2, 0.17, 0.13, 0.09, 0.05] : k > 4 ? [0.08, 0.11, 0.12] : [0.12, 0.11, 0.105, 0.1, 0.1]),
  matieres: (k) => (k === 4 ? 'corps' : k > 4 ? 'branchie' : 'bras'),
  // 0 bras droit, 3 bras gauche.
  gestes: {
    ecoute: () => ({ 0: [V(0.38, -0.02, 0.1), V(0.62, 0.04, 0.2), V(0.8, 0.2, 0.24), V(0.86, 0.36, 0.2), V(0.84, 0.46, 0.16)],
      acc: [{ k: 'ondes', at: V(0.98, 0.5, 0.2), sens: 1 }] }),
    reflechit: (t) => ({ 0: [V(0.38, -0.02, 0.1), V(0.46, -0.24, 0.3), V(0.36, -0.1, 0.5), V(0.24, 0.02, 0.55), V(0.18, 0.08 + Math.sin(t * 2) * 0.02, 0.56)],
      acc: [{ k: 'question', at: V(-0.98, 1.05, 0) }] }),
    bosse: (t) => {
      const f = (ph: number): number => Math.max(0, Math.sin(t * 12 + ph)) * 0.05
      const d = [V(0.38, -0.02, 0.1), V(0.42, -0.18, 0.34), V(0.34, -0.28, 0.56), V(0.25, -0.32 + f(0), 0.7), V(0.2, -0.33 + f(0), 0.74)]
      const g = miroir(d).map((p, k) => (k > 2 ? V(p[0], -0.33 + f(Math.PI), p[2]) : p))
      return { 0: d, 3: g, acc: [{ k: 'clavier', at: V(0, -0.44, 0.74) }] }
    },
    accord: (t) => {
      const o = Math.sin(t * 6) * 0.06
      return { 0: [V(0.38, -0.02, 0.1), V(0.62, -0.02, 0.22), V(0.82, 0.06, 0.3), V(0.92 + o * 0.5, 0.2, 0.3), V(0.96 + o, 0.3, 0.28)] }
    },
    note: (t) => {
      const w = Math.sin(t * 7) * 0.06
      return { 0: [V(0.38, -0.02, 0.1), V(0.42, -0.18, 0.34), V(0.3 + w, -0.26, 0.56), V(0.2 + w, -0.3, 0.66), V(0.16 + w, -0.32, 0.68)],
        3: [V(-0.38, -0.02, 0.1), V(-0.44, -0.2, 0.3), V(-0.36, -0.36, 0.52), V(-0.28, -0.42, 0.62), V(-0.24, -0.43, 0.64)],
        acc: [{ k: 'carnet', at: V(-0.04, -0.46, 0.68) }, { k: 'crayon', de: V(0.1 + w, -0.4, 0.7), a: V(0.28 + w, -0.14, 0.64) }] }
    }
  }
}

const PERSOS: Record<Espece, Perso> = { poulpe: TAKO, meduse: NORI, axolotl: MOMO }

/**
 * Les signes de BD par humeur, communs aux trois persos (retour du 20/12 : « on ne comprend pas
 * encore trop bien »). Un geste de quelques cases ne se lit pas en petit ; un « ! » ou des étincelles, si.
 * accord : « ! » au-dessus de la tête · fini : étincelles · bosse : traits d'impact sous les doigts.
 */
function avecMarques(P: Perso, h: Humeur, g: Geste): Geste {
  const haut = P.tete.c[1] + P.tete.r[1]
  let m: Acc[] = []
  // Près de la tête, sans la dépasser de trop : le perso du coin touche le haut et la droite du panneau.
  if (h === 'accord') m = [{ k: 'exclam', at: V(0.74, haut - 0.06, 0) }]
  else if (h === 'fini') m = [{ k: 'etoile', at: V(-0.98, haut - 0.3, 0), ph: 0 }, { k: 'etoile', at: V(0.8, haut - 0.42, 0), ph: 1 }, { k: 'etoile', at: V(0.5, haut + 0.04, 0), ph: 2 }]
  else if (h === 'bosse') {
    const c = g.acc?.find((x) => x.k === 'clavier')?.at
    if (c) m = [{ k: 'tape', at: V(c[0] + 0.26, c[1] + 0.32, c[2]), ph: 0 }, { k: 'tape', at: V(c[0] - 0.26, c[1] + 0.32, c[2]), ph: 1 }]
  }
  return m.length ? { ...g, acc: [...(g.acc ?? []), ...m] } : g
}

/* ---------- humeurs : le corps, les yeux ---------- */
const YEUX_FERMES: Partial<Record<Humeur, 1>> = { ecoute: 1, bosse: 1, accord: 1 }
function pose(h: Humeur, t: number): Pose {
  const a: Pose = { t, yaw: 0, pitch: 0, roll: 0, dy: 0, regardX: 0, regardY: 0, cligne: 1, joie: 0 }
  const c = (t % 3.4) / 3.4
  if (c > 0.955) a.cligne = Math.abs(c - 0.977) / 0.022
  switch (h) {
    case 'repos': a.yaw = Math.sin(t * 0.5) * 0.3; a.dy = Math.sin(t * 1.4) * 0.025; a.regardX = Math.sin(t * 0.5) * 0.4; break
    case 'ecoute': a.roll = -0.1; a.yaw = 0.15; a.dy = Math.sin(t * 2) * 0.015; break
    case 'reflechit': a.yaw = -0.12 + Math.sin(t * 0.7) * 0.06; a.roll = 0.06; a.regardX = -0.6; a.regardY = 0.7; break
    case 'bosse': a.pitch = 0.1; a.dy = Math.abs(Math.sin(t * 6)) * 0.02; break
    case 'accord': a.roll = 0.08; a.yaw = -0.12; a.dy = Math.abs(Math.sin(t * 3)) * 0.04; break
    case 'note': a.pitch = 0.14; a.regardY = -0.8; a.regardX = 0.2; break
    case 'fini': {
      const u = (t % 2.6) / 2.6
      a.dy = u < 0.5 ? Math.sin(u * 2 * Math.PI) * 0.32 : 0
      a.yaw = u < 0.5 ? doux(u * 2) * Math.PI * 2 : 0
      a.joie = 1; break
    }
  }
  return a
}
function melanger(a: Pose, b: Pose, g: number): Pose {
  return { ...b, yaw: mix(a.yaw, b.yaw, g), pitch: mix(a.pitch, b.pitch, g), roll: mix(a.roll, b.roll, g), dy: mix(a.dy, b.dy, g), regardX: mix(a.regardX, b.regardX, g), regardY: mix(a.regardY, b.regardY, g) }
}

/* ---------- rotation ---------- */
function versModele(p: V3, a: Pose): V3 {
  let x = p[0], y = p[1] - a.dy, z = p[2], c: number, s: number
  c = Math.cos(-a.roll); s = Math.sin(-a.roll); [x, y] = [x * c - y * s, x * s + y * c]
  c = Math.cos(-a.pitch); s = Math.sin(-a.pitch); [y, z] = [y * c - z * s, y * s + z * c]
  c = Math.cos(-a.yaw); s = Math.sin(-a.yaw); [x, z] = [x * c + z * s, -x * s + z * c]
  return [x, y, z]
}
function versMonde(n: V3, a: Pose, avecDy = false): V3 {
  let [x, y, z] = n, c: number, s: number
  c = Math.cos(a.yaw); s = Math.sin(a.yaw); [x, z] = [x * c + z * s, -x * s + z * c]
  c = Math.cos(a.pitch); s = Math.sin(a.pitch); [y, z] = [y * c - z * s, y * s + z * c]
  c = Math.cos(a.roll); s = Math.sin(a.roll); [x, y] = [x * c - y * s, x * s + y * c]
  return [x, avecDy ? y + a.dy : y, z]
}

interface Plat extends Acc { s: number }
interface Scene {
  a: Pose; membres: Membre[]; acc: Solide[]; plats: Plat[]; poufs: { at: V3; u: number }[]; g: number
  M?: V3[]; dir?: V3; bc?: V3; br?: number
}
interface Echantillon { m: string; zone: string | null; lum: number; z: number; bord?: boolean }

function sdf(P: Perso, S: Scene, p: V3): { d: number; m: string } {
  const r = P.corps(p, S.a)
  let d = r.d, m = r.m
  const x = p[0], y = p[1], z = p[2]
  for (const L of S.membres) {
    const cx = x - L.c[0], cy = y - L.c[1], cz = z - L.c[2]
    if (Math.sqrt(cx * cx + cy * cy + cz * cz) - L.r > d + L.k) continue
    const dl = chaineS(x, y, z, L.seg)
    if (dl < d) m = L.m
    d = smin(d, dl, L.k)
  }
  for (const A of S.acc) {
    const cx = x - A.c[0], cy = y - A.c[1], cz = z - A.c[2]
    if (Math.sqrt(cx * cx + cy * cy + cz * cz) - A.r > d) continue
    const da = A.sdf(p)
    if (da < d) { d = da; m = A.m }
  }
  return { d, m }
}

/* ---------- le visage, peint sur la tête ---------- */
function visage(P: Perso, q: V3, a: Pose): string | null {
  const t = P.tete, f = P.visage
  const u = norm(sub(q, t.c))
  if (u[2] < 0.3) return null
  const fx = Math.atan2(u[0], u[2]) * 1.15, fy = Math.asin(clamp(u[1], -1, 1)) * 1.15
  const ox = a.regardX * 0.04, oy = a.regardY * 0.035
  for (const sx of [-1, 1]) {
    const ex = sx * f.ex + ox, ey = f.ey + oy, dx = fx - ex
    if (a.fermes) {
      // Yeux fermés de contentement : un arc ∩.
      if (Math.abs(dx) < f.ew * 1.1 && Math.abs(fy - (ey + 0.04 - dx * dx * 5)) < 0.035) return 'paupiere'
    } else {
      const ry = f.eh * Math.max(a.cligne, 0.15)
      if ((dx / f.ew) ** 2 + ((fy - ey) / ry) ** 2 < 1) {
        if (a.cligne > 0.5 && (dx - f.ew * 0.35) ** 2 + (fy - ey - f.eh * 0.4) ** 2 < (f.ew * 0.45) ** 2) return 'reflet'
        return 'oeil'
      }
    }
    if (((fx - sx * f.jx) / 0.11) ** 2 + ((fy - f.jy) / 0.06) ** 2 < 1) return 'joue'
  }
  // Le petit sourire.
  const w = a.joie ? 0.14 : 0.1
  if (Math.abs(fx) < w && Math.abs(fy - (f.by + fx * fx * (a.joie ? 7 : 5))) < 0.032 + (a.joie ? 0.015 : 0)) return 'bouche'
  return null
}

/* ---------- glyphes à la taille d'une case ---------- */
/** La police des glyphes (Cascadia Mono, OFL), déclarée dans styles.css. */
export const POLICE_ASCII = '"Encre Mono"'
const RAMPE = ['░', '▒', '▓', '█']
const QUARTS = ['▘', '▝', '▖', '▗']
const atlas = new Map<string, HTMLCanvasElement>()
let caseGlyphe: { x0: number; y0: number; w: number; h: number } | null = null
function glyphe(g: string, couleur: string, w: number, h: number): HTMLCanvasElement {
  const cle = g + couleur + w + 'x' + h
  let c = atlas.get(cle)
  if (c) return c
  // La case = la boîte du bloc plein, mesurée une fois : chaque glyphe est étiré dedans, sans jour entre deux cases.
  if (!caseGlyphe) {
    const m = document.createElement('canvas'); m.width = 120; m.height = 200
    const x = m.getContext('2d')!; x.font = `160px ${POLICE_ASCII}`; x.fillStyle = '#fff'; x.fillText('█', 10, 160)
    const d = x.getImageData(0, 0, 120, 200).data
    let x0 = 120, y0 = 200, x1 = 0, y1 = 0
    for (let j = 0; j < 200; j++) for (let i = 0; i < 120; i++) if (d[(j * 120 + i) * 4 + 3] > 128) { x0 = Math.min(x0, i); y0 = Math.min(y0, j); x1 = Math.max(x1, i); y1 = Math.max(y1, j) }
    caseGlyphe = x1 > x0 ? { x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } : { x0: 10, y0: 30, w: 90, h: 160 }
  }
  const k = caseGlyphe
  const src = document.createElement('canvas'); src.width = k.w; src.height = k.h
  const sx = src.getContext('2d')!; sx.font = `160px ${POLICE_ASCII}`; sx.fillStyle = couleur; sx.fillText(g, 10 - k.x0, 160 - k.y0)
  c = document.createElement('canvas'); c.width = w; c.height = h
  c.getContext('2d')!.drawImage(src, 0, 0, w, h)
  // Une case peut changer de taille (fenêtre redimensionnée) : on ne garde pas l'atlas sans fin.
  if (atlas.size > 4000) atlas.clear()
  atlas.set(cle, c)
  return c
}

/* ---------- couleurs ---------- */
const hex = (h: string): number[] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const enHex = (c: number[]): string => '#' + c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')
function rampe(trio: [string, string, string], i: number): string {
  const q = Math.round(clamp(i, 0, 1) * 7) / 7
  const [o, b, c] = trio.map(hex)
  return enHex(q < 0.72 ? o.map((v, k) => mix(v, b[k], q / 0.72)) : b.map((v, k) => mix(v, c[k], (q - 0.72) / 0.28)))
}
const ACCESSOIRES: Record<string, [string, string, string]> = {
  clavier: ['#1F5546', '#A9EBD2', '#EFFFF8'], touche: ['#7A8884', '#FFFFFF', '#FFFFFF'],
  carnet: ['#6B5A45', '#F3E6D0', '#FFFDF6'], crayon: ['#6B4A10', '#F2C14E', '#FFE7A6']
}

/* ---------- petites images posées par-dessus (en demi-cases) ---------- */
const QUESTION = ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..']
const EXCLAM = ['##', '##', '##', '##', '##', '..', '##']
const ETOILE_G = ['..#..', '..#..', '##.##', '..#..', '..#..']
const ETOILE_P = ['.#.', '#.#', '.#.']
// « \ | / » : trois traits qui partent du doigt qui frappe.
const TAPE = ['#..#..#', '.#.#.#.']
/** Couleurs d'humeur des signes (celles de l'anneau), plus sombres sur papier pour rester lisibles. */
const SIGNES = { accord: ['#FFC933', '#B77F00'], fini: ['#3DDC84', '#138A4A'], bosse: ['#FF9A3C', '#C9600A'] }

const LUMIERE = norm(V(-0.42, 0.55, 0.75))
const TETRA: V3[] = [[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]]

/** Un perso qui vit : son humeur, la précédente, et l'instant du changement (le fondu des gestes). */
export class RenduAscii {
  private P: Perso
  private humeurA: Humeur
  private avant: Humeur
  private tChange = -100
  private tDernier = 0
  private reduit = matchMedia('(prefers-reduced-motion: reduce)').matches
  constructor(espece: Espece, humeur: Humeur = 'repos') {
    this.P = PERSOS[espece] ?? TAKO
    this.humeurA = humeur; this.avant = humeur
  }
  humeur(h: Humeur): void {
    if (h === this.humeurA) return
    this.avant = this.humeurA; this.humeurA = h
    // Mouvement réduit : le geste change d'un coup, sans fondu ni pouf.
    this.tChange = this.reduit ? -100 : this.tDernier
  }

  private scene(t: number): Scene {
    const P = this.P, H = this.humeurA, A = this.avant
    const g = doux((t - this.tChange) / 0.6)
    const a = melanger(pose(A, t), pose(H, t), g)
    a.pitch += 0.22 // vus un peu d'en haut, comme les rendus en argile
    a.fermes = (g > 0.5 ? YEUX_FERMES[H] : YEUX_FERMES[A]) ? 1 : 0
    const gA: Geste = avecMarques(P, A, P.gestes[A]?.(t) ?? {})
    const gN: Geste = avecMarques(P, H, P.gestes[H]?.(t) ?? {})
    const membres: Membre[] = []
    P.repos(t).forEach((pts, i) => {
      if (!pts) return
      const de = gA[i] || pts, vers = gN[i] || pts
      const p2 = de === vers ? de : de.map((p, k) => mixV(p, vers[k], g))
      const rs = typeof P.rayons === 'function' ? P.rayons(i) : P.rayons
      const m = P.matieres ? P.matieres(i) : 'bras'
      membres.push(membre(p2, rs, m, m === 'branchie' ? 0.05 : 0.1))
    })
    // Accessoires : ceux qui partent rétrécissent, ceux qui arrivent grandissent, chacun dans un pouf.
    const acc: Solide[] = [], plats: Plat[] = [], poufs: Scene['poufs'] = []
    const T = this.tChange
    const sortie = 1 - doux((t - T) / 0.22), entree = doux((t - T - 0.14) / 0.3)
    const listes: [Acc[] | undefined, number, number][] = [[gA.acc, sortie, T], [gN.acc, entree, T + 0.1]]
    for (const [liste, s, debut] of listes) {
      if (!liste || (A === H && liste === gA.acc)) continue
      for (const x of liste) {
        const at = (x.at ?? x.de)!
        // Les traits d'impact vont et viennent avec les doigts : pas de pouf pour eux.
        if (t - debut < 0.5 && t - debut > 0 && x.k !== 'tape') poufs.push({ at, u: (t - debut) / 0.5 })
        if (s < 0.04) continue
        if (x.k === 'clavier') acc.push(clavier(at, s))
        else if (x.k === 'carnet') acc.push(carnet(at, s))
        else if (x.k === 'crayon') acc.push(crayon(x.de!, x.a!, s))
        else plats.push({ ...x, s })
      }
    }
    return { a, membres, acc, plats, poufs, g }
  }

  // La rotation du modèle, calculée une fois par image (et non à chaque pas du rayon).
  private preparer(S: Scene): void {
    const a = S.a
    S.M = [versModele([1, a.dy, 0], a), versModele([0, 1 + a.dy, 0], a), versModele([0, a.dy, 1], a)]
    S.dir = this.tourner(S, [0, 0, -1])
    // Sphère qui englobe tout le perso : un rayon qui la manque ne coûte rien.
    const c = this.P.tete.c
    let r = Math.max(...this.P.tete.r) + 0.25
    for (const L of S.membres) r = Math.max(r, len(sub(L.c, c)) + L.r)
    for (const A of S.acc) r = Math.max(r, len(sub(A.c, c)) + A.r)
    S.bc = c; S.br = r
  }
  private tourner(S: Scene, v: V3): V3 {
    const M = S.M!
    return [M[0][0] * v[0] + M[1][0] * v[1] + M[2][0] * v[2], M[0][1] * v[0] + M[1][1] * v[1] + M[2][1] * v[2], M[0][2] * v[0] + M[1][2] * v[1] + M[2][2] * v[2]]
  }
  private echantillon(S: Scene, x: number, y: number): Echantillon | null {
    const P = this.P, a = S.a
    const o = this.tourner(S, [x, y - a.dy, 1.9]), d = S.dir!
    // Entrée et sortie de la sphère englobante.
    const oc = sub(o, S.bc!), b = dot(oc, d), c = dot(oc, oc) - S.br! * S.br!, h = b * b - c
    if (h < 0) return null
    const sq = Math.sqrt(h)
    let s = Math.max(0, -b - sq)
    const fin = -b + sq
    for (let k = 0; k < 64 && s < fin; k++) {
      const q: V3 = [o[0] + d[0] * s, o[1] + d[1] * s, o[2] + d[2] * s]
      const r = sdf(P, S, q)
      if (r.d < 0.005) {
        let n: V3 = [0, 0, 0]
        for (const e of TETRA) n = add(n, mul(e, sdf(P, S, [q[0] + e[0] * 0.008, q[1] + e[1] * 0.008, q[2] + e[2] * 0.008]).d))
        n = versMonde(norm(n), a)
        const dif = Math.max(0, dot(n, LUMIERE))
        let lum = clamp(0.3 + 0.5 * dif + 0.22 * Math.max(0, n[2]) - 0.08 * (1 - Math.abs(n[2])), 0, 1)
        let m = r.m, zone = m === 'corps' ? visage(P, q, a) : null
        // Touches du clavier, lignes du carnet : lues sur la face du dessus.
        if (m === 'clavier' && n[1] > 0.5 && (q[0] + 5) % 0.11 < 0.075 && (q[2] + 5) % 0.1 < 0.065) m = 'touche'
        if (m === 'carnet' && n[1] > 0.5 && (q[2] + 5) % 0.075 < 0.028 && q[0] < 0.05) zone = 'ligne'
        if (ACCESSOIRES[m]) lum = Math.max(lum, 0.55)
        return { m, zone, lum, z: 1.9 - s }
      }
      s += Math.max(r.d, 0.005)
    }
    return null
  }
  private couleur(s: Echantillon, lum: number, clair: boolean): string | null {
    switch (s.zone) {
      // Œil en sombre = un trou (le fond passe) ; sur papier, il est peint.
      case 'oeil': case 'paupiere': case 'bouche': case 'ligne':
        return clair ? '#1E1236' : s.zone === 'oeil' ? null : '#2A0F40'
      case 'reflet': return '#FFFFFF'
      case 'joue': return clair ? '#F06A9C' : '#FF8DB8'
    }
    const trio = ACCESSOIRES[s.m] || this.P.couleurs[s.m] || this.P.couleurs.corps
    return rampe(trio, clair ? 0.12 + lum * 0.66 : lum)
  }

  /**
   * Dessine le perso dans un carré de `taille` px (pixels réels du canvas), coin haut gauche (x0, y0).
   * `cols` cases de large ; une case fait deux fois sa largeur de haut.
   * vue : entier, bulle (gros plan au repos, recule pendant une action), gros (tête), portrait (sans « ? » ni ondes).
   */
  dessiner(ctx: CanvasRenderingContext2D, x0: number, y0: number, taille: number, cols: number, t: number, vue: Vue, theme: Theme): void {
    this.tDernier = t
    const P = this.P, S = this.scene(t), clair = theme === 'clair'
    let cadre = vue === 'entier' ? P.cadre : P.gros
    if (vue === 'bulle') {
      const act = (h: Humeur): number => (h === 'repos' || h === 'fini' ? 0 : 1)
      const r = mix(act(this.avant), act(this.humeurA), S.g)
      cadre = { y: mix(P.gros.y, P.cadre.y + 0.15, r * 0.8), demi: mix(P.gros.demi, P.cadre.demi * 0.95, r * 0.8) }
    }
    const cw = Math.max(1, Math.floor(taille / cols)), ch = cw * 2
    const C = cols, R = Math.max(1, Math.floor(taille / ch)), pas = (cadre.demi * 2) / C
    const ox = Math.round(x0 + (taille - cw * C) / 2), oy = Math.round(y0 + (taille - ch * R) / 2)
    this.preparer(S)
    // Deux échantillons par case (haut, bas) : les bords et le visage gagnent en finesse.
    const E: (Echantillon | null)[] = new Array(C * R * 2)
    for (let j = 0; j < R * 2; j++) for (let i = 0; i < C; i++) {
      E[j * C + i] = this.echantillon(S, (i + 0.5 - C / 2) * pas, cadre.y - (j + 0.5 - R) * pas)
    }
    // Trait d'ombre : là où une partie passe devant une autre.
    for (let j = 0; j < R * 2; j++) for (let i = 0; i < C; i++) {
      const s = E[j * C + i]; if (!s || s.zone) continue
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = i + di >= 0 && i + di < C && j + dj >= 0 && j + dj < R * 2 ? E[(j + dj) * C + i + di] : null
        if (n && n.z > s.z + 0.22) { s.lum *= 0.45; s.bord = true; break }
      }
    }
    const poser = (g: string, col: string, i: number, j: number): void => ctx.drawImage(glyphe(g, col, cw, ch), ox + i * cw, oy + j * ch)
    const cl = (s: Echantillon): string => s.m + (s.zone || '') + (s.bord ? 'b' : '')
    const cle = (s: Echantillon | null): string => (s ? s.m + (s.zone || '') : '_')
    // Petite grille (bulle, coin du petit panneau) : sur une case de bord, quatre échantillons et des
    // quarts de bloc ▘▝▖▗. Un bras fin ou un œil gagnent le double de finesse en largeur, et l'intérieur
    // garde sa trame ░▒▓█. Une grande grille est assez fine : on n'y paie pas ces échantillons.
    const fine = C <= 46
    for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
      let h = E[2 * j * C + i], b = E[(2 * j + 1) * C + i]
      if (fine) {
        const hl = i > 0 ? E[2 * j * C + i - 1] : null, hr = i < C - 1 ? E[2 * j * C + i + 1] : null
        const bl = i > 0 ? E[(2 * j + 1) * C + i - 1] : null, br = i < C - 1 ? E[(2 * j + 1) * C + i + 1] : null
        const kh = cle(h), kb = cle(b)
        if ((h || b || hl || hr || bl || br) && (kh !== kb || kh !== cle(hl) || kh !== cle(hr) || kb !== cle(bl) || kb !== cle(br))) {
          const xs = [(i + 0.25 - C / 2) * pas, (i + 0.75 - C / 2) * pas]
          const ys = [cadre.y - (2 * j + 0.5 - R) * pas, cadre.y - (2 * j + 1.5 - R) * pas]
          const q = [0, 1, 2, 3].map((n) => {
            const s = this.echantillon(S, xs[n & 1], ys[n >> 1]), p = n < 2 ? h : b
            // Même matière que l'échantillon central : on garde sa lumière et son trait d'ombre.
            return s && p && cle(s) === cle(p) ? p : s
          })
          if (cle(q[0]) !== cle(q[1]) || cle(q[2]) !== cle(q[3])) {
            for (let n = 0; n < 4; n++) {
              const s = q[n]; if (!s) continue
              const c = this.couleur(s, s.lum, clair)
              if (c) poser(QUARTS[n], c, i, j)
            }
            continue
          }
          h = q[0]; b = q[2]
        }
      }
      if (!h && !b) continue
      if (h && b && cl(h) === cl(b) && !h.zone) {
        // Même matière en haut et en bas : un caractère de la rampe, choisi par la lumière.
        const lum = (h.lum + b.lum) / 2
        // Sur papier, un caractère clairsemé éclaircit : la règle s'inverse (plein dans l'ombre).
        const g = clair ? (lum > 0.78 ? '▒' : lum > 0.6 ? '▓' : '█') : RAMPE[Math.min(3, Math.floor(lum * 4.2))]
        poser(g, this.couleur(h, lum, clair)!, i, j)
      } else {
        // Deux moitiés différentes : ▀ et ▄, chacune de sa couleur.
        if (h) { const c = this.couleur(h, h.lum, clair); if (c) poser('▀', c, i, j) }
        if (b) { const c = this.couleur(b, b.lum, clair); if (c) poser('▄', c, i, j) }
      }
    }
    if (vue === 'portrait') return
    // Accessoires plats : « ? » et ondes, en demi-cases.
    const px = new Map<number, string>()
    const mettre = (hx: number, hy: number, col: string): void => { if (hx >= 0 && hx < C && hy >= 0 && hy < R * 2) px.set(hy * C + hx, col) }
    const versCase = (p: V3): [number, number] => { const w = versMonde(p, S.a, true); return [w[0] / pas + C / 2, (cadre.y - w[1]) / pas + R] }
    const ech = Math.max(1, Math.round(C / 26))
    // Un signe posé sur le corps s'y perdait : il a un liseré de la couleur du fond, comme un contour de BD.
    const fond = vue === 'bulle' || !clair ? '#0B0B0E' : '#EDEEF0'
    const motif = (m: string[], cx: number, cy: number, e: number, col: string): void => {
      const pts: [number, number][] = []
      m.forEach((l, y) => [...l].forEach((c, x) => {
        if (c !== '#') return
        for (let u = 0; u < e; u++) for (let v = 0; v < e; v++) pts.push([Math.round(cx + (x - (l.length - 1) / 2) * e + u), Math.round(cy + (y - (m.length - 1) / 2) * e + v)])
      }))
      const dans = new Set(pts.map(([x, y]) => y * C + x))
      for (const [x, y] of pts) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const k = (y + dy) * C + x + dx
        if (!dans.has(k) && !px.has(k)) mettre(x + dx, y + dy, fond)
      }
      for (const [x, y] of pts) mettre(x, y, col)
    }
    for (const A of S.plats) {
      // « ! » et étincelles restent droits pendant la pirouette de « fini » : on ne les tourne pas avec le corps.
      const droit = A.k === 'exclam' || A.k === 'etoile'
      let [cx, cy] = droit ? [A.at![0] / pas + C / 2, (cadre.y - A.at![1]) / pas + R] : versCase(A.at!)
      // Dans la bulle, le rond coupe les coins : le « ? » et les ondes sont ramenés dans le disque.
      if (vue === 'bulle') {
        // Une demi-case est aussi haute qu'une case est large : les distances se comparent telles quelles.
        const dx = cx - C / 2, dy = cy - R, l = Math.hypot(dx, dy), max = C * 0.3
        if (l > max) { cx = C / 2 + (dx * max) / l; cy = R + (dy * max) / l }
      }
      if (A.k === 'question') {
        const col = clair ? '#E2468F' : '#FF8DB8'
        const e = Math.max(1, Math.round(ech * A.s)), flot = Math.sin(t * 2.4) * ech
        motif(QUESTION, cx, cy + flot, e, col)
      } else if (A.k === 'exclam') {
        const e = Math.max(1, Math.round(ech * A.s)), saut = -Math.abs(Math.sin(t * 4)) * ech * 1.5
        motif(EXCLAM, cx, cy + saut, e, SIGNES.accord[clair ? 1 : 0])
      } else if (A.k === 'etoile') {
        // Chaque étincelle scintille à son tour : grande, petite, éteinte.
        const u = (t * 1.5 + (A.ph ?? 0) / 3) % 1
        if (u < 0.85) motif(u < 0.45 ? ETOILE_G : ETOILE_P, cx, cy, Math.max(1, Math.round(ech * A.s)), SIGNES.fini[clair ? 1 : 0])
      } else if (A.k === 'tape') {
        // Le doigt est posé quand le sinus du geste est au plus bas (voir bosse) : c'est l'impact.
        if (Math.sin(t * 12 + (A.ph ?? 0) * Math.PI) < -0.45) motif(TAPE, cx, cy, Math.max(1, Math.round(ech * A.s * 0.8)), SIGNES.bosse[clair ? 1 : 0])
      } else if (A.k === 'ondes') {
        const col = clair ? '#2F86F0' : '#6DB3FF'
        const ph = (t * 1.2) % 1
        // Sur une petite grille, trois arcs serrés se fondaient en une tache : deux arcs, deux cases d'écart au moins.
        const ecart = Math.max(2, 1.9 * ech * 0.65), nb = C < 40 ? 2 : 3
        for (let k = 0; k < nb; k++) {
          const rr = (1.4 * ech * 0.65 + (k + ph) * ecart) * A.s
          for (let an = -0.7; an <= 0.7; an += 0.05) mettre(Math.round(cx + Math.cos(an) * rr * (A.sens ?? 1)), Math.round(cy - Math.sin(an) * rr), col)
        }
      }
    }
    for (const [k, col] of px) {
      const hy = Math.floor(k / C), i = k % C, j = hy >> 1
      if (px.get((hy ^ 1) * C + i) === col) { if (!(hy & 1)) poser('█', col, i, j) } else poser(hy & 1 ? '▄' : '▀', col, i, j)
    }
    // Le pouf : un petit nuage de ░ ▒ ▓ qui s'ouvre puis s'efface.
    for (const f of S.poufs) {
      const [cx, cy] = versCase(f.at)
      const rad = (1.5 + f.u * 5) * ech, col = clair ? '#9EA5AC' : '#E8E4F6'
      ctx.globalAlpha = 1 - f.u
      for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
        const d = Math.hypot(i + 0.5 - cx, 2 * j + 1 - cy)
        if (d > rad || d < rad - 2.5 * ech) continue
        const hsh = Math.abs(Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1
        if (hsh < 0.35) continue
        poser(RAMPE[Math.floor(hsh * 3)], col, i, j)
      }
      ctx.globalAlpha = 1
    }
  }
}

/* ---------- portraits (fil, choix du compte) ---------- */
const portraits = new Map<Espece, string>()
/** Rond noir et visage au repos, comme les portraits en argile ; dessiné une fois par perso. */
export function portraitAscii(e: Espece): string {
  let u = portraits.get(e)
  if (u) return u
  const T = 160, cv = Object.assign(document.createElement('canvas'), { width: T, height: T })
  const c = cv.getContext('2d')!
  c.beginPath(); c.arc(T / 2, T / 2, T / 2, 0, Math.PI * 2); c.fillStyle = '#0B0C0E'; c.fill(); c.clip()
  new RenduAscii(e).dessiner(c, 0, 0, T, 20, 0.4, 'portrait', 'sombre')
  u = cv.toDataURL('image/png')
  portraits.set(e, u)
  return u
}

/** La police chargée avant le premier dessin, sinon les glyphes seraient mesurés dans une police de secours. */
export const asciiPret: Promise<void> = document.fonts.load(`20px ${POLICE_ASCII}`).then(() => undefined, () => undefined)

/* ---------- les poses de l'app ---------- */
type PoseApp = 'coin' | 'cote' | 'guetteur' | 'bulle' | 'debord'
const themeCourant = (): Theme => (matchMedia('(prefers-color-scheme: light)').matches ? 'clair' : 'sombre')

/**
 * Même contrat que les vidéos d'argile (`creerPoulpe2D`) :
 * debord / bulle : disque noir jusqu'à l'anneau, gros plan qui recule pendant une action ;
 * guetteur : la tête au-dessus du champ, le bas coupé par le bord ;
 * coin / cote : le perso entier qui monte du coin bas droit puis flotte.
 */
export function creerAscii(cv: HTMLCanvasElement, pose: PoseApp, depart: Humeur, espece: Espece): { humeur(h: Humeur): void; detruire(): void } {
  const rendu = new RenduAscii(espece, depart)
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches
  let c = cv.getContext('2d')!, w = 0, h = 0, d = 1
  const taille = (): void => {
    d = devicePixelRatio || 1
    const r = cv.getBoundingClientRect()
    w = r.width; h = r.height; cv.width = Math.round(w * d); cv.height = Math.round(h * d)
    c = cv.getContext('2d')!
  }
  const obs = new ResizeObserver(taille); obs.observe(cv); taille()
  // Un perso hors de l'écran (fil qui défile, page repliée) ne coûte rien : chaque image se calcule case par case.
  let visible = true
  const vu = new IntersectionObserver((e) => { visible = e[e.length - 1].isIntersecting })
  vu.observe(cv)

  let raf = 0, dernier = 0
  const debut = performance.now()
  const ressort = (u: number): number => (u >= 1 ? 1 : 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2))
  const image = (now: number): void => {
    raf = requestAnimationFrame(image)
    if (!w || !h || !visible || document.hidden) return
    // 24 images par seconde suffisent à un dessin en caractères (et ménagent le processeur).
    if (now - dernier < 1000 / 24) return
    dernier = now
    const t = reduit ? 1 : now / 1000
    const W = cv.width, H = cv.height
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, W, H)
    if (pose === 'debord' || pose === 'bulle') {
      // La bulle : le rond de 96 dans la fenêtre de 132, l'anneau commence à 51,5 px du centre.
      const R = pose === 'debord' ? (W * 51.5) / 132 : W / 2
      c.save(); c.beginPath(); c.arc(W / 2, H / 2, R, 0, Math.PI * 2); c.clip()
      c.fillStyle = '#0B0C0E'; c.fill()
      const L = Math.round(R * 2)
      rendu.dessiner(c, W / 2 - L / 2, H / 2 - L / 2, L, pose === 'debord' ? 30 : 28, t, 'bulle', 'sombre')
      c.restore()
      return
    }
    const theme = themeCourant()
    if (pose === 'guetteur') {
      // La tête prend la hauteur du canvas et sa base passe sous le bord.
      const P = PERSOS[espece] ?? TAKO
      const k = (H + 6 * d) / (P.tete.r[1] * 2 + 0.1), demi = P.gros.demi * 1.35
      const L = demi * 2 * k, cy = (P.tete.c[1] + P.tete.r[1] + 0.05 - P.gros.y) * k + Math.sin(t * 1.2) * 3 * d
      rendu.dessiner(c, W / 2 - L / 2, cy - L / 2, L, Math.max(28, Math.round(L / (6 * d))), t, 'gros', theme)
      return
    }
    // Coin (et côté) : scène pensée dans un carré de 640, comme l'argile.
    const s = (pose === 'cote' ? Math.min(w, h) / 640 : w > 700 ? 0.9 : 0.42) * d
    const monte = reduit ? 1 : Math.max(0, ressort(Math.min(1, (now - debut) / 900)))
    const flotte = Math.sin(t * 1.2) * 5
    const L = 440 * s
    const cols = clamp(Math.round(L / (6 * d)), 38, 60)
    rendu.dessiner(c, W - 640 * s + (465 - 220) * s, H - 640 * s + (80 + flotte + (1 - monte) * 420) * s, L, cols, t, 'entier', theme)
  }
  raf = requestAnimationFrame(image)
  return {
    humeur: (x) => rendu.humeur(x),
    detruire: () => { cancelAnimationFrame(raf); obs.disconnect(); vu.disconnect() }
  }
}
