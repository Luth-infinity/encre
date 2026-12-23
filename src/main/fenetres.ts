import { BrowserWindow, powerMonitor, screen, shell } from 'electron'
import { is } from '@electron-toolkit/utils'
import { join } from 'path'
import { fileURLToPath } from 'url'
import { journal } from './journal'

/**
 * Deux fenêtres :
 * - la bulle, petite, transparente, toujours au-dessus, qui ne prend jamais le focus ;
 * - le panneau, qui s'ouvre à côté de la bulle, du côté où il y a de la place.
 */

export const TAILLE_BULLE = 132
const PANNEAU = { largeur: 420, hauteur: 660 }

let bulle: BrowserWindow | null = null
let panneau: BrowserWindow | null = null
/** Le panneau occupe tout l'écran de travail (la bulle se cache, elle ferait doublon). */
let plein = false

const vivante = (f: BrowserWindow | null): BrowserWindow | null => (f && !f.isDestroyed() ? f : null)
export const laBulle = (): BrowserWindow | null => vivante(bulle)
export const lePanneau = (): BrowserWindow | null => vivante(panneau)

function charger(f: BrowserWindow, vue: 'bulle' | 'panneau' | 'lecteur', extra: Record<string, string> = {}): void {
  const query = { vue, ...extra }
  if (is.dev && process.env.ELECTRON_RENDERER_URL) void f.loadURL(`${process.env.ELECTRON_RENDERER_URL}?${new URLSearchParams(query)}`)
  else void f.loadFile(join(__dirname, '../renderer/index.html'), { query })
  f.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) void shell.openExternal(url)
    // Une image locale montrée dans le fil (capture faite par Claude) s'ouvre dans la visionneuse.
    else if (/^file:\/\/.*\.(png|jpe?g|gif|webp|avif|svg)$/i.test(url)) void shell.openPath(fileURLToPath(url))
    return { action: 'deny' }
  })
}

const preferences = { preload: join(__dirname, '../preload/index.js'), sandbox: false, contextIsolation: true }

/**
 * macOS range chaque fenêtre dans un bureau (Spaces) : sans ça, Tako resterait
 * sur le premier et disparaîtrait dès qu'on change de bureau ou qu'une app
 * passe en plein écran.
 */
function surTousLesBureaux(f: BrowserWindow): void {
  if (process.platform === 'darwin') f.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
}

export function creerBulle(): BrowserWindow {
  const zone = screen.getPrimaryDisplay().workArea
  bulle = new BrowserWindow({
    width: TAILLE_BULLE,
    height: TAILLE_BULLE,
    x: zone.x + zone.width - TAILLE_BULLE - 24,
    y: zone.y + zone.height - TAILLE_BULLE - 24,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    skipTaskbar: true,
    hasShadow: false,
    focusable: false,
    alwaysOnTop: true,
    show: false,
    title: 'Encre',
    // macOS : le premier clic agit tout de suite, au lieu de seulement activer Encre.
    acceptFirstMouse: true,
    webPreferences: preferences
  })
  // Au-dessus des fenêtres ordinaires, mais pas d'un jeu en plein écran.
  bulle.setAlwaysOnTop(true, 'floating')
  surTousLesBureaux(bulle)
  bulle.once('ready-to-show', () => bulle?.showInactive())
  charger(bulle, 'bulle')
  // Une bulle qui « disparaît » est souvent un rendu planté : la fenêtre
  // transparente reste là, vide. On la recharge.
  bulle.webContents.on('render-process-gone', (_e, d) => { journal(`bulle : rendu perdu (${d.reason}), rechargée`); laBulle()?.webContents.reload() })
  bulle.webContents.on('unresponsive', () => { journal('bulle : rendu figé, rechargée'); laBulle()?.webContents.reload() })
  bulle.webContents.on('did-fail-load', (_e, code, texte, _url, principal) => {
    if (!principal || code === -3) return // -3 = chargement remplacé par un autre, pas une panne
    journal(`bulle : chargement raté (${texte}), nouvel essai`)
    setTimeout(() => laBulle()?.webContents.reload(), 1000)
  })
  // « Afficher le bureau » (Win+D) réduit aussi la bulle : sans bouton dans la
  // barre des tâches ni focus, elle ne revenait jamais seule.
  bulle.on('minimize', () => { journal('bulle : réduite par le système, ramenée'); setTimeout(() => laBulle()?.restore(), 100) })
  // Revenue de réduction, Windows mis à l'échelle lui rend 135 px au lieu de 132 : on recale.
  bulle.on('restore', () => setTimeout(rangerBulle, 50))
  bulle.on('closed', () => (bulle = null))
  veillerBulle()
  return bulle
}

