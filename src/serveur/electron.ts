import { createCipheriv, createDecipheriv, randomBytes } from 'crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { homedir, tmpdir } from 'os'
import { dirname, join } from 'path'

/**
 * Remplace le module `electron` quand le cœur d'Encre tourne sans écran
 * (Termux sur Android, ou un serveur). Le `main` reste le même : il ne voit
 * que ce qu'il utilise vraiment (chemins, IPC, secrets) ; la bulle, les menus
 * et les raccourcis globaux n'ont pas de sens ici et ne font rien.
 */

const chemins: Record<string, string> = {}
const donnees = (): string => chemins.userData ?? process.env.ENCRE_DONNEES ?? join(homedir(), '.encre')

const auQuitter: (() => void)[] = []

export const app = {
  isPackaged: false,
  getVersion: (): string => process.env.ENCRE_VERSION ?? '0.0.0',
  getPath(nom: string): string {
    if (chemins[nom]) return chemins[nom]
    switch (nom) {
      case 'userData':
        return donnees()
      case 'appData':
        return dirname(donnees())
      case 'home':
        return homedir()
      case 'documents':
        return join(homedir(), 'Documents')
      case 'downloads':
        return join(homedir(), 'Downloads')
      case 'temp':
        return tmpdir()
      case 'exe':
        return process.execPath
      default:
        return join(donnees(), nom)
    }
  },
  setPath(nom: string, chemin: string): void {
    chemins[nom] = chemin
  },
  setName(): void {},
  whenReady: (): Promise<void> => Promise.resolve(),
  requestSingleInstanceLock: (): boolean => true,
  setLoginItemSettings(): void {},
  show(): void {},
  on(evenement: string, cb: () => void): void {
    if (evenement === 'will-quit') auQuitter.push(cb)
  },
  quit(): void {
    for (const cb of auQuitter) cb()
    process.exit(0)
  },
  dock: undefined
}

/**
 * Pas de DPAPI ni de trousseau : une clé AES tirée au hasard, gardée dans le
 * dossier de données (privé à Termux sur Android). Le fichier des secrets
 * reste illisible sans elle.
 */
function cle(): Buffer {
  const f = join(donnees(), 'cle-secrets')
  if (existsSync(f)) return Buffer.from(readFileSync(f, 'utf-8'), 'base64')
  const k = randomBytes(32)
  mkdirSync(donnees(), { recursive: true })
  writeFileSync(f, k.toString('base64'), { encoding: 'utf-8', mode: 0o600 })
  return k
}

export const safeStorage = {
  isEncryptionAvailable: (): boolean => true,
  encryptString(texte: string): Buffer {
    const iv = randomBytes(12)
    const c = createCipheriv('aes-256-gcm', cle(), iv)
    const chiffre = Buffer.concat([c.update(texte, 'utf-8'), c.final()])
    return Buffer.concat([iv, c.getAuthTag(), chiffre])
  },
  decryptString(b: Buffer): string {
    const d = createDecipheriv('aes-256-gcm', cle(), b.subarray(0, 12))
    d.setAuthTag(b.subarray(12, 28))
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf-8')
  }
}

type Gestion = (e: unknown, ...args: unknown[]) => unknown
/** Les gestionnaires posés par `brancher()` : le serveur WebSocket les appelle. */
export const gestions = new Map<string, Gestion>()
export const ecoutes = new Map<string, Gestion[]>()

export const ipcMain = {
  handle(canal: string, g: Gestion): void {
    gestions.set(canal, g)
  },
  on(canal: string, g: Gestion): void {
    ecoutes.set(canal, [...(ecoutes.get(canal) ?? []), g])
  }
}

export const globalShortcut = {
  register: (): boolean => false,
  isRegistered: (): boolean => false,
  unregister(): void {},
  unregisterAll(): void {}
}

export const nativeTheme = { themeSource: 'system', shouldUseDarkColors: false, on(): void {} }

/** Tout le reste : sans effet, mais sans planter si le `main` y touche. */
const rien: any = new Proxy(function () {}, {
  get: (_c, cle) => (cle === 'then' || typeof cle === 'symbol' ? undefined : rien),
  apply: () => rien,
  construct: () => rien
})

export const BrowserWindow: any = rien
export const Menu: any = rien
export const Tray: any = rien
export const nativeImage: any = rien
export const screen: any = rien
export const powerMonitor: any = rien
export const session: any = rien
export const dialog = {
  showOpenDialog: async () => ({ canceled: true, filePaths: [] as string[] }),
  showMessageBox: async () => ({ response: 1 })
}
export const shell = { openPath: async (): Promise<string> => '', openExternal: async (): Promise<void> => {} }

export default { app, safeStorage, ipcMain, globalShortcut, nativeTheme, BrowserWindow, Menu, Tray, nativeImage, screen, powerMonitor, session, dialog, shell }
