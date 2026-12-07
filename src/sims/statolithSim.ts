/**
 * Inside a root-cap cell: statoliths (heavy starch grains) sink toward "down".
 * Drawn in the cell's own frame, so on the clinostat you see gravity's direction
 * spin around the cell faster than the grains can follow.
 */
import { $, fmt } from '../lib/dom';
import { arrow, beginFrame, setupCanvas } from '../lib/canvas';
import { visibleLoop } from '../lib/motion';
import { clamp, gaussian, mulberry32 } from '../lib/random';
import {
  DISH_RADIUS_M,
  SWEET_SPOT_RPM,
  VERDICT_TEXT,
  centrifugalG,
  residualGravitySignal,
  rpmToRadPerSec,
  secondsPerTurn,
  speedVerdict,
} from '../physics/clinostat';
import { BIO } from '../physics/plantModel';
import { LineChart } from '../lib/lineChart';

type Mode = 'still' | 'turned' | 'clinostat';

/** Statoliths need ~60 s to cross the cell; we speed time up ×20 so you can watch. */
const TIME_WARP = 20;
const N = 22;

/** Slider position (0–1000) ↔ RPM on a log scale, with 0 = stopped. */
export const sliderToRpm = (p: number): number => (p <= 0 ? 0 : 10 ** (-2.6 + (p / 1000) * (Math.log10(120) + 2.6)));
export const rpmToSlider = (rpm: number): number =>
  rpm <= 0 ? 0 : Math.round(((Math.log10(rpm) + 2.6) / (Math.log10(120) + 2.6)) * 1000);

export const formatRpm = (rpm: number): string => {
  if (rpm <= 0) return '0 RPM';
  if (rpm < 0.1) return `1 turn / ${fmt(1 / rpm / 60, 1)} h`;
  if (rpm < 1) return `${rpm.toFixed(2)} RPM`;
  if (rpm < 10) return `${rpm.toFixed(1)} RPM`;
  return `${Math.round(rpm)} RPM`;
};

export function statolithMarkup(): string {
  return `
  <div class="sim sim-statolith reveal" id="statolith-sim">
    <div class="sim-stage">
      <canvas class="sim-canvas" aria-label="Animation of statoliths inside a root-tip cell"></canvas>
      <div class="sim-badge">Slow-motion: statoliths shown ×${TIME_WARP} faster</div>
    </div>
    <div class="sim-panel">
      <h3 class="sim-title">Inside a root tip</h3>
      <p class="sim-lede">Each root-cap cell holds heavy starch grains called <strong>statoliths</strong>. They sink like sand in a snow globe, and the side they land on tells the root which way is “down”.</p>
      <div class="segmented" role="radiogroup" aria-label="Situation">
        <button role="radio" aria-checked="true" data-mode="still">Normal gravity</button>
        <button role="radio" aria-checked="false" data-mode="turned">Turned 90°</button>
        <button role="radio" aria-checked="false" data-mode="clinostat">Clinostat</button>
      </div>
      <label class="field" data-rpm-field>
        <span class="field-label">Clinostat speed <output data-out="rpm">12 RPM</output></span>
        <input type="range" min="0" max="1000" step="1" data-in="rpm" aria-label="Clinostat speed" />
        <span class="field-hint">Log scale · target zone ${SWEET_SPOT_RPM[0]}–${SWEET_SPOT_RPM[1]} RPM</span>
      </label>
      <div class="signal">
        <div class="signal-head"><span>Root’s sense of “down”</span><strong data-out="signal">100%</strong></div>
        <div class="meter"><i data-out="signalBar" style="width:100%"></i></div>
        <p class="signal-note" data-out="signalNote">Statoliths settle on one side: the root knows exactly which way is down.</p>
      </div>
    </div>
  </div>

  <div class="sweet reveal" id="sweet-spot">
    <div class="sweet-copy">
      <h3>Why 10–15 RPM?</h3>
      <p>The clinostat has to turn <strong>fast enough</strong> that “down” changes before the statoliths can settle, but <strong>slow enough</strong> that the spinning doesn’t create its own push. Spin too fast and centrifugal force acts like a fake gravity, pulling everything toward the edge of the dish.</p>
      <dl class="readouts readouts-row">
        <div><dt>One turn takes</dt><dd data-out="turn">5.0 s</dd></div>
        <div><dt>Fake gravity at dish edge</dt><dd data-out="centri">0.72%</dd></div>
        <div><dt>Verdict</dt><dd><span class="verdict" data-out="verdict" data-tone="good">In the target zone</span></dd></div>
      </dl>
      <p class="verdict-detail" data-out="verdictDetail"></p>
    </div>
    <div class="sweet-chart" data-chart="centri"></div>
  </div>`;
}

