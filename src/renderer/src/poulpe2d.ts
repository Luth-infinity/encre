import type { Espece, Humeur } from '@shared/types'
import takoReposSrc from './assets/tako-argile-repos.webm'
import takoEcouteSrc from './assets/tako-argile-ecoute.webm'
import takoEcouteEntreeSrc from './assets/tako-argile-ecoute-entree.webm'
import takoReflechitSrc from './assets/tako-argile-reflechit.webm'
import takoReflechitEntreeSrc from './assets/tako-argile-reflechit-entree.webm'
import takoBosseSrc from './assets/tako-argile-bosse.webm'
import takoBosseEntreeSrc from './assets/tako-argile-bosse-entree.webm'
import takoAccordSrc from './assets/tako-argile-accord.webm'
import takoAccordEntreeSrc from './assets/tako-argile-accord-entree.webm'
import takoNoteSrc from './assets/tako-argile-note.webm'
import takoNoteEntreeSrc from './assets/tako-argile-note-entree.webm'
import takoFiniSrc from './assets/tako-argile-fini.webm'
import takoPortraitSrc from './assets/tako-argile-portrait.png'
import noriCoinSrc from './assets/nori-coin.webm'
import noriBulleSrc from './assets/nori-bulle.webm'
import noriPortraitSrc from './assets/nori-portrait.png'
import momoCoinSrc from './assets/momo-coin.webm'
import momoBulleSrc from './assets/momo-bulle.webm'
import momoPortraitSrc from './assets/momo-portrait.png'

/**
 * Les avatars en 2D (piste validée le 24/11, design/refonte-2d.html). Tako, Nori et Momo sont
 * dessinés à la main par Lucas (26 et 27/11) et animés hors de l'app (design/tako, design/nori,
 * design/momo) en deux boucles transparentes de 4 s : le dessin entier déformé en douceur, son
 * visage et son clignement compris. Rien n'est redessiné en code : on pose la vidéo.
 * « coin » : il monte du coin bas droit de l'accueil, derrière le contenu, et sort du cadre.
 * « guetteur » : en conversation, la bulle sans son rond dépasse au-dessus du bout du champ.
 * « bulle » : la barre d'appel, coupée au rond.
 * « debord » : la vraie bulle (`Bulle.tsx`), la vidéo entière qui déborde du rond.
 */
export type Pose = 'coin' | 'cote' | 'guetteur' | 'bulle' | 'debord'
export interface Poulpe2D { humeur(h: Humeur): void; detruire(): void }

const lim = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v))

// Créées au premier besoin (le décodage coûte), partagées entre les poses.
const boucles = new Map<string, HTMLVideoElement>()
function boucle(src: string, enBoucle = true): HTMLVideoElement {
  let v = boucles.get(src)
  if (!v) {
    v = Object.assign(document.createElement('video'), { src, muted: true, loop: enBoucle, playsInline: true })
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) v.currentTime = 0.5
    else void v.play().catch(() => undefined)
    boucles.set(src, v)
  }
  return v
}
const lue = (v: HTMLVideoElement): boolean => v.readyState >= 2

/**
 * Chaque boucle et ses repères. La bulle (264) = la fenêtre de 132 autour du rond de 96.
 * coin : taille de la vidéo et placement dans la scène de 640 (voir `coin`).
 * guette : dans la bulle, haut (y0), ligne qui passe sous le bord du canvas (y1), milieu (x).
 */
interface Anime {
  coin: string; bulle: string; portrait: string
  scene: { w: number; h: number; x: number; y: number; k: number; saut: number }
  guette: { x: number; y0: number; y1: number }
  /** Tako en argile : une vidéo par humeur (et son entrée « pouf »), cadrée par l'app dans la bulle. */
  argile?: { clips: Record<Humeur, { boucle: string; entree?: string }>; cadres: Record<Humeur, Cadre> }
}
/** Cercle visible dans la bulle, en pixels de la vidéo source (400) : centre x, y, rayon. */
type Cadre = [number, number, number]

