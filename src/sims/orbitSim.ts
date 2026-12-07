/**
 * "Newton's cannon": launch sideways from a tower and see why orbiting = falling and missing.
 * Real units (km, s), real Earth radius and gravity, time sped up.
 */
import { $, fmt } from '../lib/dom';
import { beginFrame, setupCanvas, arrow } from '../lib/canvas';
import { reducedMotion, visibleLoop } from '../lib/motion';
import {
  EARTH_RADIUS_KM,
  circularOrbitPeriodMin,
  gravityFractionAtAltitude,
  kmsToMph,
  mphToKms,
  orbitalEnergy,
  periodFromEnergyMin,
  verletStep,
  type Vec2,
} from '../physics/gravity';
import { LineChart } from '../lib/lineChart';

type Status = 'ready' | 'flying' | 'crashed' | 'orbit' | 'escaped';

interface Flight {
  p: Vec2;
  v: Vec2;
  t: number;
  swept: number;
  lastAngle: number;
  trail: Vec2[];
  status: Status;
  speedMph: number;
}

const WARP = 360; // 1 real second = 6 simulated minutes

export function orbitSimMarkup(): string {
  return `
  <div class="sim sim-orbit reveal" id="orbit-sim">
    <div class="sim-stage">
      <canvas class="sim-canvas" aria-label="Animation of a spacecraft launched sideways around Earth"></canvas>
      <div class="sim-badge">Time sped up ×${WARP}</div>
      <div class="orbit-status" data-status="ready" aria-live="polite"><span class="dot"></span><span class="txt">Pick a speed and launch</span></div>
    </div>
    <div class="sim-panel">
      <h3 class="sim-title">Newton’s cannon</h3>
      <p class="sim-lede">Fire a capsule sideways from the top of a tower. Too slow and it falls back. Fast enough and it falls <em>around</em> Earth forever: that’s an orbit, and that’s microgravity.</p>
      <label class="field">
        <span class="field-label">Sideways speed <output data-out="speed">17,500 mph</output></span>
        <input type="range" min="0" max="26000" step="100" value="17500" data-in="speed" aria-label="Launch speed in miles per hour" />
        <span class="field-hint" data-out="speedKmh">28,164 km/h</span>
      </label>
      <label class="field">
        <span class="field-label">Tower height <output data-out="alt">400 km</output></span>
        <input type="range" min="100" max="2000" step="10" value="400" data-in="alt" aria-label="Launch altitude in kilometres" />
      </label>
      <div class="chip-row" role="group" aria-label="Speed presets">
        <button class="chip" data-preset="0">Just drop it</button>
        <button class="chip" data-preset="12000">Too slow</button>
        <button class="chip" data-preset="17500">ISS speed</button>
        <button class="chip" data-preset="25500">Escape!</button>
      </div>
      <button class="btn btn-primary btn-block" data-launch>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5c2.8 2.2 4.3 5.6 4.3 9.3l-1.8 4.2h-5l-1.8-4.2c0-3.7 1.5-7.1 4.3-9.3z"/><circle cx="12" cy="9.5" r="1.7"/><path d="M8.6 13.6 6 16.5l.6 3 3-2M15.4 13.6l2.6 2.9-.6 3-3-2M10.8 19.5 12 22l1.2-2.5"/></svg>
        Launch
      </button>
      <dl class="readouts">
        <div><dt>Gravity at this height</dt><dd data-out="gpct">88.5%</dd></div>
        <div><dt>Orbit speed needed</dt><dd data-out="vcirc">17,163 mph</dd></div>
        <div><dt>Time for one lap</dt><dd data-out="period">92 min</dd></div>
        <div><dt>Weight felt inside</dt><dd data-out="weight">0 · free fall</dd></div>
      </dl>
      <div class="mini-chart" data-chart="gravity"></div>
    </div>
  </div>`;
}