/** La bulle doit-elle être à l'écran ? Seulement cachée quand le plein écran est devant. */
function bulleAttendue(): boolean {
  const p = lePanneau()
  return !(plein && p?.isVisible() && p.isFocused())
}

/**
 * Sentinelle : la bulle « disparaissait au hasard » (18/11 puis 28/11) et
 * il fallait passer par l'icône près de l'horloge. Windows la fait passer derrière
 * (réveil, verrouillage, Win+D, app en plein écran, explorateur relancé) ou la
 * réduit, et une fenêtre sans focus ni bouton de barre des tâches ne revient pas.
 * Toutes les 3 s, et aussitôt au réveil : on la remet visible, au-dessus, dans l'écran.
 */
let veille: NodeJS.Timeout | null = null
function veillerBulle(): void {
  if (veille) return
  veille = setInterval(() => reparerBulle(false), 3000)
  for (const ev of ['resume', 'unlock-screen', 'user-did-become-active'] as const) {
    powerMonitor.on(ev as 'resume', () => setTimeout(() => reparerBulle(true), 1500))
  }
}

export function reparerBulle(fort: boolean): void {
  const b = laBulle()
  if (!b || !bulleAttendue()) return
  if (b.isMinimized()) { journal('bulle : trouvée réduite, ramenée'); b.restore() }
  if (!b.isVisible()) { journal('bulle : trouvée cachée, ramenée'); b.showInactive() }
  const [x, y] = b.getPosition()
  const zone = screen.getDisplayNearestPoint({ x: x + TAILLE_BULLE / 2, y: y + TAILLE_BULLE / 2 }).workArea
  if (x < zone.x || y < zone.y || x + TAILLE_BULLE > zone.x + zone.width || y + TAILLE_BULLE + placeSous() > zone.y + zone.height) {
    journal('bulle : hors de l’écran, ramenée')
    rangerBulle()
  }
  // Remettre le niveau « au-dessus » : Windows le perd sans rien signaler. Sans focus (moveTop n'active pas).
  if (fort || !b.isAlwaysOnTop()) b.setAlwaysOnTop(true, 'floating')
  // Pas pendant un menu d'Encre ni quand le panneau a la main : la bulle passerait par-dessus le menu.
  if (process.platform === 'win32' && !menuOuvert && !lePanneau()?.isFocused()) b.moveTop()
  for (const f of [...lesMinis(), leLecteur()]) {
    if (!f) continue
    if (f.isMinimized()) f.restore()
    if (!f.isVisible()) f.showInactive()
    if (fort || !f.isAlwaysOnTop()) f.setAlwaysOnTop(true, 'floating')
    if (process.platform === 'win32' && !menuOuvert && !lePanneau()?.isFocused()) f.moveTop()
  }
  placerMinis()
}

let menuOuvert = false
/** Un menu natif d'Encre est ouvert (clic droit sur la bulle) : la sentinelle ne remonte pas la bulle. */
export function menuBulle(oui: boolean): void {
  menuOuvert = oui
}

// Écran débranché, mis en veille ou changé de résolution : la bulle restait
// à l'ancienne place, hors de tout écran.
let ecransSuivis = false
export function suivreEcrans(): void {
  if (ecransSuivis) return
  ecransSuivis = true
  for (const ev of ['display-removed', 'display-added', 'display-metrics-changed'] as const) {
    screen.on(ev as 'display-removed', () => setTimeout(rangerBulle, 500))
  }
}