// Tako en argile (design/argile-blender, export_humeurs.py) : vidéos de 400 px, tête centrée en
// (200, 135), large de 200 ; visage en (191,5 ; 176), un peu de trois-quarts.
// Au repos, la bulle est un gros plan du visage ; pendant une action, Tako « recule » juste assez
// pour qu'on voie son geste, pas forcément en entier (demande du 04/12). Réglés sur
// design/argile-blender/cadrages-planche.png.
const TAKO_ARGILE: NonNullable<Anime['argile']> = {
  clips: {
    repos: { boucle: takoReposSrc },
    ecoute: { boucle: takoEcouteSrc, entree: takoEcouteEntreeSrc },
    reflechit: { boucle: takoReflechitSrc, entree: takoReflechitEntreeSrc },
    bosse: { boucle: takoBosseSrc, entree: takoBosseEntreeSrc },
    accord: { boucle: takoAccordSrc, entree: takoAccordEntreeSrc },
    note: { boucle: takoNoteSrc, entree: takoNoteEntreeSrc },
    fini: { boucle: takoFiniSrc }
  },
  cadres: {
    repos: [191.5, 164, 76],
    ecoute: [232, 172, 132],
    reflechit: [200, 150, 165],
    bosse: [198, 256, 150],
    accord: [176, 182, 150],
    note: [228, 238, 140],
    fini: [196, 168, 160]
  }
}

const ANIMES: Record<Espece, Anime> = {
  // Scène du coin : la vidéo de 400 posée tête en (465, 250), large de 236, comme le dessin d'avant.
  // Guetteur : le haut de la tête (62) au bas de la tête (225), visage au milieu.
  poulpe: {
    coin: takoReposSrc, bulle: takoReposSrc, portrait: takoPortraitSrc,
    scene: { w: 400, h: 400, x: 465 - 200 * 1.18, y: 250 - 135 * 1.18, k: 1.18, saut: 1 },
    guette: { x: 191.5, y0: 62, y1: 225 },
    argile: TAKO_ARGILE
  },
  // nori-coin.webm (888 × 954) = le dessin à 0,55 depuis (469, 120) ; la cloche, centrée en
  // (1500, 500), va en (455, 235), à la même échelle que Tako : les filaments sortent par le bas.
  meduse: {
    coin: noriCoinSrc, bulle: noriBulleSrc, portrait: noriPortraitSrc,
    scene: { w: 888, h: 954, x: 455 + (469 - 1500) * 0.4, y: 235 + (120 - 500) * 0.4, k: 0.4 / 0.55, saut: 1 },
    guette: { x: 158, y0: 49, y1: 188 }
  },
  // momo-coin.webm (745 × 870) : debout en bas à droite, pied droit en (725, 856), haut de 822.
  axolotl: {
    coin: momoCoinSrc, bulle: momoBulleSrc, portrait: momoPortraitSrc,
    scene: { w: 745, h: 870, x: 630 - 725 * (500 / 822), y: 640 - 856 * (500 / 822), k: 500 / 822, saut: 0.4 }, // debout : il flotte moins
    guette: { x: 146.5, y0: 49, y1: 228 }
  }
}

/** Plus rien à charger avant d'afficher : les portraits sont des PNG. Gardé pour `main.tsx`. */
export const dessinsPrets = Promise.resolve()
/** Un portrait fixe de l'avatar dans son rond (fil, choix du compte), tiré de son dessin. */
export const portrait = (e: Espece): string => ANIMES[e].portrait

