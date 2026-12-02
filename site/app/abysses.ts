import * as THREE from 'three';

/**
 * Le décor 3D du site : des bulles qui montent dans l'encre, en toon à trois
 * tons + contour d'encre en coque inversée, comme le trait des avatars
 * dessinés. Pas de dégradé ni de halo : des aplats et des traits. La souris
 * écarte les bulles proches, la caméra suit un peu le pointeur ; tout s'arrête
 * quand le décor sort de l'écran.
 *
 * Deux couches autour d'un dessin (derrière, puis quelques bulles devant)
 * donnent la profondeur : l'avatar nage dans les bulles. `jaillir` lâche une
 * gerbe de bulles d'un point de l'écran (survol, clic, changement d'humeur).
 */

export type Abysses = {
  /** Une gerbe de bulles qui part de ce point (coordonnées de la fenêtre). */
  jaillir: (x: number, y: number, couleurs: string[], nombre?: number) => void;
  detruire: () => void;
};

type Options = {
  /** Nombre de bulles (réduit tout seul sur petit écran). */
  nombre?: number;
  /** Les couleurs des bulles, piochées au hasard. */
  couleurs?: string[];
  /** La couleur du trait (le contour d'encre). */
  encre?: string;
  /** Tranche de profondeur des bulles (z, la caméra est à 14). Devant un dessin : vers 5 à 9. */
  profondeur?: [number, number];
  /** Taille des bulles (1 = normale). */
  echelle?: number;
};

/** Plafond des bulles jaillies en même temps : au-delà, les plus vieilles cèdent leur place. */
const JETS = 90;

