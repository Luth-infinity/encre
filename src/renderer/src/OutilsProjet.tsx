import { useEffect, useState } from 'react'
import { Confirmer } from './Confirmer'
import { Crayon, Croix, Plus } from './icones'
import type { CompteFigma, OutilConnu, OutilMachine, Projet } from '@shared/types'

/** Le serveur Figma officiel n'a pas de nom de compte : on l'appelle simplement « par défaut ». */
const LIBELLES: Record<string, string> = { 'figma-remote-mcp': 'par défaut' }
const libelle = (serveur: string): string => LIBELLES[serveur] ?? serveur.replace(/^figma-/, '')

/**
 * Les outils du projet ouvert. En tête, ceux de Claude Code (Notion, Linear…)
 * avec leur état et un bouton pour les connecter : avant, un outil pas
 * connecté finissait en « ouvre un terminal » (12/11). Puis les comptes
 * Figma (un client, un compte) et les jetons, ceux du projet même depuis un
 * sujet : c'est là que le tour les lit. Vit dans l'onglet Outils des Réglages.
 */
export default function OutilsProjet({ projet, racine, avatar }: { projet: Projet; racine: Projet; avatar: string }): JSX.Element {
  const [machine, setMachine] = useState<OutilMachine[] | null>(null)
  const [catalogue, setCatalogue] = useState<OutilConnu[]>([])
  const [comptes, setComptes] = useState<CompteFigma[] | null>(null)
  const [nouveau, setNouveau] = useState('')
  const [relie, setRelie] = useState<string | null>(null)
  const [ouvert, setOuvert] = useState<string | null>(null)
  const [autre, setAutre] = useState<{ nom: string; url: string } | null>(null)
  const [jeton, setJeton] = useState({ nom: '', valeur: '' })
  const [souci, setSouci] = useState<string | null>(null)
  const [aRetirer, setARetirer] = useState<string | null>(null)
  const [outilARetirer, setOutilARetirer] = useState<OutilMachine | null>(null)
  const [souciOutil, setSouciOutil] = useState<string | null>(null)

  const charger = (): void => {
    void window.api.outilsMachine(projet.id).then(setMachine)
    void window.api.comptesFigma().then(setComptes)
  }
  useEffect(charger, [projet.id])
  useEffect(() => void window.api.catalogueOutils().then(setCatalogue), [])
  // Une connexion se fait dans une autre fenêtre : on relit en revenant.
  useEffect(() => {
    addEventListener('focus', charger)
    return () => removeEventListener('focus', charger)
  })

  const connecter = (nom: string, url?: string): void => {
    void window.api.connecterOutil(projet.id, nom, url).then((s) => {
      setOuvert(s ?? `!${nom}`)
      if (s) setAutre(null)
    })
  }

  const figma = racine.figma ?? []
  const basculer = (s: string): void =>
    window.api.projetFigma(projet.id, figma.includes(s) ? figma.filter((x) => x !== s) : [...figma, s])

  const ajouterJeton = async (): Promise<void> => {
    if (!jeton.nom.trim() || !jeton.valeur.trim()) return
    const e = await window.api.jeton(projet.id, jeton.nom, jeton.valeur)
    setSouci(e)
    if (!e) setJeton({ nom: '', valeur: '' })
  }

  /** L'état vu au dernier message l'emporte : un jeton présent peut quand même être refusé. */
  const etatTour = (nom: string): string | undefined => projet.serveurs?.find((s) => s.nom === nom)?.etat
  const aConnecter = (o: OutilMachine): boolean => (o.aConnecter && !o.connecte) || etatTour(o.nom) === 'needs-auth'
  const proposes = catalogue.filter((c) => !machine?.some((o) => o.nom === c.nom))
  const nomOuvert = ouvert && !ouvert.startsWith('!') ? catalogue.find((c) => c.nom === ouvert)?.titre ?? ouvert : null

  const retirer = async (o: OutilMachine): Promise<void> => {
    setOutilARetirer(null)
    setSouciOutil(await window.api.retirerOutil(projet.id, o.nom))
    charger()
  }

  return (
    <>
      <section>
        <h4>Outils connectés</h4>
        <p className="aide">Ce que {avatar} peut utiliser pour toi.</p>
        {machine === null && <p className="aide">…</p>}
        {machine?.length === 0 && <p className="aide">Aucun outil pour l’instant : ajoutes-en un juste en dessous.</p>}
        <div className="grille-outils">
          {machine?.map((o) => {
            const manque = aConnecter(o)
            const panne = etatTour(o.nom) === 'failed'
            return (
              <div key={o.nom} className="ligne-carte" title={o.nom}>
                <i className={`point ${manque ? 'needs-auth' : panne ? 'failed' : 'connected'}`} />
                {/* « Connecter » sous le nom : à droite, en petit panneau, il coupait le nom (« atla… »). */}
                <span className="titre">
                  <strong>{o.nom}</strong>
                  {(manque || panne) && (o.distant
                    ? <button type="button" className="a-connecter" onClick={() => connecter(o.nom)}>{manque ? 'Connecter' : 'En panne · reconnecter'}</button>
                    : <small>{manque ? 'à connecter' : 'en panne'}</small>)}
                </span>
                <span className="gestes survol">
                  {o.distant && !manque && !panne && <button type="button" className="icone-carre" aria-label={`Reconnecter ${o.nom}`} title="Reconnecter" onClick={() => connecter(o.nom)}><Crayon /></button>}
                  {o.portee !== 'projet' && <button type="button" className="icone-carre" aria-label={`Retirer ${o.nom}`} title="Retirer" onClick={() => setOutilARetirer(o)}><Croix /></button>}
                </span>
              </div>
            )
          })}
        </div>
        {machine?.some(aConnecter) && <p className="aide">Un outil à connecter s’ouvre dans ton navigateur : tu acceptes, et c’est prêt au message suivant.</p>}
        {souciOutil && <p className="erreur">{souciOutil}</p>}
        {nomOuvert && <p className="aide">Une fenêtre s’ouvre pour connecter <b>{nomOuvert}</b> : suis-la dans ton navigateur, puis reviens ici.</p>}
        {ouvert?.startsWith('!') && <p className="erreur">Impossible d’ouvrir la connexion : Claude Code est-il installé ?</p>}
      </section>

      <section>
        <h4>Ajouter un outil</h4>
        <div className="catalogue">
          {proposes.map((c) => (
            <button key={c.nom} type="button" className="outil-connu" onClick={() => connecter(c.nom)}>
              <strong>{c.titre}</strong>
              <small>{c.aide}</small>
            </button>
          ))}
          <button type="button" className="outil-connu autre" aria-expanded={!!autre} title="Une adresse de serveur MCP" onClick={() => setAutre(autre ? null : { nom: '', url: '' })}>
            <Plus /><strong>Autre outil…</strong>
          </button>
        </div>
        {autre && (
          <form className="ligne" onSubmit={(e) => { e.preventDefault(); connecter(autre.nom, autre.url) }}>
            <input autoFocus placeholder="Nom (ex. hubspot)" value={autre.nom} onChange={(e) => setAutre({ ...autre, nom: e.target.value })} spellCheck={false} />
            <input placeholder="https://…/mcp" value={autre.url} onChange={(e) => setAutre({ ...autre, url: e.target.value })} spellCheck={false} />
            <button type="submit" className="btn" disabled={!autre.nom.trim() || !/^https:\/\//.test(autre.url.trim())}>Connecter</button>
          </form>
        )}
        <p className="aide">Ajouté pour tous tes projets. Tu peux aussi le demander à {avatar} : « connecte Notion ».</p>
      </section>

      <section>
        <h4>Figma</h4>
        <p className="aide">Coche le compte de ce client : Claude ne verra que lui ici.</p>
        <div className="puces">
          {comptes === null && <span className="aide">…</span>}
          {comptes?.length === 0 && <span className="aide">Aucun compte Figma relié pour l’instant.</span>}
          {comptes?.map((c) => (
            <button
              key={c.serveur}
              type="button"
              className={`puce ${figma.includes(c.serveur) ? 'on' : ''} ${c.relie ? '' : 'perime'}`}
              onClick={() => basculer(c.serveur)}
              title={c.relie ? undefined : 'Connexion expirée : relie-le à nouveau'}
            >
              {libelle(c.serveur)}
            </button>
          ))}
        </div>
        <form className="ligne" onSubmit={(e) => {
          e.preventDefault()
          void window.api.relierFigma(nouveau).then((s) => { setRelie(s); setNouveau('') })
        }}>
          <input placeholder="Relier un compte (nom du client)" value={nouveau} onChange={(e) => setNouveau(e.target.value)} />
          <button type="submit" className="btn" disabled={!nouveau.trim()}>Relier</button>
        </form>
        {relie && <p className="aide">Une fenêtre s’ouvre pour <b>{relie}</b>. Vérifie d’abord que figma.com est connecté au bon compte dans ton navigateur.</p>}
      </section>

      <section>
        <h4>Jetons</h4>
        {racine.id !== projet.id && <p className="aide">Ceux du projet <b>{racine.nom}</b>, partagés par tous ses sujets.</p>}
        {(racine.jetons ?? []).map((n) => (
          <div key={n} className="ligne jeton">
            <code>{n}</code>
            <span className="aide">chiffré</span>
            <button type="button" className="lien" onClick={() => setARetirer(n)}>Retirer</button>
          </div>
        ))}
        <form className="ligne" onSubmit={(e) => { e.preventDefault(); void ajouterJeton() }}>
          <input placeholder="NOM_DU_JETON" value={jeton.nom} onChange={(e) => setJeton({ ...jeton, nom: e.target.value })} spellCheck={false} />
          <input type="password" placeholder="Valeur" value={jeton.valeur} onChange={(e) => setJeton({ ...jeton, valeur: e.target.value })} autoComplete="off" />
          <button type="submit" className="btn pri" disabled={!jeton.nom.trim() || !jeton.valeur.trim()}>Ajouter</button>
        </form>
        <p className="aide">Donnés à Claude Code en variables d’environnement : un <code>.mcp.json</code> peut écrire <code>{'${NOM_DU_JETON}'}</code>.</p>
        {souci && <p className="erreur">{souci}</p>}
      </section>
      {aRetirer && (
        <Confirmer titre={`Retirer le jeton ${aRetirer} ?`} verbe="Retirer" non={() => setARetirer(null)} oui={() => { void window.api.jeton(projet.id, aRetirer, null); setARetirer(null) }}>
          Claude Code ne le recevra plus dans {racine.nom}{racine.id !== projet.id ? ' ni ses sujets' : ''}. Un outil qui s’en sert devra être reconnecté.
        </Confirmer>
      )}
      {outilARetirer && (
        <Confirmer titre={`Retirer ${outilARetirer.nom} ?`} verbe="Retirer" non={() => setOutilARetirer(null)} oui={() => void retirer(outilARetirer)}>
          {avatar} ne pourra plus s’en servir {outilARetirer.portee === 'tous' ? 'dans tes projets' : 'dans ce dossier'}. Tu pourras le reconnecter plus tard depuis « Ajouter un outil ».
        </Confirmer>
      )}
    </>
  )
}