export function initOrbitSim(): void {
  const root = $('#orbit-sim');
  const canvas = $<HTMLCanvasElement>('canvas', root);
  const view = setupCanvas(canvas, () => loop.redraw());
  const speedIn = $<HTMLInputElement>('[data-in="speed"]', root);
  const altIn = $<HTMLInputElement>('[data-in="alt"]', root);
  const out = (k: string): HTMLElement => $(`[data-out="${k}"]`, root);
  const statusEl = $('.orbit-status', root);
  const stars = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: Math.random() * 1.2 + 0.2 }));

  const chart = new LineChart($('[data-chart="gravity"]', root), {
    title: 'Strength of gravity versus height above Earth',
    xLabel: 'Height (km)',
    yLabel: 'Gravity (% of ground)',
    xMin: 0,
    xMax: 2000,
    yMin: 0,
    yMax: 100,
    xTicks: [0, 500, 1000, 1500, 2000],
    yTicks: [0, 50, 100],
    xFormat: (v) => fmt(v),
    yFormat: (v) => `${fmt(v)}%`,
    valueFormat: (v) => `${v.toFixed(1)}%`,
    height: 160,
    markerLabel: (x, y) => `${fmt(x)} km → ${y.toFixed(1)}%`,
  });
  const gPts = Array.from({ length: 41 }, (_, i) => ({ x: i * 50, y: gravityFractionAtAltitude(i * 50) * 100 }));
  chart.setSeries([{ id: 'g', name: 'Gravity strength', color: '#338ced', points: gPts }]);

  let flight: Flight | null = null;
  const ghosts: { trail: Vec2[]; status: Status }[] = [];

  const altitude = (): number => Number(altIn.value);
  const speed = (): number => Number(speedIn.value);

  const updateReadouts = (): void => {
    const h = altitude();
    const v = speed();
    out('speed').textContent = `${fmt(v)} mph`;
    out('speedKmh').textContent = `${fmt(v * 1.609344)} km/h`;
    out('alt').textContent = `${fmt(h)} km`;
    out('gpct').textContent = `${(gravityFractionAtAltitude(h) * 100).toFixed(1)}%`;
    out('vcirc').textContent = `${fmt(kmsToMph(Math.sqrt(398600.4418 / (EARTH_RADIUS_KM + h))), 0)} mph`;
    out('period').textContent = `${fmt(circularOrbitPeriodMin(h))} min`;
    chart.setMarker(h);
  };

  const setStatus = (s: Status, text: string): void => {
    statusEl.dataset.status = s;
    $('.txt', statusEl).textContent = text;
  };

  const launch = (): void => {
    if (flight && flight.trail.length > 2) {
      ghosts.unshift({ trail: flight.trail, status: flight.status });
      ghosts.length = Math.min(ghosts.length, 3);
    }
    const h = altitude();
    const v = mphToKms(speed());
    flight = {
      p: { x: 0, y: EARTH_RADIUS_KM + h },
      v: { x: v, y: 0 },
      t: 0,
      swept: 0,
      lastAngle: Math.PI / 2,
      trail: [{ x: 0, y: EARTH_RADIUS_KM + h }],
      status: 'flying',
      speedMph: speed(),
    };
    const e = orbitalEnergy(flight.p, flight.v);
    setStatus('flying', e >= 0 ? 'Going fast enough to escape…' : 'Falling…');
    out('weight').textContent = '0 · free fall';
    if (reducedMotion()) {
      for (let i = 0; i < 4000 && flight.status === 'flying'; i++) advance(flight, 20);
      if (flight.status === 'flying') finishOrbit(flight);
    }
    loop.redraw();
  };

  const finishOrbit = (f: Flight): void => {
    f.status = 'orbit';
    const per = periodFromEnergyMin(orbitalEnergy(f.p, f.v));
    setStatus('orbit', `In orbit! It keeps falling and missing Earth. One lap ≈ ${per ? fmt(per) : '?'} min`);
  };

  const advance = (f: Flight, simSeconds: number): void => {
    const sub = Math.max(1, Math.ceil(simSeconds / 4));
    const dt = simSeconds / sub;
    for (let i = 0; i < sub; i++) {
      verletStep(f.p, f.v, dt);
      f.t += dt;
      const r = Math.hypot(f.p.x, f.p.y);
      const ang = Math.atan2(f.p.y, f.p.x);
      let d = ang - f.lastAngle;
      if (d > Math.PI) d -= 2 * Math.PI;
      if (d < -Math.PI) d += 2 * Math.PI;
      f.swept += Math.abs(d);
      f.lastAngle = ang;
      if (r <= EARTH_RADIUS_KM) {
        const s = EARTH_RADIUS_KM / r;
        f.p.x *= s;
        f.p.y *= s;
        f.trail.push({ ...f.p });
        f.status = 'crashed';
        const ground = f.swept * EARTH_RADIUS_KM;
        setStatus(
          'crashed',
          f.speedMph === 0
            ? `Fell straight down in ${fmt(f.t / 60, 1)} min. No sideways speed, no orbit.`
            : `Hit the ground after ${fmt(f.t / 60, 1)} min, ${fmt(ground * 0.621371)} miles away. Needs more speed!`,
        );
        out('weight').textContent = 'crashed';
        return;
      }
      if (r > EARTH_RADIUS_KM * 7) {
        f.status = 'escaped';
        setStatus('escaped', 'Escaped! Fast enough to break free of Earth’s gravity.');
        return;
      }
      if (f.status === 'flying' && f.swept >= 2 * Math.PI) finishOrbit(f);
    }
    const last = f.trail[f.trail.length - 1];
    if (Math.hypot(f.p.x - last.x, f.p.y - last.y) > 25) {
      f.trail.push({ ...f.p });
      if (f.trail.length > 2500) f.trail.shift();
    }
  };

  const draw = (): void => {
    const ctx = beginFrame(view);
    const { w, h } = view;
    const cx = w / 2;
    const cy = h * 0.56;
    const R = Math.min(w, h) * 0.27;
    const k = R / EARTH_RADIUS_KM;
    const toPx = (p: Vec2): [number, number] => [cx + p.x * k, cy - p.y * k];

    for (const s of stars) {
      ctx.fillStyle = `rgba(200,225,255,${0.25 + s.r * 0.25})`;
      ctx.fillRect(s.x * w, s.y * h, s.r, s.r);
    }
    // atmosphere glow
    const atm = ctx.createRadialGradient(cx, cy, R * 0.95, cx, cy, R * 1.22);
    atm.addColorStop(0, 'rgba(56,170,255,0.45)');
    atm.addColorStop(1, 'rgba(56,170,255,0)');
    ctx.fillStyle = atm;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 1.22, 0, Math.PI * 2);
    ctx.fill();
    // Earth
    const earth = ctx.createRadialGradient(cx - R * 0.35, cy - R * 0.4, R * 0.1, cx, cy, R);
    earth.addColorStop(0, '#3aa3ff');
    earth.addColorStop(0.55, '#1559b8');
    earth.addColorStop(1, '#0a2557');
    ctx.fillStyle = earth;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();
    // stylised continents
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(94, 240, 138, 0.35)';
    for (const [ox, oy, rx, ry, rot] of [
      [-0.35, -0.25, 0.32, 0.2, 0.4],
      [0.3, 0.1, 0.25, 0.35, -0.3],
      [-0.1, 0.45, 0.3, 0.14, 0.1],
      [0.45, -0.45, 0.18, 0.1, 0.8],
    ] as const) {
      ctx.beginPath();
      ctx.ellipse(cx + ox * R, cy + oy * R, rx * R, ry * R, rot, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(120,200,255,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();

    // launch tower
    const hKm = altitude();
    const topY = cy - (EARTH_RADIUS_KM + hKm) * k;
    ctx.strokeStyle = 'rgba(220,235,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - R);
    ctx.lineTo(cx, topY);
    ctx.stroke();
    ctx.fillStyle = 'rgba(220,235,255,0.9)';
    ctx.fillRect(cx - 7, topY - 4, 14, 6);
    // circular orbit guide
    ctx.setLineDash([3, 6]);
    ctx.strokeStyle = 'rgba(120,200,255,0.22)';
    ctx.beginPath();
    ctx.arc(cx, cy, (EARTH_RADIUS_KM + hKm) * k, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // previous attempts
    ghosts.forEach((g, i) => {
      ctx.strokeStyle = `rgba(160,190,230,${0.32 - i * 0.08})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      g.trail.forEach((p, j) => {
        const [x, y] = toPx(p);
        if (j) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      });
      ctx.stroke();
    });

    if (flight) {
      const f = flight;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const pts = [...f.trail, f.p];
      const n = pts.length;
      for (let j = 1; j < n; j++) {
        const [x0, y0] = toPx(pts[j - 1]);
        const [x1, y1] = toPx(pts[j]);
        const a = f.status === 'orbit' ? 0.9 : 0.25 + 0.75 * (j / n);
        ctx.strokeStyle = f.status === 'crashed' ? `rgba(255,150,110,${a})` : `rgba(92,200,255,${a})`;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      const [px, py] = toPx(f.p);
      if (f.status !== 'crashed') {
        // gravity arrow (always toward Earth's centre)
        const r = Math.hypot(f.p.x, f.p.y);
        const gx = (-f.p.x / r) * 26;
        const gy = (f.p.y / r) * 26;
        ctx.strokeStyle = '#ffb547';
        ctx.fillStyle = '#ffb547';
        ctx.lineWidth = 2;
        arrow(ctx, px, py, px + gx, py + gy, 8);
        // velocity arrow
        const sp = Math.hypot(f.v.x, f.v.y) || 1;
        ctx.strokeStyle = '#5ef08a';
        ctx.fillStyle = '#5ef08a';
        arrow(ctx, px, py, px + (f.v.x / sp) * 30, py - (f.v.y / sp) * 30, 8);
      }
      const glow = ctx.createRadialGradient(px, py, 0, px, py, 14);
      glow.addColorStop(0, 'rgba(255,255,255,0.95)');
      glow.addColorStop(1, 'rgba(92,200,255,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    // legend
    ctx.font = '600 12px "Barlow Condensed", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    const ly = h - 18;
    ctx.fillStyle = '#ffb547';
    ctx.fillRect(14, ly - 1, 16, 3);
    ctx.fillStyle = '#c7d7ea';
    ctx.fillText('GRAVITY PULL', 36, ly);
    ctx.fillStyle = '#5ef08a';
    ctx.fillRect(130, ly - 1, 16, 3);
    ctx.fillStyle = '#c7d7ea';
    ctx.fillText('DIRECTION OF TRAVEL', 152, ly);
  };

  const loop = visibleLoop(root, (dt) => {
    if (flight && (flight.status === 'flying' || flight.status === 'orbit')) {
      advance(flight, dt * WARP);
    }
    draw();
  });

  speedIn.addEventListener('input', updateReadouts);
  altIn.addEventListener('input', () => {
    updateReadouts();
    loop.redraw();
  });
  speedIn.addEventListener('change', launch);
  altIn.addEventListener('change', launch);
  root.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((b) =>
    b.addEventListener('click', () => {
      speedIn.value = b.dataset.preset!;
      updateReadouts();
      launch();
    }),
  );
  $('[data-launch]', root).addEventListener('click', launch);
  updateReadouts();

  // auto-launch the ISS case the first time the simulation is seen
  const io = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) {
      launch();
      io.disconnect();
    }
  });
  io.observe(canvas);
}
