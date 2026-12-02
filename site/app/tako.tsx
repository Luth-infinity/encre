'use client';

import { useEffect, useRef, useState } from 'react';
import { creerAbysses, type Abysses as Decor } from './abysses';

export type Humeur = 'repos' | 'ecoute' | 'reflechit' | 'bosse' | 'accord' | 'fini' | 'note';
export type Id = 'tako' | 'nori' | 'momo';

/** Les couleurs d'humeur de l'app (`COULEURS` dans `src/renderer/src/poulpe.ts`). */
export const COULEURS: Record<Humeur, string> = {
  repos: '#B7A6F5', ecoute: '#3CC8F2', reflechit: '#FF6FB5', bosse: '#FF9A3C', accord: '#FFC933', fini: '#3DDC84', note: '#7E8BFF'
};

/**
 * Vrai quand l'élément approche de l'écran : les vidéos ne se chargent et ne
 * tournent qu'à proximité, la page en porte une dizaine.
 */
function useProche<T extends Element>(): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [proche, setProche] = useState(false);
  useEffect(() => {
    if (!ref.current) return;
    const obs = new IntersectionObserver(([e]) => setProche(e.isIntersecting), { rootMargin: '300px' });
    obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);
  return [ref, proche];
}

/**
 * Les dessins animés de l'app (`src/renderer/src/assets`), en boucles de 4 s
 * transparentes. Safari ne lit pas la transparence du WebM : il reçoit la
 * même boucle en HEVC avec alpha (`.mov`, faite par ffmpeg depuis le WebM).
 * « coin » : l'avatar en entier ; « bulle » : la tête qui déborde du rond.
 */
export function Anim({ id, pose, className = '' }: { id: Id; pose: 'coin' | 'bulle'; className?: string }) {
  const [ref, proche] = useProche<HTMLSpanElement>();
  const [src, setSrc] = useState<string | null>(null);
  const video = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!proche || src) return;
    const ua = navigator.userAgent;
    const webkit = /AppleWebKit/.test(ua) && !/Chrome|Chromium|Android/.test(ua);
    setSrc(`/avatars/${id}-${pose}.${webkit ? 'mov' : 'webm'}`);
  }, [proche, src, id, pose]);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.muted = true;
    // Mouvement réduit : une image fixe, prise au milieu de la boucle (yeux ouverts).
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      v.pause();
      v.currentTime = 0.5;
    } else if (proche) void v.play().catch(() => undefined);
    else v.pause();
  }, [proche, src]);

  return (
    <span ref={ref} aria-hidden className={`block ${className}`}>
      {src && <video ref={video} src={src} muted loop playsInline autoPlay preload="auto" className="size-full object-contain" />}
    </span>
  );
}

/**
 * La bulle du bureau : le disque noir, l'avatar qui en déborde (comme dans
 * l'app, `Bulle.tsx`) et l'anneau à la couleur de son humeur.
 */
export function Bulle({ id = 'tako', humeur = 'repos', className = '' }: { id?: Id; humeur?: Humeur; className?: string }) {
  return (
    <span
      className={`bulle relative block aspect-square rounded-full bg-[#0b0c0e] ${humeur === 'accord' ? 'ping' : ''} ${humeur === 'fini' ? 'joie' : ''} ${className}`}
      style={{ '--anneau': COULEURS[humeur] } as React.CSSProperties}
    >
      <Anim id={id} pose="bulle" className="debord" />
    </span>
  );
}

/** Le décor 3D (`abysses.ts`) aux couleurs du thème du système. */
export function Abysses({
  className = '',
  devant = false,
  nombre,
  piloter
}: {
  className?: string;
  /** Quelques grosses bulles devant le dessin, au lieu du fond. */
  devant?: boolean;
  nombre?: number;
  /** Pour lâcher des gerbes de bulles (`jaillir`) depuis le composant parent. */
  piloter?: React.RefObject<Decor | null>;
}) {
  const toile = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!toile.current) return;
    const sombre = matchMedia('(prefers-color-scheme: dark)').matches;
    let a: Decor;
    try {
      a = creerAbysses(toile.current, {
        ...(sombre ? { couleurs: ['#221d2e', '#b7a6f5', '#a9e4f5', '#ffc7d9', '#b7a6f5', '#3d3650'], encre: '#000000' } : {}),
        ...(devant ? { profondeur: [6, 9] as [number, number], echelle: 1.3, nombre: nombre ?? 7 } : { nombre })
      });
    } catch {
      return; // pas de WebGL (navigateur ancien, accélération coupée) : la page se passe du décor
    }
    if (piloter) piloter.current = a;
    return () => {
      a.detruire();
      if (piloter) piloter.current = null;
    };
  }, [devant, nombre, piloter]);
  return <canvas ref={toile} aria-hidden className={`pointer-events-none ${className}`} />;
}

