import { useEffect, useRef, useState } from 'react'
import { sortieDouce } from './lib/adoucir'
import { basculerStyle } from './lib/bascule'
import { avatarDe, AVATARS, DESCRIPTION_TAKO, VOIX, type ChoixModele, type Police, type Style, VOIX_GEMINI, type Compte, type Etat, type Projet, type Reglages as R, type VoixEleven, type VoixPerso } from '@shared/types'
import { portrait } from './poulpe2d'
import { Confirmer } from './Confirmer'
import { Chevron, Coche, Crayon, Croix, Plus, Prise } from './icones'
import OutilsProjet from './OutilsProjet'

/** Le système de la machine, pour parler juste (« Lancer Encre avec Mac » et non Windows). */
const OS = navigator.userAgent.includes('Mac') ? 'macOS' : 'Windows'

function Bascule({ on, changer, titre, aide }: { on: boolean; changer: (v: boolean) => void; titre: string; aide?: string }): JSX.Element {
  return (
    <label className="bascule">
      <span>
        <strong>{titre}</strong>
        {aide && <small>{aide}</small>}
      </span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => changer(e.target.checked)} />
      <i />
    </label>
  )
}

/** Ferme un menu au clic dehors ou sur Échap. */
export function useFermer(ouvert: boolean, fermer: () => void): React.RefObject<HTMLDivElement> {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!ouvert) return
    const clic = (e: MouseEvent): void => { if (!ref.current?.contains(e.target as Node)) fermer() }
    const touche = (e: KeyboardEvent): void => { if (e.key === 'Escape') { e.stopPropagation(); fermer() } }
    document.addEventListener('mousedown', clic)
    document.addEventListener('keydown', touche, true)
    return () => { document.removeEventListener('mousedown', clic); document.removeEventListener('keydown', touche, true) }
  }, [ouvert, fermer])
  return ref
}

/**
 * Une clé d'API, en ligne comme les outils : son rôle, ＋ pour l'ajouter,
 * crayon et croix (au survol) une fois là. Saisie masquée, et la clé ne
 * revient jamais au panneau.
 */
function Cle({ nom, role, presente, prefixe, aide, perte, enregistrer }: { nom: string; role: string; presente: boolean; prefixe?: string; aide: string; perte: string; enregistrer: (v: string | null) => Promise<string | null> }): JSX.Element {
  const [cle, setCle] = useState('')
  const [retrait, setRetrait] = useState(false)
  const [saisie, setSaisie] = useState(false)
  const [souci, setSouci] = useState<string | null>(null)
  const envoyer = async (valeur: string | null): Promise<void> => {
    if (valeur !== null && prefixe && !valeur.trim().startsWith(prefixe)) return setSouci(`Une clé ${nom} commence par « ${prefixe} ».`)
    setSouci(null)
    const e = await enregistrer(valeur === null ? null : valeur.trim())
    setSouci(e)
    if (!e) { setCle(''); setSaisie(false) }
  }
  return (
    <div className="bloc-ligne">
      <div className="ligne-carte">
        <i className={`point ${presente ? 'connected' : ''}`} />
        <span className="titre"><strong>Clé {nom}</strong><small>{role}</small></span>
        {presente
          ? (
            <span className="gestes survol">
              <button type="button" className="icone-carre" aria-label={`Remplacer la clé ${nom}`} title="Remplacer" onClick={() => setSaisie((v) => !v)}><Crayon /></button>
              <button type="button" className="icone-carre" aria-label={`Retirer la clé ${nom}`} title="Retirer" onClick={() => setRetrait(true)}><Croix /></button>
            </span>
          )
          : (
            <span className="gestes">
              <button type="button" className={`icone-carre pri ${saisie ? 'on' : ''}`} aria-label={`Ajouter la clé ${nom}`} title="Ajouter" aria-expanded={saisie} onClick={() => setSaisie((v) => !v)}><Plus /></button>
            </span>
          )}
      </div>
      {saisie && (
        <form className="ligne" onSubmit={(e) => { e.preventDefault(); void envoyer(cle) }}>
          <input autoFocus type="password" placeholder={prefixe ? `Clé ${nom} (${prefixe}…)` : `Clé ${nom}`} value={cle} onChange={(e) => setCle(e.target.value)} autoComplete="off" spellCheck={false} />
          <button type="submit" className="btn pri" disabled={!cle.trim()}>Enregistrer</button>
        </form>
      )}
      {saisie && <p className="aide">{aide}</p>}
      {souci && <p className="erreur">{souci}</p>}
      {retrait && (
        <Confirmer titre={`Retirer la clé ${nom} ?`} verbe="Retirer" non={() => setRetrait(false)} oui={() => { setRetrait(false); void envoyer(null) }}>
          {perte} Elle est effacée de cette machine : tu pourras la remettre quand tu veux.
        </Confirmer>
      )}
    </div>
  )
}