interface Grain {
  x: number;
  y: number;
  r: number;
}

export function initStatolithSim(): void {
  const root = $('#statolith-sim');
  const sweet = $('#sweet-spot');
  const canvas = $<HTMLCanvasElement>('canvas', root);
  const view = setupCanvas(canvas, () => loop.redraw());
  const rpmIn = $<HTMLInputElement>('[data-in="rpm"]', root);
  const rpmField = $('[data-rpm-field]', root);
  const rng = mulberry32(99);
  rpmIn.value = String(rpmToSlider(12));

  let mode: Mode = 'still';
  let rpm = 12;
  let cellAngle = 0; // lab angle of the cell (radians)
  let turnedTarget = 0;
  // low-pass "sense of down" in the cell frame
  let senseX = 0;
  let senseY = 1;

  // cell is 1.0 wide x 1.3 tall in its own units, centred on 0
  const CW = 0.5;
  const CH = 0.65;
  const grains: Grain[] = Array.from({ length: N }, () => ({
    x: (rng() - 0.5) * 0.8,
    y: (rng() - 0.5) * 1.0,
    r: 0.045 + rng() * 0.02,
  }));

  const chart = new LineChart($('[data-chart="centri"]', sweet), {
    title: 'Centrifugal fake gravity at the edge of the dish versus clinostat speed',
    xLabel: 'Clinostat speed (RPM)',
    yLabel: 'Fake gravity (% of Earth)',
    xMin: 0,
    xMax: 120,
    yMin: 0,
    yMax: 80,
    xTicks: [0, 20, 40, 60, 80, 100, 120],
    yTicks: [0, 20, 40, 60, 80],
    yFormat: (v) => `${v}%`,
    valueFormat: (v) => `${v.toFixed(2)}%`,
    height: 250,
    band: { from: SWEET_SPOT_RPM[0], to: SWEET_SPOT_RPM[1], label: 'TARGET' },
    markerLabel: (x, y) => `${x < 1 ? x.toFixed(2) : Math.round(x)} RPM → ${y < 1 ? y.toFixed(2) : y.toFixed(1)}%`,
  });
  chart.setSeries([
    {
      id: 'c',
      name: 'Fake gravity at the dish edge',
      color: '#338ced',
      points: Array.from({ length: 61 }, (_, i) => ({ x: i * 2, y: centrifugalG(i * 2, DISH_RADIUS_M) * 100 })),
    },
  ]);

  const setMode = (m: Mode): void => {
    mode = m;
    root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.mode === m)));
    rpmField.classList.toggle('is-dim', m !== 'clinostat');
    if (m === 'turned') turnedTarget = Math.PI / 2;
    if (m === 'still') turnedTarget = 0;
    if (m === 'clinostat') {
      // the grains get stirred as the dish starts turning
      for (const g of grains) g.y -= 0.15 + rng() * 0.2;
    }
    updateSweet();
  };

  const updateSweet = (): void => {
    const sweetRpm = rpm;
    $('[data-out="rpm"]', root).textContent = formatRpm(rpm);
    const turn = secondsPerTurn(sweetRpm);
    $('[data-out="turn"]', sweet).textContent = !Number.isFinite(turn)
      ? 'never'
      : turn > 3600
        ? `${fmt(turn / 3600, 1)} h`
        : turn > 90
          ? `${fmt(turn / 60, 1)} min`
          : `${turn.toFixed(1)} s`;
    const c = centrifugalG(sweetRpm) * 100;
    $('[data-out="centri"]', sweet).textContent = c < 0.01 ? '≈ 0%' : `${c < 1 ? c.toFixed(2) : c.toFixed(1)}%`;
    const v = VERDICT_TEXT[speedVerdict(sweetRpm)];
    const ve = $('[data-out="verdict"]', sweet);
    ve.textContent = v.label;
    ve.dataset.tone = v.tone;
    $('[data-out="verdictDetail"]', sweet).textContent = v.detail;
    chart.setMarker(Math.min(120, sweetRpm));
  };

  root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode as Mode)));
  rpmIn.addEventListener('input', () => {
    rpm = sliderToRpm(Number(rpmIn.value));
    if (mode !== 'clinostat') setMode('clinostat');
    updateSweet();
  });

  const step = (dt: number): void => {
    const simDt = dt * TIME_WARP; // real seconds of plant time
    if (mode === 'clinostat') cellAngle += rpmToRadPerSec(rpm) * simDt;
    else {
      // settle the visual angle toward the target (0 or 90°) smoothly
      const target = turnedTarget;
      const base = Math.round((cellAngle - target) / (2 * Math.PI)) * 2 * Math.PI + target;
      cellAngle += (base - cellAngle) * Math.min(1, dt * 4);
    }
    // gravity (lab down = +y) in the cell frame
    const gx = Math.sin(cellAngle);
    const gy = Math.cos(cellAngle);
    // statoliths: overdamped sinking (cross the cell in ~60 s) + jiggle
    const vs = (2 * CH) / BIO.sensingTimeS;
    const sub = 4;
    const h = simDt / sub;
    for (let s = 0; s < sub; s++) {
      for (const g of grains) {
        g.x += gx * vs * h + gaussian(rng) * 0.012 * Math.sqrt(h);
        g.y += gy * vs * h + gaussian(rng) * 0.012 * Math.sqrt(h);
      }
      // keep apart + inside walls
      for (let i = 0; i < N; i++) {
        const a = grains[i];
        for (let j = i + 1; j < N; j++) {
          const b = grains[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 1e-6;
          const min = a.r + b.r;
          if (d < min) {
            const push = (min - d) / 2;
            a.x -= (dx / d) * push;
            a.y -= (dy / d) * push;
            b.x += (dx / d) * push;
            b.y += (dy / d) * push;
          }
        }
        a.x = clamp(a.x, -CW + a.r + 0.03, CW - a.r - 0.03);
        a.y = clamp(a.y, -CH + a.r + 0.03, CH - a.r - 0.03);
      }
    }
    // the root's "sense of down" is gravity averaged over the settling time
    const k = Math.min(1, simDt / BIO.sensingTimeS);
    senseX += (gx - senseX) * k;
    senseY += (gy - senseY) * k;
    const strength = mode === 'clinostat' ? Math.min(Math.hypot(senseX, senseY), residualGravitySignal(rpm) * 1.02 + 0.03) : Math.hypot(senseX, senseY);
    const pct = clamp(strength, 0, 1) * 100;
    $('[data-out="signal"]', root).textContent = `${Math.round(pct)}%`;
    $<HTMLElement>('[data-out="signalBar"]', root).style.width = `${pct}%`;
    $('[data-out="signalNote"]', root).textContent =
      mode === 'still'
        ? 'Statoliths settle on the bottom: the root knows exactly which way is down.'
        : mode === 'turned'
          ? 'Down just changed! The grains slide to the new bottom, and the root bends to follow.'
          : pct > 60
            ? 'Turning so slowly the grains can still settle: the root can partly tell where down is.'
            : pct > 15
              ? 'Down keeps changing, and the root’s signal is getting weak and confused.'
              : 'Down keeps spinning around. The grains never settle, so the root can’t tell which way to grow.';
  };

  const draw = (): void => {
    const ctx = beginFrame(view);
    const { w, h } = view;
    const cx = w / 2;
    const cy = h / 2;
    const S = Math.min(w / 2.6, h / 3.0);

    // neighbouring cells of the root cap (decorative, fade with distance)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineWidth = 1.5;
    const pitchX = 2 * CW * S + 0.12 * S;
    const pitchY = 2 * CH * S + 0.12 * S;
    for (let row = -3; row <= 3; row++) {
      const offset = row % 2 === 0 ? 0 : pitchX / 2;
      for (let col = -4; col <= 4; col++) {
        if (row === 0 && col === 0) continue;
        const x = col * pitchX + offset;
        const y = row * pitchY;
        const d = Math.hypot(x / pitchX, y / pitchY);
        const a = Math.max(0, 0.2 - d * 0.07);
        if (a <= 0.01) continue;
        ctx.strokeStyle = `rgba(94,240,138,${a})`;
        ctx.fillStyle = `rgba(94,240,138,${a * 0.18})`;
        ctx.beginPath();
        ctx.roundRect(x - CW * S, y - CH * S, 2 * CW * S, 2 * CH * S, 0.16 * S);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();

    // cell, in its own frame (fixed on screen)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = 'rgba(94,240,138,0.75)';
    ctx.lineWidth = 2.5;
    ctx.fillStyle = 'rgba(94,240,138,0.07)';
    ctx.beginPath();
    ctx.roundRect(-CW * S, -CH * S, 2 * CW * S, 2 * CH * S, 0.16 * S);
    ctx.fill();
    ctx.stroke();
    // nucleus (top of the cell)
    ctx.fillStyle = 'rgba(160,140,255,0.28)';
    ctx.strokeStyle = 'rgba(160,140,255,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, -CH * S * 0.62, S * 0.2, S * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // statoliths
    for (const g of grains) {
      const gr = ctx.createRadialGradient(g.x * S - g.r * S * 0.3, g.y * S - g.r * S * 0.3, 0, g.x * S, g.y * S, g.r * S);
      gr.addColorStop(0, '#fff7d6');
      gr.addColorStop(1, '#d9b45a');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(g.x * S, g.y * S, g.r * S, 0, Math.PI * 2);
      ctx.fill();
    }
    // gravity arrow (as felt by the cell)
    const gx = Math.sin(cellAngle);
    const gy = Math.cos(cellAngle);
    const ringR = Math.min(w, h) * 0.44;
    ctx.strokeStyle = 'rgba(255,181,71,0.25)';
    ctx.setLineDash([2, 6]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#ffb547';
    ctx.fillStyle = '#ffb547';
    ctx.lineWidth = 3;
    arrow(ctx, gx * (ringR - 34), gy * (ringR - 34), gx * (ringR + 6), gy * (ringR + 6), 12);
    ctx.font = '700 12px "Barlow Condensed", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('GRAVITY', gx * (ringR - 50), gy * (ringR - 50) + 4);
    // sensed down
    const sense = Math.hypot(senseX, senseY);
    if (sense > 0.05) {
      ctx.strokeStyle = 'rgba(92,200,255,0.95)';
      ctx.fillStyle = 'rgba(92,200,255,0.95)';
      ctx.lineWidth = 3;
      const L = S * 0.55 * Math.min(1, sense);
      arrow(ctx, 0, 0, (senseX / sense) * L, (senseY / sense) * L, 10);
    }
    ctx.restore();

    // labels
    ctx.font = '600 12px "Barlow Condensed", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5cc8ff';
    ctx.fillRect(14, h - 20, 16, 3);
    ctx.fillStyle = '#c7d7ea';
    ctx.fillText('ROOT’S SENSE OF DOWN', 36, h - 15);
    ctx.fillStyle = '#e3c26b';
    ctx.beginPath();
    ctx.arc(22, h - 38, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c7d7ea';
    ctx.fillText('STATOLITHS', 36, h - 34);
  };

  const loop = visibleLoop(root, (dt) => {
    step(dt);
    draw();
  });
  setMode('still');
  updateSweet();
}
