/**
 * La bascule Argile ⇄ ASCII, reprise de design/ascii/transition (maquette du 20/12).
 * La maquette rend deux couches de l'interface ; ici il n'y en a qu'une : l'image de la
 * fenêtre dans l'ancien style est posée par-dessus, le style change dessous, et une vague
 * partie du clic ouvre un cercle dans l'image.
 *  - vers l'ASCII : un front de caractères qui se brouillent puis se posent, les textes se décodent ;
 *  - vers l'argile : les caractères s'épaississent en blocs, puis fondent en points.
 */
import type { Style } from '@shared/types'

const CW = 8, CH = 16 // une case de caractère à 13 px
const BANDE = 150 // épaisseur du front, en px
const DUREE = 1150
const BROUILLE = '▓▒░#%&@*+=<>/\\|{}[]01$?!'
const A_DECODER = 'h1, h2, h3, h4, .titre, .aide, .carte-choix strong, .carte-choix small, .onglets button, .ph, .sugg button'

const hasard = (i: number, k = 0): number => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x) }
const ease = (p: number): number => (1 - Math.cos(Math.PI * p)) / 2
const image = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()))

function couleurs(): { fond: string; soft: string; lav: string; arc: string } {
  const cs = getComputedStyle(document.documentElement)
  const v = (n: string): string => cs.getPropertyValue(n).trim()
  return { fond: v('--fond') || v('--canvas'), soft: v('--soft'), lav: v('--lav-fort'), arc: v('--arc') || v('--lav-fort') }
}

let enCours = false

