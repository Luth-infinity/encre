import type {
  Bloc, Cite, Commande, CompteFigma, Etat, Evenement, Humeur, Mode, OutilConnu, OutilMachine, PieceJointe, Reglages, Reponse, VoixEleven
} from './types'

/**
 * Le transport entre l'interface et le cœur d'Encre : l'IPC d'Electron sur
 * ordinateur, un WebSocket quand le cœur tourne sans écran (téléphone).
 * La table des méthodes est écrite une seule fois, ici.
 */
export type EtatMusique = { piste: number; joue: boolean }
export type CommandeMusique = 'basculer' | 'suivant'

export interface Transport {
  invoke: (canal: string, ...args: unknown[]) => Promise<any>
  send: (canal: string, ...args: unknown[]) => void
  /** S'abonne à un canal ; rend de quoi se désabonner. */
  recevoir: <T extends unknown[]>(canal: string, cb: (...v: T) => void) => () => void
}

// eslint-disable-next-line @typescript-eslint/explicit-function-return-type
export const creerApi = (t: Transport) => ({
  etat: (): Promise<Etat> => t.invoke('etat'),
  surEtat: (cb: (e: Etat) => void) => t.recevoir('etat', cb),
  humeur: (): Promise<Humeur> => t.invoke('humeur'),
  surHumeur: (cb: (h: Humeur) => void) => t.recevoir('humeur', cb),
  /** Les événements d'un tour, avec le projet dont ils remplissent le fil. */
  surEvenement: (cb: (projet: string, e: Evenement) => void) => t.recevoir('evenement', cb),
  /** Le fil d'un projet a changé d'un bloc (conversation déménagée depuis Libre) : à relire en entier. */
  surFilChange: (cb: (projet: string) => void) => t.recevoir('fil-change', cb),
  /** Clic sur la mini-bulle d'un perso qui travaille sur plusieurs fils : la palette s'ouvre sur eux. */
  surPaletteFils: (cb: (perso: string, ids: string[]) => void) => t.recevoir('palette-fils', cb),
  /** Une mini-bulle : l'humeur de son perso et le nombre de fils où il travaille. */
  surMini: (cb: (h: Humeur, fils: number) => void) => t.recevoir('mini', cb),
  surOuvert: (cb: (origine: { x: number; y: number }) => void) => t.recevoir('ouvert', cb),
  /** Le main veut fermer : le panneau joue sa sortie, puis appelle `fermerFini`. */
  surAFermer: (cb: (origine: { x: number; y: number }) => void) => t.recevoir('a-fermer', cb),
  fermerFini: () => t.send('fermer-fini'),
  surTourFini: (cb: () => void) => t.recevoir('tour-fini', cb),
  fil: (id: string): Promise<Bloc[]> => t.invoke('fil', id),

  /** Pendant un tour, le message s'y glisse. `citations` : les passages des réponses auxquels on répond. */
  envoyer: (texte: string, pieces: PieceJointe[] = [], voix = false, citations?: Cite[]) =>
    t.send('envoyer', texte, pieces, voix, citations),
  /** Relire les limites du compte Claude (5 h, semaine) si elles datent : la réponse arrive par `etat`. */
  limites: () => t.send('limites'),
  arreter: () => t.send('arreter'),
  repondre: (id: string, r: Reponse) => t.send('repondre', id, r),
  mode: (m: Mode) => t.send('mode', m),
  nouvelle: () => t.send('nouvelle'),
  commandes: (): Promise<Commande[]> => t.invoke('commandes'),
  ajouterProjet: () => t.send('ajouter-projet'),
  choisirProjet: (id: string) => t.send('choisir-projet', id),
  creerProjet: (nom: string, contexte: string): Promise<string | null> => t.invoke('creer-projet', nom, contexte),
  menuCarte: (id: string) => t.send('menu-carte', id),
  actionCarte: (id: string, action: 'renommer' | 'dossier' | 'supprimer') => t.send('carte-action', id, action),
  /** « Renommer… » choisi dans le menu d'un projet ou d'un sujet : le panneau demande le nom. */
  surRenommer: (cb: (id: string) => void) => t.recevoir('renommer', cb),
  renommer: (id: string, nom: string) => t.send('renommer', id, nom),
  creerSujet: (parent: string, nom: string): Promise<string | null> => t.invoke('creer-sujet', parent, nom),
  ranger: (id: string) => t.send('ranger', id),
  fermer: () => t.send('fermer-panneau'),
  /** Le panneau prend tout l'écran, ou revient contre la bulle. */
  pleinEcran: () => t.send('plein-ecran'),
  surPlein: (cb: (plein: boolean) => void) => t.recevoir('plein', cb),

  reglages: (champs: Partial<Reglages>) => t.send('reglages', champs),
  /** L'image de la fenêtre telle qu'elle est (data URL) : la bascule de style la garde par-dessus pendant la vague. */
  capturerFenetre: (): Promise<string> => t.invoke('capturer-fenetre'),
  cleGroq: (cle: string | null): Promise<string | null> => t.invoke('cle-groq', cle),
  cleGemini: (cle: string | null): Promise<string | null> => t.invoke('cle-gemini', cle),
  cleEleven: (cle: string | null): Promise<string | null> => t.invoke('cle-eleven', cle),
  /** Les voix du compte ElevenLabs (lues en ligne à chaque ouverture de l'onglet Voix). */
  voixEleven: (): Promise<{ voix: VoixEleven[]; erreur?: string }> => t.invoke('voix-eleven'),
  /** Une phrase de Tako dans la voix donnée, en base64 (MP3 ou WAV). */
  essaiVoix: (voix: string): Promise<{ son?: string; erreur?: string }> => t.invoke('essai-voix', voix),
  /** Crée une voix Gemini sur mesure à partir d'une description ; rend l'échantillon. */
  creerVoix: (description: string): Promise<{ son?: string; erreur?: string }> => t.invoke('creer-voix', description),
  oublierVoix: (id: string) => t.send('oublier-voix', id),
  /** Gemini n'a pas pu parler (quota) : la réponse reste écrite ; `secondes` avant que ça se libère. */
  surVoixMuette: (cb: (secondes: number) => void) => t.recevoir('voix-muette', cb),

  // Mode Parler.
  transcrire: (audio: ArrayBuffer): Promise<{ texte?: string; erreur?: string }> => t.invoke('transcrire', audio),
  surAudio: (cb: (mp3: string) => void) => t.recevoir('audio', cb),
  /** Le raccourci pour parler (ou le mot « Encre », mains libres) : ouvrir l'écoute, ou envoyer. */
  surDicter: (cb: (mainsLibres: boolean) => void) => t.recevoir('dicter', cb),
  surAnnulerDictee: (cb: () => void) => t.recevoir('annuler-dictee', cb),
  /** Un échange à la voix commence ou finit : Échap devient global le temps qu'il dure. */
  echange: (oui: boolean) => t.send('echange', oui),
  modeleVeille: (): Promise<Uint8Array | null> => t.invoke('modele-veille'),
  veilleMot: () => t.send('veille-mot'),
  /** Le micro est ouvert : le poulpe de la bulle prend l'humeur « écoute ». */
  ecoute: (oui: boolean) => t.send('ecoute', oui),
  noter: (ligne: string) => t.send('noter', ligne),

  // Outils du projet.
  comptesFigma: (): Promise<CompteFigma[]> => t.invoke('comptes-figma'),
  serveursDossier: (id: string): Promise<string[]> => t.invoke('serveurs-dossier', id),
  projetFigma: (id: string, serveurs: string[]) => t.send('projet-figma', id, serveurs),
  jeton: (id: string, nom: string, valeur: string | null): Promise<string | null> => t.invoke('jeton', id, nom, valeur),
  relierFigma: (nom: string): Promise<string | null> => t.invoke('relier-figma', nom),
  outilsMachine: (id: string): Promise<OutilMachine[]> => t.invoke('outils-machine', id),
  catalogueOutils: (): Promise<OutilConnu[]> => t.invoke('catalogue-outils'),
  /** Ouvre une console qui ajoute l'outil si besoin puis lance sa connexion dans le navigateur. */
  connecterOutil: (id: string, nom: string, url?: string): Promise<string | null> => t.invoke('connecter-outil', id, nom, url),
  /** Retire un outil de Claude Code ; rend une erreur lisible ou null. */
  retirerOutil: (id: string, nom: string): Promise<string | null> => t.invoke('retirer-outil', id, nom),
  /** Comptes Claude : choisir, en ajouter un (une console s'ouvre pour s'y connecter), reconnecter, retirer. */
  choisirCompte: (id: string) => t.send('compte-choisir', id),
  /** Installer la mise à jour prête : Encre se ferme et se rouvre dans la nouvelle version. */
  installerMaj: () => t.send('installer-maj'),
  ajouterCompte: (nom: string): Promise<string> => t.invoke('compte-ajouter', nom),
  /** Ouvre la fenêtre de connexion ; résout avec une erreur lisible, ou null si le compte est connecté. */
  connecterCompte: (id: string): Promise<string | null> => t.invoke('compte-connecter', id),
  retirerCompte: (id: string) => t.send('compte-retirer', id),
  /** L'avatar d'un compte (`AVATARS`) : apparence, nom et ton de la bulle. */
  choisirAvatar: (id: string, avatar: string) => t.send('compte-avatar', id, avatar),

  /** Le lecteur de musique : le volume a changé (Réglages, ou molette sur le lecteur). */
  surMusiqueVolume: (cb: (v: number) => void) => t.recevoir('musique-volume', cb),
  /** Le lecteur dit où il en est (morceau, lecture) ; le panneau le suit pour l'en-tête du plein écran. */
  musiqueEtat: (m: EtatMusique) => t.send('musique-etat', m),
  musiqueLire: (): Promise<EtatMusique | null> => t.invoke('musique-lire'),
  surMusiqueEtat: (cb: (m: EtatMusique) => void) => t.recevoir('musique-etat', cb),
  /** L'en-tête du plein écran commande le lecteur caché. */
  musiqueCommande: (c: CommandeMusique) => t.send('musique-commande', c),
  surMusiqueCommande: (cb: (c: CommandeMusique) => void) => t.recevoir('musique-commande', cb),

  bulleClic: () => t.send('bulle-clic'),
  bulleDeplacer: (dx: number, dy: number) => t.send('bulle-deplacer', dx, dy),
  bulleLacher: () => t.send('bulle-lacher'),
  bulleMenu: () => t.send('bulle-menu')
})
