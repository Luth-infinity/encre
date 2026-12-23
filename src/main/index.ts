import './avant'
import { app, BrowserWindow, dialog, globalShortcut, ipcMain, Menu, nativeImage, nativeTheme, screen, shell, Tray } from 'electron'
import { readFileSync } from 'fs'
import { join } from 'path'
import { VOIX, VOIX_GEMINI, type Etat, type Cite, type Evenement, type Humeur, type Mode, type PieceJointe, type Reglages, type Reponse, type VoixEleven } from '@shared/types'
import type { CommandeMusique, EtatMusique } from '@shared/api'
import * as agent from './agent'
import * as comptes from './comptes'
import { etatClaude, noterConnexion, reprendrePathDuShell } from './claude'
import {
  aTous, basculerPanneau, basculerPlein, cacherPanneau, compteDeMini, creerBulle, fermerPanneau, creerPanneau, deplacerBulle, laBulle, leLecteur, lePanneau, lesMinis, poserLecteur, menuBulle, ouvrirPanneau, poserMinis, rangerBulle, suivreEcrans
} from './fenetres'
import * as fils from './fils'
import { journal } from './journal'
import { mettreAJourClaude, surveillerClaude } from './maj-claude'
import * as outils from './outils'
import * as projets from './projets'
import * as reglages from './reglages'
import * as updates from './updates'
import { attentePrete, creerVoix, estEleven, estGemini, prechaufferAttentes, quandMuet, QuotaEleven, QuotaGemini, synthetiser, voixEleven } from './voix'

/**
 * Encre : une bulle toujours au-dessus, un panneau de chat branché sur le
 * Claude Code de la machine. Ce fichier fait le démarrage et les échanges
 * avec les deux fenêtres.
 */

app.setName('Encre')
if (!app.requestSingleInstanceLock()) app.quit()
app.on('second-instance', () => ouvrirPanneau())

// Ctrl+Alt+Espace est souvent pris (PowerToys, dictée) et Ctrl+Alt = AltGr sur
// un clavier AZERTY (Ctrl+Alt+E tape €) : on prend le premier libre.
const RACCOURCIS: [string, string][] = [
  ['Control+Shift+Space', 'Ctrl+Maj+Espace'],
  ['Control+Shift+Alt+Space', 'Ctrl+Maj+Alt+Espace']
]
/** Parler, comme VoiceType (Alt+Maj+R) : E pour Encre. Jamais Ctrl+Alt (AltGr en AZERTY). */
const RACCOURCIS_PARLER: [string, string][] = [
  ['Alt+Shift+E', 'Alt+Maj+E'],
  ['Control+Shift+E', 'Ctrl+Maj+E']
]
let toucheParler = 'aucun'

/** Ouvre l'écoute, ou envoie ce qui a été dit. Le panneau peut rester fermé : la bulle montre qu'Encre écoute. */
/**
 * L'icône près de l'horloge : quoi qu'il arrive à la bulle (cachée derrière
 * un plein écran, fenêtre perdue), on retrouve Tako d'un clic.
 */
let zoneNotif: Tray | null = null
function poserIcone(): void {
  const image = nativeImage.createFromPath(join(dossierAssets(), 'icon.png'))
  const petite = image.resize({ width: 16, height: 16, quality: 'best' })
  petite.addRepresentation({ scaleFactor: 2, width: 32, height: 32, buffer: image.resize({ width: 32, height: 32, quality: 'best' }).toPNG() })
  zoneNotif = new Tray(petite)
  zoneNotif.setToolTip('Encre · Tako')
  zoneNotif.on('click', retrouverTako)
  menuNotif()
}
/** Cmd+H cache toute l'app, bulle comprise : on la réaffiche, ramenée dans l'écran. */
function retrouverTako(): void {
  if (process.platform === 'darwin') app.show()
  laBulle()?.showInactive()
  rangerBulle()
  ouvrirPanneau()
}
/** Refait à chaque mise à jour prête : elle s'y propose. */
function menuNotif(): void {
  zoneNotif?.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'Ouvrir Tako', click: retrouverTako },
      { label: 'Parler', click: () => dicter(false) },
      ...(majPrete ? [{ label: `Mettre à jour (version ${majPrete})`, click: () => void updates.installer() }] : []),
      { type: 'separator' },
      { label: 'Quitter Encre', click: () => app.quit() }
    ])
  )
}

function dicter(mainsLibres: boolean): void {
  ;(lePanneau() ?? creerPanneau()).webContents.send('dicter', mainsLibres)
}
let raccourci = 'aucun'
let majPrete: string | null = null

let humeur: Humeur = 'repos'
let retourRepos: NodeJS.Timeout | null = null
function changerHumeur(h: Humeur): void {
  humeur = h
  if (retourRepos) clearTimeout(retourRepos)
  // « Fini » reste quelques secondes, le temps de le voir, puis il se repose.
  if (h === 'fini') retourRepos = setTimeout(() => changerHumeur('repos'), 6000)
  aTous('humeur', h)
}

/**
 * Plusieurs projets peuvent travailler à la fois, sur plusieurs comptes (donc
 * plusieurs persos). Chaque perso a sa bulle : la grande pour le compte du fil
 * ouvert, une mini-bulle au-dessus pour chaque autre perso au travail. Chacune
 * montre l'humeur la plus pressante de SES fils (une autorisation d'abord).
 */
const humeurs = new Map<string, Humeur>()
const RANG: Partial<Record<Humeur, number>> = { accord: 3, bosse: 2, reflechit: 1, note: 0.5 }
/** Le compte (donc le perso) d'un fil. */
function compteDeFil(id: string): string {
  const p = projets.trouver(id)
  return comptes.compteDu(p ? projets.compteVoulu(p) : undefined)
}
/** Les fils au travail de ce compte, le plus pressant d'abord. */
function filsDuCompte(compte: string): string[] {
  return [...humeurs].filter(([id]) => compteDeFil(id) === compte).sort((a, b) => (RANG[b[1]] ?? 0) - (RANG[a[1]] ?? 0)).map(([id]) => id)
}
const humeurDuCompte = (compte: string): Humeur | null => humeurs.get(filsDuCompte(compte)[0] ?? '') ?? null
/** Un perso qui vient de finir garde sa mini-bulle 6 s (« fini »), le temps qu'on le voie, puis elle part. */
const finis = new Map<string, { projet: string; jusqua: number }>()
let minuteurMinis: NodeJS.Timeout | null = null
function majMinis(): void {
  const actif = comptes.actif()
  const voulus = new Set([...humeurs.keys()].map(compteDeFil))
  for (const [c, f] of finis) if (f.jusqua > Date.now()) voulus.add(c); else finis.delete(c)
  voulus.delete(actif)
  poserMinis([...voulus].map((c) => ({
    compte: c,
    espece: comptes.avatarDu(c).espece,
    humeur: humeurDuCompte(c) ?? 'fini',
    fils: filsDuCompte(c).length
  })))
  if (minuteurMinis) clearTimeout(minuteurMinis)
  const prochain = Math.min(...[...finis.values()].map((f) => f.jusqua))
  if (Number.isFinite(prochain)) minuteurMinis = setTimeout(majMinis, prochain - Date.now() + 50)
}
function humeurDe(projet: string, h: Humeur): void {
  if (RANG[h]) humeurs.set(projet, h)
  else humeurs.delete(projet)
  const compte = compteDeFil(projet)
  if (h === 'fini') finis.set(compte, { projet, jusqua: Date.now() + 6000 })
  else if (RANG[h]) finis.delete(compte)
  // La grande bulle ne bouge que pour son perso : le geste d'un autre compte va à sa mini-bulle.
  // Un fil qui repasse au repos n'efface pas le « fini » qu'un autre fil du même perso vient de montrer.
  const vive = humeurDuCompte(compte)
  if (compte === comptes.actif() && !(!vive && h === 'repos' && humeur === 'fini')) changerHumeur(vive ?? h)
  majMinis()
  publierEtat()
}
/** Le compte affiché a changé : la grande bulle reprend l'humeur de son perso, les mini-bulles se redistribuent. */
function redistribuerHumeurs(): void {
  changerHumeur(humeurDuCompte(comptes.actif()) ?? 'repos')
  majMinis()
}

function etat(): Etat {
  return {
    projets: projets.projets(),
    actif: projets.actifId(),
    claude: etatClaude(),
    comptes: comptes.comptes(),
    enCours: agent.projetsEnCours(),
    attend: [...humeurs].filter(([, h]) => h === 'accord').map(([id]) => id),
    reglages: reglages.reglages(),
    version: app.getVersion(),
    majPrete,
    toucheParler,
    limites: agent.limitesConnues()
  }
}
const publierEtat = (): void => lePanneau()?.webContents.send('etat', etat())

/** Note l'événement dans le fil du projet et le montre au panneau. */
function diffuser(projet: string, ev: Evenement): void {
  fils.noter(projet, ev)
  lePanneau()?.webContents.send('evenement', projet, ev)
}

async function ajouterProjet(): Promise<void> {
  const p = lePanneau()
  const r = p
    ? await dialog.showOpenDialog(p, { title: 'Dossier du projet', properties: ['openDirectory'] })
    : await dialog.showOpenDialog({ title: 'Dossier du projet', properties: ['openDirectory'] })
  if (!r.canceled && r.filePaths[0]) projets.ajouter(r.filePaths[0])
  publierEtat()
}

/** Lancer Encre à l'ouverture de session. Seulement l'app installée : en développement, ce serait electron.exe. */
function appliquerDemarrage(r: Reglages): void {
  if (!app.isPackaged) return
  app.setLoginItemSettings({ openAtLogin: r.demarrage, args: ['--demarrage'] })
}

/** Libre est un brouillon : il repart à vide (fil et session) chaque fois qu'on y revient. */
function viderLibre(): void {
  const l = projets.projets().find((x) => x.libre)
  if (!l) return
  fils.vider(l.id)
  projets.modifier(l.id, { session: null })
}

/**
 * `relance` : le tour qui suit une création de projet depuis Libre. La
 * demande est déjà dans le fil déplacé : on ne la réaffiche pas.
 */
/**
 * Ce que Claude reçoit quand on répond à des passages : chacun en citation
 * Markdown suivi de ce qu'on y répond, puis le message. On peut en cumuler
 * plusieurs (répondre à la question 1, puis à la 2, en un seul envoi).
 */