/** Change le style par `appliquer`, avec la vague partie de (ox, oy) quand c'est possible. */
export async function basculerStyle(vers: Style, ox: number, oy: number, appliquer: () => void): Promise<void> {
  const racine = document.documentElement
  if (enCours || racine.dataset.style === vers) return appliquer()
  if (window.api.web || matchMedia('(prefers-reduced-motion: reduce)').matches) return appliquer()
  enCours = true
  const W = innerWidth, H = innerHeight
  let photo: HTMLImageElement | null = null, fx: HTMLCanvasElement | null = null
  try {
    const V = couleurs()
    photo = new Image()
    photo.src = await window.api.capturerFenetre()
    await photo.decode()
    photo.className = 'bascule-photo'
    fx = document.createElement('canvas')
    fx.className = 'bascule-fx'
    const d = devicePixelRatio || 1
    fx.width = W * d; fx.height = H * d
    document.body.append(photo, fx)

    appliquer()
    // Le panneau pose data-style au rendu suivant l'état ; puis on laisse les persos se peindre.
    for (let i = 0; i < 90 && racine.dataset.style !== vers; i++) await image()
    await document.fonts.ready
    await image(); await image()

    const C = couleurs()
    const c = fx.getContext('2d')!
    c.setTransform(d, 0, 0, d, 0, 0)
    c.font = '13px "Encre Mono", monospace'; c.textBaseline = 'middle'; c.textAlign = 'center'
    const cols = Math.ceil(W / CW), rows = Math.ceil(H / CH)
    const fin = Math.max(...[[0, 0], [W, 0], [0, H], [W, H]].map(([x, y]) => Math.hypot(x - ox, y - oy))) + BANDE + 20
    const cases: { x: number; y: number; reel: number; d: number; k: number }[] = []
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const k = j * cols + i, reel = Math.hypot(i * CW + CW / 2 - ox, j * CH + CH / 2 - oy)
      cases.push({ x: i * CW, y: j * CH, reel, d: reel + (hasard(k) - 0.5) * 30, k })
    }
    // Vers l'ASCII, les textes visibles se décodent quand la vague les touche.
    const textes = vers === 'ascii'
      ? [...document.querySelectorAll<HTMLElement>(A_DECODER)].flatMap((el) => {
          const b = el.getBoundingClientRect()
          if (!b.width || b.bottom < 0 || b.top > H) return []
          el.style.visibility = 'hidden'
          return [{ el, d: Math.hypot(b.left + Math.min(b.width, 60) / 2 - ox, b.top + b.height / 2 - oy), parti: false }]
        })
      : []

    const t0 = performance.now()
    await new Promise<void>((fini) => {
      const pas = (now: number): void => {
        const p = Math.min(1, (now - t0) / DUREE)
        const R = ease(p) * fin
        const clip = Math.max(0, R - BANDE * 0.5)
        // L'ancienne image garde tout sauf le cercle déjà traversé.
        const masque = `radial-gradient(circle at ${ox}px ${oy}px, transparent ${clip}px, #000 ${clip + 0.5}px)`
        photo!.style.maskImage = masque
        c.clearRect(0, 0, W, H)
        const tic = Math.floor((now - t0) / 55)
        for (const q of cases) {
          const u = (R - q.d) / BANDE
          if (u <= 0 || u >= 1) continue
          // Une case à cheval sur le bord du cercle cache la coupure nette.
          const aCheval = q.reel + 12 > clip
          const cx = q.x + CW / 2, cy = q.y + CH / 2
          if (vers === 'ascii') {
            if (u < 0.1 && !aCheval) continue
            if (u < 0.1) { c.fillStyle = C.lav; c.globalAlpha = 0.9; c.fillText(hasard(q.k, 9) < 0.5 ? '·' : ':', cx, cy); continue }
            if (u < 0.55 || aCheval) {
              c.globalAlpha = 1; c.fillStyle = C.fond; c.fillRect(q.x, q.y, CW, CH)
              c.fillStyle = u < 0.3 ? C.lav : hasard(q.k, 3) < 0.3 ? C.lav : C.soft
              c.fillText(BROUILLE[Math.floor(hasard(q.k, tic) * BROUILLE.length)], cx, cy)
            } else {
              const v = (u - 0.55) / 0.45
              c.globalAlpha = (1 - v) * 0.85; c.fillStyle = C.lav
              c.fillText(v < 0.33 ? '▒' : v < 0.66 ? '░' : '.', cx, cy)
            }
          } else if (u < 0.45 || aCheval) {
            const v = Math.min(1, u / 0.45)
            c.globalAlpha = 1; c.fillStyle = V.fond; c.fillRect(q.x, q.y, CW, CH)
            // Un bloc plein sur quatre seulement : une nappe pleine faisait « inondation ».
            c.fillStyle = hasard(q.k, 6) < 0.5 ? C.lav : C.arc
            if (v > 0.7 && hasard(q.k, 5) < 0.25) c.fillRect(q.x + 0.5, q.y + 1, CW - 1, CH - 2)
            else c.fillText(v < 0.3 ? '░' : v < 0.6 ? '▒' : '▓', cx, cy)
          } else {
            if (hasard(q.k, 7) > 0.6) continue
            const v = (u - 0.45) / 0.55
            c.globalAlpha = (1 - v) * 0.9
            c.fillStyle = hasard(q.k, 6) < 0.5 ? C.lav : C.arc
            c.beginPath(); c.arc(cx, cy, (Math.max(0, 1 - v) * CW * 0.7) / 2 + 0.3, 0, Math.PI * 2); c.fill()
          }
        }
        c.globalAlpha = 1
        for (const t of textes) if (!t.parti && R - BANDE * 0.35 > t.d) { t.parti = true; decoder(t.el) }
        if (p < 1) requestAnimationFrame(pas)
        else { for (const t of textes) t.el.style.visibility = ''; fini() }
      }
      requestAnimationFrame(pas)
    })
  } catch {
    // Pas d'image (fenêtre pas encore peinte…) : le style change sans vague.
    if (racine.dataset.style !== vers) appliquer()
  } finally {
    photo?.remove(); fx?.remove()
    enCours = false
  }
}

/** Un texte se décode lettre à lettre, comme une sortie de terminal. */
function decoder(el: HTMLElement): void {
  el.style.visibility = ''
  const noeuds: [Text, string][] = []
  const marche = (n: Node): void => { for (const x of n.childNodes) x.nodeType === 3 ? noeuds.push([x as Text, x.nodeValue ?? '']) : marche(x) }
  marche(el)
  const total = noeuds.reduce((s, [, v]) => s + v.length, 0)
  if (!total) return
  const t0 = performance.now(), duree = Math.min(520, 160 + total * 12)
  const ecrit = new Map<Text, string>()
  const tour = (now: number): void => {
    const p = Math.min(1, (now - t0) / duree)
    let i = 0
    for (const [n, v] of noeuds) {
      // React a réécrit ce texte entre-temps : on le laisse.
      if (ecrit.has(n) && n.nodeValue !== ecrit.get(n)) { i += v.length; continue }
      let s = ''
      for (const ch of v) { s += ch === ' ' || i / total < p ? ch : BROUILLE[Math.floor(Math.random() * BROUILLE.length)]; i++ }
      n.nodeValue = s; ecrit.set(n, s)
    }
    if (p < 1) requestAnimationFrame(tour)
    else for (const [n, v] of noeuds) if (n.nodeValue === ecrit.get(n)) n.nodeValue = v
  }
  requestAnimationFrame(tour)
}