/** Une gerbe depuis le centre d'un élément. */
function jaillirDe(decor: Decor | null, el: Element | null, couleurs: string[], nombre?: number) {
  if (!decor || !el) return;
  const r = el.getBoundingClientRect();
  decor.jaillir(r.left + r.width / 2, r.top + r.height * 0.45, couleurs, nombre);
}

/**
 * Tako en grand, comme à l'accueil de l'app : il flotte au milieu des bulles
 * (quelques-unes passent devant lui). Un clic : il saute et lâche une gerbe.
 */
export function TakoAccueil({ className = '' }: { className?: string }) {
  const decor = useRef<Decor | null>(null);
  const [saut, setSaut] = useState(0);
  const dessin = useRef<HTMLButtonElement>(null);
  return (
    <div className={`relative ${className}`}>
      <button
        ref={dessin}
        type="button"
        aria-label="Tako, l’avatar d’Encre. Clique pour qu’il saute."
        onClick={(e) => {
          setSaut((n) => n + 1);
          decor.current?.jaillir(e.clientX, e.clientY, ['#b7a6f5', '#7c66d9', '#ffffff', '#ffc7d9'], 22);
        }}
        className="flotte block w-full cursor-pointer"
      >
        <span key={saut} className={`block ${saut ? 'saute' : ''}`}>
          <Anim id="tako" pose="coin" className="aspect-[954/858] w-full" />
        </span>
      </button>
      <Abysses devant piloter={decor} className="absolute -inset-[15%] size-[130%]" />
    </div>
  );
}

const ETAPES: { id: Humeur; nom: string; texte: string }[] = [
  { id: 'repos', nom: 'Au repos', texte: 'Il flotte, respire, cligne de l’œil. L’anneau reste lavande.' },
  { id: 'ecoute', nom: 'Il t’écoute', texte: 'Tu as appuyé sur Alt+Maj+E. Il tend l’oreille.' },
  { id: 'reflechit', nom: 'Il réfléchit', texte: 'Il lit ton projet et prépare sa réponse.' },
  { id: 'bosse', nom: 'Il bosse', texte: 'Il écrit, lance, cherche. Tu peux lui écrire en même temps.' },
  { id: 'accord', nom: 'Il attend ton accord', texte: 'Une action à valider : la bulle pulse jusqu’à ce que tu répondes.' },
  { id: 'note', nom: 'Il prend des notes', texte: 'Le projet dort depuis 45 minutes : il résume où vous en êtes, pour repartir léger.' },
  { id: 'fini', nom: 'C’est fait', texte: 'Il saute de joie, puis revient au repos.' }
];

/**
 * Un tour de Tako joué en boucle, jusqu'à ce qu'on choisisse soi-même une
 * humeur : la boucle montre que la couleur raconte où il en est, le clic
 * laisse vérifier chaque état à son rythme. Chaque humeur lâche ses bulles.
 */
