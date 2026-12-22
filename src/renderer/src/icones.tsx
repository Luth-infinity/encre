/** Les icônes du panneau, en trait, à la taille du texte. */
const Svg = ({ children }: { children: React.ReactNode }): JSX.Element => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
)

export const Micro = (): JSX.Element => (
  <Svg>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </Svg>
)
export const Prise = (): JSX.Element => (
  <Svg>
    <path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0V8ZM12 18v4" />
  </Svg>
)
export const Roue = (): JSX.Element => (
  <Svg>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
  </Svg>
)
export const Trombone = (): JSX.Element => (
  <Svg>
    <path d="m21 11-8.6 8.6a5 5 0 0 1-7-7l8.5-8.6a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4l7.9-7.9" />
  </Svg>
)
export const Agrandir = (): JSX.Element => (
  <Svg>
    <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
  </Svg>
)
export const Reduire = (): JSX.Element => (
  <Svg>
    <path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" />
  </Svg>
)
export const Crayon = (): JSX.Element => (
  <Svg>
    <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
  </Svg>
)
export const Chevron = ({ haut, droite }: { haut?: boolean; droite?: boolean }): JSX.Element => (
  <Svg>
    <path d={droite ? 'm9 6 6 6-6 6' : haut ? 'm6 15 6-6 6 6' : 'm6 9 6 6 6-6'} />
  </Svg>
)
export const Croix = (): JSX.Element => (
  <Svg>
    <path d="M18 6 6 18M6 6l12 12" />
  </Svg>
)
export const Plus = (): JSX.Element => (
  <Svg>
    <path d="M12 5v14M5 12h14" />
  </Svg>
)
export const Coche = (): JSX.Element => (
  <Svg>
    <path d="m5 12 5 5L20 7" />
  </Svg>
)

/** Commandes de la musique, pleines : le lecteur sous la bulle et l'en-tête du plein écran. */
const Plein = ({ children }: { children: React.ReactNode }): JSX.Element => (
  <svg viewBox="0 0 16 16" width="14" height="14" fill="currentColor" aria-hidden>{children}</svg>
)
export const Lecture = (): JSX.Element => (
  <Plein><path d="M5 3.2v9.6a.6.6 0 0 0 .9.5l7.6-4.8a.6.6 0 0 0 0-1L5.9 2.7a.6.6 0 0 0-.9.5z" /></Plein>
)
export const Pause = (): JSX.Element => (
  <Plein><rect x="4" y="3" width="2.6" height="10" rx="1" /><rect x="9.4" y="3" width="2.6" height="10" rx="1" /></Plein>
)
export const Suivant = (): JSX.Element => (
  <Plein><path d="M3 3.6v8.8a.5.5 0 0 0 .8.4l6.2-4.4a.5.5 0 0 0 0-.8L3.8 3.2a.5.5 0 0 0-.8.4z" /><rect x="11" y="3" width="2.2" height="10" rx="1" /></Plein>
)
