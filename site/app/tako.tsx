'use client';

import { useEffect, useRef, useState } from 'react';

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

/** Les humeurs dont le geste commence par un pouf (l'accessoire apparaît), comme dans l'app. */
const AVEC_ENTREE: Humeur[] = ['ecoute', 'reflechit', 'bosse', 'accord', 'note'];

/**
 * Le cadrage de la bulle par humeur, recopié de `ANIMES[…].cadres` dans
 * `src/renderer/src/poulpe2d.ts` : centre et rayon d'un cercle dans la vidéo
 * de 400 px. Au repos, gros plan du visage ; pendant un geste, l'avatar
 * recule juste assez pour qu'on le voie.
 */
const CADRES: Record<Id, Record<Humeur, [number, number, number]>> = {
  tako: {
    repos: [191.5, 164, 76], ecoute: [232, 172, 132], reflechit: [200, 150, 165], bosse: [198, 256, 150],
    accord: [176, 182, 150], note: [228, 238, 140], fini: [196, 168, 160]
  },
  nori: {
    repos: [198.9, 129.5, 79.8], ecoute: [242.6, 141.2, 135.6], reflechit: [203.0, 129.5, 135.6], bosse: [198.9, 206.2, 146.1],
    accord: [259.0, 140.4, 139.8], note: [216.4, 205.3, 147.0], fini: [198.9, 114.0, 135.6]
  },
  momo: {
    repos: [198.9, 151.8, 68.6], ecoute: [234.6, 164.1, 116.6], reflechit: [178.1, 134.6, 116.6], bosse: [200.1, 219.6, 129.6],
    accord: [236.5, 161.3, 116.6], note: [223.5, 220.5, 126.9], fini: [200.0, 166.9, 157.8]
  }
};

/** Safari ne lit pas la transparence du WebM : il reçoit la même vidéo en HEVC avec alpha (`.mov`). */
const extension = (): 'mov' | 'webm' => {
  const ua = navigator.userAgent;
  return /AppleWebKit/.test(ua) && !/Chrome|Chromium|Android/.test(ua) ? 'mov' : 'webm';
};

/**
 * Les avatars en argile de l'app (`src/renderer/src/assets/*-argile-*`) :
 * une vidéo carrée de 400 px par humeur, précédée d'un « pouf » quand un
 * accessoire apparaît. Chaque vidéo déjà vue reste chargée, pour que revenir
 * sur une humeur ne fasse pas d'écran vide ; la précédente reste affichée
 * tant que la suivante n'a pas démarré.
 * `cadre` : la bulle, recadrée sur le cercle de l'humeur (sinon l'avatar en entier).
 */
export function Anim({ id, humeur = 'repos', cadre = false, className = '' }: { id: Id; humeur?: Humeur; cadre?: boolean; className?: string }) {
  const [ref, proche] = useProche<HTMLSpanElement>();
  const [ext, setExt] = useState<'mov' | 'webm' | null>(null);
  const [vus, setVus] = useState<Humeur[]>([]);
  const [affiche, setAffiche] = useState<string | null>(null);
  const videos = useRef<Record<string, HTMLVideoElement | null>>({});

  useEffect(() => {
    if (!proche) return;
    setExt((e) => e ?? extension());
    setVus((v) => (v.includes(humeur) ? v : [...v, humeur]));
  }, [proche, humeur]);

  useEffect(() => {
    if (!ext || !vus.includes(humeur)) return;
    const boucle = videos.current[`b-${humeur}`];
    const entree = AVEC_ENTREE.includes(humeur) ? videos.current[`e-${humeur}`] : null;
    if (!boucle) return;
    for (const v of Object.values(videos.current)) if (v && v !== boucle && v !== entree) v.pause();

    // Mouvement réduit : une image fixe de la boucle, sans pouf.
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      boucle.pause();
      boucle.currentTime = 0.5;
      setAffiche(`b-${humeur}`);
      return;
    }
    if (!proche) {
      boucle.pause();
      entree?.pause();
      return;
    }

    const montrer = (cle: string) => () => setAffiche(cle);
    const lancerBoucle = () => {
      boucle.currentTime = 0;
      boucle.addEventListener('playing', montrerBoucle, { once: true });
      void boucle.play().catch(() => undefined);
    };
    const montrerBoucle = montrer(`b-${humeur}`);
    const montrerEntree = montrer(`e-${humeur}`);

    if (entree) {
      entree.currentTime = 0;
      entree.addEventListener('playing', montrerEntree, { once: true });
      entree.addEventListener('ended', lancerBoucle, { once: true });
      void entree.play().catch(lancerBoucle);
    } else lancerBoucle();

    return () => {
      boucle.removeEventListener('playing', montrerBoucle);
      entree?.removeEventListener('playing', montrerEntree);
      entree?.removeEventListener('ended', lancerBoucle);
    };
  }, [ext, vus, humeur, proche]);

  const pistes = vus.flatMap((h) => [
    { cle: `b-${h}`, src: `/avatars/${id}-${h}.${ext}`, boucle: true },
    ...(AVEC_ENTREE.includes(h) ? [{ cle: `e-${h}`, src: `/avatars/${id}-${h}-entree.${ext}`, boucle: false }] : [])
  ]);

  // Le cercle (cx, cy, r) de la vidéo de 400 px remplit la bulle.
  const [cx, cy, r] = CADRES[id][humeur];
  const place = cadre
    ? { width: `${(400 / (2 * r)) * 100}%`, left: `${(-(cx - r) / (2 * r)) * 100}%`, top: `${(-(cy - r) / (2 * r)) * 100}%` }
    : { width: '100%', left: '0%', top: '0%' };

  return (
    <span ref={ref} aria-hidden className={`relative block ${cadre ? 'size-full' : ''} ${className}`}>
      <span className="cadre absolute block aspect-square" style={place}>
        {ext &&
          pistes.map((p) => (
            <video
              key={p.cle}
              ref={(v) => {
                videos.current[p.cle] = v;
              }}
              src={p.src}
              muted
              loop={p.boucle}
              playsInline
              preload="auto"
              className="absolute inset-0 size-full"
              style={{ opacity: affiche === p.cle ? 1 : 0 }}
            />
          ))}
      </span>
    </span>
  );
}