export function creerPoulpe2D(cv: HTMLCanvasElement, pose: Pose, depart: Humeur = 'repos', espece: Espece = 'poulpe'): Poulpe2D {
  const A = ANIMES[espece]
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches
  let humeur = depart
  let c = cv.getContext('2d')!, w = 0, h = 0
  const taille = (): void => {
    const d = devicePixelRatio || 1, r = cv.getBoundingClientRect()
    w = r.width; h = r.height; cv.width = Math.round(w * d); cv.height = Math.round(h * d)
    c = cv.getContext('2d')!; c.setTransform(d, 0, 0, d, 0, 0)
  }
  const obs = new ResizeObserver(taille); obs.observe(cv); taille()

  // Tako en argile : l'humeur choisit la vidéo (son entrée « pouf » d'abord, puis la boucle) et le
  // cadrage de la bulle, qui glisse en douceur de l'un à l'autre (le « recul »).
  const AR = A.argile
  // Au premier affichage, pas de « pouf » : il arrive déjà dans son humeur.
  let jouee: Humeur = humeur, phase: 'entree' | 'boucle' = 'boucle'
  const cadre: Cadre = AR ? [...AR.cadres[humeur]] : [0, 0, 1]
  const lancer = (x: Humeur): void => {
    if (!AR) return
    const prec = AR.clips[jouee], cl = AR.clips[x]
    jouee = x
    if (prec.boucle !== cl.boucle) boucles.get(prec.boucle)?.pause()
    if (cl.entree && !reduit) {
      const e = boucle(cl.entree, false)
      e.currentTime = 0; void e.play().catch(() => undefined)
      phase = 'entree'
    } else phase = 'boucle'
  }
  const clip = (): HTMLVideoElement => {
    if (!AR) return boucle(pose === 'coin' || pose === 'cote' ? A.coin : A.bulle)
    const cl = AR.clips[jouee]
    if (phase === 'entree' && cl.entree) {
      const e = boucle(cl.entree, false)
      if (!e.ended) return e
      phase = 'boucle'
      const b = boucle(cl.boucle); b.currentTime = 0
    }
    const b = boucle(cl.boucle)
    // Une autre vue de la page a pu la mettre en pause en changeant d'humeur.
    if (b.paused && !reduit) void b.play().catch(() => undefined)
    return b
  }
  /** Le disque de la bulle (centre, rayon) : fond noir peint jusqu'à l'anneau, Tako cadré dedans. */
  const disque = (x: number, y: number, R: number, v: HTMLVideoElement): void => {
    const k = R / cadre[2]
    c.save(); c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.clip()
    c.fillStyle = '#0B0C0E'; c.fill()
    c.drawImage(v, x - cadre[0] * k, y - cadre[1] * k, 400 * k, 400 * k)
    c.restore()
  }

  // « Fini » : petits sauts de joie, qui arrivent et repartent en douceur (Tako en argile saute dans sa vidéo).
  let joie = humeur === 'fini' && !AR ? 1 : 0, avant = performance.now(), raf = 0
  const debut = avant
  const ressort = (u: number): number => (u >= 1 ? 1 : 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2)) // dépasse un peu puis revient
  const image = (now: number): void => {
    raf = requestAnimationFrame(image)
    if (!w || !h) return
    const dt = Math.min(0.05, (now - avant) / 1000); avant = now
    const t = reduit ? 0 : now / 1000
    joie += ((humeur === 'fini' && !AR ? 1 : 0) - joie) * (1 - Math.exp(-dt * 6))
    if (AR) {
      // Le recul (ou le retour sur le visage) prend un peu plus d'une demi-seconde.
      const [tx, ty, tr] = AR.cadres[humeur], a = reduit ? 1 : 1 - Math.exp(-dt * 4.5)
      cadre[0] += (tx - cadre[0]) * a; cadre[1] += (ty - cadre[1]) * a
      cadre[2] = Math.exp(Math.log(cadre[2]) + (Math.log(tr) - Math.log(cadre[2])) * a)
    }
    const v = clip()
    // Au bout des 4 s, la boucle revient au début : pendant ce saut, pas d'image prête.
    // On garde la précédente au lieu d'effacer, sinon le perso clignote à chaque tour.
    if (!lue(v) || v.seeking) return
    c.clearRect(0, 0, w, h)
    // La bulle : le rond de 96 dans la fenêtre de 132, l'anneau commence à 51 px du centre.
    if (pose === 'debord') return void (AR ? disque(w / 2, h / 2, (w * 51.5) / 132, v) : c.drawImage(v, 0, 0, w, h))
    if (pose === 'bulle') {
      if (AR) return void disque(w / 2, h / 2, w / 2, v)
      c.save(); c.beginPath(); c.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2); c.clip()
      const T = (w * 132) / 96
      c.drawImage(v, (w - T) / 2, (h - T) / 2, T, T)
      c.restore()
      return
    }
    if (pose === 'guetteur') {
      const G = A.guette, k = (h + 6) / (G.y1 - G.y0), dy = Math.sin(t * 1.2) * 3, V = AR ? 400 : 264
      c.drawImage(v, w / 2 - G.x * k, h + 6 - G.y1 * k + dy, V * k, V * k)
      return
    }
    // Coin (et côté) : il monte du coin à l'ouverture, puis flotte. Scène pensée dans un carré de 640.
    // Côté : la même scène, réduite pour tenir dans la marge du plein écran.
    const s = pose === 'cote' ? Math.min(w, h) / 640 : w > 700 ? 0.9 : 0.42
    const monte = reduit ? 1 : Math.max(0, ressort(Math.min(1, (now - debut) / 900)))
    const flotte = Math.sin(t * 1.2) * 5 - lim(joie) * Math.abs(Math.sin(t * 5)) * 16
    const S = A.scene
    c.save(); c.translate(w - 640 * s, h - 640 * s + (1 - monte) * 420 * s); c.scale(s, s)
    c.drawImage(v, S.x, S.y + flotte * S.saut, S.w * S.k, S.h * S.k)
    c.restore()
  }
  raf = requestAnimationFrame(image)
  return {
    humeur: (x) => { if (x !== humeur) { humeur = x; lancer(x) } },
    detruire: () => { cancelAnimationFrame(raf); obs.disconnect() }
  }
}
