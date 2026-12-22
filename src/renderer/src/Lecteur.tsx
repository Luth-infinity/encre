import { useEffect, useRef, useState } from 'react'
import { Lecture, Pause, Suivant } from './icones'
import { AMBIANCE, PISTES } from './musique'

/**
 * Le lecteur de « Musique pour bosser » (`?vue=lecteur`) : une pilule sous la
 * bulle. Lecture / pause, l'ambiance avec la progression du morceau, suivant. La
 * molette règle le volume ; glisser la pilule déplace la bulle (elles vont
 * ensemble). Les morceaux s'enchaînent en boucle ; le morceau et la lecture
 * sont gardés d'un lancement à l'autre.
 */

const CLE = 'musique'
type Memoire = { piste: number; joue: boolean }
function lire(): Memoire {
  try {
    const m = JSON.parse(localStorage.getItem(CLE) ?? '') as Memoire
    if (typeof m.piste === 'number' && m.piste >= 0 && m.piste < PISTES.length) return m
  } catch {
    // Rien de gardé : premier allumage, la musique part tout de suite.
  }
  return { piste: 0, joue: true }
}

/** Fondu à la pause et à la reprise : une coupure sèche fait sursauter quand on travaille. */
const FONDU = 450
/** Fondu enchaîné entre deux morceaux : le suivant monte pendant que l'autre s'éteint, jamais de blanc ni d'attaque brusque. */
const CROISE = 8000
/** Quand on demande « suivant », plus court : on veut changer, mais sans couper net. */
const CROISE_SUIVANT = 1800

/**
 * Une petite animation de 0 à 1 par minuterie, pas par `requestAnimationFrame` : la fenêtre du
 * lecteur est souvent cachée (plein écran), et une fenêtre cachée ne dessine plus d'images.
 */
function animer(duree: number, pas: (k: number) => void, puis?: () => void): () => void {
  const t0 = performance.now()
  const tic = (): void => {
    const k = Math.min(1, (performance.now() - t0) / duree)
    pas(k)
    if (k >= 1) { clearInterval(id); puis?.() }
  }
  const id = setInterval(tic, 30)
  tic()
  return () => clearInterval(id)
}