/**
 * La bulle du bureau : le disque noir, l'avatar recadré dedans (comme dans
 * l'app, `Bulle.tsx`) et l'anneau à la couleur de son humeur.
 */
export function Bulle({ id = 'tako', humeur = 'repos', className = '' }: { id?: Id; humeur?: Humeur; className?: string }) {
  return (
    <span
      className={`bulle relative block aspect-square rounded-full bg-[#0b0c0e] ${humeur === 'accord' ? 'ping' : ''} ${className}`}
      data-humeur={humeur}
      style={{ '--anneau': COULEURS[humeur] } as React.CSSProperties}
    >
      <span className="absolute inset-0 overflow-hidden rounded-full">
        <Anim id={id} humeur={humeur} cadre />
      </span>
    </span>
  );
}

/** Tako en grand, comme à l'accueil de l'app. Un clic : il saute. */
export function TakoAccueil({ className = '' }: { className?: string }) {
  const [saut, setSaut] = useState(0);
  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        aria-label="Tako, l’avatar d’Encre. Clique pour qu’il saute."
        onClick={() => setSaut((n) => n + 1)}
        className="flotte block w-full cursor-pointer"
      >
        <span key={saut} className={`block ${saut ? 'saute' : ''}`}>
          <Anim id="tako" className="aspect-square w-full" />
        </span>
      </button>
    </div>
  );
}

const ETAPES: { id: Humeur; nom: string; texte: string }[] = [
  { id: 'repos', nom: 'Au repos', texte: 'Gros plan sur son visage : il respire, cligne de l’œil. L’anneau reste lavande.' },
  { id: 'ecoute', nom: 'Il t’écoute', texte: 'Tu as appuyé sur Alt+Maj+E. Il recule un peu et tend l’oreille.' },
  { id: 'reflechit', nom: 'Il réfléchit', texte: 'Un point d’interrogation au-dessus de la tête : il lit ton projet et prépare sa réponse.' },
  { id: 'bosse', nom: 'Il bosse', texte: 'Son clavier apparaît : il écrit, lance, cherche. Tu peux lui écrire en même temps.' },
  { id: 'accord', nom: 'Il attend ton accord', texte: 'Une action à valider : il te fait coucou et la bulle pulse jusqu’à ce que tu répondes.' },
  { id: 'note', nom: 'Il prend des notes', texte: 'Carnet et stylo : le projet dort depuis 45 minutes, il résume où vous en êtes pour repartir léger.' },
  { id: 'fini', nom: 'C’est fait', texte: 'Il saute de joie, puis revient au repos.' }
];

/**
 * Un tour de Tako joué en boucle, jusqu'à ce qu'on choisisse soi-même une
 * humeur : la boucle montre que la couleur raconte où il en est, le clic
 * laisse vérifier chaque état à son rythme. Chaque humeur a son geste,
 * joué par la vidéo d’argile de cette humeur.
 */
export function Humeurs() {
  const [i, setI] = useState(0);
  const [libre, setLibre] = useState(true);

  useEffect(() => {
    if (!libre) return;
    const id = setInterval(() => setI((n) => (n + 1) % ETAPES.length), 2800);
    return () => clearInterval(id);
  }, [libre]);

  const etape = ETAPES[i];

  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.1fr]">
      <div className="flex justify-center py-6">
        <Bulle humeur={etape.id} className="size-56 sm:size-64" />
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
const AVATARS: { id: Id; nom: string; qui: string; ton: string}[] = [
  { id: 'tako', nom: 'Tako', qui: 'Le poulpe', ton: 'Chaleureux et un peu espiègle.' },
  { id: 'nori', nom: 'Nori', qui: 'La méduse', ton: 'Calme, précise, un humour discret.' },
  { id: 'momo', nom: 'Momo', qui: 'L’axolotl', ton: 'Énergique, direct, droit au but.' }
];

/**
 * Les avatars côte à côte, en argile comme dans l'app. Cliquer
 * l'un le fait sauter.
 */
export function Avatars() {
  const [saut, setSaut] = useState<[number, number]>([-1, 0]);
  return (
    <div className="grid gap-10 sm:grid-cols-3">
        {AVATARS.map((a, n) => (
          <div key={a.id} className="flex flex-col items-center text-center">
            <button
              type="button"
              aria-label={`${a.nom}, ${a.qui.toLowerCase()}. Clique pour qu’il saute.`}
              onClick={() => setSaut(([, k]) => [n, k + 1])}
              className="avatar block h-64 w-full cursor-pointer lg:h-72"
            >
              <span key={saut[0] === n ? saut[1] : 0} className={`flotte block size-full ${saut[0] === n ? 'saute' : ''}`} style={{ animationDelay: `${n * -1.3}s` }}>
                <Anim id={a.id} className="mx-auto aspect-square h-full" />
              </span>
            </button>
            <h3 className="headline mt-8 text-[34px]">{a.nom}</h3>
            <p className="mt-1 text-[15px] font-semibold">{a.qui}</p>
            <p className="mt-1 max-w-[24ch] text-[15px] leading-relaxed text-ink-soft">{a.ton}</p>
          </div>
      ))}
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
