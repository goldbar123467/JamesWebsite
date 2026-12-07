/** Static SVG drawing of a simulated dish (used for prediction thumbnails). */
import { DISH_R_MM, dishLabAngle, pointsAt, type DishRun, type Organ } from '../physics/plantModel';

const path = (o: Organ, n: number, k: number): string => {
  let d = '';
  for (let i = 0; i < n; i += 3) d += `${i ? 'L' : 'M'}${(o.x[i] * k).toFixed(1)} ${(o.y[i] * k).toFixed(1)}`;
  if (n > 1) d += `L${(o.x[n - 1] * k).toFixed(1)} ${(o.y[n - 1] * k).toFixed(1)}`;
  return d;
};

export function dishSvg(run: DishRun, tH: number, label: string, opts: { spinDeg?: number } = {}): string {
  const R = 80;
  const k = R / DISH_R_MM;
  const angle = (dishLabAngle(run, tH) * 180) / Math.PI + (opts.spinDeg ?? 0);
  let roots = '';
  let shoots = '';
  let seeds = '';
  for (const p of run.plants) {
    const nr = pointsAt(p.root, tH);
    const ns = pointsAt(p.shoot, tH);
    if (nr > 1) roots += `<path d="${path(p.root, nr, k)}"/>`;
    if (ns > 1) shoots += `<path d="${path(p.shoot, ns, k)}"/>`;
    const sx = (p.sx * k).toFixed(1);
    const sy = (p.sy * k).toFixed(1);
    seeds += `<ellipse cx="${sx}" cy="${sy}" rx="2.6" ry="1.6" transform="rotate(${((p.seedAngle * 180) / Math.PI).toFixed(0)} ${sx} ${sy})"/>`;
  }
  const turned = run.config.setup.kind === 'turn90' && run.turnAtH !== null && tH >= run.turnAtH;
  return `
  <svg class="dish-thumb" viewBox="-100 -100 200 200" role="img" aria-label="${label}">
    <g transform="rotate(${angle.toFixed(1)})">
      <circle r="${R + 6}" class="dt-rim"/>
      <circle r="${R}" class="dt-agar"/>
      <path class="dt-arrow" d="M-3 ${R * 0.55} h6 v14 h7 l-10 13 l-10 -13 h7z"/>
      ${turned ? `<path class="dt-arrow dt-arrow-new" transform="rotate(-90)" d="M-3 ${R * 0.55} h6 v14 h7 l-10 13 l-10 -13 h7z"/>` : ''}
      <g class="dt-roots">${roots}</g>
      <g class="dt-shoots">${shoots}</g>
      <g class="dt-seeds">${seeds}</g>
    </g>
    ${run.config.setup.kind === 'clinostat' ? `<path class="dt-spin" d="M-62 -74 A96 96 0 0 1 20 -95"/><path class="dt-spin-head" d="M20 -95 l-9 -5 l2 10z"/>` : ''}
  </svg>`;
}
