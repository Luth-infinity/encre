import { useEffect, useRef, useState } from 'react'
import { AVATARS, avatarDe, type Espece, type Humeur } from '@shared/types'
import { COULEURS } from './poulpe'
import { creerPoulpe2D, type Poulpe2D } from './poulpe2d'

const NOMS: Record<Humeur, string> = {
  repos: 'Au repos', ecoute: 'Écoute', reflechit: 'Réfléchit', bosse: 'Bosse', accord: 'Attend ton accord', fini: 'Fini', note: 'Écrit ses notes'
}

/**
 * La bulle : l'avatar dessiné, en vidéo, qui déborde d'un disque noir, entouré d'un anneau à la couleur
 * de son humeur. Clic = panneau, glisser = déplacer (on suit le pointeur à la
 * main : une zone `drag` d'Electron mangerait le clic), clic droit = menu.
 */
/**
 * Mini-bulle (`?mini=<compte>`) : un autre perso qui travaille sur un fil qu'on
 * ne regarde pas. Même page réduite par le main ; perso, humeur et nombre de
 * fils viennent de l'adresse, puis du canal `mini`.
 */
const PARAMS = new URLSearchParams(location.search)
const MINI = PARAMS.get('mini')

export default function Bulle(): JSX.Element {
  const [humeur, setHumeur] = useState<Humeur>(((MINI && PARAMS.get('humeur')) || 'repos') as Humeur)
  const [nbFils, setNbFils] = useState(Number(PARAMS.get('fils') ?? 0))
  // Tako en argile change de geste et de cadrage avec l'humeur ; lue aussi à la création du dessin.
  const humeurRef = useRef<Humeur>('repos')
  humeurRef.current = humeur
  const [presse, setPresse] = useState(false)
  /** Chaque clic relance l'onde, les gouttes et le rebond (la clé change). */
  const [clic, setClic] = useState(0)
  const [change, setChange] = useState(false)
  const [rebond, setRebond] = useState(false)
  const [espece, setEspece] = useState<Espece | null>(null)
  // La vidéo passe par un canvas : un <video loop> clignotait à chaque tour de boucle.
  const debord = useRef<HTMLCanvasElement>(null)
  const poulpe = useRef<Poulpe2D | null>(null)
  useEffect(() => {
    if (!espece || !debord.current) return
    const p = creerPoulpe2D(debord.current, 'debord', humeurRef.current, espece)
    poulpe.current = p
    return () => { p.detruire(); poulpe.current = null }
  }, [espece])
  useEffect(() => poulpe.current?.humeur(humeur), [humeur])

  useEffect(() => {
    // Le style (argile ou ASCII) : le dessin se refait seul quand il arrive ; le main recharge la bulle s'il change.
    void window.api.etat().then((e) => { document.documentElement.dataset.style = e.reglages.style })
    if (MINI) {
      setEspece((PARAMS.get('espece') ?? 'poulpe') as Espece)
      return window.api.surMini((h, n) => {
        setHumeur(h)
        setNbFils(n)
        setChange(false)
        requestAnimationFrame(() => setChange(true))
      })
    }
    // L'avatar du compte en cours ; le main recharge la bulle quand il change.
    void window.api.etat().then(async (e) => {
      const a = avatarDe(e.comptes.find((c) => c.actif)?.avatar)
      const h = await window.api.humeur()
      // Une vidéo qui déborde du rond (le dessin de l'avatar), jamais de WebGL : un avatar en 3D
      // figeait la bulle au changement de compte (0.7.1).
      setEspece(a.espece)
      setHumeur(h)
    })
    const off = window.api.surHumeur((h) => {
      setHumeur(h)
      // L'anneau pulse à chaque changement d'humeur.
      setChange(false)
      requestAnimationFrame(() => setChange(true))
    })
    return off
  }, [])

  const glisse = useRef<{ x: number; y: number; bouge: boolean } | null>(null)
  const bas = (e: React.PointerEvent): void => {
    if (e.button !== 0) return
    ;(e.target as Element).setPointerCapture(e.pointerId)
    glisse.current = { x: e.screenX, y: e.screenY, bouge: false }
    setPresse(true)
  }
  const bouge = (e: React.PointerEvent): void => {
    const g = glisse.current
    if (!g) return
    // Le relâché s'est perdu (macOS ne l'envoie pas toujours à une fenêtre sans focus,
    // surtout quand l'humeur change au même moment) : sans ça, la bulle restait collée
    // à la souris jusqu'au clic suivant.
    if (!(e.buttons & 1)) { glisse.current = null; setPresse(false); return }
    const dx = e.screenX - g.x, dy = e.screenY - g.y
    if (!g.bouge && Math.hypot(dx, dy) < 4) return
    g.bouge = true
    setPresse(false)
    window.api.bulleDeplacer(dx, dy)
    g.x = e.screenX; g.y = e.screenY
  }
  const haut = (): void => {
    const g = glisse.current
    glisse.current = null
    setPresse(false)
    if (!g) return
    if (g.bouge) window.api.bulleLacher()
    else {
      setClic((n) => n + 1)
      setRebond(false)
      requestAnimationFrame(() => setRebond(true))
      window.api.bulleClic()
    }
  }

  const nom = AVATARS.find((a) => a.espece === espece)?.nom ?? ''
  // Au survol, la mini-bulle dit qui c'est, ce qu'il fait, et ce qu'un clic fera.
  const titre = MINI
    ? `${nom} · ${NOMS[humeur]}${nbFils > 1 ? ` sur ${nbFils} sujets` : ''}
${nbFils > 1 ? 'Clic : choisir le sujet' : 'Clic : y aller'}`
    : NOMS[humeur]
  return (
    <div
      className={`bulle ${MINI ? 'mini' : ''} ${humeur === 'accord' ? 'ping' : ''} ${presse ? 'presse' : ''} ${rebond ? 'clic' : ''} ${change ? 'change' : ''}`}
      style={{ '--mood': COULEURS[humeur] } as React.CSSProperties}
      title={titre}
      onPointerDown={bas}
      onPointerMove={bouge}
      onPointerUp={haut}
      onPointerCancel={() => { glisse.current = null; setPresse(false) }}
      onAnimationEnd={(e) => {
        if (e.animationName === 'change') setChange(false)
        if (e.animationName === 'rebond') setRebond(false)
      }}
      onContextMenu={(e) => { e.preventDefault(); window.api.bulleMenu() }}
    >
      {espece && <canvas ref={debord} className="debord" />}
      {MINI && nbFils > 1 && <span className="nb-fils" aria-label={`${nbFils} sujets en cours`}>{nbFils}</span>}
      {clic > 0 && (
        // La clé change à chaque clic : l'onde et les gouttes repartent de zéro (la vidéo, elle, ne bouge pas).
        <span key={clic} className="eclat">
          <i className="onde" />
          <span className="gouttes">
            {[0, 60, 120, 180, 240, 300].map((a) => <i key={a} style={{ '--a': `${a + 20}deg` } as React.CSSProperties} />)}
          </span>
        </span>
      )}
    </div>
  )
}