const jouer = (son: string, fin: () => void): void => {
  const a = new Audio(`data:${son.startsWith('UklGR') ? 'audio/wav' : 'audio/mpeg'};base64,${son}`)
  // Même sortie adoucie que la vraie voix : l'essai sonne comme en vrai.
  try {
    const ctx = new AudioContext()
    ctx.createMediaElementSource(a).connect(sortieDouce(ctx))
    a.addEventListener('ended', () => void ctx.close())
  } catch {
    /* sans pile audio, on joue tel quel */
  }
  a.onended = a.onerror = () => fin()
  void a.play().catch(() => fin())
}

/**
 * Créer la voix de l'avatar : une description, Google fabrique la voix (Gemini
 * « voice design ») et rend un échantillon. Elle est choisie aussitôt.
 */
function CreerVoix({ nom }: { nom: string }): JSX.Element {
  const [ouvert, setOuvert] = useState(false)
  const [description, setDescription] = useState(DESCRIPTION_TAKO)
  const [etat, setEtat] = useState<'' | 'cree' | 'joue'>('')
  const [souci, setSouci] = useState<string | null>(null)
  const creer = async (): Promise<void> => {
    setEtat('cree')
    setSouci(null)
    const { son, erreur } = await window.api.creerVoix(description)
    if (erreur) {
      setSouci(erreur)
      return setEtat('')
    }
    setOuvert(false)
    if (son) {
      setEtat('joue')
      jouer(son, () => setEtat(''))
    } else setEtat('')
  }
  if (!ouvert) {
    return <button type="button" className="btn creer-voix" onClick={() => setOuvert(true)}>✦ Créer la voix de {nom}</button>
  }
  return (
    <div className="nouvelle-voix">
      <strong>Décris la voix de {nom}</strong>
      <textarea rows={4} value={description} onChange={(e) => setDescription(e.target.value)} />
      <small>Google la fabrique à partir de ta description. Tu peux en créer plusieurs et garder ta préférée.</small>
      {souci && <p className="erreur">{souci}</p>}
      <div className="btns">
        <button type="button" className="btn" onClick={() => setOuvert(false)} disabled={etat === 'cree'}>Annuler</button>
        <button type="button" className="btn pri" onClick={() => void creer()} disabled={etat === 'cree' || description.trim().length < 20}>
          {etat === 'cree' ? 'Google fabrique la voix…' : 'Créer cette voix'}
        </button>
      </div>
    </div>
  )
}

/** Un nom court par choix (sur une ligne), et une phrase pour le choix en cours. */
// Deux habillages complets : on dit ce qui change, pas un nom de thème à deviner.
const STYLES: [Style, string, string][] = [
  ['argile', 'Argile', 'Avatars en argile, interface douce'],
  ['ascii', 'ASCII', 'Caractères de terminal, avatars compris']
]

// Chaque bouton s'écrit dans sa police : on choisit en voyant.
const POLICES: [Police, string, string][] = [
  ['bricolage', 'Bricolage', '"Bricolage Grotesque Variable"'],
  ['space', 'Space Grotesk', '"Space Grotesk Variable"'],
  ['inter', 'Inter Tight', '"Inter Tight"']
]

