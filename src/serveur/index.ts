/**
 * Encre sans écran : le cœur (`main/`) tourne dans Node seul, sans Electron,
 * et sert l'interface au navigateur. C'est ce qui tourne dans Termux sur un
 * téléphone Android : Claude Code est celui de Termux, les fils et les
 * projets restent sur le téléphone.
 *
 * `node out/serveur/index.js` puis ouvrir l'adresse affichée (jeton compris).
 * Variables : `ENCRE_PORT` (4848), `ENCRE_HOTE` (127.0.0.1), `ENCRE_DONNEES`
 * (~/.encre), `ENCRE_RACINE` (dossier des projets).
 */
import { spawn } from 'child_process'
import { randomBytes, timingSafeEqual } from 'crypto'
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'fs'
import { createServer } from 'http'
import { extname, join, normalize, sep } from 'path'
import { WebSocketServer, type WebSocket } from 'ws'
import { app, ecoutes, gestions } from './electron'
import { brancherDiffusion } from './fenetres'
import { coder, decoder } from './codec'
import '../main/index'
import { journal } from '../main/journal'

declare const __VERSION__: string
process.env.ENCRE_VERSION ??= __VERSION__

// Electron garde l'app en vie après une erreur oubliée ; Node, lui, quitte, et sur le téléphone
// l'interface perd son serveur sans rien dire. On note et on continue.
process.on('uncaughtException', (e) => journal(`erreur non rattrapée : ${e.stack ?? e}`))
process.on('unhandledRejection', (e) => journal(`promesse rejetée : ${(e as Error)?.stack ?? e}`))

const PORT = Number(process.env.ENCRE_PORT) || 4848
const HOTE = process.env.ENCRE_HOTE ?? '127.0.0.1'
const RACINE_WEB = join(__dirname, '../renderer')
const API_WEB = join(__dirname, 'web', 'api-web.js')

/**
 * Sur un téléphone, n'importe quelle app peut joindre `127.0.0.1` : sans le
 * jeton, personne ne fait travailler Claude à ta place. Gardé d'un lancement
 * à l'autre pour que l'onglet déjà ouvert reste relié.
 */
function jeton(): string {
  const f = join(app.getPath('userData'), 'jeton-web')
  if (existsSync(f)) return readFileSync(f, 'utf-8').trim()
  const j = randomBytes(24).toString('base64url')
  mkdirSync(app.getPath('userData'), { recursive: true })
  writeFileSync(f, j, { encoding: 'utf-8', mode: 0o600 })
  return j
}
const JETON = jeton()
const bonJeton = (j: string | null): boolean => {
  if (!j) return false
  const a = Buffer.from(j)
  const b = Buffer.from(JETON)
  return a.length === b.length && timingSafeEqual(a, b)
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.webm': 'video/webm', '.mov': 'video/quicktime', '.mp4': 'video/mp4',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.gz': 'application/gzip'
}

/** La page de l'interface, avec le pont WebSocket chargé avant React. */
function pageAccueil(): string {
  const html = readFileSync(join(RACINE_WEB, 'index.html'), 'utf-8')
  return html.replace('<head>', '<head>\n    <script src="/api-web.js"></script>')
}

const serveur = createServer((req, res) => {
  const chemin = decodeURIComponent((req.url ?? '/').split('?')[0])
  if (chemin === '/' || chemin === '/index.html') {
    res.writeHead(200, { 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-store' })
    return void res.end(pageAccueil())
  }
  const fichier = chemin === '/api-web.js' ? API_WEB : normalize(join(RACINE_WEB, chemin))
  // Rien en dehors du dossier de l'interface.
  if (fichier !== API_WEB && !fichier.startsWith(RACINE_WEB + sep)) return void res.writeHead(403).end()
  if (!existsSync(fichier) || !statSync(fichier).isFile()) return void res.writeHead(404).end()
  res.writeHead(200, { 'Content-Type': TYPES[extname(fichier)] ?? 'application/octet-stream' })
  createReadStream(fichier).pipe(res)
})

const clients = new Set<WebSocket>()
brancherDiffusion((canal, ...args) => {
  const m = coder({ t: 'evt', canal, args })
  for (const c of clients) if (c.readyState === c.OPEN) c.send(m)
})

const ws = new WebSocketServer({ noServer: true })
serveur.on('upgrade', (req, socket, tete) => {
  const url = new URL(req.url ?? '/', 'http://x')
  if (url.pathname !== '/ws' || !bonJeton(url.searchParams.get('jeton'))) {
    socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n')
    return void socket.destroy()
  }
  ws.handleUpgrade(req, socket, tete, (c) => ws.emit('connection', c))
})

ws.on('connection', (c: WebSocket) => {
  clients.add(c)
  journal(`web : navigateur relié (${clients.size})`)
  // L'émetteur d'un événement IPC : certains gestionnaires répondent par `e.sender.send`.
  const evenement = { sender: { send: (canal: string, ...args: unknown[]) => c.send(coder({ t: 'evt', canal, args })) } }
  c.on('message', async (brut) => {
    let m: { t: string; id?: number; canal: string; args: unknown[] }
    try {
      m = decoder(String(brut))
    } catch {
      return
    }
    if (m.t === 'send') {
      for (const g of ecoutes.get(m.canal) ?? []) {
        try {
          await g(evenement, ...m.args)
        } catch (e) {
          journal(`web : ${m.canal} a échoué : ${(e as Error).message}`)
        }
      }
    } else if (m.t === 'invoke') {
      const g = gestions.get(m.canal)
      try {
        if (!g) throw new Error(`canal inconnu : ${m.canal}`)
        c.send(coder({ t: 'reponse', id: m.id, ok: true, valeur: await g(evenement, ...m.args) }))
      } catch (e) {
        c.send(coder({ t: 'reponse', id: m.id, ok: false, erreur: (e as Error).message }))
      }
    }
  })
  c.on('close', () => clients.delete(c))
})

serveur.listen(PORT, HOTE, () => {
  const adresse = `http://${HOTE === '0.0.0.0' ? '127.0.0.1' : HOTE}:${PORT}/#jeton=${JETON}`
  journal(`web : prêt sur ${HOTE}:${PORT}`)
  console.log(`\n  Encre est prêt. Ouvre :\n  ${adresse}\n`)
  // Dans Termux, taper « encre » suffit : l'adresse s'ouvre dans le navigateur du téléphone.
  if ((process.platform as string) === 'android' && !process.env.ENCRE_SANS_NAVIGATEUR) {
    spawn('termux-open-url', [adresse], { stdio: 'ignore', detached: true }).on('error', () => {}).unref()
  }
})
