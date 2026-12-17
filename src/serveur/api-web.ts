import { creerApi } from '../shared/api'
import { coder, decoder } from './codec'

/**
 * `window.api` dans un navigateur : la même table que le preload d'Electron,
 * portée par un WebSocket vers le cœur d'Encre. Chargé avant React.
 */

// Le jeton arrive dans l'adresse (#jeton=…, jamais envoyé au serveur ni gardé dans l'historique).
const fragment = new URLSearchParams(location.hash.slice(1)).get('jeton')
if (fragment) {
  localStorage.setItem('encre-jeton', fragment)
  history.replaceState(null, '', location.pathname + location.search)
}
const jeton = localStorage.getItem('encre-jeton') ?? ''

type Ecouteur = (...v: unknown[]) => void
const ecouteurs = new Map<string, Set<Ecouteur>>()
const attentes = new Map<number, { ok: (v: unknown) => void; ko: (e: Error) => void }>()
let file: string[] = []
let prochain = 1
let socket: WebSocket
let delai = 500

function relier(): void {
  socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?jeton=${encodeURIComponent(jeton)}`)
  socket.onopen = () => {
    delai = 500
    for (const m of file) socket.send(m)
    file = []
    // Reconnecté après une coupure (Termux endormi) : l'état a pu changer.
    for (const cb of ecouteurs.get('__relie') ?? []) cb()
  }
  socket.onmessage = (e) => {
    const m = decoder(String(e.data))
    if (m.t === 'evt') for (const cb of ecouteurs.get(m.canal) ?? []) cb(...m.args)
    else if (m.t === 'reponse') {
      const a = attentes.get(m.id)
      attentes.delete(m.id)
      if (m.ok) a?.ok(m.valeur)
      else a?.ko(new Error(m.erreur))
    }
  }
  socket.onclose = (e) => {
    for (const [, a] of attentes) a.ko(new Error('Encre ne répond plus'))
    attentes.clear()
    if (e.code === 1006 && !jeton) document.body.dataset.sansJeton = '1'
    setTimeout(relier, delai)
    delai = Math.min(delai * 2, 8000)
  }
}

function poster(m: string): void {
  if (socket?.readyState === WebSocket.OPEN) socket.send(m)
  else file.push(m)
}

const api = {
  ...creerApi({
    invoke: (canal, ...args) =>
      new Promise((ok, ko) => {
        const id = prochain++
        attentes.set(id, { ok, ko })
        poster(coder({ t: 'invoke', id, canal, args }))
      }),
    send: (canal, ...args) => poster(coder({ t: 'send', canal, args })),
    recevoir: (canal, cb) => {
      const s = ecouteurs.get(canal) ?? new Set()
      s.add(cb as Ecouteur)
      ecouteurs.set(canal, s)
      return () => s.delete(cb as Ecouteur)
    }
  }),
  /** Un navigateur ne donne pas le chemin d'un fichier glissé : la pièce part par son contenu. */
  cheminFichier: (): string => '',
  web: true as boolean
}

;(window as unknown as { api: typeof api }).api = api
document.documentElement.dataset.web = '1'
relier()