export function creerPanneau(): BrowserWindow {
  panneau = new BrowserWindow({
    width: PANNEAU.largeur,
    height: PANNEAU.hauteur,
    frame: false,
    transparent: true,
    resizable: false,
    maximizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    show: false,
    title: 'Encre',
    acceptFirstMouse: true,
    // La veille (« Encre ») vit dans le panneau, qui reste caché la plupart du
    // temps : sans ça, Chromium ralentit une fenêtre cachée et l'oreille s'endort.
    webPreferences: { ...preferences, backgroundThrottling: false }
  })
  panneau.setAlwaysOnTop(true, 'floating')
  surTousLesBureaux(panneau)
  // En plein écran, le panneau est une fenêtre comme les autres : s'il passe
  // derrière (clic sur Firefox…), la bulle revient, sinon Tako disparaissait.
  panneau.on('blur', () => { if (plein) { laBulle()?.showInactive(); montrerMinis(true) } })
  panneau.on('focus', () => { if (plein) { laBulle()?.hide(); montrerMinis(false) } })
  charger(panneau, 'panneau')
  panneau.on('closed', () => (panneau = null))
  return panneau
}

/** Place le panneau contre la bulle, du côté de l'écran où il tient. */
function placer(): void {
  const b = laBulle(), p = lePanneau()
  if (!b || !p || plein) return
  const [bx, by] = b.getPosition()
  const zone = screen.getDisplayNearestPoint({ x: bx, y: by }).workArea
  const aGauche = bx + TAILLE_BULLE / 2 > zone.x + zone.width / 2
  const x = aGauche ? bx - PANNEAU.largeur - 4 : bx + TAILLE_BULLE + 4
  const y = Math.min(Math.max(zone.y + 8, by + TAILLE_BULLE - PANNEAU.hauteur), zone.y + zone.height - PANNEAU.hauteur - 8)
  p.setBounds({ x: Math.round(x), y: Math.round(y), width: PANNEAU.largeur, height: PANNEAU.hauteur })
}

/** D'où part l'encre : le centre de la bulle, en coordonnées du panneau. */
function origine(): { x: number; y: number } {
  const p = lePanneau(), b = laBulle()
  if (!p) return { x: 0, y: 0 }
  const [pw, ph] = p.getSize()
  if (!b || plein) return { x: pw / 2, y: ph / 2 }
  const [px, py] = p.getPosition(), [bx, by] = b.getPosition()
  return { x: bx + TAILLE_BULLE / 2 - px, y: by + TAILLE_BULLE / 2 - py }
}

let fermeture: NodeJS.Timeout | null = null

export function ouvrirPanneau(): void {
  const p = lePanneau() ?? creerPanneau()
  if (fermeture) { clearTimeout(fermeture); fermeture = null }
  placer()
  // Le panneau prépare son entrée (encre à zéro) avant de se montrer : pas d'éclair du panneau entier.
  p.webContents.send('ouvert', origine())
  setTimeout(() => {
    p.show()
    p.focus()
  }, 50)
}

function poserPlein(oui: boolean): void {
  const p = lePanneau(), b = laBulle()
  if (!p) return
  plein = oui
  if (oui) {
    const [x, y] = p.getPosition()
    const zone = screen.getDisplayNearestPoint({ x, y }).workArea
    // Plus au-dessus de tout : en grand, c'est une fenêtre de travail comme les autres.
    p.setAlwaysOnTop(false)
    p.setBounds(zone)
    b?.hide()
    montrerMinis(false)
  } else {
    p.setAlwaysOnTop(true, 'floating')
    b?.showInactive()
    montrerMinis(true)
    placer()
  }
  p.webContents.send('plein', oui)
}

export function basculerPlein(): void {
  poserPlein(!plein)
}

/**
 * Fermer le panneau, c'est toujours revenir à la bulle : en plein écran, la
 * bulle est cachée et le panneau n'est plus au premier plan, et la croix
 * faisait tout disparaître.
 */
