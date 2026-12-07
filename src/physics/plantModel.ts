/**
 * A simple, deterministic model of cress seedlings growing on vertical agar plates.
 *
 * Everything happens in the dish's own frame (mm, origin at the dish centre, +y = the
 * direction of the "down" arrow drawn on the back of the dish). The dish can sit still,
 * be turned 90° part-way through (dish #2), or spin on the clinostat.
 *
 * Roots steer toward the gravity signal they feel (gravitropism), wander a little
 * (nutation), turn slightly away from side light, and slide along the dish wall.
 * Shoots steer away from gravity and toward light. The clinostat works because the
 * gravity direction, seen from the dish, keeps turning: averaged over time it cancels out.
 *
 * This is a teaching model with simple, plausible numbers — not measured data.
 */
import { clamp, gaussian, mulberry32 } from '../lib/random';
import { averagedDishVector, residualGravitySignal, rpmToRadPerSec } from './clinostat';
import { G0 } from './gravity';

export type DishSetup =
  | { kind: 'still'; tiltDeg: number }
  | { kind: 'turn90'; triggerMm: number }
  | { kind: 'clinostat'; rpm: number };

export interface DishConfig {
  id: number;
  name: string;
  short: string;
  setup: DishSetup;
}

export interface ModelParams {
  seed: number;
  hours: number;
  dtH: number;
  seedsPerDish: number;
  /** Light coming from the left, in the plane of the dish. Off = light shines evenly on the dish face. */
  sideLight: boolean;
}

export const DEFAULT_PARAMS: ModelParams = {
  seed: 4,
  hours: 80,
  dtH: 0.1,
  seedsPerDish: 9,
  sideLight: false,
};

/** Usable radius of a 90 mm petri dish. */
export const DISH_R_MM = 45;

/** Plausible values for garden cress (Lepidium sativum) on agar. */
export const BIO = {
  germMeanH: 15,
  germSdH: 3.5,
  rootRateMmH: 0.5,
  rootRateSd: 0.18,
  rampH: 6,
  /** max gravitropic turning rate with a full 1 g signal, rad/h (~40°/h) */
  rootBendRadH: 0.7,
  /** random wandering of the root tip, rad/√h */
  rootNoise: 0.24,
  rootLightRadH: 0.12,
  shootDelayH: 7,
  shootRateMmH: 0.18,
  shootMaxMm: 9,
  shootBendRadH: 0.5,
  shootLightRadH: 0.6,
  shootNoise: 0.08,
  /** time statoliths need to settle and give a clear signal, seconds */
  sensingTimeS: 60,
} as const;

export interface Organ {
  x: number[];
  y: number[];
  /** time each point was laid down, hours */
  t: number[];
  /** heading at that point, radians (0 = +x, π/2 = toward the arrow) */
  th: number[];
  /** cumulative length, mm */
  len: number[];
}

export interface Plant {
  sx: number;
  sy: number;
  seedAngle: number;
  germH: number;
  root: Organ;
  shoot: Organ;
}

export interface Sample {
  t: number;
  germinated: number;
  meanRootMm: number;
  /** 0..1 — how much the root tips agree on one direction (mean resultant length). NaN = no roots yet. */
  agreement: number;
}

export interface DishRun {
  config: DishConfig;
  plants: Plant[];
  turnAtH: number | null;
  samples: Sample[];
}

const newOrgan = (): Organ => ({ x: [], y: [], t: [], th: [], len: [] });

function pushPoint(o: Organ, x: number, y: number, t: number, th: number, len: number): void {
  o.x.push(x);
  o.y.push(y);
  o.t.push(t);
  o.th.push(th);
  o.len.push(len);
}

/** Number of points of an organ that exist at time t (binary search). */
export function pointsAt(o: Organ, tH: number): number {
  let lo = 0;
  let hi = o.t.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (o.t[mid] <= tH) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function organLengthAt(o: Organ, tH: number): number {
  const n = pointsAt(o, tH);
  return n === 0 ? 0 : o.len[n - 1];
}

export const easeInOut = (u: number): number => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);

/** How far the dish is turned in the lab (radians, + = clockwise on screen). Clinostat spin is drawn separately. */
export function dishLabAngle(run: DishRun, tH: number, animateH = 0.6): number {
  const s = run.config.setup;
  if (s.kind === 'still') return (s.tiltDeg * Math.PI) / 180;
  if (s.kind === 'turn90') {
    if (run.turnAtH === null || tH < run.turnAtH) return 0;
    return (Math.PI / 2) * easeInOut(clamp((tH - run.turnAtH) / animateH, 0, 1));
  }
  return 0;
}

export interface Stats {
  germinated: number;
  total: number;
  meanRootMm: number;
  agreement: number;
  /** current tip headings (dish frame) of roots longer than 1 mm */
  headings: number[];
}

