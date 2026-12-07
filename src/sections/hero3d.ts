/**
 * The 3D hero: a glowing particle-network wave (like the title slide), a starfield,
 * a clinostat petri dish whose roots are grown by the same plant model as the simulator,
 * and floating "seeds" that drop when Earth gravity is switched on.
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mulberry32 } from '../lib/random';
import { visibleLoop, reducedMotion } from '../lib/motion';
import { DEFAULT_PARAMS, DISH_R_MM, simulateDish, type Organ } from '../physics/plantModel';

export interface HeroScene {
  setGravity(on: boolean): void;
}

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

export function initHero(canvas: HTMLCanvasElement, host: HTMLElement): HeroScene | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch {
    host.classList.add('no-webgl');
    return null;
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
  const mmToU = DISH_R / DISH_R_MM;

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
    new THREE.MeshStandardMaterial({ color: 0x55683c, emissive: 0x0b1206, transparent: true, opacity: 0.55, roughness: 0.35, depthWrite: false }),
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
  arrowMesh.position.set(0, -1.45, 0.09);
  spinner.add(arrowMesh);

  // plants grown by the real model (clinostat at 12 RPM)
  const run = simulateDish({ id: 3, name: 'Clinostat', short: 'Clinostat', setup: { kind: 'clinostat', rpm: 12 } }, { ...DEFAULT_PARAMS, seed: 25 });
  const growing: { mesh: THREE.Mesh; start: number; end: number }[] = [];
  const rootMat = new THREE.MeshBasicMaterial({ color: 0xf4f1e2 });
  const shootMat = new THREE.MeshBasicMaterial({ color: 0x5ef08a });
  const seedMat = new THREE.MeshStandardMaterial({ color: 0x8b5a2b, roughness: 0.6, emissive: 0x2a1405 });
  const toCurve = (o: Organ, z: number): THREE.CatmullRomCurve3 | null => {
    if (o.x.length < 3) return null;
    const pts: THREE.Vector3[] = [];
    const stride = Math.max(1, Math.floor(o.x.length / 40));
    for (let i = 0; i < o.x.length; i += stride) pts.push(new THREE.Vector3(o.x[i] * mmToU, -o.y[i] * mmToU, z));
    const last = o.x.length - 1;
    pts.push(new THREE.Vector3(o.x[last] * mmToU, -o.y[last] * mmToU, z));
    return new THREE.CatmullRomCurve3(pts);
  };
  for (const p of run.plants) {
    const seed = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), seedMat);
    seed.scale.set(1.5, 1, 1);
    seed.rotation.z = -p.seedAngle;
    seed.position.set(p.sx * mmToU, -p.sy * mmToU, 0.12);
    spinner.add(seed);
    const rc = toCurve(p.root, 0.11);
    if (rc) {
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(rc, 64, 0.024, 6, false), rootMat);
      spinner.add(mesh);
      growing.push({ mesh, start: p.germH, end: p.root.t[p.root.t.length - 1] });
    }
    const sc = toCurve(p.shoot, 0.13);
    if (sc) {
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(sc, 24, 0.03, 6, false), shootMat);
      spinner.add(mesh);
      growing.push({ mesh, start: p.shoot.t[0], end: p.shoot.t[p.shoot.t.length - 1] });
    }
  }
  const setGrowth = (hours: number): void => {
    for (const g of growing) {
      const idx = g.mesh.geometry.index;
      if (!idx) continue;
      const u = Math.max(0, Math.min(1, (hours - g.start) / Math.max(0.1, g.end - g.start)));
      g.mesh.geometry.setDrawRange(0, Math.floor((idx.count * u) / 6) * 6);
    }
  };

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

  /* ---------------- floating seeds (motes) ---------------- */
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
  let gravityOn = false;

  const updateMotes = (dt: number, t: number): void => {
    for (let i = 0; i < MOTES; i++) {
      const ix = i * 3;
      let vx = mVel[ix];
      let vy = mVel[ix + 1];
      let vz = mVel[ix + 2];
      if (gravityOn) {
        vy -= 9 * dt;
      } else {
        // gentle drift, like dust on the ISS
        vx += (Math.sin(t * 0.7 + i) * 0.04 - vx * 0.4) * dt;
        vy += (Math.cos(t * 0.5 + i * 1.7) * 0.04 - vy * 0.6) * dt;
        vz += (Math.sin(t * 0.3 + i * 2.3) * 0.03 - vz * 0.4) * dt;
      }
      let x = mPos[ix] + vx * dt;
      let y = mPos[ix + 1] + vy * dt;
      let z = mPos[ix + 2] + vz * dt;
      const floor = waveY(x, z, t) + 0.15;
      if (y < floor) {
        y = floor;
        if (gravityOn) {
          vy = Math.abs(vy) * 0.35;
          vx *= 0.8;
          vz *= 0.8;
        } else vy = Math.abs(vy) + 0.3;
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
  const tmpCam = new THREE.PerspectiveCamera(48, 1, 0.1, 400);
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
      // Phones and tablets: pin the dish to the top of the hero at a fixed size so the
      // gravity switch (placed by CSS with the same numbers) sits right underneath it.
      const r = Math.min(150, w * 0.24);
      const cy = 82 + r;
      const ppu = h / (2 * 16 * Math.tan(THREE.MathUtils.degToRad(24)));
      baseY = 0.6 - 16 / 13 + (h / 2 - cy) / ppu;
      rig.position.set(0, baseY, -3);
      rig.scale.setScalar(r / (DISH_R * ppu));
    }
    // Tell the page where the dish is, so the gravity switch can sit under it.
    tmpCam.aspect = camera.aspect;
    tmpCam.position.set(0, 0.6, 13);
    tmpCam.lookAt(lookAt);
    tmpCam.updateProjectionMatrix();
    tmpCam.updateMatrixWorld();
    const c = rig.position.clone().project(tmpCam);
    const b = rig.position.clone().add(new THREE.Vector3(0, -DISH_R * rig.scale.x, 0)).project(tmpCam);
    host.style.setProperty('--dish-x', `${((c.x + 1) / 2) * w}px`);
    host.style.setProperty('--dish-bottom', `${((1 - b.y) / 2) * h}px`);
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
  const growStart = 0.6;
  const render = (): void => {
    if (useBloom) composer.render();
    else renderer.render(scene, camera);
  };

  if (still) {
    updateWave(2);
    setGrowth(200);
    spinner.rotation.z = 0.4;
    sat.position.set(3.25, 0, 0).applyEuler(ring.rotation);
    render();
    new ResizeObserver(() => render()).observe(host);
  } else {
    setGrowth(14);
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
      // roots grow over ~14 s (80 h of growth)
      setGrowth(14 + Math.max(0, time - growStart) * 6);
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

  return {
    setGravity(on: boolean) {
      gravityOn = on;
      if (!on) {
        for (let i = 0; i < MOTES; i++) mVel[i * 3 + 1] = 0.4 + Math.random() * 0.9;
      }
      if (still) {
        updateMotes(5, 2);
        render();
      }
    },
  };
}