export function fermerPanneau(): void {
  const p = lePanneau()
  if (!p?.isVisible() || fermeture) return
  // L'encre se résorbe vers la bulle, puis on cache. Filet : on cache quand même si le panneau ne répond pas.
  p.webContents.send('a-fermer', origine())
  fermeture = setTimeout(cacherPanneau, 700)
}

export function cacherPanneau(): void {
  if (fermeture) { clearTimeout(fermeture); fermeture = null }
  lePanneau()?.hide()
  if (plein) poserPlein(false)
  laBulle()?.showInactive()
  montrerMinis(true)
}

export function basculerPanneau(): void {
  const p = lePanneau()
  // Plein écran passé derrière une autre fenêtre : la bulle le ramène devant.
  if (p?.isVisible() && plein && !p.isFocused()) {
    p.show()
    p.focus()
    return
  }
  if (p?.isVisible()) fermerPanneau()
  else ouvrirPanneau()
}

/**
 * Toujours `setBounds` avec la taille fixe, jamais `setPosition` : sous
 * Windows avec un affichage mis à l'échelle (125 %, 150 %), chaque
 * `setPosition` arrondit la taille vers le haut et la bulle gonflait à vue
 * d'œil pendant qu'on la traînait.
 */
function poserBulle(b: BrowserWindow, x: number, y: number): void {
  b.setBounds({ x: Math.round(x), y: Math.round(y), width: TAILLE_BULLE, height: TAILLE_BULLE })
}

export function deplacerBulle(dx: number, dy: number): void {
  const b = laBulle()
  if (!b) return
  const [x, y] = b.getPosition()
  poserBulle(b, x + dx, y + dy)
  placerMinis()
  if (lePanneau()?.isVisible()) placer()
}

/** Au lâcher, la bulle reste où on la pose ; on la ramène seulement si elle dépasse de l'écran. */
export function rangerBulle(): void {
  const b = laBulle()
  if (!b) return
  const [x, y] = b.getPosition()
  // getDisplayNearestPoint ramène sur l'écran le plus proche, même si l'ancien a disparu.
  const zone = screen.getDisplayNearestPoint({ x: x + TAILLE_BULLE / 2, y: y + TAILLE_BULLE / 2 }).workArea
  const nx = Math.min(Math.max(zone.x, x), zone.x + zone.width - TAILLE_BULLE)
  // Avec le lecteur de musique dessous, la bulle remonte d'autant : il reste toujours dans l'écran.
  const ny = Math.min(Math.max(zone.y, y), zone.y + zone.height - TAILLE_BULLE - placeSous())
  poserBulle(b, nx, ny)
  placerMinis()
  if (lePanneau()?.isVisible()) placer()
}

export function aTous(canal: string, ...args: unknown[]): void {
  laBulle()?.webContents.send(canal, ...args)
  lePanneau()?.webContents.send(canal, ...args)
}

/**
 * Les mini-bulles : quand un autre perso (un autre compte Claude) travaille
 * sur un fil qu'on ne regarde pas, il apparaît en petit au-dessus de la bulle,
 * avec son humeur. Une seule grande bulle aurait mélangé les deux persos (elle
 * montrait le dernier compte utilisé). Elles suivent la bulle, se cachent avec
 * elle, et disparaissent quand leur perso a fini.
 */
export const TAILLE_MINI = 80
/** Le rond de la mini-bulle dans sa fenêtre (même proportions que la grande : 96 dans 132). */
const ROND_MINI = Math.round((TAILLE_MINI * 96) / TAILLE_BULLE)
const ECART_MINI = 6

export interface Mini { compte: string; espece: string; humeur: string; fils: number }
const minis = new Map<string, { fenetre: BrowserWindow; mini: Mini }>()
let minisVisibles = true
export const lesMinis = (): BrowserWindow[] => [...minis.values()].map((m) => m.fenetre).filter((f) => !f.isDestroyed())