/** Le sous-titre de chaque carte de modèle : une ligne, on choisit d'un coup d'œil. */
const COURTS: Record<ChoixModele, string> = { auto: 'Choisit pour toi', sonnet: 'Rapide, au quotidien', opus: 'Pour réfléchir longtemps' }

export const MODELES: [ChoixModele, string, string][] = [
  ['auto', 'Auto', 'Sonnet pour le simple, Opus pour ce qui demande de réfléchir (trié par Haiku). Dans une longue conversation, Tako garde le même modèle : en changer ferait tout relire et vider tes limites plus vite.'],
  ['sonnet', 'Sonnet', 'Toujours Sonnet : rapide, et plus léger pour tes limites.'],
  ['opus', 'Opus', 'Toujours Opus : le plus fort, et le plus gourmand.']
]

export type Onglet = 'general' | 'outils' | 'voix' | 'comptes'
const ONGLETS: [Onglet, string][] = [['general', 'Général'], ['outils', 'Outils'], ['voix', 'Voix'], ['comptes', 'Comptes']]

/** Des cartes à cocher (le modèle) : un rond, un titre, une ligne d'aide. */
function Cartes<T extends string>({ options, actuel, choisir }: { options: [T, string, string][]; actuel: T; choisir: (id: T, e: React.MouseEvent) => void }): JSX.Element {
  return (
    <div className="cartes" role="radiogroup">
      {options.map(([id, nom, aide]) => (
        <button key={id} type="button" role="radio" aria-checked={actuel === id} className={`carte-choix ${actuel === id ? 'on' : ''}`} onClick={(e) => choisir(id, e)}>
          <i />
          <span><strong>{nom}</strong><small>{aide}</small></span>
        </button>
      ))}
    </div>
  )
}

/**
 * La police : une liste déroulante, chaque nom écrit dans sa police avec une
 * phrase d'exemple. Trois segments serrés ne montraient pas le rendu.
 */