function citer(citations: Cite[] | undefined, texte: string): string {
  const liste = (citations ?? []).filter((c) => c.passage.trim())
  if (!liste.length) return texte
  const blocs = liste.map((c) => {
    const cite = c.passage.trim().split('\n').map((l) => `> ${l}`).join('\n')
    return c.reponse?.trim() ? `${cite}\n\n${c.reponse.trim()}` : cite
  })
  const intro = liste.length > 1 ? 'Je réponds à plusieurs passages de ta réponse, chacun suivi de ma réponse :' : 'Je réponds à ce passage de ta réponse :'
  // Le champ du bas est un message neutre : sans ce « Par ailleurs », Claude le lirait comme la réponse au dernier passage.
  const suite = texte.trim() && liste.every((c) => c.reponse?.trim()) ? `Par ailleurs :\n${texte}` : texte
  return [`${intro}\n${blocs.join('\n\n')}`, suite].filter((x) => x.trim()).join('\n\n')
}

/**
 * Les messages écrits pendant un tour qui n'ont pas pu y être glissés (il se
 * terminait) : ils partent dans l'ordre dès qu'il est fini.
 */
const suivants = new Map<string, { texte: string; pieces: PieceJointe[] }[]>()
/**
 * Les projets dont le tour a commencé à la voix : seul leur fin rend le micro
 * (« tour-fini »), pas celle d'un autre projet qui travaillait derrière.
 */
const vocaux = new Set<string>()

/** Bascule sur ce compte (limites, avatar, voix suivent). Faux si rien à changer. */
/**
 * Clic sur la mini-bulle d'un perso : un seul fil au travail (ou qui vient de
 * finir) → on y va ; plusieurs → la palette s'ouvre sur « <Perso> travaille sur ».
 */
function clicMini(compte: string): void {
  const ids = filsDuCompte(compte)
  if (ids.length > 1) {
    ouvrirPanneau()
    lePanneau()?.webContents.send('palette-fils', comptes.avatarDu(compte).nom, ids)
    return
  }
  const id = ids[0] ?? finis.get(compte)?.projet
  if (!id) return void ouvrirPanneau()
  ouvrirProjet(id)
  publierEtat()
  lePanneau()?.webContents.send('fil-change', id)
  ouvrirPanneau()
}

function passerSur(id: string): boolean {
  if (id === comptes.actif() || !comptes.choisir(id)) return false
  noterConnexion(true)
  agent.oublierLimites()
  publierEtat()
  // L'autre compte a peut-être un autre avatar : la bulle le relit au chargement.
  laBulle()?.webContents.reload()
  redistribuerHumeurs()
  const p = projets.actif()
  if (p && comptes.comptes().find((c) => c.actif)?.connecte) void agent.lireLimites(p).then(publierEtat)
  return true
}
/** Ouvre un fil : son compte (son perso) revient avec lui (son fil y garde son cache). Un compte retiré est ignoré. */
function ouvrirProjet(id: string): void {
  projets.choisir(id)
  const p = projets.trouver(id)
  const compte = p && projets.compteVoulu(p)
  if (compte && comptes.compteDu(compte) === compte) passerSur(compte)
}

/**
 * `cible` : le projet où envoyer (par défaut celui qu'on regarde). Les
 * relances (Libre qui déménage, messages en attente) visent leur projet même
 * si l'utilisateur est parti ailleurs entre-temps.
 */
function envoyer(texte: string, pieces: PieceJointe[], voix: boolean, relance?: string, citations?: Cite[], cible?: string, essai = false): void {
  const p = cible ? projets.trouver(cible) : projets.actif()
  const cites = citations?.filter((c) => c.passage.trim()).map((c) => ({ passage: c.passage.trim(), reponse: c.reponse?.trim() || undefined }))
  if (!p || (!texte.trim() && !pieces.length && !cites?.some((c) => c.reponse))) return
  const moi = (pendant?: boolean): Evenement => ({
    type: 'moi', texte, pieces: pieces.length ? pieces.map((x) => x.nom) : undefined, voix: voix || undefined,
    citations: cites?.length ? cites : undefined, pendant
  })
  // Tako travaille déjà sur ce projet : le message rejoint son tour (comme
  // dans Claude Code), ou attend la fin s'il est trop tard pour l'y glisser.
  // Les autres projets, eux, travaillent en parallèle.
  if (agent.enCours(p.id)) {
    if (!relance) diffuser(p.id, moi(true))
    const message = relance ?? citer(cites, texte)
    if (!agent.glisser(p.id, message, pieces)) suivants.set(p.id, [...(suivants.get(p.id) ?? []), { texte: message, pieces }])
    return
  }
  if (!relance) diffuser(p.id, moi())
  if (voix) vocaux.add(p.id)
  // Le perso de ce fil est fixé au premier message : sinon il suivait le dernier compte utilisé
  // ailleurs, et un sujet lancé avec Tako repartait avec Momo.
  if (!p.libre && !p.compte) projets.modifier(p.id, { compte: comptes.compteDu(projets.compteVoulu(p)) })
  const compteDuTour = comptes.compteDu(projets.compteVoulu(projets.trouver(p.id) ?? p))
  const audio = (mp3: Buffer): void => lePanneau()?.webContents.send('audio', mp3.toString('base64'))
  // En mode Parler, un silence de plusieurs secondes sonne comme une panne :
  // une courte phrase d'attente (« Je regarde. ») le comble, comme dans Iris.
  let parle = false
  const attente = voix
    ? setTimeout(() => {
        const mp3 = parle ? null : attentePrete()
        if (mp3) audio(mp3)
      }, 1800)
    : null
  /** Le projet que Tako a créé ou ouvert pendant ce tour. */
  let ouvert: string | null = null
  /** Le tour a buté sur la limite du compte, ou sur une session introuvable. */
  let bute: string | undefined
  void agent
    .envoyer(
      p,
      relance ?? citer(cites, texte),
      {
        evenement: (ev) => {
          if (ev.type === 'texte') parle = true
          if (ev.type === 'fin') bute = ev.erreur
          diffuser(p.id, ev)
          // Vérification du parcours Libre : personne pour cliquer, on trace et on autorise.
          if (process.env.ENCRE_VERIF_LIBRE && ev.type !== 'texte') {
            journal(`verif ${p.nom} ${ev.type} ${JSON.stringify(ev).slice(0, 240)}`)
            if (ev.type === 'demande') agent.repondre(ev.demande.id, 'oui')
          }
        },
        humeur: (h) => humeurDe(p.id, h),
        projets: publierEtat,
        // Le projet ouvert par Tako ne prend l'écran que si on regardait celui-ci.
        ouvert: (id) => {
          ouvert = id
          if (projets.actifId() === p.id) ouvrirProjet(id)
        },
        audio,
        limites: publierEtat
      },
      { pieces, voix: voix ? reglages.voixDu(compteDuTour) : undefined }
    )
    .then(() => {
      if (attente) clearTimeout(attente)
      fils.ecrire()
      // Depuis Libre, Tako a créé (ou ouvert) un projet : la conversation y
      // déménage, Libre repart à vide, et le travail commence là-bas tout de suite.
      if (p.libre && !relance && ouvert && ouvert !== p.id) {
        const arrivee = ouvert
        vocaux.delete(p.id)
        fils.deplacer(p.id, arrivee)
        projets.modifier(p.id, { session: null })
        publierEtat()
        lePanneau()?.webContents.send('fil-change', arrivee)
        const suite = `Ce projet vient d’être ouvert depuis Libre pour cette demande : « ${texte} ». Mets-toi au travail.`
        return void envoyer(texte, pieces, voix, suite, undefined, arrivee)
      }
      // Tako a ouvert un sujet pour cette demande : l'ancien fil reste à sa
      // place, la demande repart dans le sujet neuf (session vierge, fil léger).
      const sujet = ouvert && ouvert !== p.id ? projets.trouver(ouvert) : null
      // Un sujet neuf ouvert dans un autre projet (« nouveau sujet dans X ») suit le même chemin.
      const neuf = !!sujet?.parent && fils.fil(sujet.id).every((b) => b.type === 'info')
      if (!p.libre && !relance && sujet && (neuf || projets.racineDe(sujet).id === projets.racineDe(p).id)) {
        vocaux.delete(p.id)
        diffuser(sujet.id, moi())
        publierEtat()
        if (projets.actifId() === sujet.id) lePanneau()?.webContents.send('fil-change', sujet.id)
        const suite = `Ce sujet vient d’être ouvert pour cette demande : « ${texte} ». Mets-toi au travail.`
        return void envoyer(texte, pieces, voix, suite, undefined, sujet.id)
      }
      // Limite atteinte : un autre compte connecté prend la suite, sans rien retaper.
      // Une seule bascule par message (`essai`), sinon deux comptes à sec se renverraient la balle.
      const message = relance ?? citer(cites, texte)
      if (!essai && (bute === agent.LIMITE || bute === agent.INTROUVABLE)) {
        const avant = comptes.compteDu(projets.compteVoulu(p))
        const autre = bute === agent.LIMITE ? comptes.comptes().find((c) => c.connecte && c.id !== avant) : null
        if (autre) {
          if (!p.libre) projets.modifier(p.id, { compte: autre.id })
          if (projets.actifId() === p.id) passerSur(autre.id)
          diffuser(p.id, { type: 'info', texte: `Limite atteinte : je continue sur le compte ${autre.nom}` })
        }
        if (autre || bute === agent.INTROUVABLE) return void envoyer(texte, pieces, voix, message, undefined, p.id, true)
      }
      // Déjà affichés dans le fil : ils partent sans y revenir.
      const tout = suivants.get(p.id) ?? []
      suivants.delete(p.id)
      if (tout.length) {
        const message = tout.map((s) => s.texte).join('\n\n')
        return void envoyer(message, tout.flatMap((s) => s.pieces), false, message, undefined, p.id)
      }
      publierEtat()
      if (vocaux.delete(p.id)) lePanneau()?.webContents.send('tour-fini')
    })
  publierEtat()
}

const HALLUCINATIONS = [
  /sous-titr/i, /amara\.org/i, /merci d'avoir regard/i, /abonnez-vous/i, /^\W*(musique|rires?)\W*$/i, /^\W*$/
]

