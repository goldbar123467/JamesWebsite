import { describe, expect, it } from 'vitest';
import { DEFAULT_PARAMS, DISH_R_MM, makeDishes, simulateAll, simulateDish, statsAt } from '../src/physics/plantModel';

const seeds = [1, 2, 3, 4, 5, 6];

function finalAgreement(extra: Parameters<typeof makeDishes>[1], dishIndex: number, rpm = 12): number {
  let sum = 0;
  for (const seed of seeds) {
    const runs = simulateAll(makeDishes(rpm, extra), { ...DEFAULT_PARAMS, seed });
    sum += statsAt(runs[dishIndex], DEFAULT_PARAMS.hours).agreement;
  }
  return sum / seeds.length;
}

describe('plant model', () => {
  it('is deterministic for a given seed', () => {
    const a = simulateAll(makeDishes(12, 'upside-down'));
    const b = simulateAll(makeDishes(12, 'upside-down'));
    expect(a[2].plants[3].root.x).toEqual(b[2].plants[3].root.x);
  });

  it('grows roots a few centimetres by the end, all germinated', () => {
    const run = simulateAll(makeDishes(12, 'backup'))[0];
    const s = statsAt(run, DEFAULT_PARAMS.hours);
    expect(s.germinated).toBe(9);
    expect(s.meanRootMm).toBeGreaterThan(20);
    expect(s.meanRootMm).toBeLessThan(45);
  });

  it('constant-gravity roots point down and agree; clinostat roots scatter', () => {
    const still = finalAgreement('backup', 0);
    const clino = finalAgreement('backup', 2);
    expect(still).toBeGreaterThan(0.9);
    expect(clino).toBeLessThan(0.65);
    const run = simulateAll(makeDishes(12, 'backup'))[0];
    const mean = statsAt(run, DEFAULT_PARAMS.hours).headings.reduce((a, h) => a + Math.sin(h), 0) / 9;
    expect(mean).toBeGreaterThan(0.85); // sin(heading) ≈ 1 means pointing at the arrow
  });

  it('turns dish #2 once roots average about 1 cm, and roots bend to the new down', () => {
    const runs = simulateAll(makeDishes(12, 'backup'));
    const d2 = runs[1];
    expect(d2.turnAtH).not.toBeNull();
    expect(statsAt(d2, d2.turnAtH!).meanRootMm).toBeGreaterThanOrEqual(10);
    // After turning, lab-down is +x in the dish frame.
    const s = statsAt(d2, DEFAULT_PARAMS.hours);
    const meanX = s.headings.reduce((a, h) => a + Math.cos(h), 0) / s.headings.length;
    expect(meanX).toBeGreaterThan(0.6);
  });

  it('spinning too fast flings roots outward (centrifugal force)', () => {
    let outward = 0;
    let count = 0;
    for (const seed of seeds) {
      const run = simulateDish(makeDishes(12, 'too-fast')[3], { ...DEFAULT_PARAMS, seed });
      for (const p of run.plants) {
        const i = p.root.x.length - 1;
        const x = p.root.x[i];
        const y = p.root.y[i];
        const th = p.root.th[i];
        const r = Math.hypot(x, y);
        if (r > DISH_R_MM - 3) {
          outward += 1;
        } else {
          outward += (Math.cos(th) * x + Math.sin(th) * y) / r;
        }
        count++;
      }
    }
    expect(outward / count).toBeGreaterThan(0.6);
  });

  it('keeps every root inside the dish', () => {
    for (const run of simulateAll(makeDishes(12, 'upside-down'))) {
      for (const p of run.plants) {
        for (let i = 0; i < p.root.x.length; i++) {
          expect(Math.hypot(p.root.x[i], p.root.y[i])).toBeLessThanOrEqual(DISH_R_MM);
        }
      }
    }
  });
});
