import { execFile } from 'child_process'
import { powerMonitor } from 'electron'
import { readFileSync } from 'fs'
import { join } from 'path'
import { cheminClaude } from './claude'
import { dossierConfig } from './comptes'
import { journal } from './journal'
import { reglages } from './reglages'

/**
 * Garder le Claude Code de la machine à jour. C'est lui qui sait ce que
 * veulent dire « opus » ou « sonnet » : resté en arrière, il continue de
 * servir l'ancien modèle après la sortie du nouveau. Lancé par Encre, il ne
 * s'est pas mis à jour seul (resté en 2.1.319 quand la 2.1.356 était sortie : Opus 5.5 au lieu de 5.6).
 */

const REGARD = 5 * 60_000
const INTERVALLE = 6 * 60 * 60_000
/** Personne au clavier depuis ce temps (en secondes) : la mise à jour ne fait attendre personne. */
const PAUSE = 3 * 60
/** Un message arrivé pendant la mise à jour l'attend, mais pas indéfiniment. */
const PATIENCE = 2 * 60_000

let enCours: Promise<void> | null = null
let derniere = 0

/** Le programme est remplacé pendant la mise à jour : un tour lancé à ce moment ne le trouverait pas. */
export async function attendreMajClaude(): Promise<void> {
  if (!enCours) return
  let minuteur: ReturnType<typeof setTimeout> | undefined
  await Promise.race([enCours, new Promise<void>((r) => (minuteur = setTimeout(r, PATIENCE)))])
  clearTimeout(minuteur)
}

/** L'utilisateur a coupé les mises à jour dans Claude Code même : son choix passe avant le nôtre. */
function refusee(): boolean {
  const cles = ['DISABLE_AUTOUPDATER', 'DISABLE_UPDATES']
  const oui = (v: unknown): boolean => ['1', 'true', 'yes', 'on'].includes(String(v ?? '').toLowerCase())
  if (cles.some((c) => oui(process.env[c]))) return true
  try {
    const env = (JSON.parse(readFileSync(join(dossierConfig(), 'settings.json'), 'utf-8')) as { env?: Record<string, unknown> }).env
    return cles.some((c) => oui(env?.[c]))
  } catch {
    return false
  }
}

function lancer(chemin: string, args: string[]): Promise<string> {
  // Comme pour un tour : les variables d'une session Claude Code parente n'ont rien à faire ici.
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^CLAUDE/.test(k)))
  return new Promise((resoudre, rejeter) => {
    // Pas de délai : couper une installation au milieu laisserait la machine sans Claude Code.
    execFile(chemin, args, { env, windowsHide: true }, (e, sortie, erreurs) =>
      e ? rejeter(new Error(`${erreurs || sortie || e.message}`.trim().slice(-300))) : resoudre(sortie.trim())
    )
  })
}

const version = async (): Promise<string> => {
  const c = cheminClaude()
  return c ? (await lancer(c, ['--version'])).split(' ')[0] : 'introuvable'
}

/** `claude update` : il passe lui-même par le bon installeur (npm, natif, Homebrew). */
export function mettreAJourClaude(): Promise<void> {
  if (enCours) return enCours
  const chemin = cheminClaude()
  if (!chemin) return Promise.resolve()
  derniere = Date.now()
  enCours = (async () => {
    const avant = await version()
    await lancer(chemin, ['update'])
    const apres = await version()
    journal(avant === apres ? `Claude Code ${apres} : déjà à jour` : `Claude Code mis à jour : ${avant} → ${apres}`)
  })()
    .catch((e) => journal(`mise à jour de Claude Code impossible : ${String(e)}`))
    .finally(() => (enCours = null))
  return enCours
}

export function surveillerClaude(occupe: () => boolean): void {
  // Sous Termux, le Claude Code publié peut ne plus tourner d'une version à l'autre : on n'y touche pas seul.
  if (process.platform === 'android') return
  setInterval(() => {
    if (!reglages().majClaude || Date.now() - derniere < INTERVALLE || occupe() || refusee()) return
    // Sans écran (serveur), pas de mesure d'inactivité : l'absence de tour suffit.
    const inactif: unknown = powerMonitor.getSystemIdleTime?.()
    if (typeof inactif === 'number' && inactif < PAUSE) return
    void mettreAJourClaude()
  }, REGARD)
}