/** Le compte d'une mini-bulle, d'après la page qui écrit (clic, glisser). Null pour la grande bulle. */
export function compteDeMini(contenu: Electron.WebContents): string | null {
  for (const [compte, m] of minis) if (!m.fenetre.isDestroyed() && m.fenetre.webContents === contenu) return compte
  return null
}

function creerMini(mini: Mini): BrowserWindow {
  const f = new BrowserWindow({
    width: TAILLE_MINI, height: TAILLE_MINI, frame: false, transparent: true, resizable: false, maximizable: false,
    skipTaskbar: true, hasShadow: false, focusable: false, alwaysOnTop: true, show: false, title: 'Encre',
    acceptFirstMouse: true, webPreferences: preferences
  })
  f.setAlwaysOnTop(true, 'floating')
  surTousLesBureaux(f)
  // La même page que la grande bulle, réduite d'un bloc : vidéo, anneau et gestes gardent leurs proportions.
  f.webContents.on('did-finish-load', () => {
    f.webContents.setZoomFactor(TAILLE_MINI / TAILLE_BULLE)
    // Une mise à jour arrivée pendant le chargement s'est perdue : on renvoie l'état du moment.
    const m = minis.get(mini.compte)?.mini
    if (m) f.webContents.send('mini', m.humeur, m.fils)
  })
  f.once('ready-to-show', () => { if (minisVisibles && laBulle()?.isVisible()) f.showInactive() })
  f.on('minimize', () => setTimeout(() => { if (!f.isDestroyed()) f.restore() }, 100))
  f.webContents.on('render-process-gone', () => { if (!f.isDestroyed()) f.webContents.reload() })
  charger(f, 'bulle', { mini: mini.compte, espece: mini.espece, humeur: mini.humeur, fils: String(mini.fils) })
  return f
}

/** Pose les mini-bulles voulues : crée, met à jour (humeur, nombre de sujets), ferme les autres. */
export function poserMinis(voulues: Mini[]): void {
  for (const [compte, m] of minis) {
    if (voulues.some((v) => v.compte === compte)) continue
    if (!m.fenetre.isDestroyed()) m.fenetre.close()
    minis.delete(compte)
  }
  for (const v of voulues) {
    const deja = minis.get(v.compte)
    if (deja && !deja.fenetre.isDestroyed() && deja.mini.espece === v.espece) {
      if (deja.mini.humeur !== v.humeur || deja.mini.fils !== v.fils) deja.fenetre.webContents.send('mini', v.humeur, v.fils)
      deja.mini = v
      continue
    }
    if (deja && !deja.fenetre.isDestroyed()) deja.fenetre.close()
    minis.set(v.compte, { fenetre: creerMini(v), mini: v })
  }
  placerMinis()
}

/**
 * Empilées au-dessus de la bulle, centrées sur elle ; en dessous s'il n'y a
 * pas la place en haut de l'écran (bulle posée tout en haut).
 */
export function placerMinis(): void {
  placerLecteur()
  const b = laBulle()
  if (!b || !minis.size) return
  const [bx, by] = b.getPosition()
  const zone = screen.getDisplayNearestPoint({ x: bx + TAILLE_BULLE / 2, y: by + TAILLE_BULLE / 2 }).workArea
  const marge = (TAILLE_MINI - ROND_MINI) / 2
  // Bord extérieur des anneaux (3 px à 6 px du rond, réduits d'autant sur la mini) : c'est entre eux qu'on garde l'écart.
  const anneau = 6, anneauMini = Math.round((6 * TAILLE_MINI) / TAILLE_BULLE)
  const hautRond = by + (TAILLE_BULLE - 96) / 2
  const basRond = by + (TAILLE_BULLE + 96) / 2
  const pas = ROND_MINI + 2 * anneauMini + ECART_MINI
  const n = minis.size
  const premier = hautRond - anneau - ECART_MINI - anneauMini - ROND_MINI
  const enHaut = premier - (n - 1) * pas - marge >= zone.y
  const x = Math.round(bx + (TAILLE_BULLE - TAILLE_MINI) / 2)
  let i = 0
  for (const m of minis.values()) {
    if (m.fenetre.isDestroyed()) continue
    // En dessous, elles passent après le lecteur de musique s'il est là.
    const rond = enHaut ? premier - i * pas : basRond + anneau + ECART_MINI + anneauMini + (leLecteur() ? LECTEUR.hauteur : 0) + i * pas
    const y = rond - marge
    m.fenetre.setBounds({ x, y: Math.round(y), width: TAILLE_MINI, height: TAILLE_MINI })
    i++
  }
}