function ChoixPolice({ actuelle, choisir, phrase }: { actuelle: Police; choisir: (p: Police) => void; phrase: string }): JSX.Element {
  const [ouvert, setOuvert] = useState(false)
  const ref = useFermer(ouvert, () => setOuvert(false))
  const [, nom, famille] = POLICES.find(([id]) => id === actuelle) ?? POLICES[0]
  return (
    <div ref={ref} className={`deroulant ${ouvert ? 'ouvert' : ''}`}>
      <button type="button" className="deroulant-tete" aria-haspopup="listbox" aria-expanded={ouvert} onClick={() => setOuvert((v) => !v)}>
        <span style={{ fontFamily: famille }}><strong>{nom}</strong><small>{phrase}</small></span>
        <i className="icone-carre"><Chevron haut={ouvert} /></i>
      </button>
      {ouvert && (
        <div className="deroulant-liste" role="listbox" aria-label="Police">
          {POLICES.map(([id, n, f]) => (
            <button key={id} type="button" role="option" aria-selected={id === actuelle} className={id === actuelle ? 'on' : ''} onClick={() => { choisir(id); setOuvert(false) }}>
              <span style={{ fontFamily: f }}><strong>{n}</strong><small>{phrase}</small></span>
              {id === actuelle && <Coche />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** L'avatar d'un compte : son visage, et les autres dans un petit menu. */
function ChoixAvatar({ compte }: { compte: Compte }): JSX.Element {
  const [ouvert, setOuvert] = useState(false)
  const ref = useFermer(ouvert, () => setOuvert(false))
  const a = avatarDe(compte.avatar)
  return (
    <div ref={ref} className="choix-avatar">
      <button type="button" className="avatar-tete" aria-haspopup="listbox" aria-expanded={ouvert} title={`Avatar : ${a.nom}`} onClick={() => setOuvert((v) => !v)}>
        <img src={portrait(a.espece)} alt={a.nom} />
        <Chevron haut={ouvert} />
      </button>
      {ouvert && (
        <div className="deroulant-liste avatars" role="listbox" aria-label={`Avatar du compte ${compte.nom}`}>
          {AVATARS.map((x) => (
            <button key={x.id} type="button" role="option" aria-selected={x.id === a.id} className={x.id === a.id ? 'on' : ''}
              onClick={() => { if (x.id !== a.id) window.api.choisirAvatar(compte.id, x.id); setOuvert(false) }}>
              <img src={portrait(x.espece)} alt="" />
              <strong>{x.nom}</strong>
              {x.id === a.id && <Coche />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * Les comptes Claude : on passe de l'un à l'autre d'un clic (le perso, celui
 * du boulot). Les conversations suivent, seule la connexion change.
 */
function Comptes({ comptes }: { comptes: Compte[] }): JSX.Element {
  const [ajout, setAjout] = useState(false)
  const [nom, setNom] = useState('')
  /** Le compte dont la fenêtre de connexion est ouverte. */
  const [enCours, setEnCours] = useState<string | null>(null)
  const [souci, setSouci] = useState<string | null>(null)
  const [aRetirer, setARetirer] = useState<Compte | null>(null)
  const connecter = async (id: string): Promise<void> => {
    setEnCours(id)
    setSouci(null)
    const erreur = await window.api.connecterCompte(id)
    setEnCours(null)
    setSouci(erreur)
  }
  const ajouter = async (): Promise<void> => {
    const id = await window.api.ajouterCompte(nom)
    setNom('')
    setAjout(false)
    await connecter(id)
  }
  return (
    <div className="comptes">
      {comptes.map((c) => (
        <div key={c.id} className={`compte ${c.actif ? 'on' : ''}`}>
          <button type="button" className="choisir" role="radio" aria-checked={c.actif} onClick={() => !c.actif && window.api.choisirCompte(c.id)} title={c.actif ? 'Compte en cours' : 'Passer sur ce compte'}>
            <i />
            <span>
              <strong>{c.nom}{c.principal ? <em> · celui du terminal</em> : null}</strong>
              <small>{enCours === c.id ? 'Connexion dans la fenêtre ouverte…' : c.email ?? 'Pas encore connecté'}{c.offre && c.email && enCours !== c.id ? ` · ${c.offre}` : ''}</small>
            </span>
          </button>
          {/* Le visage plutôt qu'un nom : on choisit qui on veut voir. */}
          <ChoixAvatar compte={c} />
          {enCours !== c.id && !c.connecte && <button type="button" className="btn pri" disabled={!!enCours} onClick={() => void connecter(c.id)}>Se connecter</button>}
          {enCours !== c.id && c.connecte && <button type="button" className="btn contour" disabled={!!enCours} onClick={() => void connecter(c.id)} title="Rouvrir la connexion (expirée, ou autre adresse)"><Prise />Reconnecter</button>}
          {!c.principal && enCours !== c.id && (
            <span className="gestes survol">
              <button type="button" className="icone-carre" aria-label={`Retirer le compte ${c.nom}`} title="Retirer d’Encre (le compte Claude, lui, ne bouge pas)" onClick={() => setARetirer(c)}><Croix /></button>
            </span>
          )}
        </div>
      ))}
      {souci && <p className="erreur-voix">{souci}</p>}
      {ajout ? (
        <form className="ajout-compte" onSubmit={(e) => { e.preventDefault(); void ajouter() }}>
          <input autoFocus placeholder="Nom (ex. Perso, Travail)" value={nom} onChange={(e) => setNom(e.target.value)} />
          <button type="button" className="btn" onClick={() => setAjout(false)}>Annuler</button>
          <button type="submit" className="btn pri" disabled={!nom.trim()}>Ajouter</button>
        </form>
      ) : (
        <button type="button" className="btn pri ajouter-compte" disabled={!!enCours} onClick={() => setAjout(true)}><Plus />Ajouter un compte</button>
      )}
      <p className="aide">Une fenêtre de connexion vierge s’ouvre : connecte-toi avec le compte voulu, même si ton navigateur est sur un autre. Les conversations, skills et réglages restent les mêmes ; les outils reliés (Figma…) sont à relier à nouveau sur ce compte.</p>
      {aRetirer && (
        <Confirmer titre={`Retirer le compte ${aRetirer.nom} ?`} verbe="Retirer" non={() => setARetirer(null)} oui={() => { window.api.retirerCompte(aRetirer.id); setARetirer(null) }}>
          Il sort d’Encre, avec sa connexion. Le compte Claude, lui, ne bouge pas : tu pourras le rajouter.
        </Confirmer>
      )}
    </div>
  )
}

/** Les réglages d'Encre : la voix, le démarrage, et l'état du Claude Code de la machine. */
type Voix = { id: string; nom: string; aide: string; perso?: boolean }
type Famille = 'mes' | 'eleven' | 'gemini' | 'microsoft'
const FAMILLES: [Famille, string][] = [['mes', 'Mes voix'], ['eleven', 'ElevenLabs'], ['gemini', 'Gemini'], ['microsoft', 'Microsoft']]
/** Au-delà, la liste se replie : une trentaine de boutons d'un coup, c'était illisible. */
const VISIBLES = 6

/**
 * Le choix de la voix. ElevenLabs renvoie ses voix par défaut en plus de
 * celles du compte : tout afficher d'un bloc faisait des dizaines de
 * boutons (« il y en a 36 000 »). La voix choisie reste en haut avec
 * l'essai ; en dessous, une famille à la fois, filtrable et repliée.
 */
function ChoixVoix({ actuelle, choisir, eleven, perso, gemini, tester, essai }: {
  actuelle: string
  choisir: (id: string) => void
  eleven: VoixEleven[]
  perso: VoixPerso[]
  gemini: boolean
  tester: () => void
  essai: string | null
}): JSX.Element {
  const familles: Record<Famille, Voix[]> = {
    mes: [...eleven.filter((v) => v.perso), ...perso.map((v) => ({ id: `gemini:${v.id}`, nom: v.nom, aide: 'Sur mesure', perso: true }))],
    eleven: eleven.filter((v) => !v.perso),
    gemini: gemini ? VOIX_GEMINI.map((v) => ({ ...v })) : [],
    microsoft: VOIX.map((v) => ({ ...v, aide: 'Illimitée' }))
  }
  const presentes = FAMILLES.filter(([id]) => familles[id].length)
  const deLaVoix = presentes.find(([id]) => familles[id].some((v) => v.id === actuelle))?.[0]
  const [famille, setFamille] = useState<Famille>(deLaVoix ?? presentes[0]?.[0] ?? 'microsoft')
  const [genre, setGenre] = useState<'tous' | 'Femme' | 'Homme'>('tous')
  const [cherche, setCherche] = useState('')
  const [tout, setTout] = useState(false)
  const [ouvert, setOuvert] = useState(false)
  // Les voix ElevenLabs arrivent après coup : la famille de la voix choisie s'ouvre alors.
  useEffect(() => {
    if (deLaVoix) setFamille(deLaVoix)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eleven.length])
  useEffect(() => { setTout(false); setCherche(''); setGenre('tous') }, [famille])

  const toutes = presentes.flatMap(([id]) => familles[id])
  const choisie = toutes.find((v) => v.id === actuelle)
  const nomFamille = FAMILLES.find(([id]) => familles[id].some((v) => v.id === actuelle))?.[1]
  const liste = familles[famille] ?? []
  const avecGenre = liste.some((v) => /^(Femme|Homme)/.test(v.aide))
  const q = cherche.trim().toLowerCase()
  const filtrees = liste.filter((v) => (genre === 'tous' || v.aide.startsWith(genre)) && (!q || `${v.nom} ${v.aide}`.toLowerCase().includes(q)))
  const montrees = tout || q ? filtrees : filtrees.slice(0, VISIBLES)

  return (
    <div className="choix-voix-v2">
      <div className="voix-actuelle">
        <span>
          <strong>{choisie?.nom ?? 'Voix par défaut'}</strong>
          <small>{[nomFamille, choisie?.aide].filter(Boolean).join(' · ')}</small>
        </span>
        <button type="button" className="btn pri essai" onClick={tester} disabled={!!essai}>{essai ?? '▶ Tester'}</button>
        <button type="button" className="icone-carre" aria-expanded={ouvert} aria-label={ouvert ? 'Replier les voix' : 'Changer de voix'} title={ouvert ? 'Replier' : 'Changer de voix'} onClick={() => setOuvert((v) => !v)}><Chevron haut={ouvert} /></button>
      </div>
      {ouvert && <>
      {presentes.length > 1 && (
        <div className="segments" role="tablist">
          {presentes.map(([id, nom]) => (
            <button key={id} type="button" role="tab" aria-selected={famille === id} className={famille === id ? 'on' : ''} onClick={() => setFamille(id)}>
              {nom} <em>{familles[id].length}</em>
            </button>
          ))}
        </div>
      )}
      {liste.length > VISIBLES && (
        <div className="filtres-voix">
          <input placeholder="Chercher une voix…" value={cherche} onChange={(e) => setCherche(e.target.value)} />
          {avecGenre && (['tous', 'Femme', 'Homme'] as const).map((g) => (
            <button key={g} type="button" className={`puce ${genre === g ? 'on' : ''}`} onClick={() => setGenre(g)}>{g === 'tous' ? 'Toutes' : `${g}s`}</button>
          ))}
        </div>
      )}
      <div className="liste-voix" role="radiogroup">
        {montrees.map((v) => (
          <button key={v.id} type="button" role="radio" aria-checked={actuelle === v.id} className={`${actuelle === v.id ? 'on' : ''} ${v.perso ? 'perso' : ''}`} onClick={() => choisir(v.id)}>
            {v.nom}<small>{v.aide}</small>
          </button>
        ))}
      </div>
      {!montrees.length && <p className="aide">Aucune voix ne correspond.</p>}
      {!tout && !q && filtrees.length > VISIBLES && (
        <button type="button" className="lien" onClick={() => setTout(true)}>Voir les {filtrees.length - VISIBLES} autres</button>
      )}
      </>}
    </div>
  )
}

export default function Reglages({ etat, projet, racine, depart = 'general' }: { etat: Etat; projet: Projet | null; racine: Projet | null; depart?: Onglet }): JSX.Element {
  const r = etat.reglages
  // Chaque avatar a sa voix : on règle celle de l'avatar du compte actif.
  const qui = avatarDe(etat.comptes.find((c) => c.actif)?.avatar)
  const poser = (champs: Partial<R>): void => window.api.reglages(champs)
  const [essai, setEssai] = useState(false)
  const [oubli, setOubli] = useState<{ id: string; nom: string } | null>(null)
  const [souciEssai, setSouciEssai] = useState<string | null>(null)
  // Une phrase de Tako dans la voix choisie, jouée ici même.
  const essayer = async (): Promise<void> => {
    setEssai(true)
    setSouciEssai(null)
    const { son, erreur } = await window.api.essaiVoix(r.voix)
    if (!son) {
      setSouciEssai(erreur ?? null)
      return setEssai(false)
    }
    jouer(son, () => setEssai(false))
  }

  const [onglet, setOnglet] = useState<Onglet>(depart)
  // Les voix ElevenLabs du compte, relues en ouvrant l'onglet (une voix ajoutée sur le site apparaît).
  const [eleven, setEleven] = useState<VoixEleven[]>([])
  const [souciEleven, setSouciEleven] = useState<string | null>(null)
  useEffect(() => {
    if (onglet !== 'voix' || !r.cleEleven) return setEleven([])
    void window.api.voixEleven().then(({ voix, erreur }) => {
      setEleven(voix)
      setSouciEleven(erreur ?? null)
    })
  }, [onglet, r.cleEleven])

  return (
    <div className="page">
      <div className="onglets" role="tablist">
        {ONGLETS.map(([id, nom]) => (
          <button key={id} type="button" role="tab" aria-selected={onglet === id} className={onglet === id ? 'on' : ''} onClick={() => setOnglet(id)}>{nom}</button>
        ))}
      </div>

      {onglet === 'general' && (
        <>
          <section>
            <div className="statut-ligne">
              <h4>Claude Code</h4>
              <p className={`statut ${etat.claude.connecte ? 'ok' : 'ko'}`}>
                {etat.claude.installe ? (etat.claude.connecte ? 'Installé et connecté' : 'Connexion expirée') : 'Pas installé'}
              </p>
            </div>
            {etat.claude.installe && !etat.claude.connecte && (
              <p className="aide">Connexion expirée : « Se connecter » dans l’onglet Comptes.</p>
            )}
            {etat.claude.installe && !window.api.web && (
              <Bascule
                on={r.majClaude}
                changer={(v) => poser({ majClaude: v })}
                titre="Le garder à jour"
                aide="Les nouveaux modèles de Claude arrivent avec ses mises à jour. Encre les installe pendant tes pauses."
              />
            )}
          </section>
          <section>
            <h4>Style</h4>
            <Cartes options={STYLES} actuel={r.style} choisir={(id, e) => void basculerStyle(id, e.clientX, e.clientY, () => poser({ style: id }))} />
            <p className="aide">{r.style === 'ascii' ? `Tout s’écrit en caractères de terminal, ${qui.nom} compris. Mêmes boutons, mêmes couleurs d’humeur.` : 'Le style d’origine. Change aussitôt, et revient quand tu veux.'}</p>
          </section>
          <section>
            <h4>Modèle</h4>
            <Cartes options={MODELES.map(([id, nom]) => [id, nom, COURTS[id]])} actuel={r.modele} choisir={(id) => poser({ modele: id })} />
            <p className="aide">{MODELES.find(([id]) => id === r.modele)?.[2].replace('Tako', qui.nom)}</p>
          </section>
          <section>
            <h4>Police</h4>
            {r.style === 'ascii'
              ? <p className="aide">En ASCII, tout s’écrit dans une police de terminal (Cascadia Mono). Ta police revient avec le style Argile.</p>
              : <ChoixPolice actuelle={r.police} choisir={(id) => poser({ police: id })} phrase={`${qui.nom} range tes idées en un clin d’œil.`} />}
          </section>
          <section>
            <h4>Musique pour bosser</h4>
            <Bascule
              on={r.musique}
              changer={(v) => poser({ musique: v })}
              titre="Jouer de la musique calme"
              aide={`Un petit lecteur sous ${qui.nom} enchaîne dix morceaux composés pour Encre, en boucle.`}
            />
            {r.musique && (
              <label className="volume-musique">
                <span>Volume</span>
                <input
                  type="range" min={0} max={100} step={5} value={Math.round(r.volumeMusique * 100)}
                  aria-label="Volume de la musique"
                  onChange={(e) => poser({ volumeMusique: Number(e.target.value) / 100 })}
                />
                <small>{Math.round(r.volumeMusique * 100)} %</small>
              </label>
            )}
            {r.musique && <p className="aide">Sur le lecteur : la molette règle aussi le volume, et le glisser déplace {qui.nom}.</p>}
          </section>
          <section>
            <h4>Démarrage</h4>
            <Bascule on={r.demarrage} changer={(v) => poser({ demarrage: v })} titre={`Lancer Encre avec ${OS}`} />
          </section>
          {etat.majPrete && (
            <div className="maj-prete">
              <span><strong>Version {etat.majPrete} prête</strong><small>Encre se ferme et se rouvre, quelques secondes.</small></span>
              <button type="button" className="btn pri" onClick={() => window.api.installerMaj()}>Mettre à jour</button>
            </div>
          )}
          <p className="version">Encre {etat.version}</p>
        </>
      )}

      {onglet === 'outils' && (projet && racine
        ? <OutilsProjet projet={projet} racine={racine} avatar={qui.nom} />
        : <p className="aide">Ouvre un projet pour voir ses outils.</p>)}

      {onglet === 'voix' && (
        <>
          <section>
            <h4>Voix de {qui.nom}</h4>
            <ChoixVoix
              actuelle={r.voix}
              choisir={(id) => poser({ voix: id })}
              eleven={eleven}
              perso={r.cleGemini ? r.voixPerso : []}
              gemini={r.cleGemini}
              tester={() => void essayer()}
              essai={essai ? `${qui.nom} parle…` : null}
            />
            {souciEssai && <p className="erreur">{souciEssai}</p>}
            {souciEleven && <p className="erreur">{souciEleven}</p>}
            {r.cleEleven && (
              <>
                <h4>Modèle ElevenLabs</h4>
                <div className="segments" role="radiogroup">
                  {([['rapide', 'Rapide'], ['naturel', 'Naturel']] as const).map(([id, nom]) => (
                    <button key={id} type="button" role="radio" aria-checked={r.modeleEleven === id} className={r.modeleEleven === id ? 'on' : ''} onClick={() => poser({ modeleEleven: id })}>{nom}</button>
                  ))}
                </div>
                <p className="aide">
                  {r.modeleEleven === 'naturel'
                    ? 'Multilingual v2 : un vrai français, noms propres compris. Un peu plus lent, un crédit par caractère.'
                    : 'Flash : répond tout de suite, deux fois moins de crédits, mais écorche parfois les noms propres.'}{' '}
                  Pour ajouter une voix : Voice Library sur elevenlabs.io → « Add to my voices », puis reviens sur cet onglet. Crédits épuisés : {qui.nom} répond par écrit.
                </p>
              </>
            )}
            {r.cleGemini && r.voixPerso.some((v) => r.voix === `gemini:${v.id}`) && (
              <button type="button" className="lien" onClick={() => {
                const id = r.voix.slice('gemini:'.length)
                setOubli({ id, nom: r.voixPerso.find((v) => v.id === id)?.nom ?? 'cette voix' })
              }}>Oublier cette voix</button>
            )}
            {r.cleGemini && <p className="aide">Voix Gemini : quota gratuit limité, {qui.nom} répond par écrit quand il est atteint. « Illimitée » : voix Microsoft, gratuites et sans limite.</p>}
          </section>
          <section>
            <h4>Parler</h4>
            <Bascule on={r.veille} changer={(v) => poser({ veille: v })} titre={`Réveil au mot « ${qui.nom} »`} aide="« Encre » marche aussi. Reconnaissance sur la machine, rien ne sort." />
          </section>
          <section>
            <h4>Clés</h4>
            <p className="aide">Pour dicter et changer de voix. Tes clés restent chiffrées sur cette machine.</p>
            <Cle
              nom="Groq"
              role="Dictée vocale"
              presente={r.cleGroq}
              prefixe="gsk_"
              perte="La dictée à la voix ne marchera plus."
              aide={`Pour transcrire ta voix (gratuit) : console.groq.com → API Keys. Chiffrée par ${OS}.`}
              enregistrer={(v) => window.api.cleGroq(v)}
            />
            <Cle
              nom="ElevenLabs"
              role="Voix naturelles"
              presente={r.cleEleven}
              perte="Les voix ElevenLabs ne seront plus proposées."
              aide={`Pour les voix ElevenLabs : elevenlabs.io → profil → API Keys → Create (droits Text to Speech et Voices : Read). Chiffrée par ${OS}.`}
              enregistrer={(v) => window.api.cleEleven(v)}
            />
            <Cle
              nom="Gemini"
              role="Voix expressives"
              presente={r.cleGemini}
              perte="Les voix Gemini ne seront plus proposées."
              aide={`Facultative, pour des voix plus naturelles (quota gratuit limité) : aistudio.google.com → Get API key. Chiffrée par ${OS}.`}
              enregistrer={(v) => window.api.cleGemini(v)}
            />
            {r.cleGemini && <CreerVoix nom={qui.nom} />}
          </section>
          {oubli && (
            <Confirmer titre={`Oublier la voix ${oubli.nom} ?`} verbe="Oublier" non={() => setOubli(null)} oui={() => { window.api.oublierVoix(oubli.id); setOubli(null) }}>
              Elle ne sera plus proposée. Tu pourras en créer une autre.
            </Confirmer>
          )}
        </>
      )}

      {onglet === 'comptes' && (
        <section>
          <h4>Comptes Claude</h4>
          {etat.claude.installe ? <Comptes comptes={etat.comptes} /> : <p className="aide">Installe d’abord Claude Code.</p>}
        </section>
      )}
    </div>
  )
}
