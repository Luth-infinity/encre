import type { Espece, Humeur } from '@shared/types'
import { asciiPret, creerAscii, portraitAscii } from './ascii3d'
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
import noriReposSrc from './assets/nori-argile-repos.webm'
import noriEcouteSrc from './assets/nori-argile-ecoute.webm'
import noriEcouteEntreeSrc from './assets/nori-argile-ecoute-entree.webm'
import noriReflechitSrc from './assets/nori-argile-reflechit.webm'
import noriReflechitEntreeSrc from './assets/nori-argile-reflechit-entree.webm'
import noriBosseSrc from './assets/nori-argile-bosse.webm'
import noriBosseEntreeSrc from './assets/nori-argile-bosse-entree.webm'
import noriAccordSrc from './assets/nori-argile-accord.webm'
import noriAccordEntreeSrc from './assets/nori-argile-accord-entree.webm'
import noriNoteSrc from './assets/nori-argile-note.webm'
import noriNoteEntreeSrc from './assets/nori-argile-note-entree.webm'
import noriFiniSrc from './assets/nori-argile-fini.webm'
import noriPortraitSrc from './assets/nori-argile-portrait.png'
import momoReposSrc from './assets/momo-argile-repos.webm'
import momoEcouteSrc from './assets/momo-argile-ecoute.webm'
import momoEcouteEntreeSrc from './assets/momo-argile-ecoute-entree.webm'
import momoReflechitSrc from './assets/momo-argile-reflechit.webm'
import momoReflechitEntreeSrc from './assets/momo-argile-reflechit-entree.webm'
import momoBosseSrc from './assets/momo-argile-bosse.webm'
import momoBosseEntreeSrc from './assets/momo-argile-bosse-entree.webm'
import momoAccordSrc from './assets/momo-argile-accord.webm'
import momoAccordEntreeSrc from './assets/momo-argile-accord-entree.webm'
import momoNoteSrc from './assets/momo-argile-note.webm'
import momoNoteEntreeSrc from './assets/momo-argile-note-entree.webm'
import momoFiniSrc from './assets/momo-argile-fini.webm'
import momoPortraitSrc from './assets/momo-argile-portrait.png'

/**
 * Les avatars en argile 3D (design/argile-blender pour Tako, design/argile-variantes pour Nori et
 * Momo, 04/12) : rendus dans Blender en vidéos transparentes de 400 px, une par humeur, avec une
 * entrée « pouf » quand l'humeur sort un accessoire ou lance un geste. Pas de WebGL : on pose la vidéo.
 * Les trois suivent la même mécanique (mêmes humeurs, mêmes durées, mêmes accessoires, même caméra :
 * ils gardent leurs tailles relatives).
 * « coin » : il monte du coin bas droit de l'accueil, derrière le contenu, et sort du cadre.
 * « cote » : la même scène, réduite dans la marge du plein écran.
 * « guetteur » : en conversation, la tête dépasse au-dessus du bout du champ.
 * « bulle » : la barre d'appel, coupée au rond.
 * « debord » : la vraie bulle (`Bulle.tsx`), le disque jusqu'à l'anneau.
 */
export type Pose = 'coin' | 'cote' | 'guetteur' | 'bulle' | 'debord'
export interface Poulpe2D { humeur(h: Humeur): void; detruire(): void }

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

/** Cercle visible dans la bulle, en pixels de la vidéo source (400) : centre x, y, rayon. */
type Cadre = [number, number, number]
type Clips = Record<Humeur, { boucle: string; entree?: string }>
/**
 * Chaque avatar et ses repères, en pixels de la vidéo source (400).
 * scene : placement dans la scène de 640 du coin (la tête au même endroit pour les trois, même échelle).
 * guette : haut de la tête (y0), bas de la tête qui passe sous le bord du canvas (y1), milieu (x).
 * cadres : la bulle par humeur. Au repos, gros plan du visage ; pendant une action, l'avatar
 * « recule » juste assez pour qu'on voie son geste, pas forcément en entier (demande du 04/12).
 */
interface Anime {
  clips: Clips; portrait: string
  scene: { x: number; y: number; k: number; saut: number }
  guette: { x: number; y0: number; y1: number }
  cadres: Record<Humeur, Cadre>
}
const S = 1.18
/** Scène du coin : la tête (centre tx, ty de la vidéo) posée en (465, 250), comme Tako. */
const scene = (tx: number, ty: number, saut = 1): Anime['scene'] => ({ x: 465 - tx * S, y: 250 - ty * S, k: S, saut })

