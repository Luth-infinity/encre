/**
 * « Musique pour bosser » : des morceaux originaux, composés et synthétisés
 * pour Encre (`design/musique/compose.py`, Opus 64 kb/s). Ambiance « bureau
 * clinique », façon Severance sans rien en reprendre : piano feutré qui répète
 * un motif syncopé, mineur froid, bourdon de synthé, cordes lentes, mélodie
 * rare. On affiche l'ambiance, jamais un titre de morceau (choix de Lucas,
 * 22/12) ; d'autres ambiances pourront s'ajouter en listes à part.
 */
import c01 from './assets/musique/clinique-01.ogg'
import c02 from './assets/musique/clinique-02.ogg'
import c03 from './assets/musique/clinique-03.ogg'
import c04 from './assets/musique/clinique-04.ogg'
import c05 from './assets/musique/clinique-05.ogg'
import c06 from './assets/musique/clinique-06.ogg'
import c07 from './assets/musique/clinique-07.ogg'
import c08 from './assets/musique/clinique-08.ogg'
import c09 from './assets/musique/clinique-09.ogg'
import c10 from './assets/musique/clinique-10.ogg'

export type Piste = { id: string; src: string }

/** Le nom de l'ambiance, seul texte affiché par le lecteur. */
export const AMBIANCE = 'Bureau clinique'

export const PISTES: Piste[] = [
  { id: 'clinique-01', src: c01 },
  { id: 'clinique-02', src: c02 },
  { id: 'clinique-03', src: c03 },
  { id: 'clinique-04', src: c04 },
  { id: 'clinique-05', src: c05 },
  { id: 'clinique-06', src: c06 },
  { id: 'clinique-07', src: c07 },
  { id: 'clinique-08', src: c08 },
  { id: 'clinique-09', src: c09 },
  { id: 'clinique-10', src: c10 }
]
