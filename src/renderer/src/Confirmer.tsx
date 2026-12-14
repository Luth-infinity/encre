import { useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/**
 * Toute suppression passe par ici (règle UX du 18/11). Centrée, comme
 * « Nouveau projet » : le titre nomme déjà ce qui part, inutile de laisser
 * voir la ligne (choix de Lucas, 14/12). Annuler a le focus : Entrée par
 * réflexe ne retire rien.
 */
export function Confirmer({ titre, children, verbe, oui, non }: {
  titre: string
  children: ReactNode
  verbe: string
  oui: () => void
  non: () => void
}): JSX.Element {
  useEffect(() => {
    const echap = (e: KeyboardEvent): void => { if (e.key === 'Escape') non() }
    window.addEventListener('keydown', echap)
    return () => window.removeEventListener('keydown', echap)
  }, [non])
  // Dans le panneau et non dans la page : le voile couvre l'en-tête aussi.
  const hote = document.querySelector('.panneau') ?? document.body
  return createPortal(
    <>
      <div className="voile-palette" onMouseDown={non} />
      <div className="confirmer" role="alertdialog" aria-label={titre}>
        <strong>{titre}</strong>
        <p>{children}</p>
        <div className="btns">
          <button type="button" className="btn" autoFocus onClick={non}>Annuler</button>
          <button type="button" className="btn pri" onClick={oui}>{verbe}</button>
        </div>
      </div>
    </>,
    hote
  )
}