export function statsAt(run: DishRun, tH: number): Stats {
  let germinated = 0;
  let sumLen = 0;
  let cx = 0;
  let cy = 0;
  const headings: number[] = [];
  for (const p of run.plants) {
    const n = pointsAt(p.root, tH);
    if (n === 0) continue;
    germinated++;
    const len = p.root.len[n - 1];
    sumLen += len;
    if (len >= 1) {
      const th = p.root.th[n - 1];
      headings.push(th);
      cx += Math.cos(th);
      cy += Math.sin(th);
    }
  }
  return {
    germinated,
    total: run.plants.length,
    meanRootMm: germinated ? sumLen / germinated : 0,
    agreement: headings.length ? Math.hypot(cx, cy) / headings.length : NaN,
    headings,
  };
}

interface Growing {
  tipX: number;
  tipY: number;
  th: number;
  len: number;
  started: boolean;
}

export function simulateDish(config: DishConfig, params: ModelParams = DEFAULT_PARAMS): DishRun {
  const rng = mulberry32((params.seed * 7919 + config.id * 104_729) >>> 0);
  const n = params.seedsPerDish;
  const plants: Plant[] = [];
  const rateK: number[] = [];
  const roots: Growing[] = [];
  const shoots: Growing[] = [];

  for (let i = 0; i < n; i++) {
    const sx = n === 1 ? 0 : -28 + (56 * i) / (n - 1) + gaussian(rng) * 0.8;
    const sy = -9 + gaussian(rng) * 1.2;
    const seedAngle = Math.PI / 2 + gaussian(rng) * 0.12;
    const germH = clamp(BIO.germMeanH + gaussian(rng) * BIO.germSdH, 8, 30);
    rateK.push(clamp(1 + gaussian(rng) * BIO.rootRateSd, 0.55, 1.5));
    plants.push({ sx, sy, seedAngle, germH, root: newOrgan(), shoot: newOrgan() });
    roots.push({ tipX: 0, tipY: 0, th: 0, len: 0, started: false });
    shoots.push({ tipX: 0, tipY: 0, th: 0, len: 0, started: false });
  }

  const setup = config.setup;
  const dt = params.dtH;
  const steps = Math.round(params.hours / dt);
  const omegaH = setup.kind === 'clinostat' ? rpmToRadPerSec(setup.rpm) * 3600 : 0; // rad per hour
  const signal = setup.kind === 'clinostat' ? residualGravitySignal(setup.rpm, BIO.sensingTimeS) : 1;
  // centrifugal acceleration per mm of radius, in g
  const wS = setup.kind === 'clinostat' ? rpmToRadPerSec(setup.rpm) : 0;
  const centriPerMm = (wS * wS * 0.001) / G0;
  let angle = setup.kind === 'still' ? (setup.tiltDeg * Math.PI) / 180 : 0;
  let turnAtH: number | null = null;
  const samples: Sample[] = [];
  const lim = DISH_R_MM - 1.2;

  const sample = (t: number): void => {
    let germ = 0;
    let sum = 0;
    let cx = 0;
    let cy = 0;
    let m = 0;
    for (const r of roots) {
      if (!r.started) continue;
      germ++;
      sum += r.len;
      if (r.len >= 1) {
        cx += Math.cos(r.th);
        cy += Math.sin(r.th);
        m++;
      }
    }
    samples.push({ t, germinated: germ, meanRootMm: germ ? sum / germ : 0, agreement: m ? Math.hypot(cx, cy) / m : NaN });
  };
  sample(0);

  for (let step = 0; step < steps; step++) {
    const t0 = step * dt;
    const t1 = t0 + dt;
    const a0 = setup.kind === 'clinostat' ? omegaH * t0 : angle;
    const a1 = setup.kind === 'clinostat' ? omegaH * t1 : angle;
    // Lab "down" is +y on screen. Seen from the dish, averaged over this step:
    const [gxr, gyr] = averagedDishVector(0, 1, a0, a1);
    const gx = gxr * signal;
    const gy = gyr * signal;
    // Light from the lab's left (pointing toward the light source):
    const [lx, ly] = params.sideLight ? averagedDishVector(-1, 0, a0, a1) : [0, 0];

    for (let i = 0; i < n; i++) {
      const p = plants[i];
      if (t1 < p.germH) continue;

      /* ---------- root ---------- */
      const r = roots[i];
      if (!r.started) {
        r.started = true;
        r.th = p.seedAngle + gaussian(rng) * 0.15;
        r.tipX = p.sx + Math.cos(p.seedAngle) * 1.1;
        r.tipY = p.sy + Math.sin(p.seedAngle) * 1.1;
        pushPoint(p.root, r.tipX, r.tipY, p.germH, r.th, 0);
      }
      const age = t1 - p.germH;
      const rate = BIO.rootRateMmH * rateK[i] * clamp(age / BIO.rampH, 0.15, 1);
      const ds = rate * dt;
      const growthF = rate / BIO.rootRateMmH;
      let dx = Math.cos(r.th);
      let dy = Math.sin(r.th);
      let cx = gx;
      let cy = gy;
      if (centriPerMm > 0) {
        const rad = Math.hypot(r.tipX, r.tipY);
        if (rad > 0.01) {
          const a = centriPerMm * rad;
          cx += (a * r.tipX) / rad;
          cy += (a * r.tipY) / rad;
        }
      }
      // turning rate ∝ sin(angle between heading and signal) = cross(heading, signal)
      let dth = BIO.rootBendRadH * growthF * (dx * cy - dy * cx) * dt;
      dth += BIO.rootLightRadH * growthF * (dx * -ly - dy * -lx) * dt;
      dth += BIO.rootNoise * Math.sqrt(dt) * gaussian(rng);
      r.th += dth;
      dx = Math.cos(r.th);
      dy = Math.sin(r.th);
      let nx = r.tipX + dx * ds;
      let ny = r.tipY + dy * ds;
      if (Math.hypot(nx, ny) > lim) {
        const rad = Math.hypot(r.tipX, r.tipY) || 1;
        const tx = -r.tipY / rad;
        const ty = r.tipX / rad;
        r.th = dx * tx + dy * ty >= 0 ? Math.atan2(ty, tx) : Math.atan2(-ty, -tx);
        nx = r.tipX + Math.cos(r.th) * ds;
        ny = r.tipY + Math.sin(r.th) * ds;
        const rn = Math.hypot(nx, ny);
        if (rn > lim) {
          nx *= lim / rn;
          ny *= lim / rn;
        }
      }
      r.tipX = nx;
      r.tipY = ny;
      r.len += ds;
      pushPoint(p.root, nx, ny, t1, r.th, r.len);

      /* ---------- shoot ---------- */
      if (age < BIO.shootDelayH) continue;
      const s = shoots[i];
      if (!s.started) {
        s.started = true;
        s.th = p.seedAngle + Math.PI + gaussian(rng) * 0.2;
        s.tipX = p.sx - Math.cos(p.seedAngle) * 0.6;
        s.tipY = p.sy - Math.sin(p.seedAngle) * 0.6;
        pushPoint(p.shoot, s.tipX, s.tipY, t1, s.th, 0);
      }
      if (s.len >= BIO.shootMaxMm) continue;
      const sds = BIO.shootRateMmH * dt;
      const sdx = Math.cos(s.th);
      const sdy = Math.sin(s.th);
      let sth = BIO.shootBendRadH * (sdx * -gy - sdy * -gx) * dt; // away from gravity
      sth += BIO.shootLightRadH * (sdx * ly - sdy * lx) * dt; // toward light
      sth += BIO.shootNoise * Math.sqrt(dt) * gaussian(rng);
      s.th += sth;
      let snx = s.tipX + Math.cos(s.th) * sds;
      let sny = s.tipY + Math.sin(s.th) * sds;
      const srn = Math.hypot(snx, sny);
      if (srn > lim) {
        snx *= lim / srn;
        sny *= lim / srn;
      }
      s.tipX = snx;
      s.tipY = sny;
      s.len += sds;
      pushPoint(p.shoot, snx, sny, t1, s.th, s.len);
    }

    if (setup.kind === 'turn90' && turnAtH === null) {
      let germ = 0;
      let sum = 0;
      for (const r of roots) {
        if (r.started) {
          germ++;
          sum += r.len;
        }
      }
      if (germ >= Math.ceil(n / 2) && sum / germ >= setup.triggerMm) {
        turnAtH = t1;
        angle = Math.PI / 2;
      }
    }
    if (Math.abs(t1 - Math.round(t1)) < dt / 2) sample(Math.round(t1));
  }

  return { config, plants, turnAtH, samples };
}