export function creerAbysses(canvas: HTMLCanvasElement, o: Options = {}): Abysses {
  const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const petit = innerWidth < 700;
  // `nombre: 0` : aucune bulle de décor, seulement les gerbes (une bulle invisible garde les maillages valides).
  const vide = o.nombre === 0;
  const n = Math.max(1, Math.round((o.nombre ?? 60) * (petit ? 0.45 : 1)));
  const couleurs = o.couleurs ?? ['#ffffff', '#eeebf6', '#b7a6f5', '#ffffff', '#a9e4f5', '#ffc7d9'];
  const [zMin, zMax] = o.profondeur ?? [-6, 3];
  const echelle = o.echelle ?? 1;

  const rendu = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  rendu.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
  camera.position.set(0, 0, 14);

  const rampe = new THREE.DataTexture(new Uint8Array([110, 185, 255]), 3, 1, THREE.RedFormat);
  rampe.minFilter = rampe.magFilter = THREE.NearestFilter;
  rampe.needsUpdate = true;
  scene.add(new THREE.HemisphereLight(0xffffff, '#5b43d0', 0.65 * Math.PI));
  const soleil = new THREE.DirectionalLight(0xffffff, 0.6 * Math.PI);
  soleil.position.set(3, 5, 6);
  scene.add(soleil);

  // Une géométrie, deux maillages instanciés par couleur : la bulle et son trait.
  const geo = new THREE.SphereGeometry(1, 32, 24);
  const trait = new THREE.MeshBasicMaterial({ color: o.encre ?? '#1b1530', side: THREE.BackSide });
  const reflet = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const parCouleur = couleurs.map((c) => ({
    peau: new THREE.InstancedMesh(geo, new THREE.MeshToonMaterial({ color: c, gradientMap: rampe }), n),
    bord: new THREE.InstancedMesh(geo, trait, n),
    reflet: new THREE.InstancedMesh(geo, reflet, n),
    compte: 0
  }));
  for (const g of parCouleur) scene.add(g.peau, g.bord, g.reflet);

  type Bulle = { c: number; i: number; pos: THREE.Vector3; r: number; v: number; phase: number; ecart: THREE.Vector3 };
  const largeur = 13;
  const hauteur = 9;
  const bulles: Bulle[] = Array.from({ length: n }, () => {
    const c = Math.floor(Math.random() * couleurs.length);
    const i = parCouleur[c].compte++;
    // Les petites bulles plus nombreuses : la profondeur vient de la taille autant que de z.
    const r = vide ? 0 : (0.06 + Math.pow(Math.random(), 2.6) * 0.42) * echelle;
    return {
      c,
      i,
      pos: new THREE.Vector3((Math.random() - 0.5) * largeur * 2, (Math.random() - 0.5) * hauteur * 2, zMin + Math.random() * (zMax - zMin)),
      r,
      v: 0.25 + (0.6 - r / echelle) * 0.9 + Math.random() * 0.2,
      phase: Math.random() * Math.PI * 2,
      ecart: new THREE.Vector3()
    };
  });
  for (const g of parCouleur) {
    g.peau.count = g.bord.count = g.reflet.count = g.compte;
  }

  // Les jets : un seul jeu de maillages, la couleur portée par chaque instance.
  const jetPeau = new THREE.InstancedMesh(geo, new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: rampe }), JETS);
  const jetBord = new THREE.InstancedMesh(geo, trait, JETS);
  const jetReflet = new THREE.InstancedMesh(geo, reflet, JETS);
  const teinte = new THREE.Color();
  for (let i = 0; i < JETS; i++) jetPeau.setColorAt(i, teinte.set('#ffffff'));
  jetPeau.count = jetBord.count = jetReflet.count = 0;
  scene.add(jetPeau, jetBord, jetReflet);
  type Jet = { pos: THREE.Vector3; v: THREE.Vector3; r: number; age: number; vie: number; phase: number; couleur: THREE.Color };
  const jets: Jet[] = [];

  const souris = new THREE.Vector2(9, 9);
  const vise = new THREE.Vector2();
  const pointeur = new THREE.Vector3();
  const rayon = new THREE.Raycaster();
  const plan = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const bouger = (e: PointerEvent): void => {
    const r = canvas.getBoundingClientRect();
    souris.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  };
  addEventListener('pointermove', bouger, { passive: true });

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const pr = new THREE.Vector3();
  /** Pose une bulle (corps, trait, reflet) dans ses trois maillages. */
  const poser = (peau: THREE.InstancedMesh, bord: THREE.InstancedMesh, ref: THREE.InstancedMesh, i: number, pos: THREE.Vector3, r: number, souffle: number): void => {
    s.set(r * souffle, r / souffle, r);
    peau.setMatrixAt(i, m.compose(pos, q, s));
    s.multiplyScalar(1.09);
    bord.setMatrixAt(i, m.compose(pos, q, s));
    // Le reflet : un petit point blanc en haut à gauche, comme dans l'œil des avatars.
    s.setScalar(r * 0.2);
    ref.setMatrixAt(i, m.compose(pr.set(pos.x - r * 0.38, pos.y + r * 0.4, pos.z + r * 0.75), q, s));
  };

  const taille = (): void => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    rendu.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const obs = new ResizeObserver(taille);
  obs.observe(canvas);
  taille();

  let visible = true;
  const vue = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !anim) anim = requestAnimationFrame(image);
  });
  vue.observe(canvas);

  let anim = 0;
  let avant = performance.now();
  let t = 0;
  function image(maintenant: number): void {
    anim = 0;
    const dt = Math.min(0.05, (maintenant - avant) / 1000);
    avant = maintenant;
    t += dt;
    // La caméra suit le pointeur à distance : un léger relief, pas un manège.
    vise.lerp(souris.x > 5 ? new THREE.Vector2() : souris, 0.04);
    camera.position.x = vise.x * 0.9;
    camera.position.y = vise.y * 0.6;
    camera.lookAt(0, 0, 0);
    rayon.setFromCamera(souris, camera);
    rayon.ray.intersectPlane(plan, pointeur);
    for (const b of bulles) {
      if (!calme) {
        b.pos.y += b.v * dt;
        b.pos.x += Math.sin(t * 0.8 + b.phase) * dt * 0.15;
        if (b.pos.y > hauteur + 1) {
          b.pos.y = -hauteur - 1;
          b.pos.x = (Math.random() - 0.5) * largeur * 2;
        }
        // Le pointeur pousse les bulles proches, elles reviennent doucement à leur place.
        const dx = b.pos.x - pointeur.x;
        const dy = b.pos.y - pointeur.y;
        const d = Math.hypot(dx, dy);
        const portee = 2.6;
        if (souris.x < 5 && d < portee && d > 0.001) {
          const force = (1 - d / portee) * 1.6;
          b.ecart.x += ((dx / d) * force - b.ecart.x) * 0.12;
          b.ecart.y += ((dy / d) * force - b.ecart.y) * 0.12;
        } else {
          b.ecart.multiplyScalar(0.94);
        }
      }
      const g = parCouleur[b.c];
      // Une bulle respire un peu en montant : elle n'est jamais une bille rigide.
      poser(g.peau, g.bord, g.reflet, b.i, p.copy(b.pos).add(b.ecart), b.r, 1 + Math.sin(t * 2 + b.phase) * 0.04);
    }
    for (const g of parCouleur) {
      g.peau.instanceMatrix.needsUpdate = g.bord.instanceMatrix.needsUpdate = g.reflet.instanceMatrix.needsUpdate = true;
    }

    // Les jets montent, freinés par l'eau, et éclatent en fin de vie.
    for (let k = jets.length - 1; k >= 0; k--) {
      const j = jets[k];
      j.age += dt;
      if (j.age >= j.vie) jets.splice(k, 1);
    }
    jets.forEach((j, i) => {
      j.v.x *= 1 - dt * 1.8;
      j.v.y += dt * 1.2;
      j.pos.addScaledVector(j.v, dt);
      j.pos.x += Math.sin(t * 3 + j.phase) * dt * 0.3;
      const u = j.age / j.vie;
      // Elle gonfle d'un coup, flotte, puis rapetisse avant d'éclater.
      const k = Math.min(1, j.age / 0.18) * (1 - Math.pow(u, 4));
      poser(jetPeau, jetBord, jetReflet, i, j.pos, j.r * Math.max(0.001, k), 1 + Math.sin(t * 6 + j.phase) * 0.06);
      jetPeau.setColorAt(i, j.couleur);
    });
    jetPeau.count = jetBord.count = jetReflet.count = jets.length;
    jetPeau.instanceMatrix.needsUpdate = jetBord.instanceMatrix.needsUpdate = jetReflet.instanceMatrix.needsUpdate = true;
    if (jetPeau.instanceColor) jetPeau.instanceColor.needsUpdate = true;

    rendu.render(scene, camera);
    if (visible && (!calme || jets.length)) anim = requestAnimationFrame(image);
  }
  anim = requestAnimationFrame(image);

  const depart = new THREE.Vector3();
  const ndc = new THREE.Vector2();
  return {
    jaillir: (x, y, teintes, nombre = 14) => {
      // Mouvement réduit : pas de gerbe, le décor reste immobile.
      if (calme || !teintes.length) return;
      const r = canvas.getBoundingClientRect();
      ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
      rayon.setFromCamera(ndc, camera);
      const z = (zMin + zMax) / 2;
      if (!rayon.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -z), depart)) return;
      for (let k = 0; k < nombre; k++) {
        if (jets.length >= JETS) jets.shift();
        jets.push({
          pos: depart.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 1.2)),
          v: new THREE.Vector3((Math.random() - 0.5) * 3.2, 0.8 + Math.random() * 2.4, (Math.random() - 0.5) * 1.5),
          r: (0.07 + Math.pow(Math.random(), 2) * 0.3) * echelle,
          age: 0,
          vie: 1.3 + Math.random() * 1.1,
          phase: Math.random() * Math.PI * 2,
          couleur: new THREE.Color(teintes[k % teintes.length])
        });
      }
      if (!anim && visible) anim = requestAnimationFrame(image);
    },
    detruire: () => {
      cancelAnimationFrame(anim);
      obs.disconnect();
      vue.disconnect();
      removeEventListener('pointermove', bouger);
      rendu.dispose();
    }
  };
}
