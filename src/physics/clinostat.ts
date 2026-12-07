import { G0 } from './gravity';

/** Inner radius of a standard 90 mm petri dish, metres. */
export const DISH_RADIUS_M = 0.045;

/** The range the procedure asks for. */
export const SWEET_SPOT_RPM: readonly [number, number] = [10, 15];

export const rpmToRadPerSec = (rpm: number): number => (rpm * 2 * Math.PI) / 60;
export const secondsPerTurn = (rpm: number): number => (rpm > 0 ? 60 / rpm : Infinity);

/**
 * Centrifugal ("fake gravity") acceleration from spinning, in units of Earth gravity,
 * at a distance radiusM from the axle: a = ω²·r.
 */
export function centrifugalG(rpm: number, radiusM: number = DISH_RADIUS_M): number {
  const w = rpmToRadPerSec(rpm);
  return (w * w * radiusM) / G0;
}

/**
 * Average of a fixed (lab-frame) vector as seen from a dish that turns from angle a0 to a1
 * (radians, positive = clockwise on screen). Returns the mean dish-frame vector.
 * When the dish makes whole turns, the result is ~0: that is the clinostat's whole trick.
 */
export function averagedDishVector(vx: number, vy: number, a0: number, a1: number): [number, number] {
  const span = a1 - a0;
  let c: number;
  let s: number;
  if (Math.abs(span) < 1e-6) {
    c = Math.cos(a0);
    s = Math.sin(a0);
  } else {
    c = (Math.sin(a1) - Math.sin(a0)) / span; // mean cos
    s = -(Math.cos(a1) - Math.cos(a0)) / span; // mean sin
  }
  // dish-frame vector = R(-a)·v, averaged
  return [vx * c + vy * s, -vx * s + vy * c];
}

/**
 * How much of a "which way is down" signal survives when gravity rotates around the plant.
 * Statoliths take time to sink (sensingTimeS); if the direction changes much faster than that
 * they never settle, so the signal is low-pass filtered: 1/sqrt(1 + (ωτ)²).
 */
export function residualGravitySignal(rpm: number, sensingTimeS = 60): number {
  const wt = rpmToRadPerSec(rpm) * sensingTimeS;
  return 1 / Math.sqrt(1 + wt * wt);
}

/* ------------------------------------------------------------------ */
/* Potentiometer → servo mapping. Mirrors arduino/clinostat.ino exactly. */
/* ------------------------------------------------------------------ */
export const SERVO = {
  STOP_US: 1500,
  MAX_US: 1600,
  /** Estimated speed at MAX_US. Calibrate with the tap timer and change in both places. */
  RPM_AT_MAX: 30,
} as const;

/** Arduino's integer map(): pot 0–1023 → pulse width in microseconds. */
export function potToMicros(pot: number): number {
  const p = Math.max(0, Math.min(1023, Math.round(pot)));
  return SERVO.STOP_US + Math.trunc((p * (SERVO.MAX_US - SERVO.STOP_US)) / 1023);
}

export function microsToRpm(us: number): number {
  return Math.max(0, ((us - SERVO.STOP_US) * SERVO.RPM_AT_MAX) / (SERVO.MAX_US - SERVO.STOP_US));
}

export type SpeedVerdict = 'stopped' | 'too-slow' | 'below-target' | 'sweet-spot' | 'above-target' | 'too-fast';

export function speedVerdict(rpm: number): SpeedVerdict {
  if (rpm < 0.05) return 'stopped';
  if (rpm < 1) return 'too-slow';
  if (rpm < SWEET_SPOT_RPM[0]) return 'below-target';
  if (rpm <= SWEET_SPOT_RPM[1]) return 'sweet-spot';
  if (rpm <= 30) return 'above-target';
  return 'too-fast';
}

export const VERDICT_TEXT: Record<SpeedVerdict, { label: string; tone: 'good' | 'warn' | 'bad' | 'off'; detail: string }> = {
  stopped: { label: 'Stopped', tone: 'off', detail: 'Not turning, so this is just another normal-gravity dish.' },
  'too-slow': {
    label: 'Too slow',
    tone: 'bad',
    detail: 'Each turn takes over a minute, so the statoliths get time to settle and the plant may partly sense “down”.',
  },
  'below-target': {
    label: 'Below target',
    tone: 'warn',
    detail: 'Turning, but slower than the 10–15 RPM the procedure calls for.',
  },
  'sweet-spot': {
    label: 'In the target zone',
    tone: 'good',
    detail: 'A full turn every 4–6 s: too fast for the plant to find “down”, too slow to make real fake-gravity.',
  },
  'above-target': {
    label: 'Above target',
    tone: 'warn',
    detail: 'Still works, but spinning now adds a little centrifugal force at the edge of the dish.',
  },
  'too-fast': {
    label: 'Too fast',
    tone: 'bad',
    detail: 'Spinning creates centrifugal force, a fake gravity that pushes outward from the middle of the dish.',
  },
};

/** Parse a line printed by the clinostat sketch, e.g. "pot=512 us=1550 rpm=15.0". */
export function parseSerialLine(line: string): { pot?: number; us?: number; rpm?: number } | null {
  const out: { pot?: number; us?: number; rpm?: number } = {};
  let found = false;
  for (const m of line.matchAll(/(pot|us|rpm)\s*[=:]\s*(-?\d+(?:\.\d+)?)/gi)) {
    const key = m[1].toLowerCase() as 'pot' | 'us' | 'rpm';
    out[key] = Number(m[2]);
    found = true;
  }
  return found ? out : null;
}
