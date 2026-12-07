/**
 * The 3D hero: a glowing particle-network wave (like the title slide), a starfield and a
 * clinostat petri dish turning at 12 RPM. Inside it, glowing seedlings wave their roots in
 * every direction (they never find "down") while specks of light swirl round the middle.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mulberry32 } from '../lib/random';
import { visibleLoop, reducedMotion } from '../lib/motion';

const WAVE_NX = 64;
const WAVE_NZ = 22;

function glowTexture(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.75)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function waveY(x: number, z: number, t: number): number {
  return (
    -3.7 +
    0.85 * Math.sin(x * 0.2 + t * 0.45) +
    0.55 * Math.sin(z * 0.33 - t * 0.32) +
    0.3 * Math.sin((x + z) * 0.48 + t * 0.7)
  );
}

export function initHero(canvas: HTMLCanvasElement, host: HTMLElement): void {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    host.classList.add('no-webgl');
    return;
  }
  const still = reducedMotion();
  let pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x01040b);
  scene.fog = new THREE.FogExp2(0x01040b, 0.028);
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 400);
  camera.position.set(0, 0.6, 13);
  const lookAt = new THREE.Vector3(0, -0.4, 0);

  const sprite = glowTexture();
  const rng = mulberry32(2024);

  /* ---------------- starfield ---------------- */
  {
    const n = 1400;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const r = 60 + rng() * 90;
      const th = rng() * Math.PI * 2;
      const ph = Math.acos(2 * rng() - 1);
      pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      pos[i * 3 + 1] = r * Math.cos(ph) * 0.7 + 10;
      pos[i * 3 + 2] = -Math.abs(r * Math.sin(ph) * Math.sin(th)) - 10;
      const tint = 0.6 + rng() * 0.4;
      col.set([tint * 0.8, tint * 0.9, 1], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const stars = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ size: 0.9, map: sprite, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
    );
    stars.name = 'stars';
    scene.add(stars);
  }

  /* ---------------- nebula glows ---------------- */
  const nebula = new THREE.Group();
  for (const [x, y, z, s, c, o] of [
    [-14, 4, -30, 40, 0x0b4bbd, 0.35],
    [16, -2, -26, 34, 0x0a6fb8, 0.3],
    [2, 9, -40, 50, 0x16245f, 0.4],
  ] as const) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: sprite, color: c, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    m.position.set(x, y, z);
    m.scale.setScalar(s);
    nebula.add(m);
  }
  scene.add(nebula);

  /* ---------------- plexus wave ---------------- */
  const waveBase = new Float32Array(WAVE_NX * WAVE_NZ * 2);
  const wavePos = new Float32Array(WAVE_NX * WAVE_NZ * 3);
  for (let j = 0; j < WAVE_NZ; j++) {
    for (let i = 0; i < WAVE_NX; i++) {
      const k = j * WAVE_NX + i;
      waveBase[k * 2] = -27 + (54 * i) / (WAVE_NX - 1) + (rng() - 0.5) * 0.55;
      waveBase[k * 2 + 1] = -18 + (24 * j) / (WAVE_NZ - 1) + (rng() - 0.5) * 0.55;
    }
  }
  const lineIdx: number[] = [];
  for (let j = 0; j < WAVE_NZ; j++) {
    for (let i = 0; i < WAVE_NX; i++) {
      const k = j * WAVE_NX + i;
      if (i < WAVE_NX - 1) lineIdx.push(k, k + 1);
      if (j < WAVE_NZ - 1) lineIdx.push(k, k + WAVE_NX);
      if (i < WAVE_NX - 1 && j < WAVE_NZ - 1) {
        if ((i + j) % 2) lineIdx.push(k, k + WAVE_NX + 1);
        else lineIdx.push(k + 1, k + WAVE_NX);
      }
    }
  }
  const waveGeo = new THREE.BufferGeometry();
  const waveAttr = new THREE.BufferAttribute(wavePos, 3);
  waveAttr.setUsage(THREE.DynamicDrawUsage);
  waveGeo.setAttribute('position', waveAttr);
  const waveLinesGeo = new THREE.BufferGeometry();
  waveLinesGeo.setAttribute('position', waveAttr);
  waveLinesGeo.setIndex(lineIdx);
  const wavePoints = new THREE.Points(
    waveGeo,
    new THREE.PointsMaterial({ size: 0.26, map: sprite, color: 0x6fd0ff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  const waveLines = new THREE.LineSegments(
    waveLinesGeo,
    new THREE.LineBasicMaterial({ color: 0x2a8fe0, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  scene.add(waveLines, wavePoints);
  const updateWave = (t: number): void => {
    for (let k = 0; k < WAVE_NX * WAVE_NZ; k++) {
      const x = waveBase[k * 2];
      const z = waveBase[k * 2 + 1];
      wavePos[k * 3] = x;
      wavePos[k * 3 + 1] = waveY(x, z, t);
      wavePos[k * 3 + 2] = z;
    }
    waveAttr.needsUpdate = true;
  };
  updateWave(0);
  waveGeo.computeBoundingSphere();

  /* ---------------- clinostat dish ---------------- */
  const rig = new THREE.Group(); // stays still (servo + mount)
  const spinner = new THREE.Group(); // turns (horn + dish + plants)
  rig.add(spinner);
  scene.add(rig);

  const DISH_R = 2.05;

  // servo + mount (behind the dish)
  const servo = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 0.62, 0.7),
    new THREE.MeshStandardMaterial({ color: 0x1d4fd0, roughness: 0.45, metalness: 0.1 }),
  );
  servo.position.set(0, 0, -0.75);
  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.45, 16),
    new THREE.MeshStandardMaterial({ color: 0xdfe8f2, metalness: 0.6, roughness: 0.3 }),
  );
  shaft.rotation.x = Math.PI / 2;
  shaft.position.z = -0.3;
  rig.add(servo, shaft);

  // servo horn (turns)
  const hornMat = new THREE.MeshStandardMaterial({ color: 0xf2f5f8, roughness: 0.5 });
  const horn1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 0.06), hornMat);
  const horn2 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.1, 0.06), hornMat);
  horn1.position.z = horn2.position.z = -0.12;
  spinner.add(horn1, horn2);

  // glass dish
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(DISH_R, DISH_R, 0.32, 96, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false }),
  );
  glass.rotation.x = Math.PI / 2;
  glass.position.z = 0.1;
  const agar = new THREE.Mesh(
    new THREE.CylinderGeometry(DISH_R - 0.04, DISH_R - 0.04, 0.12, 96),
    new THREE.MeshStandardMaterial({ color: 0x163a36, emissive: 0x041210, transparent: true, opacity: 0.6, roughness: 0.35, depthWrite: false }),
  );
  agar.rotation.x = Math.PI / 2;
  agar.position.z = 0.02;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(DISH_R, 0.035, 12, 160), new THREE.MeshBasicMaterial({ color: 0x5cc8ff }));
  rim.position.z = 0.26;
  const rimBack = rim.clone();
  rimBack.position.z = -0.04;
  // dark back of the dish so the servo behind it doesn't show through the agar
  const back = new THREE.Mesh(
    new THREE.CircleGeometry(DISH_R, 96),
    new THREE.MeshBasicMaterial({ color: 0x07111f, transparent: true, opacity: 0.88, depthWrite: false }),
  );
  back.position.z = -0.05;
  spinner.add(back, glass, agar, rim, rimBack);

  // the "down" arrow drawn on the back of the dish
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(-0.07, 0.35);
  arrowShape.lineTo(0.07, 0.35);
  arrowShape.lineTo(0.07, -0.05);
  arrowShape.lineTo(0.2, -0.05);
  arrowShape.lineTo(0, -0.3);
  arrowShape.lineTo(-0.2, -0.05);
  arrowShape.lineTo(-0.07, -0.05);
  arrowShape.closePath();
  const arrowMesh = new THREE.Mesh(new THREE.ShapeGeometry(arrowShape), new THREE.MeshBasicMaterial({ color: 0xffb547, transparent: true, opacity: 0.85 }));
  arrowMesh.position.set(0, -1.5, 0.09);
  arrowMesh.scale.setScalar(0.8);
  spinner.add(arrowMesh);

  // tick marks round the rim make the turn easy to see
  const tickMat = new THREE.MeshBasicMaterial({ color: 0x8fdcff });
  const tickMatMajor = new THREE.MeshBasicMaterial({ color: 0xffd28a });
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const major = i % 9 === 0;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(major ? 0.05 : 0.025, major ? 0.26 : 0.13, 0.02), major ? tickMatMajor : tickMat);
    const r = DISH_R - (major ? 0.2 : 0.13);
    tick.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.24);
    tick.rotation.z = a - Math.PI / 2;
    spinner.add(tick);
  }

  /* ---------------- inside the dish: glowing seedlings that never find "down" ---------------- */
  interface GlowPoints {
    pts: THREE.Points;
    pos: Float32Array;
    col: Float32Array;
    posAttr: THREE.BufferAttribute;
    colAttr: THREE.BufferAttribute;
  }
  const glowPoints = (count: number, size: number): GlowPoints => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const posAttr = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
    const colAttr = new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', posAttr);
    geo.setAttribute('color', colAttr);
    const pts = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ size, map: sprite, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    pts.frustumCulled = false;
    return { pts, pos, col, posAttr, colAttr };
  };
  const flush = (g: GlowPoints): void => {
    g.posAttr.needsUpdate = true;
    g.colAttr.needsUpdate = true;
  };

  const SEEDS = 9; // the same as each real dish
  const ROOT_SEG = 26;
  const SHOOT_SEG = 12;
  interface Sprout {
    x: number;
    y: number;
    dir: number;
    curl: number;
    len: number;
    phase: number;
  }
  const sprouts: Sprout[] = [];
  for (let i = 0; i < SEEDS; i++) {
    const a = (i / SEEDS) * Math.PI * 2 + (rng() - 0.5) * 0.4;
    const r = 0.3 + rng() * 0.45;
    sprouts.push({
      x: Math.cos(a) * r,
      y: Math.sin(a) * r,
      dir: rng() * Math.PI * 2, // every root heads its own way: no steady "down"
      curl: (rng() - 0.5) * 2.4,
      len: 0.75 + rng() * 0.3,
      phase: rng() * 10,
    });
  }
  const roots = glowPoints(SEEDS * ROOT_SEG, 0.19);
  const shoots = glowPoints(SEEDS * SHOOT_SEG, 0.2);
  const seedPts = glowPoints(SEEDS, 0.42);
  spinner.add(roots.pts, shoots.pts, seedPts.pts);
  const ROOT_C = new THREE.Color(0xffe2a8);
  const SHOOT_C = new THREE.Color(0x4dff8f);
  const SEED_C = new THREE.Color(0xffb547);

  // one wandering strand: leaves the seed, bends more along its length and sways; the tip glows
  const strand = (g: GlowPoints, base: number, n: number, s: Sprout, dir: number, len: number, curl: number, t: number, c: THREE.Color, z: number): void => {
    let x = s.x;
    let y = s.y;
    const step = len / n;
    for (let k = 0; k < n; k++) {
      const u = k / (n - 1);
      const a = dir + curl * u + Math.sin(t * 0.9 + s.phase + u * 4) * 0.55 * u;
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      const i = (base + k) * 3;
      g.pos[i] = x;
      g.pos[i + 1] = y;
      g.pos[i + 2] = z;
      const b = (0.25 + 0.75 * u) * (0.8 + 0.2 * Math.sin(t * 2.2 + s.phase * 3 + u * 6));
      g.col[i] = c.r * b;
      g.col[i + 1] = c.g * b;
      g.col[i + 2] = c.b * b;
    }
  };
  const updateSeedlings = (t: number, grow: number): void => {
    sprouts.forEach((s, j) => {
      const reach = grow * (0.9 + 0.1 * Math.sin(t * 0.7 + s.phase));
      strand(roots, j * ROOT_SEG, ROOT_SEG, s, s.dir, s.len * reach, s.curl, t, ROOT_C, 0.14);
      strand(shoots, j * SHOOT_SEG, SHOOT_SEG, s, s.dir + Math.PI, s.len * 0.42 * reach, -s.curl * 0.8, t * 1.2, SHOOT_C, 0.16);
      const i = j * 3;
      seedPts.pos[i] = s.x;
      seedPts.pos[i + 1] = s.y;
      seedPts.pos[i + 2] = 0.15;
      const p = 0.65 + 0.35 * Math.sin(t * 1.6 + s.phase * 2);
      seedPts.col[i] = SEED_C.r * p;
      seedPts.col[i + 1] = SEED_C.g * p;
      seedPts.col[i + 2] = SEED_C.b * p;
    });
    flush(roots);
    flush(shoots);
    flush(seedPts);
  };

  // specks of light swirling round the middle, the other way to the dish, faster near the centre
  const SWIRL = 110;
  const swirl = glowPoints(SWIRL, 0.13);
  const specks = Array.from({ length: SWIRL }, () => ({
    a: rng() * Math.PI * 2,
    r: 0.15 + Math.pow(rng(), 0.7) * 1.55,
    w: 0.25 + rng() * 0.5,
    z: 0.05 + rng() * 0.3,
    ph: rng() * 10,
  }));
  rig.add(swirl.pts);
  const SWIRL_C = new THREE.Color(0x8fe9ff);
  const updateSwirl = (t: number, dt: number): void => {
    specks.forEach((p, i) => {
      p.a += p.w * dt * (0.6 + 0.8 / (p.r + 0.5));
      const r = p.r + Math.sin(t * 0.8 + p.ph) * 0.08;
      swirl.pos[i * 3] = Math.cos(p.a) * r;
      swirl.pos[i * 3 + 1] = Math.sin(p.a) * r;
      swirl.pos[i * 3 + 2] = p.z;
      const b = 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.5 + p.ph), 2);
      swirl.col[i * 3] = SWIRL_C.r * b;
      swirl.col[i * 3 + 1] = SWIRL_C.g * b;
      swirl.col[i * 3 + 2] = SWIRL_C.b * b;
    });
    flush(swirl);
  };

  // a soft glow that breathes in the centre of the dish
  const core = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: sprite, color: 0x3fd0ff, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  core.scale.setScalar(2.6);
  core.position.z = 0.1;
  rig.add(core);

  // orbit ring + satellite
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.008, 6, 200), new THREE.MeshBasicMaterial({ color: 0x3aa8ff, transparent: true, opacity: 0.55 }));
  ring.rotation.set(1.2, 0.2, 0);
  const sat = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: 0xbfeaff }));
  rig.add(ring, sat);

  scene.add(new THREE.AmbientLight(0x9fb8ff, 0.7));
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(3, 6, 8);
  scene.add(key);
  const blue = new THREE.PointLight(0x2aaef5, 4, 12);
  blue.position.set(0, 0, 2.5);
  rig.add(blue);

  /* ---------------- floating specks of dust ---------------- */
  const MOTES = 140;
  const mPos = new Float32Array(MOTES * 3);
  const mVel = new Float32Array(MOTES * 3);
  for (let i = 0; i < MOTES; i++) {
    mPos[i * 3] = -15 + rng() * 30;
    mPos[i * 3 + 1] = -2 + rng() * 9;
    mPos[i * 3 + 2] = -8 + rng() * 11;
    mVel[i * 3] = (rng() - 0.5) * 0.15;
    mVel[i * 3 + 1] = (rng() - 0.5) * 0.15;
    mVel[i * 3 + 2] = (rng() - 0.5) * 0.15;
  }
  const motesGeo = new THREE.BufferGeometry();
  const motesAttr = new THREE.BufferAttribute(mPos, 3);
  motesAttr.setUsage(THREE.DynamicDrawUsage);
  motesGeo.setAttribute('position', motesAttr);
  const motes = new THREE.Points(
    motesGeo,
    new THREE.PointsMaterial({ size: 0.22, map: sprite, color: 0xc8ffd9, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  scene.add(motes);

  const updateMotes = (dt: number, t: number): void => {
    for (let i = 0; i < MOTES; i++) {
      const ix = i * 3;
      // gentle drift, like dust on the ISS
      let vx = mVel[ix];
      let vy = mVel[ix + 1];
      let vz = mVel[ix + 2];
      vx += (Math.sin(t * 0.7 + i) * 0.04 - vx * 0.4) * dt;
      vy += (Math.cos(t * 0.5 + i * 1.7) * 0.04 - vy * 0.6) * dt;
      vz += (Math.sin(t * 0.3 + i * 2.3) * 0.03 - vz * 0.4) * dt;
      let x = mPos[ix] + vx * dt;
      let y = mPos[ix + 1] + vy * dt;
      const z = mPos[ix + 2] + vz * dt;
      const floor = waveY(x, z, t) + 0.15;
      if (y < floor) {
        y = floor;
        vy = Math.abs(vy) + 0.3;
      }
      if (y > 8) vy -= 0.2 * dt;
      if (x < -16) x += 32;
      if (x > 16) x -= 32;
      if (z < -9) vz = Math.abs(vz);
      if (z > 4) vz = -Math.abs(vz);
      mPos[ix] = x;
      mPos[ix + 1] = y;
      mPos[ix + 2] = z;
      mVel[ix] = vx;
      mVel[ix + 1] = vy;
      mVel[ix + 2] = vz;
    }
    motesAttr.needsUpdate = true;
  };

  /* ---------------- post-processing ---------------- */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.8, 0.5, 0.32);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  let useBloom = true;

  let layoutWide = true;
  let baseY = 0.5;
  const resize = (): void => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    composer.setPixelRatio(pixelRatio);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    layoutWide = w > 860 && w / h > 1.05;
    if (layoutWide) {
      baseY = 0.5;
      rig.position.set(Math.min(6.8, 2.9 + camera.aspect * 1.75), baseY, 0);
      rig.scale.setScalar(0.9);
    } else {
      // Phones and tablets: pin the dish to the top of the hero at a fixed size; the CSS
      // leaves the same space above the text (82px + a radius of min(150px, 24vw)).
      const r = Math.min(150, w * 0.24);
      const cy = 82 + r;
      const ppu = h / (2 * 16 * Math.tan(THREE.MathUtils.degToRad(24)));
      baseY = 0.6 - 16 / 13 + (h / 2 - cy) / ppu;
      rig.position.set(0, baseY, -3);
      rig.scale.setScalar(r / (DISH_R * ppu));
    }
  };
  resize();
  new ResizeObserver(resize).observe(host);

  /* ---------------- interaction ---------------- */
  const pointer = { x: 0, y: 0 };
  window.addEventListener(
    'pointermove',
    (e) => {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    },
    { passive: true },
  );

  /* ---------------- loop ---------------- */
  let time = 0;
  let spin = 0;
  let frames = 0;
  let slowFrames = 0;
  const render = (): void => {
    if (useBloom) composer.render();
    else renderer.render(scene, camera);
  };

  if (still) {
    updateWave(2);
    updateSeedlings(4, 1);
    updateSwirl(0, 0);
    spinner.rotation.z = 0.4;
    sat.position.set(3.25, 0, 0).applyEuler(ring.rotation);
    render();
    new ResizeObserver(() => render()).observe(host);
  } else {
    updateSeedlings(0, 0);
    visibleLoop(host, (dt) => {
      time += dt;
      frames++;
      if (dt > 0.034) slowFrames++;
      if (frames === 120 && slowFrames > 60) {
        // keep it smooth on slower laptops
        useBloom = false;
        pixelRatio = 1;
        renderer.setPixelRatio(1);
        resize();
      }
      updateWave(time);
      updateMotes(dt, time);
      // 12 RPM = one turn every 5 s, the same speed as the real clinostat
      spin -= dt * ((12 * 2 * Math.PI) / 60);
      spinner.rotation.z = spin;
      // the seedlings sprout over the first few seconds, then keep waving
      const grow = Math.min(1, Math.max(0, time - 0.4) / 2.6);
      updateSeedlings(time, 1 - Math.pow(1 - grow, 3));
      updateSwirl(time, dt);
      const pulse = 0.5 + 0.5 * Math.sin(time * 1.3);
      core.material.opacity = 0.3 + 0.2 * pulse;
      core.scale.setScalar(2.4 + 0.35 * pulse);
      const a = time * 0.6;
      sat.position.set(Math.cos(a) * 3.25, Math.sin(a) * 3.25, 0).applyEuler(ring.rotation);
      rig.position.y = baseY + Math.sin(time * 0.6) * (layoutWide ? 0.15 : 0.06);
      rig.rotation.y = -0.35 + pointer.x * 0.25;
      rig.rotation.x = -0.08 + pointer.y * 0.12;
      camera.position.x += (pointer.x * 1.1 - camera.position.x) * Math.min(1, dt * 2);
      camera.position.y += (0.6 - pointer.y * 0.6 - camera.position.y) * Math.min(1, dt * 2);
      camera.lookAt(lookAt);
      nebula.rotation.z = time * 0.01;
      render();
    });
  }
}