const ANIMES: Record<Espece, Anime> = {
  // Tako : tête centrée en (200, 135), large de 200 ; visage en (191,5 ; 176), un peu de trois-quarts.
  // Cadres réglés sur design/argile-blender/cadrages-planche.png.
  poulpe: {
    clips: {
      repos: { boucle: takoReposSrc },
      ecoute: { boucle: takoEcouteSrc, entree: takoEcouteEntreeSrc },
      reflechit: { boucle: takoReflechitSrc, entree: takoReflechitEntreeSrc },
      bosse: { boucle: takoBosseSrc, entree: takoBosseEntreeSrc },
      accord: { boucle: takoAccordSrc, entree: takoAccordEntreeSrc },
      note: { boucle: takoNoteSrc, entree: takoNoteEntreeSrc },
      fini: { boucle: takoFiniSrc }
    },
    portrait: takoPortraitSrc,
    scene: scene(200, 135),
    guette: { x: 191.5, y0: 62, y1: 225 },
    cadres: {
      repos: [191.5, 164, 76],
      ecoute: [238, 170, 136],
      reflechit: [190, 140, 175],
      bosse: [186, 236, 170],
      accord: [176, 182, 150],
      note: [228, 238, 140],
      fini: [196, 168, 160]
    }
  },
  // Nori (design/argile-variantes/anime.py) : cadres calculés sur ses rendus par export_humeurs.py
  // (cadres-nori.json), planche design/argile-variantes/cadrages-nori.png.
  meduse: {
    clips: {
      repos: { boucle: noriReposSrc },
      ecoute: { boucle: noriEcouteSrc, entree: noriEcouteEntreeSrc },
      reflechit: { boucle: noriReflechitSrc, entree: noriReflechitEntreeSrc },
      bosse: { boucle: noriBosseSrc, entree: noriBosseEntreeSrc },
      accord: { boucle: noriAccordSrc, entree: noriAccordEntreeSrc },
      note: { boucle: noriNoteSrc, entree: noriNoteEntreeSrc },
      fini: { boucle: noriFiniSrc }
    },
    portrait: noriPortraitSrc,
    scene: scene(198.9, 130.3),
    guette: { x: 198.9, y0: 49.0, y1: 211.7 },
    cadres: {
      repos: [198.9, 129.5, 79.8],
      ecoute: [242.2, 141.2, 135.6],
      reflechit: [203.0, 129.5, 135.6],
      bosse: [198.9, 206.2, 146.1],
      accord: [259.0, 140.4, 139.8],
      note: [209.7, 205.3, 147.0],
      fini: [198.9, 114.0, 135.6]
    }
  },
  // Momo, debout : il flotte moins dans le coin. Mêmes sources que Nori (cadres-momo.json).
  axolotl: {
    clips: {
      repos: { boucle: momoReposSrc },
      ecoute: { boucle: momoEcouteSrc, entree: momoEcouteEntreeSrc },
      reflechit: { boucle: momoReflechitSrc, entree: momoReflechitEntreeSrc },
      bosse: { boucle: momoBosseSrc, entree: momoBosseEntreeSrc },
      accord: { boucle: momoAccordSrc, entree: momoAccordEntreeSrc },
      note: { boucle: momoNoteSrc, entree: momoNoteEntreeSrc },
      fini: { boucle: momoFiniSrc }
    },
    portrait: momoPortraitSrc,
    scene: scene(198.9, 152.6, 0.4),
    guette: { x: 198.9, y0: 80.2, y1: 225.1 },
    cadres: {
      repos: [198.9, 151.8, 68.6],
      ecoute: [229.2, 164.1, 116.6],
      reflechit: [178.1, 134.6, 116.6],
      bosse: [200.1, 224, 145],
      accord: [236.5, 161.3, 116.6],
      note: [215.3, 220.5, 126.9],
      fini: [200.0, 166.9, 157.8]
    }
  }
}

/** Le style ASCII (Réglages → Général → Style) : posé sur la racine par le panneau et la bulle. */
const enAscii = (): boolean => document.documentElement.dataset.style === 'ascii'
/** La police des persos ASCII, chargée avant d'afficher (les portraits en sont dessinés). */
export const dessinsPrets = asciiPret
/** Un portrait fixe de l'avatar dans son rond (fil, choix du compte) : le gros plan du repos. */
export const portrait = (e: Espece): string => (enAscii() ? portraitAscii(e) : ANIMES[e].portrait)

/**
 * Le dessin d'un avatar, en argile ou en ASCII selon le style. Changer de style dans les réglages
 * refait le dessin sur place : les vues qui l'ont créé (accueil, barre d'appel) n'ont rien à savoir.
 */
