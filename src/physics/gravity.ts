/**
 * Orbital / gravity helpers. Units: kilometres and seconds unless noted.
 */
export const EARTH_RADIUS_KM = 6371;
/** Earth's standard gravitational parameter GM, km^3/s^2 */
export const MU_EARTH = 398_600.4418;
/** Standard gravity at the surface, m/s^2 */
export const G0 = 9.80665;
/** Typical ISS altitude, km (it ranges roughly 370–420 km). */
export const ISS_ALTITUDE_KM = 400;

export const KMH_PER_MPH = 1.609344;
export const kmsToMph = (kms: number): number => (kms * 3600) / KMH_PER_MPH;
export const mphToKms = (mph: number): number => (mph * KMH_PER_MPH) / 3600;
export const kmsToKmh = (kms: number): number => kms * 3600;

/** Strength of gravity at an altitude, as a fraction of surface gravity (inverse-square law). */
export function gravityFractionAtAltitude(altitudeKm: number): number {
  const r = EARTH_RADIUS_KM + altitudeKm;
  return (EARTH_RADIUS_KM / r) ** 2;
}

/** Speed needed for a circular orbit at an altitude, km/s. */
export function circularOrbitSpeed(altitudeKm: number): number {
  return Math.sqrt(MU_EARTH / (EARTH_RADIUS_KM + altitudeKm));
}

/** Speed needed to escape Earth's gravity from an altitude, km/s. */
export function escapeSpeed(altitudeKm: number): number {
  return Math.sqrt((2 * MU_EARTH) / (EARTH_RADIUS_KM + altitudeKm));
}

/** Period of a circular orbit, minutes. */
export function circularOrbitPeriodMin(altitudeKm: number): number {
  const r = EARTH_RADIUS_KM + altitudeKm;
  return (2 * Math.PI * Math.sqrt(r ** 3 / MU_EARTH)) / 60;
}

export interface Vec2 {
  x: number;
  y: number;
}

/** Gravitational acceleration (km/s^2) at a position relative to Earth's centre. */
export function gravityAccel(p: Vec2): Vec2 {
  const r2 = p.x * p.x + p.y * p.y;
  const r = Math.sqrt(r2);
  const a = -MU_EARTH / (r2 * r);
  return { x: a * p.x, y: a * p.y };
}

/** Specific orbital energy (km^2/s^2). Negative = bound orbit, >= 0 = escape. */
export function orbitalEnergy(p: Vec2, v: Vec2): number {
  const r = Math.hypot(p.x, p.y);
  return 0.5 * (v.x * v.x + v.y * v.y) - MU_EARTH / r;
}

/** Period (minutes) of the orbit with this energy, or null if unbound. */
export function periodFromEnergyMin(energy: number): number | null {
  if (energy >= 0) return null;
  const a = -MU_EARTH / (2 * energy);
  return (2 * Math.PI * Math.sqrt(a ** 3 / MU_EARTH)) / 60;
}

/** One velocity-Verlet step (positions km, velocity km/s, dt seconds). Mutates p and v. */
export function verletStep(p: Vec2, v: Vec2, dt: number): void {
  const a0 = gravityAccel(p);
  p.x += v.x * dt + 0.5 * a0.x * dt * dt;
  p.y += v.y * dt + 0.5 * a0.y * dt * dt;
  const a1 = gravityAccel(p);
  v.x += 0.5 * (a0.x + a1.x) * dt;
  v.y += 0.5 * (a0.y + a1.y) * dt;
}