export function Humeurs() {
  const [i, setI] = useState(0);
  const [libre, setLibre] = useState(true);
  const decor = useRef<Decor | null>(null);
  const bulle = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!libre) return;
    const id = setInterval(() => setI((n) => (n + 1) % ETAPES.length), 2800);
    return () => clearInterval(id);
  }, [libre]);

  const etape = ETAPES[i];
  useEffect(() => jaillirDe(decor.current, bulle.current, [COULEURS[etape.id], COULEURS[etape.id], '#ffffff'], 10), [etape.id]);

  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.1fr]">
      <div ref={bulle} className="relative flex justify-center py-6">
        <Bulle humeur={etape.id} className="size-56 sm:size-64" />
        <Abysses devant nombre={0} piloter={decor} className="absolute -inset-[30%] size-[160%]" />
      </div>
      <div>
        <ul className="grid gap-1">
          {ETAPES.map((e, n) => (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => {
                  setLibre(false);
                  setI(n);
                }}
                aria-pressed={n === i}
                className={`flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left transition-colors ${
                  n === i ? 'bg-card' : 'hover:bg-card/60'
                }`}
              >
                <span className="size-3 flex-none rounded-full" style={{ background: COULEURS[e.id] }} />
                <span className={`text-[16px] font-semibold ${n === i ? '' : 'text-ink-soft'}`}>{e.nom}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-6 min-h-[4.5em] px-4 text-[15px] leading-relaxed text-ink-soft">{etape.texte}</p>
      </div>
    </div>
  );
}

/** Les trois avatars, comme dans l'app (`AVATARS`) : un par compte Claude. */
const AVATARS: { id: Id; nom: string; qui: string; ton: string; couleurs: string[]; ratio: string }[] = [
  { id: 'tako', nom: 'Tako', qui: 'Le poulpe', ton: 'Chaleureux et un peu espiègle.', couleurs: ['#b7a6f5', '#7e68e3', '#ffffff'], ratio: 'aspect-[954/858]' },
  { id: 'nori', nom: 'Nori', qui: 'La méduse', ton: 'Calme, précise, un humour discret.', couleurs: ['#a9e4f5', '#f59ac8', '#ffffff'], ratio: 'aspect-[888/954]' },
  { id: 'momo', nom: 'Momo', qui: 'L’axolotl', ton: 'Énergique, direct, droit au but.', couleurs: ['#ffc7d9', '#f2558c', '#ffffff'], ratio: 'aspect-[745/870]' }
];

/**
 * Les avatars côte à côte, dessinés à la main comme dans l'app. Survoler
 * l'un fait monter ses bulles, cliquer le fait sauter.
 */
export function Avatars() {
  const decor = useRef<Decor | null>(null);
  const [saut, setSaut] = useState<[number, number]>([-1, 0]);
  return (
    <div className="relative">
      <Abysses nombre={28} className="absolute inset-0 size-full" />
      <div className="relative grid gap-10 sm:grid-cols-3">
        {AVATARS.map((a, n) => (
          <div key={a.id} className="flex flex-col items-center text-center">
            <button
              type="button"
              aria-label={`${a.nom}, ${a.qui.toLowerCase()}. Clique pour qu’il saute.`}
              onPointerEnter={(e) => jaillirDe(decor.current, e.currentTarget, a.couleurs, 8)}
              onClick={(e) => {
                setSaut(([, k]) => [n, k + 1]);
                decor.current?.jaillir(e.clientX, e.clientY, a.couleurs, 20);
              }}
              className="avatar grid h-64 w-full cursor-pointer place-items-center lg:h-72"
            >
              <span key={saut[0] === n ? saut[1] : 0} className={`flotte block h-full ${saut[0] === n ? 'saute' : ''}`} style={{ animationDelay: `${n * -1.3}s` }}>
                <Anim id={a.id} pose="coin" className={`h-full ${a.ratio}`} />
              </span>
            </button>
            <h3 className="headline mt-6 text-[34px]">{a.nom}</h3>
            <p className="mt-1 text-[15px] font-semibold">{a.qui}</p>
            <p className="mt-1 max-w-[24ch] text-[15px] leading-relaxed text-ink-soft">{a.ton}</p>
          </div>
        ))}
      </div>
      {/* Devant : seulement les gerbes, des bulles posées en permanence cacheraient les noms. */}
      <Abysses devant nombre={0} piloter={decor} className="absolute inset-0 size-full" />
    </div>
  );
}

/** Les trois bulles côte à côte, pour l'appel au téléchargement. */
export function TroisBulles() {
  return (
    <div className="flex items-center justify-center gap-8">
      {(['nori', 'tako', 'momo'] as Id[]).map((id, n) => (
        <Bulle key={id} id={id} className={n === 1 ? 'size-24 sm:size-28' : 'size-16 sm:size-20'} />
      ))}
    </div>
  );
}