export function creerPoulpe2D(cv: HTMLCanvasElement, pose: Pose, depart: Humeur = 'repos', espece: Espece = 'poulpe'): Poulpe2D {
  let humeur = depart, ascii = enAscii()
  const faire = (): Poulpe2D => (ascii ? creerAscii(cv, pose, humeur, espece) : creerArgile(cv, pose, humeur, espece))
  let dessin = faire()
  const obs = new MutationObserver(() => {
    if (enAscii() === ascii) return
    ascii = !ascii
    dessin.detruire()
    cv.getContext('2d')?.clearRect(0, 0, cv.width, cv.height)
    dessin = faire()
  })
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-style'] })
  return {
    humeur: (h) => { humeur = h; dessin.humeur(h) },
    detruire: () => { obs.disconnect(); dessin.detruire() }
  }
}

function creerArgile(cv: HTMLCanvasElement, pose: Pose, depart: Humeur, espece: Espece): Poulpe2D {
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

  // L'humeur choisit la vidéo (son entrée « pouf » d'abord, puis la boucle) et le cadrage de la
  // bulle, qui glisse en douceur de l'un à l'autre (le « recul »).
  // Au premier affichage, pas de « pouf » : il arrive déjà dans son humeur.
  let jouee: Humeur = humeur, phase: 'entree' | 'boucle' = 'boucle'
  const cadre: Cadre = [...A.cadres[humeur]]
  const lancer = (x: Humeur): void => {
    const prec = A.clips[jouee], cl = A.clips[x]
    jouee = x
    if (prec.boucle !== cl.boucle) boucles.get(prec.boucle)?.pause()
    if (cl.entree && !reduit) {
      const e = boucle(cl.entree, false)
      e.currentTime = 0; void e.play().catch(() => undefined)
      phase = 'entree'
    } else phase = 'boucle'
  }
  const clip = (): HTMLVideoElement => {
    const cl = A.clips[jouee]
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
  /** Le disque de la bulle (centre, rayon) : fond noir peint jusqu'à l'anneau, l'avatar cadré dedans. */
  const disque = (x: number, y: number, R: number, v: HTMLVideoElement): void => {
    const k = R / cadre[2]
    c.save(); c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.clip()
    c.fillStyle = '#0B0C0E'; c.fill()
    c.drawImage(v, x - cadre[0] * k, y - cadre[1] * k, 400 * k, 400 * k)
    c.restore()
  }

  let avant = performance.now(), raf = 0
  const debut = avant
  const ressort = (u: number): number => (u >= 1 ? 1 : 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2)) // dépasse un peu puis revient
  const image = (now: number): void => {
    raf = requestAnimationFrame(image)
    if (!w || !h) return
    const dt = Math.min(0.05, (now - avant) / 1000); avant = now
    const t = reduit ? 0 : now / 1000
    // Le recul (ou le retour sur le visage) prend un peu plus d'une demi-seconde.
    const [tx, ty, tr] = A.cadres[humeur], a = reduit ? 1 : 1 - Math.exp(-dt * 4.5)
    cadre[0] += (tx - cadre[0]) * a; cadre[1] += (ty - cadre[1]) * a
    cadre[2] = Math.exp(Math.log(cadre[2]) + (Math.log(tr) - Math.log(cadre[2])) * a)
    const v = clip()
    // Au bout de la boucle, la vidéo revient au début : pendant ce saut, pas d'image prête.
    // On garde la précédente au lieu d'effacer, sinon l'avatar clignote à chaque tour.
    if (!lue(v) || v.seeking) return
    c.clearRect(0, 0, w, h)
    // La bulle : le rond de 96 dans la fenêtre de 132, l'anneau commence à 51 px du centre.
    if (pose === 'debord') return void disque(w / 2, h / 2, (w * 51.5) / 132, v)
    if (pose === 'bulle') return void disque(w / 2, h / 2, w / 2, v)
    if (pose === 'guetteur') {
      const G = A.guette, k = (h + 6) / (G.y1 - G.y0), dy = Math.sin(t * 1.2) * 3
      c.drawImage(v, w / 2 - G.x * k, h + 6 - G.y1 * k + dy, 400 * k, 400 * k)
      return
    }
    // Coin (et côté) : il monte du coin à l'ouverture, puis flotte. Scène pensée dans un carré de 640.
    // Côté : la même scène, réduite pour tenir dans la marge du plein écran.
    const s = pose === 'cote' ? Math.min(w, h) / 640 : w > 700 ? 0.9 : 0.42
    const monte = reduit ? 1 : Math.max(0, ressort(Math.min(1, (now - debut) / 900)))
    const flotte = Math.sin(t * 1.2) * 5
    const S = A.scene
    c.save(); c.translate(w - 640 * s, h - 640 * s + (1 - monte) * 420 * s); c.scale(s, s)
    c.drawImage(v, S.x, S.y + flotte * S.saut, 400 * S.k, 400 * S.k)
    c.restore()
  }
  raf = requestAnimationFrame(image)
  return {
    humeur: (x) => { if (x !== humeur) { humeur = x; lancer(x) } },
    detruire: () => { cancelAnimationFrame(raf); obs.disconnect() }
  }
}