/** Les mini-bulles vivent avec la grande : cachées en plein écran, revenues avec elle. */
function montrerMinis(oui: boolean): void {
  minisVisibles = oui
  const l = leLecteur()
  // Le lecteur n'est jamais caché, seulement rendu invisible et traversé par la souris : sous Windows,
  // une fenêtre sans focus cachée puis remontrée perd la sous-fenêtre où Chromium reçoit la souris, et
  // la fenêtre racine jette alors chaque appui (vu le 22/12 : pause et suivant morts après un plein écran).
  if (l) { l.setOpacity(oui ? 1 : 0); l.setIgnoreMouseEvents(!oui) }
  for (const m of minis.values()) {
    if (m.fenetre.isDestroyed()) continue
    if (oui) m.fenetre.showInactive()
    else m.fenetre.hide()
  }
  if (oui) placerMinis()
}

/**
 * Le lecteur de « Musique pour bosser » (Réglages → Général) : une pilule
 * centrée sous la bulle, qui la suit, se cache avec elle en plein écran et ne
 * prend jamais le focus. La musique continue quand il est caché (fenêtre non
 * ralentie). La bulle remonte juste assez pour qu'il tienne dans l'écran.
 */
export const LECTEUR = { largeur: 188, hauteur: 40 }
/** Le haut du lecteur, sous le bas de la fenêtre de la bulle : l’anneau finit ~10 px plus haut, ~8 px d’air (mesuré en capture). */
const SOUS_BULLE = -6
let lecteur: BrowserWindow | null = null
export const leLecteur = (): BrowserWindow | null => vivante(lecteur)
/** Ce que le lecteur prend sous la fenêtre de la bulle. */
const placeSous = (): number => (leLecteur() ? LECTEUR.hauteur + SOUS_BULLE : 0)

export function poserLecteur(oui: boolean): void {
  if (!oui) {
    const l = leLecteur()
    lecteur = null
    l?.close()
    placerMinis()
    return
  }
  if (leLecteur()) return
  const f = new BrowserWindow({
    width: LECTEUR.largeur, height: LECTEUR.hauteur, frame: false, transparent: true, resizable: false, maximizable: false,
    skipTaskbar: true, hasShadow: false, focusable: false, alwaysOnTop: true, show: false, title: 'Encre',
    acceptFirstMouse: true, webPreferences: { ...preferences, backgroundThrottling: false }
  })
  lecteur = f
  f.setAlwaysOnTop(true, 'floating')
  surTousLesBureaux(f)
  f.once('ready-to-show', () => {
    if (f.isDestroyed()) return
    // Toujours montré, invisible si le plein écran a la main (voir `montrerMinis`).
    f.setOpacity(minisVisibles ? 1 : 0)
    f.setIgnoreMouseEvents(!minisVisibles)
    f.showInactive()
  })
  f.on('minimize', () => setTimeout(() => { if (!f.isDestroyed()) f.restore() }, 100))
  f.webContents.on('render-process-gone', () => { if (!f.isDestroyed()) f.webContents.reload() })
  f.on('closed', () => { if (lecteur === f) lecteur = null })
  charger(f, 'lecteur')
  rangerBulle()
}

function placerLecteur(): void {
  const b = laBulle(), l = leLecteur()
  if (!b || !l) return
  const [bx, by] = b.getPosition()
  l.setBounds({ x: Math.round(bx + (TAILLE_BULLE - LECTEUR.largeur) / 2), y: Math.round(by + TAILLE_BULLE + SOUS_BULLE), width: LECTEUR.largeur, height: LECTEUR.hauteur })
}
