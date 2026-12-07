import { describe, expect, it } from 'vitest';
import {
  circularOrbitPeriodMin,
  circularOrbitSpeed,
  escapeSpeed,
  gravityFractionAtAltitude,
  kmsToMph,
  orbitalEnergy,
  periodFromEnergyMin,
  verletStep,
  EARTH_RADIUS_KM,
} from '../src/physics/gravity';
import {
  averagedDishVector,
  centrifugalG,
  microsToRpm,
  parseSerialLine,
  potToMicros,
  residualGravitySignal,
  speedVerdict,
} from '../src/physics/clinostat';

describe('gravity', () => {
  it('is 100% at the surface and about 88–90% at ISS altitude', () => {
    expect(gravityFractionAtAltitude(0)).toBe(1);
    expect(gravityFractionAtAltitude(400)).toBeGreaterThan(0.88);
    expect(gravityFractionAtAltitude(400)).toBeLessThan(0.89);
    expect(gravityFractionAtAltitude(330)).toBeCloseTo(0.904, 2);
  });

  it('gives the ISS orbital speed of roughly 17,000–17,500 mph and a ~92 minute lap', () => {
    const mph = kmsToMph(circularOrbitSpeed(400));
    expect(mph).toBeGreaterThan(17_000);
    expect(mph).toBeLessThan(17_500);
    expect(circularOrbitPeriodMin(400)).toBeCloseTo(92.4, 0);
    expect(kmsToMph(escapeSpeed(400))).toBeGreaterThan(24_000);
  });

  it('keeps a circular orbit circular with velocity Verlet', () => {
    const r = EARTH_RADIUS_KM + 400;
    const p = { x: 0, y: r };
    const v = { x: circularOrbitSpeed(400), y: 0 };
    const e0 = orbitalEnergy(p, v);
    for (let i = 0; i < 5545; i++) verletStep(p, v, 1); // about one lap
    expect(Math.hypot(p.x, p.y)).toBeCloseTo(r, 0);
    expect(orbitalEnergy(p, v)).toBeCloseTo(e0, 4);
    expect(periodFromEnergyMin(e0)).toBeCloseTo(circularOrbitPeriodMin(400), 3);
  });
});

describe('clinostat physics', () => {
  it('averages gravity to zero over whole turns', () => {
    const [x, y] = averagedDishVector(0, 1, 0, 2 * Math.PI * 10);
    expect(Math.hypot(x, y)).toBeLessThan(1e-9);
  });

  it('leaves a still dish feeling full gravity', () => {
    expect(averagedDishVector(0, 1, 0, 0)).toEqual([0, 1]);
    const [x, y] = averagedDishVector(0, 1, Math.PI / 2, Math.PI / 2);
    expect(x).toBeCloseTo(1);
    expect(y).toBeCloseTo(0);
  });

  it('makes almost no fake gravity at 10–15 RPM but a lot at 120 RPM', () => {
    expect(centrifugalG(12)).toBeLessThan(0.01);
    expect(centrifugalG(15)).toBeCloseTo(0.0113, 3);
    expect(centrifugalG(120)).toBeGreaterThan(0.7);
  });

  it('washes out the gravity signal when turning fast compared with statolith settling', () => {
    expect(residualGravitySignal(0)).toBe(1);
    expect(residualGravitySignal(12)).toBeLessThan(0.02);
  });

  it('maps the potentiometer like the Arduino sketch', () => {
    expect(potToMicros(0)).toBe(1500);
    expect(potToMicros(1023)).toBe(1600);
    expect(potToMicros(512)).toBe(1550);
    expect(microsToRpm(1550)).toBe(15);
    expect(microsToRpm(1400)).toBe(0);
  });

  it('labels speeds', () => {
    expect(speedVerdict(0)).toBe('stopped');
    expect(speedVerdict(12)).toBe('sweet-spot');
    expect(speedVerdict(100)).toBe('too-fast');
  });

  it('parses serial lines from the sketch', () => {
    expect(parseSerialLine('pot=512 us=1550 rpm=15.0')).toEqual({ pot: 512, us: 1550, rpm: 15 });
    expect(parseSerialLine('RPM: 12.5')).toEqual({ rpm: 12.5 });
    expect(parseSerialLine('hello')).toBeNull();
  });
});