/* ---------------- the four dishes from the procedure ---------------- */

export type ExtraMode = 'upside-down' | 'backup' | 'too-fast' | 'too-slow';

export const EXTRA_MODES: Record<ExtraMode, { label: string; short: string; setup: DishSetup }> = {
  'upside-down': { label: 'Upside-down (arrow points up)', short: 'Upside-down', setup: { kind: 'still', tiltDeg: 180 } },
  backup: { label: 'Backup copy of dish #1', short: 'Backup', setup: { kind: 'still', tiltDeg: 0 } },
  'too-fast': { label: 'Clinostat spinning too fast (120 RPM)', short: 'Too fast', setup: { kind: 'clinostat', rpm: 120 } },
  'too-slow': { label: 'Clinostat way too slow (1 turn every 6 h)', short: 'Too slow', setup: { kind: 'clinostat', rpm: 1 / 360 } },
};

export function makeDishes(clinoRpm: number, extra: ExtraMode): DishConfig[] {
  return [
    { id: 1, name: 'Constant gravity', short: 'Constant gravity', setup: { kind: 'still', tiltDeg: 0 } },
    { id: 2, name: 'Rotated 90 degrees', short: 'Rotated 90°', setup: { kind: 'turn90', triggerMm: 10 } },
    { id: 3, name: 'Clinostat', short: 'Clinostat', setup: { kind: 'clinostat', rpm: clinoRpm } },
    { id: 4, name: `Extra: ${EXTRA_MODES[extra].label}`, short: `Extra · ${EXTRA_MODES[extra].short}`, setup: EXTRA_MODES[extra].setup },
  ];
}

export function simulateAll(dishes: DishConfig[], params: ModelParams = DEFAULT_PARAMS): DishRun[] {
  return dishes.map((d) => simulateDish(d, params));
}
