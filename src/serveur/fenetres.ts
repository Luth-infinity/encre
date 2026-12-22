/**
 * Remplace `main/fenetres.ts` sans écran : pas de bulle, et le « panneau »
 * est l'ensemble des navigateurs reliés par WebSocket. Tout ce que le `main`
 * envoie au panneau leur part à tous.
 */

type Envoi = (canal: string, ...args: unknown[]) => void
let diffuser: Envoi = () => {}
/** Posé par le serveur WebSocket une fois prêt. */
export const brancherDiffusion = (f: Envoi): void => {
  diffuser = f
}

const rien: any = new Proxy(function () {}, {
  get: (_c, cle) => (cle === 'then' || typeof cle === 'symbol' ? undefined : rien),
  apply: () => rien
})

/** Une fausse fenêtre : `webContents.send` diffuse, le reste ne fait rien. */
const panneau: any = new Proxy(
  {
    webContents: new Proxy({ send: (canal: string, ...args: unknown[]) => diffuser(canal, ...args) }, {
      get: (o, cle) => (cle in o ? (o as any)[cle] : rien)
    }),
    isDestroyed: () => false,
    isVisible: () => true,
    isFocused: () => true
  },
  { get: (o, cle) => (cle in o ? (o as any)[cle] : cle === 'then' ? undefined : rien) }
)

export const TAILLE_BULLE = 132
export const laBulle = (): null => null
export const lePanneau = (): any => panneau
export const creerBulle = (): null => null
export const creerPanneau = (): any => panneau
export function reparerBulle(): void {}
export function menuBulle(): void {}
export function suivreEcrans(): void {}
export function ouvrirPanneau(): void {}
export function basculerPlein(): void {}
export function fermerPanneau(): void {}
export function cacherPanneau(): void {}
export function basculerPanneau(): void {}
export function deplacerBulle(): void {}
export function rangerBulle(): void {}
// Pas de mini-bulles sans bureau : un seul écran, la palette montre qui travaille.
export function poserMinis(): void {}
export function placerMinis(): void {}
export const compteDeMini = (): null => null
export const lesMinis = (): never[] => []
// Pas de lecteur de musique sans bureau : le navigateur du téléphone n'a pas de bulle où le poser.
export const leLecteur = (): null => null
export function poserLecteur(): void {}
export function veillerBulle(): void {}
export const aTous = (canal: string, ...args: unknown[]): void => diffuser(canal, ...args)