export default function Lecteur(): JSX.Element {
  const depart = useRef(lire()).current
  const [piste, setPiste] = useState(depart.piste)
  const [joue, setJoue] = useState(depart.joue)
  const [volume, setVolume] = useState(0.5)
  const [progres, setProgres] = useState(0)
  const [volumeVu, setVolumeVu] = useState(false)
  // Deux lecteurs : l'un joue, l'autre prépare le morceau suivant pour le fondu enchaîné.
  const audios = useRef<HTMLAudioElement[]>([])
  const actif = useRef(0)
  const melange = useRef([1, 0]) // part de chaque lecteur dans le fondu enchaîné
  const niveau = useRef(0) // 0 à 1 : le fondu de pause / reprise, sur les deux
  const fondu = useRef<() => void>()
  const croise = useRef<(() => void) | null>(null)
  const pisteRef = useRef(piste)
  pisteRef.current = piste
  const joueRef = useRef(joue)
  joueRef.current = joue
  const volumeRef = useRef(volume)
  volumeRef.current = volume

  // Le volume entendu suit une courbe (au carré) : la molette agit pareil en bas et en haut.
  const appliquer = (): void => {
    audios.current.forEach((a, i) => {
      a.volume = Math.min(1, volumeRef.current ** 2 * niveau.current * melange.current[i])
    })
  }

  const fondre = (vers: 0 | 1, puis?: () => void): void => {
    fondu.current?.()
    const de = niveau.current
    fondu.current = animer(FONDU, (k) => { niveau.current = de + (vers - de) * k; appliquer() }, puis)
  }

  /** Termine tout de suite un fondu enchaîné en cours : l'ancien morceau se tait. */
  const finirCroise = (): void => {
    if (!croise.current) return
    croise.current()
    croise.current = null
    const ancien = audios.current[1 - actif.current]
    ancien.pause()
    melange.current[actif.current] = 1
    melange.current[1 - actif.current] = 0
    appliquer()
  }

  /** Passe au morceau `vers` en fondu enchaîné (puissance constante : pas de creux au milieu). */
  const changer = (vers: number, duree: number): void => {
    finirCroise()
    const ancien = audios.current[actif.current]
    actif.current = 1 - actif.current
    const neuf = audios.current[actif.current]
    neuf.src = PISTES[vers].src
    neuf.currentTime = 0
    melange.current[actif.current] = 0
    appliquer()
    setPiste(vers)
    setProgres(0)
    if (!joueRef.current) { ancien.pause(); melange.current = actif.current ? [0, 1] : [1, 0]; appliquer(); return }
    void neuf.play().catch(() => setJoue(false))
    const i = actif.current
    const stop = animer(duree, (k) => {
      melange.current[i] = Math.sin((k * Math.PI) / 2)
      melange.current[1 - i] = Math.cos((k * Math.PI) / 2)
      appliquer()
    }, () => { croise.current = null; ancien.pause() })
    croise.current = stop
  }
  const changerRef = useRef(changer)
  changerRef.current = changer

  useEffect(() => {
    void window.api.etat().then((e) => {
      document.documentElement.dataset.style = e.reglages.style
      setVolume(e.reglages.volumeMusique)
    })
    return window.api.surMusiqueVolume((v) => setVolume(v))
  }, [])
  useEffect(appliquer, [volume])

  useEffect(() => {
    const paire = [new Audio(), new Audio()]
    audios.current = paire
    // Pour la vérif sans écran (ENCRE_VERIF_LECTEUR) : elle saute vers la fin pour voir le fondu enchaîné.
    Object.assign(window, { lecteurAudios: paire })
    const suite = (): void => changerRef.current((pisteRef.current + 1) % PISTES.length, CROISE)
    const temps = (e: Event): void => {
      const a = e.target as HTMLAudioElement
      if (a !== paire[actif.current] || !a.duration) return
      setProgres(a.currentTime / a.duration)
      // Le suivant commence avant la fin : il monte pendant que la fin de celui-ci s'éteint.
      if (!croise.current && joueRef.current && a.duration - a.currentTime <= CROISE / 1000) suite()
    }
    // Filet : si le fondu n'a pas pu partir (morceau très court), on enchaîne quand même.
    const fin = (e: Event): void => { if (e.target === paire[actif.current]) suite() }
    for (const a of paire) {
      a.preload = 'auto'
      a.addEventListener('timeupdate', temps)
      a.addEventListener('ended', fin)
    }
    paire[0].src = PISTES[depart.piste].src
    if (depart.joue) {
      niveau.current = 0
      // Au lancement, une montée douce plutôt que la musique d'un coup.
      void paire[0].play().then(() => fondre(1)).catch(() => setJoue(false))
    }
    return () => {
      fondu.current?.()
      croise.current?.()
      for (const a of paire) {
        a.pause()
        a.removeEventListener('timeupdate', temps)
        a.removeEventListener('ended', fin)
      }
      audios.current = []
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    localStorage.setItem(CLE, JSON.stringify({ piste, joue }))
    // Le panneau en plein écran commande la musique alors que la pilule est cachée : il doit savoir où elle en est.
    window.api.musiqueEtat({ piste, joue })
  }, [piste, joue])

  const basculer = (): void => {
    const a = audios.current[actif.current]
    if (!a) return
    if (joue) {
      setJoue(false)
      // Une pause en plein fondu enchaîné garde seulement le morceau qui arrive.
      finirCroise()
      fondre(0, () => a.pause())
    } else {
      setJoue(true)
      void a.play().then(() => fondre(1)).catch(() => setJoue(false))
    }
  }
  const suivant = (): void => {
    const vers = (piste + 1) % PISTES.length
    if (!joue) {
      // À l'arrêt : on relance sur le morceau suivant, en montée douce.
      joueRef.current = true
      setJoue(true)
      niveau.current = 0
      changer(vers, 1)
      fondre(1)
      return
    }
    changer(vers, CROISE_SUIVANT)
  }

  // Les commandes de l'en-tête du plein écran : toujours vers la dernière version des fonctions.
  const commandes = useRef({ basculer, suivant })
  commandes.current = { basculer, suivant }
  useEffect(() => window.api.surMusiqueCommande((c) => commandes.current[c]()), [])

  const ecrit = useRef<ReturnType<typeof setTimeout>>()
  const cache = useRef<ReturnType<typeof setTimeout>>()
  const molette = (e: React.WheelEvent): void => {
    const v = Math.round(Math.min(1, Math.max(0, volumeRef.current + (e.deltaY < 0 ? 0.05 : -0.05))) * 100) / 100
    setVolume(v)
    setVolumeVu(true)
    clearTimeout(cache.current)
    cache.current = setTimeout(() => setVolumeVu(false), 1200)
    // Une écriture des réglages quand la molette s'arrête, pas une par cran.
    clearTimeout(ecrit.current)
    ecrit.current = setTimeout(() => window.api.reglages({ volumeMusique: v }), 400)
  }

  // Glisser la pilule déplace la bulle (et le lecteur avec elle) ; un simple clic sur le fond ne fait rien.
  const glisse = useRef<{ x: number; y: number; bouge: boolean } | null>(null)
  const bas = (e: React.PointerEvent): void => {
    if (e.button !== 0 || (e.target as Element).closest('button')) return
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
    glisse.current = { x: e.screenX, y: e.screenY, bouge: false }
  }
  const bouge = (e: React.PointerEvent): void => {
    const g = glisse.current
    if (!g) return
    if (!(e.buttons & 1)) { glisse.current = null; return }
    const dx = e.screenX - g.x, dy = e.screenY - g.y
    if (!g.bouge && Math.hypot(dx, dy) < 4) return
    g.bouge = true
    window.api.bulleDeplacer(dx, dy)
    g.x = e.screenX; g.y = e.screenY
  }
  const haut = (): void => {
    if (glisse.current?.bouge) window.api.bulleLacher()
    glisse.current = null
  }

  return (
    <div
      className={`lecteur ${joue ? 'joue' : ''}`}
      title={`Musique pour bosser · ${piste + 1}/${PISTES.length}\nMolette : volume (${Math.round(volume * 100)} %)`}
      onWheel={molette}
      onPointerDown={bas}
      onPointerMove={bouge}
      onPointerUp={haut}
      onPointerCancel={() => (glisse.current = null)}
    >
      <button type="button" className="jouer" aria-label={joue ? 'Mettre en pause' : 'Lancer la musique'} onClick={basculer}>
        {joue ? <Pause /> : <Lecture />}
      </button>
      <span className="titre" aria-live="polite">
        <strong>{volumeVu ? `Volume ${Math.round(volume * 100)} %` : AMBIANCE}</strong>
        <i aria-hidden><b style={{ width: `${(volumeVu ? volume : progres) * 100}%` }} /></i>
      </span>
      <button type="button" className="suivant" aria-label="Morceau suivant" onClick={suivant}>
        <Suivant />
      </button>
    </div>
  )
}