/** La transcription du mode Parler, chez Groq (Whisper large v3 turbo) : la clé reste dans le main. */
async function transcrire(audio: ArrayBuffer): Promise<{ texte?: string; erreur?: string }> {
  const cle = reglages.cleGroq()
  if (!cle) return { erreur: 'Il manque la clé Groq : ajoute-la dans les réglages (⚙).' }
  const corps = new FormData()
  corps.append('file', new Blob([audio], { type: 'audio/webm' }), 'question.webm')
  corps.append('model', 'whisper-large-v3-turbo')
  corps.append('language', 'fr')
  corps.append('temperature', '0')
  try {
    const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${cle}` },
      body: corps,
      signal: AbortSignal.timeout(30000)
    })
    if (res.status === 401) return { erreur: 'Clé Groq refusée : change-la dans les réglages (⚙).' }
    if (res.status === 429) return { erreur: 'Quota Groq atteint, réessaie dans un instant.' }
    if (!res.ok) return { erreur: `Transcription impossible (erreur ${res.status}).` }
    const texte = String(((await res.json()) as { text?: string }).text ?? '').trim()
    // Sur un souffle ou un bruit, Whisper invente des génériques de vidéo.
    if (HALLUCINATIONS.some((h) => h.test(texte))) {
      journal(`transcription ignorée : « ${texte.slice(0, 80)} »`)
      return { texte: '' }
    }
    return { texte }
  } catch (e) {
    journal(`transcription : ${String(e)}`)
    return { erreur: 'Transcription impossible : pas de réseau ?' }
  }
}

const dossierAssets = (): string => (app.isPackaged ? join(process.resourcesPath, 'assets') : join(__dirname, '../../assets'))

function brancher(): void {
  ipcMain.handle('etat', () => etat())
  ipcMain.handle('humeur', () => humeur)
  ipcMain.handle('fil', (_e, id: string) => fils.fil(id))

  ipcMain.on('envoyer', (_e, texte: string, pieces: PieceJointe[] = [], voix = false, citations?: Cite[]) =>
    envoyer(texte, pieces, voix, undefined, Array.isArray(citations) ? citations : undefined)
  )
  // Le panneau s'ouvre : les limites lues il y a plus d'une minute sont relues (hors tour, le tour les donne seul).
  ipcMain.on('limites', () => {
    const p = projets.actif()
    const l = agent.limitesConnues()
    if (!p || agent.enCours() || (l && Date.now() - l.lu < 60000)) return
    void agent.lireLimites(p).then(publierEtat)
  })
  ipcMain.on('arreter', () => {
    const p = projets.actifId()
    if (p) agent.arreter(p)
  })
  ipcMain.on('repondre', (_e, id: string, r: Reponse) => agent.repondre(id, r))
  ipcMain.handle('commandes', () => {
    const p = projets.actif()
    return p ? agent.commandes(p) : []
  })

  ipcMain.on('mode', (_e, mode: Mode) => {
    const p = projets.actif()
    if (!p) return
    projets.modifier(p.id, { mode })
    void agent.changerMode(p.id, mode)
    publierEtat()
  })
  ipcMain.on('nouvelle', () => {
    const p = projets.actif()
    if (p && !agent.enCours(p.id)) {
      projets.modifier(p.id, { session: null })
      fils.vider(p.id)
    }
    publierEtat()
  })
  ipcMain.on('ajouter-projet', () => void ajouterProjet())

  // Le hub : ouvrir un projet, ou le retirer (menu natif sur la carte).
  // Changer de projet ne coupe rien : les tours en cours continuent derrière.
  ipcMain.on('choisir-projet', (_e, id: string) => {
    if (projets.trouver(id)?.libre && !agent.enCours(id)) viderLibre()
    ouvrirProjet(id)
    publierEtat()
  })
  // « Nouveau projet » du hub : même chemin que l'outil creer_projet du chat
  // (Documents/Encre/Projets/<nom> + un CLAUDE.md qui porte le contexte).
  ipcMain.handle('creer-projet', (_e, nom: string, contexte: string) => {
    if (!nom.trim()) return null
    const p = projets.creer(nom.trim(), contexte.trim() || `Projet ${nom.trim()}.`)
    projets.choisir(p.id)
    publierEtat()
    return p.id
  })
  // Un sujet dans le projet ouvert : conversation neuve, même dossier et mêmes outils.
  ipcMain.handle('creer-sujet', (_e, parent: string, nom: string) => {
    const s = projets.creerSujet(parent, nom)
    publierEtat()
    return s?.id ?? null
  })
  ipcMain.on('renommer', (_e, id: string, nom: string) => {
    const n = nom.trim()
    if (!n || projets.trouver(id)?.libre) return
    projets.modifier(id, { nom: n })
    publierEtat()
  })
  ipcMain.on('ranger', (_e, id: string) => {
    if (!agent.rangerMaintenant(id)) journal(`rangement de ${projets.trouver(id)?.nom ?? id} : rien à ranger`)
  })
  // Renommer, ouvrir le dossier, supprimer : menu natif au clic droit, menu maison sur le ⋯ des sujets.
  const actionCarte = (id: string, action: string): void => {
    const p = lePanneau(), pr = projets.trouver(id)
    if (!p || !pr || pr.libre) return
    if (action === 'renommer') p.webContents.send('renommer', id)
    else if (action === 'dossier') void shell.openPath(pr.dossier)
    else if (action === 'supprimer' && !agent.enCours(id)) {
      for (const s of projets.sujetsDe(id)) fils.vider(s.id)
      projets.retirer(id)
      outils.oublierJetons(id)
      fils.vider(id)
      publierEtat()
    }
  }
  ipcMain.on('carte-action', (_e, id: string, action: string) => actionCarte(id, action))
  ipcMain.on('menu-carte', (_e, id: string) => {
    const p = lePanneau(), pr = projets.trouver(id)
    if (!p || !pr || pr.libre) return
    Menu.buildFromTemplate([
      { label: 'Renommer…', click: () => actionCarte(id, 'renommer') },
      { label: 'Ouvrir le dossier', click: () => actionCarte(id, 'dossier') },
      { type: 'separator' },
      {
        label: pr.parent ? 'Supprimer ce sujet…' : 'Retirer d’Encre…',
        enabled: !agent.enCours(id),
        // Rien ne se supprimait sans confirmation, même un projet entier (audit du 18/11).
        click: () => void dialog.showMessageBox(p, {
          type: 'warning',
          buttons: ['Annuler', pr.parent ? 'Supprimer le sujet' : 'Retirer le projet'],
          defaultId: 0, cancelId: 0,
          message: pr.parent ? `Supprimer le sujet « ${pr.nom} » ?` : `Retirer « ${pr.nom} » d’Encre ?`,
          detail: pr.parent ? 'Sa conversation est effacée. Le dossier du projet ne bouge pas.' : 'Ses sujets et conversations sont effacés d’Encre. Le dossier et ses fichiers restent sur le disque.'
        }).then((r) => r.response === 1 && actionCarte(id, 'supprimer'))
      }
    ]).popup({ window: p })
  })

  // Réglages : la clé Groq ne repart jamais vers le panneau, seulement sa présence.
  ipcMain.on('reglages', (_e, champs: Partial<Reglages>) => {
    const { cleGroq: _ignore, cleGemini: _ignore2, cleEleven: _ignore3, ...reste } = champs
    const r = reglages.modifier(reste)
    if ('demarrage' in reste) appliquerDemarrage(r)
    if ('voix' in reste) void prechaufferAttentes({ voix: r.voix, dossier: '' })
    // La bulle et les mini-bulles ne suivent pas l'état : rechargées, elles relisent le style.
    if ('style' in reste) for (const f of [laBulle(), ...lesMinis(), leLecteur()]) f?.webContents.reload()
    if ('musique' in reste) poserLecteur(r.musique)
    if ('volumeMusique' in reste) leLecteur()?.webContents.send('musique-volume', r.volumeMusique)
    publierEtat()
  })
  // La clé Gemini : enregistrée, Tako passe à une voix Gemini ; retirée, il revient à Edge.
  ipcMain.handle('cle-gemini', async (_e, cle: string | null) => {
    try {
      // Le format des clés Google change (pas toujours « AIza… ») : on demande
      // directement à Google si la clé marche, plutôt que de deviner.
      if (cle) {
        const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', {
          headers: { 'x-goog-api-key': cle },
          signal: AbortSignal.timeout(10000)
        }).catch(() => null)
        if (!res) return 'Impossible de joindre Google : vérifie ta connexion.'
        if (res.status === 400 || res.status === 401 || res.status === 403) return 'Google refuse cette clé : vérifie que tu l’as copiée en entier.'
        if (!res.ok) journal(`clé Gemini : vérification ${res.status}, enregistrée quand même`)
      }
      reglages.poserCleGemini(cle)
      const r = reglages.reglages()
      if (cle && !estGemini(r.voix)) reglages.modifier({ voix: VOIX_GEMINI[0].id })
      if (!cle && estGemini(r.voix)) reglages.modifier({ voix: VOIX[0].id })
      void prechaufferAttentes({ voix: reglages.reglages().voix, dossier: '' })
      publierEtat()
      return null
    } catch (e) {
      return String((e as Error).message)
    }
  })
  // La clé ElevenLabs : vérifiée en listant les voix du compte ; enregistrée,
  // Tako prend la première de ces voix (Lucas choisit ensuite dans la liste).
  ipcMain.handle('cle-eleven', async (_e, cle: string | null) => {
    try {
      let premiere: string | undefined
      if (cle) {
        const liste = await voixEleven(cle.trim())
        premiere = liste[0]?.id
        cle = cle.trim()
      }
      reglages.poserCleEleven(cle)
      const r = reglages.reglages()
      if (cle && premiere && !estEleven(r.voix)) reglages.modifier({ voix: premiere })
      if (!cle && estEleven(r.voix)) reglages.modifier({ voix: VOIX[0].id })
      publierEtat()
      return null
    } catch (e) {
      return String((e as Error).message)
    }
  })
  ipcMain.handle('voix-eleven', async (): Promise<{ voix: VoixEleven[]; erreur?: string }> => {
    // Vérification sans clé : une liste aussi longue que celle d'un vrai compte.
    if (process.env.ENCRE_VERIF_VOIX) {
      const noms = ['Rachel', 'Adam', 'Bella', 'Josh', 'Charlotte', 'George', 'Lily', 'Daniel', 'Sarah', 'Brian', 'Alice', 'Bill', 'Jessica', 'Eric', 'Laura', 'Liam', 'Matilda', 'Will', 'River', 'Chris']
      return {
        voix: [
          { id: 'eleven:moi1', nom: 'Ma voix douce', aide: 'Ma voix', perso: true },
          { id: 'eleven:moi2', nom: 'Narratrice', aide: 'Créée', perso: true },
          ...noms.map((n, i) => ({ id: `eleven:${n}`, nom: n, aide: i % 2 ? 'Homme · grave' : 'Femme · calme', perso: false }))
        ]
      }
    }
    try {
      return { voix: await voixEleven() }
    } catch (e) {
      return { voix: [], erreur: String((e as Error).message) }
    }
  })
  // « Tester » dans les réglages : une phrase de Tako avec la voix choisie, rendue en base64.
  // Gardée en mémoire par voix : réécouter ne coûte pas une requête du quota Gemini.
  const essais = new Map<string, string>()
  ipcMain.handle('essai-voix', async (_e, voix: string): Promise<{ son?: string; erreur?: string }> => {
    // Le modèle ElevenLabs change le rendu : un essai par voix et par modèle.
    const cle = voix.startsWith('eleven:') ? `${voix}|${reglages.reglages().modeleEleven}` : voix
    const deja = essais.get(cle)
    if (deja) return { son: deja }
    try {
      const son = (await synthetiser('Salut, moi c’est Tako ! Dis-moi sur quoi on bosse, et je m’y mets tout de suite.', { voix, dossier: '' }, { secours: false })).toString('base64')
      essais.set(cle, son)
      return { son }
    } catch (e) {
      journal(`essai de voix : ${String(e)}`)
      if (e instanceof QuotaGemini) return { erreur: e.pourLucas }
      if (e instanceof QuotaEleven) return { erreur: 'Plus de crédits ElevenLabs ce mois-ci.' }
      return { erreur: 'La voix n’a pas répondu. Réessaie dans un instant.' }
    }
  })
  // « Créer la voix de Tako » : une description → une voix Gemini sur mesure, choisie aussitôt.
  ipcMain.handle('creer-voix', async (_e, description: string): Promise<{ son?: string; erreur?: string }> => {
    try {
      const nombre = reglages.reglages().voixPerso.length + 1
      const nom = nombre === 1 ? 'Tako' : `Tako ${nombre}`
      const { id, echantillon } = await creerVoix(description.trim(), nom)
      const v = { id, nom, description: description.trim(), creee: Date.now() }
      reglages.modifier({ voixPerso: [v, ...reglages.reglages().voixPerso], voix: `gemini:${id}` })
      journal(`voix créée : ${id}`)
      publierEtat()
      return { son: echantillon ?? undefined }
    } catch (e) {
      if (e instanceof QuotaGemini) return { erreur: e.pourLucas }
      return { erreur: String((e as Error).message ?? e) }
    }
  })
  ipcMain.on('oublier-voix', (_e, id: string) => {
    const r = reglages.reglages()
    reglages.modifier({ voixPerso: r.voixPerso.filter((v) => v.id !== id), ...(r.voix === `gemini:${id}` ? { voix: VOIX_GEMINI[0].id } : {}) })
    publierEtat()
  })
  ipcMain.handle('cle-groq', (_e, cle: string | null) => {
    try {
      reglages.poserCleGroq(cle)
      publierEtat()
      return null
    } catch (e) {
      return String((e as Error).message)
    }
  })

  // Mode Parler.
  ipcMain.handle('transcrire', (_e, audio: ArrayBuffer) => transcrire(audio))
  ipcMain.handle('modele-veille', () => {
    try {
      return readFileSync(join(dossierAssets(), 'veille', 'vosk-fr.tar.gz'))
    } catch {
      // Modèle absent : la veille se tait, le bouton micro reste.
      return null
    }
  })
  // La veille a entendu « Encre » : Encre écoute, mains libres (l'écoute se ferme sur un silence).
  ipcMain.on('veille-mot', () => {
    journal('veille : « Tako » entendu')
    dicter(true)
  })
  // Pendant un échange à la voix, Échap l'annule de partout, comme dans VoiceType :
  // le panneau, souvent caché, ne reçoit pas les touches.
  ipcMain.on('echange', (_e, oui: boolean) => {
    if (oui && !globalShortcut.isRegistered('Escape')) globalShortcut.register('Escape', () => lePanneau()?.webContents.send('annuler-dictee'))
    if (!oui && globalShortcut.isRegistered('Escape')) globalShortcut.unregister('Escape')
  })
  ipcMain.on('ecoute', (_e, oui: boolean) => {
    if (oui) changerHumeur('ecoute')
    else if (humeur === 'ecoute') changerHumeur('repos')
  })
  ipcMain.on('noter', (_e, ligne: string) => journal(`panneau : ${String(ligne).slice(0, 300)}`))

  // Outils du projet.
  ipcMain.handle('comptes-figma', () => outils.comptesFigma())
  ipcMain.handle('serveurs-dossier', (_e, id: string) => {
    const p = projets.trouver(id)
    return p ? outils.serveursDuDossier(p.dossier) : []
  })
  // Un sujet n'a pas d'outils à lui : tout se range sur son projet, que le tour lit.
  ipcMain.on('projet-figma', (_e, id: string, serveurs: string[]) => {
    const p = projets.trouver(id)
    if (p) projets.modifier(projets.racineDe(p).id, { figma: serveurs })
    publierEtat()
  })
  ipcMain.handle('jeton', (_e, id: string, nom: string, valeur: string | null) => {
    const t = projets.trouver(id)
    if (!t) return 'Projet introuvable.'
    const p = projets.racineDe(t)
    try {
      projets.modifier(p.id, { jetons: outils.poserJeton(p, nom, valeur) })
      publierEtat()
      return null
    } catch (e) {
      return String((e as Error).message)
    }
  })
  ipcMain.handle('relier-figma', (_e, nom: string) => outils.relierFigma(nom))
  // Les outils de Claude Code (Notion, Linear…) : leur état, et une console pour les connecter.
  ipcMain.handle('outils-machine', (_e, id: string) => {
    const p = projets.trouver(id)
    return p ? outils.outilsMachine(projets.racineDe(p).dossier) : []
  })
  ipcMain.handle('catalogue-outils', () => outils.CATALOGUE)
  ipcMain.handle('capturer-fenetre', async (e) => (await e.sender.capturePage()).toDataURL())
  ipcMain.handle('retirer-outil', (_e, id: string, nom: string) => {
    const p = projets.trouver(id)
    return outils.retirerOutil(nom, p ? projets.racineDe(p).dossier : projets.racine())
  })
  ipcMain.handle('connecter-outil', (_e, id: string, nom: string, url?: string) => {
    const p = projets.trouver(id)
    return outils.connecterOutil(nom, p ? projets.racineDe(p).dossier : projets.racine(), url)
  })

  // Comptes Claude. Changer de compte ne coupe pas les tours en cours : ils
  // finissent sur l'ancien, les suivants partent sur le nouveau.
  ipcMain.on('installer-maj', () => void updates.installer())
  // Le compte choisi devient celui du fil ouvert (projet ou sujet) : on le retrouve en y revenant,
  // et les autres sujets gardent le leur (Momo sur l'un, Tako sur l'autre).
  ipcMain.on('compte-choisir', (_e, id: string) => {
    const p = projets.actif()
    if (p && !p.libre) projets.modifier(p.id, { compte: id })
    passerSur(id)
    publierEtat()
  })
  // Ajouter puis connecter : la fenêtre de connexion s'ouvre, la réponse dit si ça a marché.
  ipcMain.handle('compte-ajouter', (_e, nom: string) => {
    const id = comptes.ajouter(nom)
    publierEtat()
    return id
  })
  ipcMain.handle('compte-connecter', async (_e, id: string) => {
    const erreur = await comptes.connecter(id)
    if (!erreur && comptes.actif() === id) {
      noterConnexion(true)
      agent.oublierLimites()
    }
    publierEtat()
    return erreur
  })
  ipcMain.on('compte-avatar', (_e, id: string, avatar: string) => {
    comptes.choisirAvatar(id, avatar)
    publierEtat()
    if (comptes.actif() === id) laBulle()?.webContents.reload()
    majMinis()
  })
  ipcMain.on('compte-retirer', (_e, id: string) => {
    const etaitActif = comptes.actif() === id
    comptes.retirer(id)
    if (etaitActif) agent.oublierLimites()
    publierEtat()
  })

  ipcMain.on('fermer-panneau', () => fermerPanneau())
  ipcMain.on('fermer-fini', () => cacherPanneau())
  ipcMain.on('plein-ecran', () => basculerPlein())

  // Bulle : clic = panneau, glisser = déplacer, clic droit = menu.
  // Mini-bulle : clic = aller au fil de ce perso, ou choisir parmi les siens s'il en a plusieurs.
  ipcMain.on('bulle-clic', (e) => {
    const compte = compteDeMini(e.sender)
    if (compte) clicMini(compte)
    else basculerPanneau()
  })
  ipcMain.on('bulle-deplacer', (_e, dx: number, dy: number) => deplacerBulle(dx, dy))
  ipcMain.on('bulle-lacher', () => rangerBulle())
  // La musique joue dans la fenêtre du lecteur, cachée en plein écran : le main relaie entre elle et le panneau.
  let musique: EtatMusique | null = null
  ipcMain.on('musique-etat', (_e, m: EtatMusique) => { musique = m; lePanneau()?.webContents.send('musique-etat', m) })
  ipcMain.handle('musique-lire', () => musique)
  ipcMain.on('musique-commande', (_e, c: CommandeMusique) => leLecteur()?.webContents.send('musique-commande', c))
  ipcMain.on('bulle-menu', (e) => {
    // Le menu s'ouvre sur la bulle cliquée, grande ou mini.
    const b = BrowserWindow.fromWebContents(e.sender) ?? laBulle()
    if (!b) return
    menuBulle(true)
    Menu.buildFromTemplate([
      { label: 'Ouvrir Encre', click: () => ouvrirPanneau() },
      {
        label: `Parler (${toucheParler})`,
        click: () => dicter(false)
      },
      { label: `Ouvrir : ${raccourci}`, enabled: false },
      ...(majPrete
        ? [{ label: `Installer la version ${majPrete}`, click: () => void updates.installer() } as Electron.MenuItemConstructorOptions]
        : []),
      { type: 'separator' },
      { label: 'Quitter', click: () => app.quit() }
    ]).popup({ window: b, callback: () => menuBulle(false) })
  })
}

void app.whenReady().then(() => {
  journal(`démarrage ${app.getVersion()}`)
  reprendrePathDuShell()
  // Sur macOS, sans menu, Cmd+C, Cmd+V et Cmd+A ne marchent plus dans la
  // saisie : le menu (invisible, le Dock est caché) porte ces raccourcis.
  Menu.setApplicationMenu(
    process.platform === 'darwin'
      ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }])
      : null
  )
  // Tako vit dans la bulle et près de l'horloge : pas d'icône dans le Dock.
  app.dock?.hide()
  brancher()
  viderLibre()
  outils.remonterDesSujets()
  if (process.env.ENCRE_ICONE) return void icone(process.env.ENCRE_ICONE)
  creerBulle()
  poserLecteur(reglages.reglages().musique)
  suivreEcrans()
  creerPanneau()
  poserIcone()
  // Gemini muet (quota) : le panneau le dit, la réponse reste écrite.
  quandMuet((s) => lePanneau()?.webContents.send('voix-muette', s))
  // Encre range une session : Tako écrit ses notes dans la bulle.
  agent.quandRange((id, oui) => humeurDe(id, oui ? 'note' : 'repos'))
  const libre = RACCOURCIS.find(([acc]) => globalShortcut.register(acc, () => basculerPanneau()))
  raccourci = libre?.[1] ?? 'aucun'
  const parler = RACCOURCIS_PARLER.find(([acc]) => globalShortcut.register(acc, () => dicter(false)))
  toucheParler = parler?.[1] ?? 'aucun'
  journal(`raccourcis : ${raccourci}, parler ${toucheParler}`)
  const r = reglages.reglages()
  appliquerDemarrage(r)
  // Les phrases d'attente du mode Parler, prêtes avant qu'on en ait besoin.
  void prechaufferAttentes({ voix: r.voix, dossier: '' })
  updates.surveiller((v) => {
    majPrete = v
    menuNotif()
    publierEtat()
  })
  if (process.env.ENCRE_VERIF_MAJ_CLAUDE) void mettreAJourClaude()
  if (!process.env.ENCRE_VERIF) surveillerClaude(agent.occupe)
  if (process.env.ENCRE_VERIF) void verifier(process.env.ENCRE_VERIF)
})

/**
 * `ENCRE_ICONE=<fichier.png>` : dessine le poulpe en 512 px sur un disque et
 * l'enregistre, pour l'icône de l'app et de l'installeur. Puis quitte.
 */
async function icone(sortie: string): Promise<void> {
  const { BrowserWindow } = await import('electron')
  const { writeFileSync } = await import('fs')
  const f = new BrowserWindow({
    width: 512, height: 512, show: false, frame: false, transparent: true, useContentSize: true,
    webPreferences: { offscreen: true, preload: join(__dirname, '../preload/index.js'), sandbox: false }
  })
  const url = process.env.ELECTRON_RENDERER_URL
  const avatar = process.env.ENCRE_ICONE_AVATAR ?? 'tako'
  // ENCRE_ICONE_HUMEUR + ENCRE_ICONE_IMAGES=n : n images d'une humeur, pour voir une animation sans écran.
  const humeur = process.env.ENCRE_ICONE_HUMEUR ?? ''
  if (url) await f.loadURL(`${url}?vue=icone&avatar=${avatar}&humeur=${humeur}`)
  else await f.loadFile(join(__dirname, '../renderer/index.html'), { query: { vue: 'icone', avatar, humeur } })
  await new Promise((r) => setTimeout(r, 2500))
  const images = Number(process.env.ENCRE_ICONE_IMAGES) || 1
  for (let n = 0; n < images; n++) {
    if (n) await new Promise((r) => setTimeout(r, 450))
    writeFileSync(images > 1 ? sortie.replace(/\.png$/, `-${n}.png`) : sortie, (await f.webContents.capturePage()).toPNG())
  }
  journal(`icône enregistrée : ${sortie}`)
  app.quit()
}

/**
 * Vérification sans écran : `ENCRE_VERIF=<dossier> ENCRE_VERIF_SORTIE=<dossier>`
 * ajoute le projet, ouvre le panneau, envoie un vrai message à Claude et
 * enregistre une capture de la bulle et du panneau, puis quitte.
 * `ENCRE_VERIF_ETAPES=sans-claude` s'arrête avant le message (captures de l'interface seules).
 */
async function verifier(dossier: string): Promise<void> {
  const sortie = process.env.ENCRE_VERIF_SORTIE ?? dossier
  // ENCRE_VERIF_THEME=dark|light : captures dans l'autre thème sans toucher au réglage du système.
  if (process.env.ENCRE_VERIF_THEME) nativeTheme.themeSource = process.env.ENCRE_VERIF_THEME as 'dark' | 'light'
  const attendre = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))
  const { writeFileSync } = await import('fs')
  const capturer = async (nom: string): Promise<void> => {
    // Le panneau se cache quand il perd le focus (l'Encre où l'on travaille passe devant) : on le remontre sans le lui prendre.
    if (lePanneau() && !lePanneau()!.isVisible()) {
      lePanneau()!.showInactive()
      await attendre(300)
    }
    for (const [f, n] of [[laBulle(), 'bulle'], [lePanneau(), 'panneau']] as const) {
      // Une fenêtre cachée (la bulle, en plein écran) ne se capture pas : capturePage ne rendrait jamais la main.
      if (!f?.isVisible()) continue
      // Masquée par une autre fenêtre, elle n'est plus peinte : la capture sortait blanche. On force le rendu le temps de la prise.
      f.webContents.setBackgroundThrottling(false)
      f.webContents.invalidate()
      await attendre(250)
      writeFileSync(join(sortie, `${nom}-${n}.png`), (await f.webContents.capturePage()).toPNG())
    }
  }
  const js = (code: string): Promise<unknown> | undefined => lePanneau()?.webContents.executeJavaScript(code)
  // La connexion d'un autre compte : la fenêtre vierge doit s'ouvrir sur la page de Claude (personne pour s'y connecter).
  if (process.env.ENCRE_VERIF_CONNEXION) {
    const id = comptes.ajouter('Essai')
    void comptes.connecter(id).then((e) => journal(`verif connexion : ${e ?? 'connecté'}`))
    await attendre(9000)
    const f = BrowserWindow.getAllWindows().find((w) => w.getTitle() !== 'Encre' && w !== laBulle() && w !== lePanneau())
    journal(`verif connexion : fenêtre ${f ? f.webContents.getURL().slice(0, 120) : 'absente'}`)
    if (f) writeFileSync(join(sortie, 'c-connexion.png'), (await f.webContents.capturePage()).toPNG())
    f?.close()
    await attendre(5000)
    comptes.retirer(id)
    return app.quit()
  }
  if (process.env.ENCRE_VERIF_VOIX) {
    reglages.poserCleEleven('verif')
    reglages.modifier({ voix: 'eleven:Josh' })
  }
  const p = projets.ajouter(dossier)
  projets.modifier(p.id, { mode: (process.env.ENCRE_VERIF_MODE as Mode) || 'demander', session: null })
  // ENCRE_VERIF_MINIS=1 : deux persos au travail. Un compte factice (Momo) sur deux sujets, Tako sur un
  // troisième : la grande bulle garde Tako, Momo passe en mini-bulle « 2 » ; clic dessus = palette sur
  // ses deux sujets ; ouvrir l'un d'eux fait passer Momo en grand et Tako en mini.
  if (process.env.ENCRE_VERIF_MINIS) {
    const { mkdirSync } = await import('fs')
    const momo = comptes.ajouter('Essai')
    const dos = comptes.dossierDu(momo)!
    mkdirSync(dos, { recursive: true })
    writeFileSync(join(dos, '.credentials.json'), '{}')
    comptes.choisirAvatar(momo, 'momo')
    comptes.choisirAvatar(comptes.PRINCIPAL, 'tako')
    const a = projets.creerSujet(p.id, 'Refonte accueil')!
    const b = projets.creerSujet(p.id, 'Ticket 142')!
    const c = projets.creerSujet(p.id, 'Page tarifs')!
    projets.modifier(a.id, { compte: comptes.PRINCIPAL })
    projets.modifier(b.id, { compte: momo })
    projets.modifier(c.id, { compte: momo })
    ouvrirProjet(a.id)
    humeurDe(a.id, 'reflechit')
    humeurDe(b.id, 'bosse')
    humeurDe(c.id, 'accord')
    publierEtat()
    cacherPanneau()
    // capturePage échoue parfois (UnknownVizError) : on réessaie, et le compte factice est retiré quoi qu'il arrive
    // (ses dossiers sont des jonctions vers le vrai ~/.claude, à ne jamais laisser traîner).
    const photo = async (f: BrowserWindow, fichier: string): Promise<void> => {
      for (let i = 0; i < 6; i++) {
        try { writeFileSync(join(sortie, fichier), (await f.webContents.capturePage()).toPNG()); return } catch { await attendre(500) }
      }
      journal(`verif minis : ${fichier} non capturée`)
    }
    try {
      const etapes = async (nom: string): Promise<void> => {
        await attendre(3500)
        const bulle = laBulle()!
        journal(`verif minis ${nom} : actif ${comptes.actif()}, bulle ${JSON.stringify(bulle.getBounds())}, minis ${lesMinis().map((m) => `${m.webContents.getURL().split('?')[1]} ${JSON.stringify(m.getBounds())}`).join(' | ')}`)
        for (let i = 0; i < 5; i++) { try { await bulle.webContents.capturePage(); break } catch { await attendre(500) } }
        await attendre(800)
        await photo(bulle, `${nom}-bulle.png`)
        let i = 0
        for (const m of lesMinis()) await photo(m, `${nom}-mini${i++}.png`)
      }
      await etapes('m1')
      clicMini(momo)
      await attendre(1500)
      await capturer('m2-palette')
      await js(`document.querySelector('.perso-fils [data-fil="Ticket 142"]')?.click()`)
      await attendre(1500)
      await capturer('m3-ticket')
      cacherPanneau()
      await etapes('m3')
      humeurDe(b.id, 'fini')
      humeurDe(c.id, 'repos')
      humeurDe(a.id, 'fini')
      await etapes('m4-fini')
      await attendre(7000)
      journal(`verif minis après 6 s : ${lesMinis().length} mini-bulle(s)`)
    } finally {
      comptes.retirer(momo)
    }
    return app.quit()
  }
  // ENCRE_VERIF_LECTEUR=1 : la musique pour bosser. La bulle est posée tout en bas : elle doit remonter
  // pour laisser le lecteur dans l'écran. Puis la lecture avance, suivant, molette, pause, et Réglages.
  if (process.env.ENCRE_VERIF_LECTEUR) {
    cacherPanneau()
    const b = laBulle()!
    const zone = screen.getDisplayNearestPoint({ x: b.getBounds().x, y: b.getBounds().y }).workArea
    // À gauche : loin de la bulle de l'Encre qui tourne, sinon les clics système tomberaient sur son lecteur.
    b.setBounds({ ...b.getBounds(), x: zone.x + 300, y: zone.y + zone.height - 132 })
    reglages.modifier({ musique: true, volumeMusique: 0.4 })
    poserLecteur(true)
    publierEtat()
    await attendre(5000)
    const l = leLecteur()
    const lb = l?.getBounds()
    journal(`verif lecteur : bulle ${JSON.stringify(laBulle()!.getBounds())}, lecteur ${JSON.stringify(lb)}, bas de l'écran ${zone.y + zone.height} → ${lb && lb.y + lb.height <= zone.y + zone.height ? 'ok' : 'DÉBORDE'}`)
    const lire = (): Promise<unknown> | undefined => l?.webContents.executeJavaScript(
      `JSON.stringify({ piste: JSON.parse(localStorage.getItem('musique') ?? '{}').piste, titre: document.querySelector('.lecteur strong')?.textContent, joue: document.querySelector('.lecteur')?.classList.contains('joue'), barre: document.querySelector('.lecteur .titre b')?.style.width })`)
    const photo = async (f: BrowserWindow | null, fichier: string): Promise<void> => {
      if (!f) return
      for (let i = 0; i < 6; i++) {
        try { f.webContents.invalidate(); await attendre(250); writeFileSync(join(sortie, fichier), (await f.webContents.capturePage()).toPNG()); return } catch { await attendre(500) }
      }
      journal(`verif lecteur : ${fichier} non capturée`)
    }
    journal(`verif lecteur départ : ${await lire()}`)
    // Fondu enchaîné : on saute à 9 s de la fin ; au milieu, les deux morceaux jouent, puis seul le suivant reste.
    const pistesAudio = (): Promise<unknown> | undefined => l?.webContents.executeJavaScript(
      `JSON.stringify((window.lecteurAudios ?? []).map((a) => ({ lit: !a.paused, volume: Math.round(a.volume * 1000) / 1000, t: Math.round(a.currentTime) })))`)
    await l?.webContents.executeJavaScript(`(() => { const a = (window.lecteurAudios ?? []).find((x) => !x.paused); if (a) a.currentTime = a.duration - 9 })()`)
    await attendre(5000)
    journal(`verif lecteur fondu enchaîné (milieu) : ${await lire()} ${await pistesAudio()}`)
    await attendre(7000)
    journal(`verif lecteur fondu enchaîné (après) : ${await lire()} ${await pistesAudio()}`)
    await photo(l, 'l1-lecteur.png')
    await photo(laBulle(), 'l1-bulle.png')
    // Un vrai clic de souris (appui puis relâché), pas un .click() en JavaScript : c'est le chemin réel.
    const cliquer = async (sel: string): Promise<void> => {
      const r = await l?.webContents.executeJavaScript(`(() => { const b = document.querySelector('${sel}').getBoundingClientRect(); return [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)] })()`) as [number, number]
      if (!r) return
      const [x, y] = r
      l!.webContents.sendInputEvent({ type: 'mouseMove', x, y })
      l!.webContents.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 })
      await attendre(80)
      l!.webContents.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 })
    }
    await cliquer('.lecteur .jouer')
    await attendre(1000)
    journal(`verif lecteur vrai clic pause : ${await lire()}`)
    await cliquer('.lecteur .jouer')
    await attendre(1000)
    journal(`verif lecteur vrai clic reprise : ${await lire()}`)
    await cliquer('.lecteur .suivant')
    await attendre(2500)
    journal(`verif lecteur suivant : ${await lire()}`)
    // La souris de Windows elle-même : `sendInputEvent` entre directement dans la page et passe à côté de ce
    // que Windows fait d'une fenêtre qui ne prend pas le focus (chez Lucas, ces clics-là ne marchaient pas).
    // Le main ne doit pas attendre PowerShell en synchrone : il traiterait les messages de la fenêtre après coup.
    const clicsSysteme = async (quand: string): Promise<void> => {
      if (process.platform !== 'win32' || !l) return
      const { execFile } = await import('child_process')
      await l.webContents.executeJavaScript(`(() => { if (window.vus) return; window.vus = []; for (const t of ['pointerover', 'pointerout', 'pointermove', 'pointerdown', 'pointerup', 'click']) document.addEventListener(t, (e) => { const n = t + ':' + (e.target.closest?.('button')?.className ?? e.target.className ?? '-'); if (window.vus.at(-1) !== n) window.vus.push(n) }, true) })()`)
      const vus = (): Promise<string> => l.webContents.executeJavaScript('JSON.stringify(window.vus.splice(0))') as Promise<string>
      const clic = async (sel: string): Promise<string> => {
        const [x, y] = await l.webContents.executeJavaScript(`(() => { const b = document.querySelector('${sel}').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2] })()`) as [number, number]
        const lb2 = l.getBounds()
        const ech = screen.getDisplayMatching(lb2).scaleFactor
        const px = Math.round((lb2.x + x) * ech), py = Math.round((lb2.y + y) * ech)
        const ps = `Add-Type 'using System; using System.Runtime.InteropServices; public class M { [DllImport("user32.dll")] public static extern bool SetProcessDPIAware(); [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y); [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, IntPtr e); [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(POINT p); [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, System.Text.StringBuilder s, int n); public struct POINT { public int X, Y; } }'; [M]::SetProcessDPIAware() | Out-Null; [M]::SetCursorPos(${px}, ${py}) | Out-Null; Start-Sleep -Milliseconds 500; $p = New-Object M+POINT; $p.X = ${px}; $p.Y = ${py}; $h = [M]::WindowFromPoint($p); $c = New-Object System.Text.StringBuilder 256; [M]::GetClassName($h, $c, 256) | Out-Null; Write-Output "$h $c"; [M]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 80; [M]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero)`
        const sous = await new Promise<string>((ok) => execFile('powershell', ['-NoProfile', '-Command', ps], { windowsHide: true }, (_e, out) => ok(String(out).trim())))
        await attendre(1200)
        return `sous le curseur ${sous} (lecteur ${l.getNativeWindowHandle().readUInt32LE(0)})`
      }
      for (const [nom, sel] of [['pause', '.lecteur .jouer'], ['reprise', '.lecteur .jouer'], ['suivant', '.lecteur .suivant']]) {
        const sous = await clic(sel)
        journal(`verif lecteur clic système ${quand} ${nom} : ${await lire()} événements ${await vus()} ${sous}`)
      }
    }
    // Le cas de tous les jours : on écrit dans le panneau, il a le focus, puis on clique sur la pilule.
    if (process.env.ENCRE_VERIF_PANNEAU) { ouvrirPanneau(); await attendre(1500); lePanneau()?.focus(); await attendre(500) }
    await clicsSysteme('au départ')
    await l?.webContents.executeJavaScript(`document.querySelector('.lecteur').dispatchEvent(new WheelEvent('wheel', { deltaY: -100, bubbles: true }))`)
    await attendre(300)
    journal(`verif lecteur molette : ${await lire()}`)
    await photo(l, 'l2-volume.png')
    await attendre(1500)
    journal(`verif lecteur volume gardé : ${reglages.reglages().volumeMusique}`)
    await l?.webContents.executeJavaScript(`document.querySelector('.lecteur .jouer').click()`)
    await attendre(1000)
    journal(`verif lecteur pause : ${await lire()}`)
    await photo(l, 'l3-pause.png')
    journal(`verif lecteur avant panneau : bulle ${JSON.stringify(laBulle()!.getBounds())}`)
    ouvrirPanneau()
    await attendre(1500)
    await js(`document.querySelector('[data-vue=reglages]')?.click()`)
    await attendre(1200)
    await js(`document.querySelector('.volume-musique')?.scrollIntoView({ block: 'center' })`)
    await attendre(400)
    await capturer('l4-reglages')
    journal(`verif lecteur après réglages : bulle ${JSON.stringify(laBulle()!.getBounds())}`)
    // Plein écran : la pilule se cache avec la bulle, l'en-tête la commande.
    await js(`document.querySelector('[data-vue=reglages]')?.click()`)
    await attendre(600)
    await js(`document.querySelector('[data-action=plein]')?.click()`)
    await attendre(1500)
    const entete = (): Promise<string> => js(`JSON.stringify({ texte: document.querySelector('.musique-entete .titre')?.textContent ?? null, joue: document.querySelector('.musique-entete')?.classList.contains('joue') })`) as Promise<string>
    journal(`verif lecteur plein : lecteur ${leLecteur()?.getOpacity() ? 'visible' : 'invisible'}, en-tête ${await entete()}`)
    await capturer('l5-plein')
    await js(`document.querySelector('.musique-entete .jouer')?.click()`)
    await attendre(1000)
    journal(`verif lecteur plein relance : lecteur ${await lire()}, en-tête ${await entete()}`)
    await js(`document.querySelector('.musique-entete .suivant')?.click()`)
    await attendre(1000)
    journal(`verif lecteur plein suivant : lecteur ${await lire()}, en-tête ${await entete()}`)
    await capturer('l6-plein-joue')
    // Retour du plein écran : la pilule a été cachée puis remontrée. Ses clics doivent toujours passer.
    await js(`document.querySelector('[data-action=plein]')?.click()`)
    await attendre(1500)
    if (process.env.ENCRE_VERIF_PANNEAU) { lePanneau()?.focus() } else cacherPanneau()
    await attendre(1000)
    journal(`verif lecteur après plein : lecteur ${leLecteur()?.getOpacity() ? 'visible' : 'invisible'}`)
    await clicsSysteme('après plein')
    reglages.modifier({ musique: false })
    poserLecteur(false)
    await attendre(800)
    journal(`verif lecteur coupé : ${leLecteur() ? 'encore là' : 'parti'}, bulle ${JSON.stringify(laBulle()!.getBounds())}`)
    return app.quit()
  }
  // ENCRE_VERIF_MD=<fichier .md> : une réponse d'exemple dans le fil, capturée
  // en panneau puis en plein écran (rendu des titres, cases, tableaux, images).
  if (process.env.ENCRE_VERIF_MD) {
    const { readFileSync } = await import('fs')
    projets.choisir(p.id)
    fils.noter(p.id, { type: 'moi', texte: 'Montre-moi le plan.' } as Evenement)
    fils.noter(p.id, { type: 'texte', texte: readFileSync(process.env.ENCRE_VERIF_MD, 'utf-8') } as Evenement)
    fils.noter(p.id, { type: 'fin', duree: 6000, fil: 150_000, cout: 40_000, modele: 'Opus 5.5' } as Evenement)
    projets.creerSujet(p.id, 'Ticket 142')
    projets.creerSujet(p.id, 'Page tarifs')
    projets.choisir(p.id)
    if (process.env.ENCRE_VERIF_POLICE) reglages.modifier({ police: process.env.ENCRE_VERIF_POLICE as Reglages['police'] })
    await attendre(2500)
    ouvrirPanneau()
    publierEtat()
    await attendre(3000)
    await capturer('8-markdown')
    await js(`document.querySelector('.fil')?.scrollTo(0, 99999)`)
    await attendre(500)
    await capturer('8-markdown-bas')
    // La réglette ne doit jamais déborder du panneau (« Sem. 33 % » coupé, 27/11) : mesurée, pas jugée à l'œil.
    journal(`verif réglette : ${await js(`(() => { const r = document.querySelector('.reglette'); if (!r) return 'absente'; const d = r.getBoundingClientRect(); const pieces = [...r.children].map((c) => Math.round(c.getBoundingClientRect().width)).join('+'); const deborde = [...r.querySelectorAll('*')].some((e) => { const b = e.getBoundingClientRect(); return b.width && (b.right > d.right + 0.5 || b.left < d.left - 0.5) && !e.closest('.menu-bas, .fiche-limites') }); return 'largeur ' + Math.round(d.width) + ' = ' + pieces + (deborde ? ' DÉBORDE' : ' ok') })()`)}`)
    // La réglette sous le champ : le menu des autorisations, puis celui du modèle (ils s'ouvrent vers le haut).
    await js(`document.querySelector('[data-choix=mode] .puce-bas')?.click()`)
    await attendre(500)
    await capturer('8-reglette-mode')
    await js(`document.querySelector('[data-choix=modele] .puce-bas')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))`)
    await js(`document.querySelector('[data-choix=modele] .puce-bas')?.click()`)
    await attendre(500)
    await capturer('8-reglette-modele')
    await js(`document.querySelector('[data-choix=modele] .puce-bas')?.click()`)
    await attendre(300)
    // ENCRE_VERIF_CITER=1 : deux réponses à des passages, puis un message neutre (rien n'est envoyé).
    if (process.env.ENCRE_VERIF_CITER) {
      const f = lePanneau()?.webContents
      const repondreA = async (n: number, reponse: string, nom: string): Promise<void> => {
        await js(`(() => {
          const el = [...document.querySelectorAll('.ia p, .ia li')][${n}]
          if (!el) return
          const r = document.createRange(); r.selectNodeContents(el)
          const s = getSelection(); s.removeAllRanges(); s.addRange(r)
          document.querySelector('.fil').dispatchEvent(new MouseEvent('mouseup', { bubbles: true }))
        })()`)
        await attendre(400)
        await js(`document.querySelector('.repondre-a')?.click()`)
        await attendre(500)
        f?.insertText(reponse)
        await attendre(300)
        await capturer(nom)
        await js(`document.querySelector('.bulle-reponse .ajouter')?.click()`)
        await attendre(500)
      }
      await js(`document.querySelector('.fil')?.scrollTo(0, 0)`)
      await repondreA(0, 'Oui, on part là-dessus.', '9-citer-bulle')
      await repondreA(2, 'Plutôt la deuxième option.', '9-citer-bulle-2')
      await js(`document.querySelector('.saisie textarea')?.focus()`)
      f?.insertText('Et pense à prévenir le client.')
      await attendre(400)
      await capturer('9-citer-pile')
      return app.quit()
    }
    await js(`document.querySelector('[data-action=plein]')?.click()`)
    await attendre(2000)
    await capturer('8-markdown-plein')
    return app.quit()
  }
  // ENCRE_VERIF_HUMEURS=1 : la bulle passe par chaque humeur, puis revient au repos. Capturée pendant
  // le recul (0,3 s) et une fois l'action en place (2,5 s) : `h-<humeur>-<ms>-bulle.png`.
  if (process.env.ENCRE_VERIF_HUMEURS) {
    cacherPanneau()
    const b = laBulle()!
    // Capturée trop tôt, la bulle pas encore peinte fait échouer capturePage (UnknownVizError) et la vérif s'arrête.
    for (let i = 0; i < 40 && b.webContents.isLoading(); i++) await attendre(250)
    await attendre(2000)
    // Une première capture pour rien : la toute première échoue souvent, et la suivante sortait noire.
    for (let i = 0; i < 5; i++) { try { await b.webContents.capturePage(); break } catch { await attendre(500) } }
    for (const h of ['ecoute', 'reflechit', 'bosse', 'accord', 'note', 'fini', 'repos'] as Humeur[]) {
      changerHumeur(h)
      let deja = 0
      for (const ms of [300, 2500]) {
        await attendre(ms - deja); deja = ms
        try {
          writeFileSync(join(sortie, `h-${h}-${ms}-bulle.png`), (await b.webContents.capturePage()).toPNG())
        } catch (e) { journal(`verif humeurs : ${h} ${ms} ms non capturée (${(e as Error).message})`) }
      }
    }
    return app.quit()
  }
  // ENCRE_VERIF_BULLE=1 : la bulle réduite, cachée puis jetée hors de l'écran ; la sentinelle doit la ramener.
  if (process.env.ENCRE_VERIF_BULLE) {
    const b = laBulle()!
    const voir = (q: string): void => journal(`verif bulle ${q} : visible ${b.isVisible()}, réduite ${b.isMinimized()}, au-dessus ${b.isAlwaysOnTop()}, ${JSON.stringify(b.getBounds())}`)
    cacherPanneau()
    await attendre(800)
    b.minimize()
    await attendre(1500)
    voir('après réduction')
    b.hide()
    await attendre(3800)
    voir('après masquage')
    b.setAlwaysOnTop(false)
    b.setBounds({ x: -5000, y: -5000, width: b.getBounds().width, height: b.getBounds().height })
    await attendre(3800)
    voir('après sortie de l’écran')
    return app.quit()
  }
  // ENCRE_VERIF_SUJETS=1 : palette (tous les projets et leurs sujets), « ← » après un changement, Ctrl+Tab, sujet neuf, halo du texte en plein écran.
  if (process.env.ENCRE_VERIF_SUJETS) {
    const t142 = projets.creerSujet(p.id, 'Ticket 142')!
    const tarifs = projets.creerSujet(p.id, 'Page tarifs')!
    // Assez de sujets pour que la carte replie le reste en « +N sujets ».
    for (const nom of ['Ticket 143', 'Release Mac', 'Icônes d’avatar', 'Journal du site']) projets.creerSujet(p.id, nom)
    fils.noter(tarifs.id, { type: 'moi', texte: 'Où en est la page tarifs ?' } as Evenement)
    fils.noter(tarifs.id, { type: 'texte', texte: Array.from({ length: 40 }, (_, i) => `Ligne ${i + 1} : les trois formules sont en place, il reste à vérifier les marges, les états de survol et les boutons, sur les 6 écrans.`).join('\n\n') } as Evenement)
    fils.noter(tarifs.id, { type: 'fin', duree: 6000 } as Evenement)
    projets.choisir(tarifs.id)
    await attendre(2500)
    ouvrirPanneau()
    publierEtat()
    await attendre(2000)
    const cle = (type: string, o: string): Promise<unknown> | undefined => js(`dispatchEvent(new KeyboardEvent('${type}', ${o}))`)
    await cle('keydown', `{ key: 'k', metaKey: true, ctrlKey: true }`)
    await attendre(600)
    await capturer('s1-palette')
    await js(`document.querySelector('.carte-fil.ici button.plus-n')?.click()`)
    await attendre(400)
    await capturer('s1-palette-pliee')
    await js(`document.querySelector('.palette [data-fil="Ticket 142"]')?.click()`)
    await attendre(1500)
    await capturer('s2-retour')
    journal(`verif sujets : actif ${projets.actifId() === t142.id ? 'Ticket 142' : projets.actifId()}`)
    await cle('keydown', `{ key: 'Tab', ctrlKey: true }`)
    await attendre(500)
    await capturer('s3-bascule')
    await cle('keyup', `{ key: 'Control' }`)
    await attendre(1500)
    journal(`verif sujets : après Ctrl+Tab, actif ${projets.actifId() === tarifs.id ? 'Page tarifs' : projets.actifId()}`)
    await cle('keydown', `{ key: 'k', metaKey: true, ctrlKey: true }`)
    await attendre(500)
    await js(`document.querySelector('.carte-fil.ici .ajout-sujet')?.click()`)
    await attendre(500)
    await capturer('s4-sujet-neuf')
    await js(`document.querySelector('.voile-palette')?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))`)
    await attendre(300)
    await js(`document.querySelector('[data-action=plein]')?.click()`)
    await attendre(1500)
    await js(`(() => { const f = document.querySelector('.fil'); f.scrollTo(0, f.scrollHeight - f.clientHeight - 130) })()`)
    await attendre(800)
    await capturer('s5-plein-halo')
    journal('verif terminée (sujets)')
    return app.quit()
  }
  await attendre(2500)
  ouvrirPanneau()
  publierEtat()
  await attendre(1500)
  await js(`dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, ctrlKey: true }))`)
  await attendre(900)
  await capturer('0-hub')
  // La croix en plein écran doit ramener la bulle.
  if (process.env.ENCRE_VERIF_PLEIN) {
    const etatFenetres = (q: string): void => journal(`verif ${q} : panneau ${lePanneau()?.isVisible()} ${JSON.stringify(lePanneau()?.getBounds())}, bulle ${laBulle()?.isVisible()}`)
    await js(`document.querySelector('[data-action=plein]')?.click()`)
    await attendre(1200)
    etatFenetres('plein')
    lePanneau()?.blur()
    await attendre(600)
    etatFenetres('plein, passé derrière')
    basculerPanneau()
    await attendre(600)
    etatFenetres('plein, bulle cliquée')
    await js(`[...document.querySelectorAll('header .icone')].find((b) => b.title.startsWith('Fermer'))?.click()`)
    await attendre(1500)
    etatFenetres('après la croix')
    return app.quit()
  }
  // Les animations, image par image : l'encre qui s'étale, puis le clic sur la bulle.
  if (process.env.ENCRE_VERIF_ANIM) {
    await js(`dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, ctrlKey: true }))`)
    await attendre(500)
    fermerPanneau()
    await attendre(120)
    if (lePanneau()) writeFileSync(join(sortie, 'a0-fermeture.png'), (await lePanneau()!.webContents.capturePage()).toPNG())
    await attendre(800)
    ouvrirPanneau()
    for (const t of [140, 260, 420, 900]) {
      await attendre(t === 140 ? 140 : t - [140, 260, 420, 900][[140, 260, 420, 900].indexOf(t) - 1])
      writeFileSync(join(sortie, `a1-ouverture-${t}.png`), (await lePanneau()!.webContents.capturePage()).toPNG())
    }
    const b = laBulle()!
    await b.webContents.executeJavaScript(`(() => { const el = document.querySelector('.bulle'); const o = { bubbles: true, button: 0, pointerId: 1, clientX: 60, clientY: 60, screenX: 60, screenY: 60 }; el.dispatchEvent(new PointerEvent('pointerdown', o)); setTimeout(() => el.dispatchEvent(new PointerEvent('pointerup', o)), 80) })()`)
    for (const t of [60, 200, 380]) {
      await attendre(t === 60 ? 60 : t === 200 ? 140 : 180)
      writeFileSync(join(sortie, `a2-clic-${t}.png`), (await b.webContents.capturePage()).toPNG())
    }
    journal('verif terminée (animations)')
    return app.quit()
  }
  await js(`document.querySelector('[data-action=nouveau]')?.click()`)
  await attendre(700)
  await capturer('0b-nouveau')
  await js(`document.querySelector('.nouveau .btn:not(.pri)')?.click()`)
  await attendre(300)
  await js(`dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, ctrlKey: true }))`)
  await attendre(500)
  await capturer('1-vide')
  // La fiche des limites, comme au survol (pas de souris ici).
  await js(`document.querySelector('.jauges')?.classList.add('montre')`)
  await attendre(400)
  await capturer('1b-limites')
  await js(`document.querySelector('.jauges')?.classList.remove('montre')`)
  // Libre : l'accueil propose de reprendre les derniers projets. Puis retour au projet de test.
  const allerA = async (nom: string): Promise<void> => {
    await js(`dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true, ctrlKey: true }))`)
    await attendre(500)
    await js(`document.querySelector(${JSON.stringify(`.palette [data-fil=${JSON.stringify(nom)}]`)})?.click()`)
    await attendre(1500)
  }
  await allerA('Libre')
  await capturer('1c-libre')
  await allerA(p.nom)
  // Les vues ajoutées : réglages, outils, commandes.
  // Le menu ⋯ de l'en-tête.
  await js(`document.querySelector('.plus')?.click()`)
  await attendre(500)
  await capturer('3b-menu')
  await js(`document.querySelector('.plus')?.click()`)
  for (const [nom, sel] of [['4-reglages', '[data-vue=reglages]'], ['5-outils', '[data-vue=outils]']]) {
    await js(`document.querySelector('${sel}')?.click()`)
    await attendre(1200)
    await capturer(nom)
    // La liste des polices, ouverte.
    // ENCRE_VERIF_BASCULE=1 : la vague Argile ⇄ ASCII, prise en rafale (b-ascii-0…, b-argile-0…).
    if (nom === '4-reglages' && process.env.ENCRE_VERIF_BASCULE) {
      for (const vers of ['ascii', 'argile']) {
        await js(`(() => { const b = [...document.querySelectorAll('.carte-choix')].find((x) => x.textContent.startsWith('${vers === 'ascii' ? 'ASCII' : 'Argile'}')); const r = b.getBoundingClientRect(); b.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })) })()`)
        const f = lePanneau()!
        f.webContents.setBackgroundThrottling(false)
        for (let i = 0; i < 14; i++) {
          writeFileSync(join(sortie, `b-${vers}-${i}.png`), (await f.webContents.capturePage()).toPNG())
          await attendre(60)
        }
        await attendre(1500)
        await capturer(`b-${vers}-fin`)
      }
    }
    if (nom === '4-reglages') {
      await js(`document.querySelector('.deroulant-tete')?.click()`)
      await attendre(500)
      await capturer('4-reglages-police')
      await js(`document.querySelector('.deroulant-tete')?.click()`)
    }
    // La confirmation avant de retirer un outil (Annuler ensuite : rien ne part).
    if (nom === '5-outils' && (await js(`(() => { const b = document.querySelector('.grille-outils [aria-label^=Retirer]'); b?.click(); return !!b })()`))) {
      await attendre(500)
      await capturer('5-outils-confirmer')
      await js(`document.querySelector('.confirmer .btn:not(.pri)')?.click()`)
      await attendre(300)
    }
    // Les onglets des réglages.
    for (const n of nom === '4-reglages' ? [2, 3, 4] : []) {
      await js(`document.querySelector('.onglets button:nth-child(${n})')?.click()`)
      await attendre(700)
      await capturer(`${nom}-${n}`)
      // La confirmation avant de retirer un compte (il en faut un second dans comptes.json).
      if (n === 4 && (await js(`(() => { const b = document.querySelector('.compte [aria-label^="Retirer le compte"]'); b?.click(); return !!b })()`))) {
        await attendre(500)
        await capturer('4-reglages-confirmer')
        await js(`document.querySelector('.confirmer .btn:not(.pri)')?.click()`)
        await attendre(300)
      }
    }
    await js(`document.querySelector('${sel}')?.click()`)
    await attendre(400)
  }
  await js(`(() => { const t = document.querySelector('textarea'); const s = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; s.call(t, '/'); t.dispatchEvent(new Event('input', { bubbles: true })) })()`)
  await attendre(8000)
  await capturer('7-commandes')
  // La conversation à la voix (le vrai micro s'ouvre), puis le plein écran.
  await js(`(() => { const t = document.querySelector('textarea'); const s = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; s.call(t, ''); t.dispatchEvent(new Event('input', { bubbles: true })) })()`)
  await attendre(300)
  await js(`document.querySelector('[data-action=parler]')?.click()`)
  await attendre(1800)
  await capturer('6-appel')
  await js(`document.querySelector('.appel .annuler')?.click()`)
  await attendre(400)
  await js(`document.querySelector('[data-action=plein]')?.click()`)
  await attendre(1500)
  await capturer('8-plein')
  // Les réglages en plein écran, onglet par onglet.
  await js(`document.querySelector('[data-vue=reglages]')?.click()`)
  await attendre(1000)
  for (const n of [1, 2, 3, 4]) {
    await js(`document.querySelector('.onglets button:nth-child(${n})')?.click()`)
    await attendre(700)
    await capturer(`8-plein-reglages-${n}`)
  }
  await js(`document.querySelector('[data-vue=reglages]')?.click()`)
  await attendre(500)
  await js(`document.querySelector('[data-action=parler]')?.click()`)
  await attendre(1800)
  await capturer('9-plein-appel')
  await js(`document.querySelector('.appel .annuler')?.click()`)
  await js(`document.querySelector('[data-action=plein]')?.click()`)
  await attendre(800)
  await js(`(() => { const t = document.querySelector('textarea'); const s = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set; s.call(t, ''); t.dispatchEvent(new Event('input', { bubbles: true })) })()`)
  // La chaîne du mode Parler, sans micro : la voix d'Edge dit une phrase, Groq la retranscrit.
  if (process.env.ENCRE_VERIF_ETAPES === 'sans-claude') {
    const { synthetiser } = await import('./voix')
    const phrase = 'Bonjour, je suis Tako, le poulpe d’Encre, et je teste ma voix.'
    try {
      const mp3 = await synthetiser(phrase, { voix: reglages.reglages().voix, dossier: '' })
      writeFileSync(join(sortie, 'voix.mp3'), mp3)
      const r = await transcrire(mp3.buffer.slice(mp3.byteOffset, mp3.byteOffset + mp3.byteLength) as ArrayBuffer)
      journal(`verif voix : ${mp3.length} octets, transcrit « ${r.texte ?? r.erreur} »`)
    } catch (e) {
      journal(`verif voix en erreur : ${String(e)}`)
    }
  }
  if (process.env.ENCRE_VERIF_ETAPES === 'sans-claude') {
    journal('verif terminée (sans Claude)')
    return app.quit()
  }
  // Le parcours Libre : une demande de travail doit créer un projet, y déménager et continuer.
  if (process.env.ENCRE_VERIF_LIBRE) {
    const libre = projets.projets().find((x) => x.libre)!
    viderLibre()
    projets.choisir(libre.id)
    publierEtat()
    await js(`document.querySelector('[data-vue=reglages]')?.click()`)
    await attendre(300)
    await js(`document.querySelector('[data-vue=reglages]')?.click()`)
    await attendre(800)
    await capturer('l0-libre')
    envoyer(process.env.ENCRE_VERIF_LIBRE, [], false)
    // Deux tours : celui de Libre, puis la relance dans le projet créé.
    let calme = 0
    while (calme < 6) {
      await attendre(1000)
      calme = agent.enCours() ? 0 : calme + 1
    }
    journal(`verif libre : actif ${projets.actif()?.nom}, fil libre ${fils.fil(libre.id).length} blocs, fil projet ${fils.fil(projets.actifId() ?? '').length} blocs`)
    await capturer('l1-projet')
    await js(`document.querySelector('[data-action=plein]')?.click()`)
    await attendre(1500)
    await capturer('l2-plein')
    journal('verif terminée')
    return app.quit()
  }
  const message = process.env.ENCRE_VERIF_MESSAGE ?? 'Crée un fichier bonjour.txt qui contient « Bonjour », puis dis-moi en une phrase ce que tu as fait.'
  let demande = false
  const actif = projets.actif()!
  diffuser(actif.id, { type: 'moi', texte: message })
  const fin = agent.envoyer(actif, message, {
    evenement: (ev) => {
      diffuser(actif.id, ev)
      journal(`verif ${ev.type} ${JSON.stringify(ev).slice(0, 300)}`)
      if (ev.type === 'demande' && !demande) {
        demande = true
        void attendre(1200).then(async () => {
          await capturer('2-demande')
          // ENCRE_VERIF_DELAI : répondre tard, comme un humain qui lit la demande.
          await attendre(Number(process.env.ENCRE_VERIF_DELAI ?? 0))
          agent.repondre(ev.demande.id, 'oui')
        })
      }
    },
    humeur: (h) => humeurDe(actif.id, h),
    projets: publierEtat
  })
  publierEtat()
  await fin
  // ENCRE_VERIF_SUITE : un second message. Avec ENCRE_RANGER_APRES court, la
  // session est rangée entre les deux et le second repart des notes.
  if (process.env.ENCRE_VERIF_SUITE) {
    await attendre((Number(process.env.ENCRE_RANGER_APRES) || 0) + 500)
    const suite = process.env.ENCRE_VERIF_SUITE
    diffuser(actif.id, { type: 'moi', texte: suite })
    await agent.envoyer(projets.trouver(actif.id) ?? actif, suite, {
      evenement: (ev) => {
        diffuser(actif.id, ev)
        journal(`verif suite ${ev.type} ${JSON.stringify(ev).slice(0, 300)}`)
        if (ev.type === 'demande') agent.repondre(ev.demande.id, 'oui')
      },
      humeur: (h) => humeurDe(actif.id, h),
      projets: publierEtat
    })
  }
  fils.ecrire()
  publierEtat()
  await attendre(1500)
  await capturer('3-fin')
  journal('verif terminée')
  app.quit()
}

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
  agent.arreter()
  fils.ecrire()
})
// Le panneau caché ne doit pas fermer l'app : seule la bulle (ou « Quitter ») le fait.
app.on('window-all-closed', () => app.quit())
