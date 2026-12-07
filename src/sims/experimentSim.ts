/**
 * The whole experiment, four dishes side by side, as a scrubbable time-lapse.
 */
import { $, $$, esc } from '../lib/dom';
import { arrow, beginFrame, setupCanvas, type CanvasView } from '../lib/canvas';
import { visibleLoop, reducedMotion } from '../lib/motion';
import { LineChart, type Series } from '../lib/lineChart';
import {
  DEFAULT_PARAMS,
  DISH_R_MM,
  EXTRA_MODES,
  dishLabAngle,
  makeDishes,
  pointsAt,
  simulateAll,
  statsAt,
  type DishRun,
  type ExtraMode,
  type Organ,
} from '../physics/plantModel';
import { rpmToRadPerSec } from '../physics/clinostat';
import { formatRpm, rpmToSlider, sliderToRpm } from './statolithSim';

export const DISH_COLORS = ['#338ced', '#e76624', '#00a888', '#d28e05'];
const HOURS = DEFAULT_PARAMS.hours;
/** #1 is drawn wider underneath so #2 stays visible where they overlap; #4 is dashed. */
const LINE_STYLE: { width?: number; dash?: string }[] = [{ width: 5 }, {}, {}, { dash: '7 5' }];

export function experimentMarkup(): string {
  const extraOptions = (Object.keys(EXTRA_MODES) as ExtraMode[])
    .map((k) => `<option value="${k}"${k === 'upside-down' ? ' selected' : ''}>${esc(EXTRA_MODES[k].label)}</option>`)
    .join('');
  const dishCard = (i: number): string => `
    <article class="dish-card" data-dish="${i}" style="--dish:${DISH_COLORS[i]}">
      <header class="dish-head">
        <span class="dish-num">#${i + 1}</span>
        <h3 class="dish-name"><span data-s="name"></span><small data-s="sub"></small></h3>
      </header>
      <div class="dish-stage"><canvas class="dish-canvas" aria-label="Petri dish ${i + 1}"></canvas></div>
      <dl class="dish-stats">
        <div><dt>Sprouted</dt><dd data-s="germ">0/9</dd></div>
        <div><dt>Avg root</dt><dd data-s="len">0 mm</dd></div>
        <div class="span2"><dt>Same direction</dt><dd><span class="meter meter-sm"><i data-s="agreeBar"></i></span><b data-s="agree">—</b></dd></div>
      </dl>
    </article>`;
  return `
  <div class="experiment reveal" id="experiment-sim">
    <p class="exp-badge"><span class="sim-pill">Simulation</span>A computer model of my four dishes, not my real measurements.</p>
    <div class="exp-controls">
      <div class="exp-transport">
        <button class="btn btn-primary btn-icon" data-act="play" aria-label="Play">
          <svg class="i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5v14l12-7z"/></svg>
          <svg class="i-pause" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zm6 0h4v14h-4z"/></svg>
        </button>
        <button class="btn btn-ghost btn-icon" data-act="restart" aria-label="Restart from hour 0">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z"/></svg>
        </button>
        <div class="exp-time">
          <div class="exp-clock"><strong data-out="hour">Hour 0</strong><span data-out="day">Day 1</span></div>
          <div class="scrub">
            <input type="range" min="0" max="${HOURS}" step="0.1" value="0" data-in="time" aria-label="Time in hours" />
            <div class="scrub-marks" aria-hidden="true"></div>
          </div>
        </div>
        <div class="segmented segmented-sm" role="radiogroup" aria-label="Playback speed">
          <button role="radio" aria-checked="false" data-speed="2">1×</button>
          <button role="radio" aria-checked="true" data-speed="4">2×</button>
          <button role="radio" aria-checked="false" data-speed="8">4×</button>
        </div>
      </div>
      <p class="exp-caption" data-out="caption" aria-live="polite"></p>
      <details class="exp-tweaks">
        <summary>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>
          Change the experiment
        </summary>
        <div class="tweaks-grid">
          <label class="field">
            <span class="field-label">Dish #3 clinostat speed <output data-out="rpm">12 RPM</output></span>
            <input type="range" min="0" max="1000" step="1" data-in="rpm" aria-label="Clinostat speed" />
            <span class="chip-row">
              <button class="chip" data-rpm="0">Off</button>
              <button class="chip" data-rpm="1">1 RPM</button>
              <button class="chip" data-rpm="12">12 RPM</button>
              <button class="chip" data-rpm="120">120 RPM</button>
            </span>
          </label>
          <label class="field">
            <span class="field-label">Dish #4 “Extra”</span>
            <select data-in="extra">${extraOptions}</select>
            <span class="field-hint">The procedure kept dish #4 as an extra. Try a “what if”.</span>
          </label>
          <label class="field field-check">
            <input type="checkbox" data-in="light" />
            <span><strong>Light from one side</strong><br /><span class="field-hint">What if the light wasn’t even? My real setup uses even light.</span></span>
          </label>
          <div class="field">
            <span class="field-label">Seeds</span>
            <button class="btn btn-ghost" data-act="reseed">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66M20 4v5h-5"/></svg>
              Plant new seeds
            </button>
            <span class="field-hint">Every seed is a little different. Run it again!</span>
          </div>
        </div>
      </details>
    </div>
    <div class="dish-grid">${[0, 1, 2, 3].map(dishCard).join('')}</div>
    <p class="dish-key"><span><span class="k-g" aria-hidden="true">g ↓</span>Orange arrow: real gravity, always straight down.</span><span><span class="k-n" aria-hidden="true">1</span>The number on each dish shows which way up it is.</span></p>
    <div class="exp-chart-block">
      <div class="exp-legend" data-out="legend"></div>
      <div class="exp-charts">
        <div class="chart-card"><h4>Average root length</h4><div data-chart="len"></div></div>
        <div class="chart-card"><h4>Roots pointing the same way</h4><div data-chart="agree"></div></div>
      </div>
    </div>
    <p class="sim-disclaimer">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></svg>
      This is a computer model of what the experiment predicts, built from simple rules about how roots grow and sense gravity. It is not my measured data; see My Results for the real dishes.
    </p>
  </div>`;
}

interface DishView {
  card: HTMLElement;
  view: CanvasView;
}

export function initExperimentSim(): void {
  const root = $('#experiment-sim');
  const timeIn = $<HTMLInputElement>('[data-in="time"]', root);
  const rpmIn = $<HTMLInputElement>('[data-in="rpm"]', root);
  const extraIn = $<HTMLSelectElement>('[data-in="extra"]', root);
  const lightIn = $<HTMLInputElement>('[data-in="light"]', root);
  const playBtn = $<HTMLButtonElement>('[data-act="play"]', root);
  const captionEl = $('[data-out="caption"]', root);
  rpmIn.value = String(rpmToSlider(12));

  let rpm = 12;
  let extra: ExtraMode = 'upside-down';
  let seed = DEFAULT_PARAMS.seed;
  let runs: DishRun[] = [];
  let t = 0;
  let playing = false;
  let hoursPerSec = 4;
  let spinT = 0;

  const dishes: DishView[] = $$('.dish-card', root).map((card) => ({
    card,
    view: setupCanvas($<HTMLCanvasElement>('canvas', card), () => loop.redraw()),
  }));

  const lenChart = new LineChart($('[data-chart="len"]', root), {
    title: 'Average root length over time for each dish',
    xLabel: 'Hour',
    yLabel: 'Root length (mm)',
    xMin: 0,
    xMax: HOURS,
    yMin: 0,
    yMax: 40,
    xTicks: [0, 20, 40, 60, 80],
    yTicks: [0, 10, 20, 30, 40],
    valueFormat: (v) => `${v.toFixed(1)} mm`,
    height: 220,
  });
  const agreeChart = new LineChart($('[data-chart="agree"]', root), {
    title: 'How much the roots in each dish point the same way, over time',
    xLabel: 'Hour',
    yLabel: 'Same direction (%)',
    xMin: 0,
    xMax: HOURS,
    yMin: 0,
    yMax: 100,
    xTicks: [0, 20, 40, 60, 80],
    yTicks: [0, 25, 50, 75, 100],
    yFormat: (v) => `${v}%`,
    valueFormat: (v) => `${Math.round(v)}%`,
    height: 220,
  });

  const recompute = (): void => {
    runs = simulateAll(makeDishes(rpm, extra), { ...DEFAULT_PARAMS, seed, sideLight: lightIn.checked });
    runs.forEach((r, i) => {
      const su = r.config.setup;
      // "Extra · Upside-down" → name "Upside-down", small line "Extra"
      const [pre, post] = r.config.short.split(' · ');
      $('[data-s="name"]', dishes[i].card).textContent = post ?? pre;
      $('[data-s="sub"]', dishes[i].card).textContent =
        su.kind === 'clinostat' && i === 2 ? (su.rpm > 0 ? formatRpm(su.rpm) : 'switched off') : post ? `${pre} dish` : '';
    });
    renderLegend();
    renderMarks();
    const ghost = (pick: (s: DishRun['samples'][number]) => number): Series[] =>
      runs.map((r, i) => ({ id: `g${i}`, name: '', color: DISH_COLORS[i], ...LINE_STYLE[i], points: r.samples.map((s) => ({ x: s.t, y: pick(s) })) }));
    lenChart.setGhosts(ghost((s) => s.meanRootMm));
    agreeChart.setGhosts(ghost((s) => s.agreement * 100));
    updateCharts();
    updateStats();
    loop.redraw();
  };

  const legendEl = $('[data-out="legend"]', root);
  const renderLegend = (): void => {
    legendEl.innerHTML =
      runs
        .map((r, i) => {
          const st = LINE_STYLE[i];
          return `<span class="lg-item"><svg viewBox="0 0 28 10" aria-hidden="true"><line x1="2" y1="5" x2="26" y2="5" stroke="${DISH_COLORS[i]}" stroke-width="${st.width ?? 2.5}" stroke-dasharray="${st.dash ?? ''}" stroke-linecap="round"/></svg>#${i + 1} ${esc(r.config.short)}</span>`;
        })
        .join('') +
      `<span class="lg-item lg-ghost"><svg viewBox="0 0 28 10" aria-hidden="true"><line x1="2" y1="5" x2="26" y2="5" stroke="#9fb4cf" stroke-width="2" stroke-dasharray="2 4" stroke-linecap="round"/></svg>Dotted: the rest of the run</span>`;
  };

  const renderMarks = (): void => {
    const marks = $('.scrub-marks', root);
    marks.replaceChildren();
    const firstRoot = Math.min(...runs.flatMap((r) => r.plants.map((p) => p.germH)));
    const add = (h: number, label: string, short: string): void => {
      const m = document.createElement('span');
      m.style.left = `${(h / HOURS) * 100}%`;
      m.title = label;
      m.dataset.label = label;
      m.dataset.short = short;
      marks.appendChild(m);
    };
    add(firstRoot, 'First roots', 'Roots');
    const turn = runs[1]?.turnAtH;
    if (turn !== null && turn !== undefined) add(turn, 'Dish #2 turned', '#2 turned');
  };

  const seriesFor = (pick: (s: DishRun['samples'][number]) => number): Series[] =>
    runs.map((r, i) => ({
      id: String(i),
      name: `#${i + 1} ${r.config.short}`,
      color: DISH_COLORS[i],
      ...LINE_STYLE[i],
      points: r.samples.filter((s) => s.t <= t + 1e-6).map((s) => ({ x: s.t, y: pick(s) })),
    }));

  let lastChartHour = -1;
  const updateCharts = (force = true): void => {
    const hour = Math.floor(t);
    if (!force && hour === lastChartHour) {
      lenChart.setCursor(t);
      agreeChart.setCursor(t);
      return;
    }
    lastChartHour = hour;
    lenChart.setSeries(seriesFor((s) => s.meanRootMm));
    agreeChart.setSeries(seriesFor((s) => s.agreement * 100));
    // label the moment dish #2 is turned so its dip doesn't read as a glitch
    const turnH = runs[1]?.turnAtH;
    const events = turnH !== null && turnH !== undefined && turnH <= t ? [{ x: turnH, label: '#2 turned' }] : [];
    lenChart.setEvents(events);
    agreeChart.setEvents(events);
    lenChart.setCursor(t);
    agreeChart.setCursor(t);
  };

  const caption = (): string => {
    const turn = runs[1]?.turnAtH ?? null;
    const firstRoot = Math.min(...runs.flatMap((r) => r.plants.map((p) => p.germH)));
    if (t < firstRoot) return 'Seeds soaking up water in the agar. Nothing to see yet…';
    if (turn !== null && t < turn) {
      const s = statsAt(runs[1], t);
      if (s.meanRootMm < 3) return 'Roots are breaking out of the seeds (germination).';
      return `Roots in dish #2 average ${s.meanRootMm.toFixed(1)} mm. At 1 cm it gets turned 90°.`;
    }
    if (turn !== null && t < turn + 8) return 'Dish #2 was just turned 90°! Watch its roots bend to find the new “down”.';
    if (t < HOURS - 0.05) return 'Dish #1 roots grow straight down. Clinostat roots in dish #3 can’t tell which way down is.';
    return 'Done. Roots are a few centimetres long: time to measure and compare!';
  };

  const updateStats = (): void => {
    $('[data-out="hour"]', root).textContent = `Hour ${Math.floor(t)}`;
    $('[data-out="day"]', root).textContent = `Day ${Math.floor(t / 24) + 1}`;
    timeIn.value = String(t);
    timeIn.style.setProperty('--p', `${(t / HOURS) * 100}%`);
    const c = caption();
    if (captionEl.textContent !== c) captionEl.textContent = c;
    runs.forEach((r, i) => {
      const s = statsAt(r, t);
      const card = dishes[i].card;
      $('[data-s="germ"]', card).textContent = `${s.germinated}/${s.total}`;
      $('[data-s="len"]', card).textContent = `${s.meanRootMm.toFixed(1)} mm`;
      const pct = Number.isFinite(s.agreement) ? Math.round(s.agreement * 100) : NaN;
      $('[data-s="agree"]', card).textContent = Number.isFinite(pct) ? `${pct}%` : '—';
      $<HTMLElement>('[data-s="agreeBar"]', card).style.width = Number.isFinite(pct) ? `${pct}%` : '0%';
    });
  };

  const setPlaying = (p: boolean): void => {
    playing = p;
    root.classList.toggle('is-playing', p);
    playBtn.setAttribute('aria-label', p ? 'Pause' : 'Play');
  };

  /* ---------------- drawing ---------------- */
  const drawOrgan = (ctx: CanvasRenderingContext2D, o: Organ, n: number, k: number): void => {
    if (n < 2) return;
    ctx.beginPath();
    ctx.moveTo(o.x[0] * k, o.y[0] * k);
    const stride = n > 300 ? 2 : 1;
    for (let i = stride; i < n; i += stride) ctx.lineTo(o.x[i] * k, o.y[i] * k);
    ctx.lineTo(o.x[n - 1] * k, o.y[n - 1] * k);
    ctx.stroke();
  };

  const drawHairs = (ctx: CanvasRenderingContext2D, o: Organ, n: number, k: number): void => {
    if (n < 10) return;
    const tipLen = o.len[n - 1];
    ctx.beginPath();
    let side = 1;
    for (let i = n - 1; i >= 0; i -= 6) {
      const back = tipLen - o.len[i];
      if (back < 1.6) continue;
      if (back > 13) break;
      const th = o.th[i];
      const hl = (0.7 + 0.6 * Math.abs(Math.sin(i * 12.9898))) * k * (back < 3 ? (back - 1.6) / 1.4 : 1);
      const x = o.x[i] * k;
      const y = o.y[i] * k;
      const nx = -Math.sin(th) * side;
      const ny = Math.cos(th) * side;
      ctx.moveTo(x, y);
      ctx.lineTo(x + nx * hl - Math.cos(th) * hl * 0.3, y + ny * hl - Math.sin(th) * hl * 0.3);
      side = -side;
    }
    ctx.stroke();
  };

  const drawDish = (dv: DishView, run: DishRun, i: number): void => {
    const ctx = beginFrame(dv.view);
    const { w, h } = dv.view;
    const cx = w / 2;
    const cy = h / 2 - 6;
    const R = Math.min(w, h) * 0.4;
    const k = R / DISH_R_MM;
    const setup = run.config.setup;

    let angle = dishLabAngle(run, t);
    let spinning = false;
    if (setup.kind === 'clinostat' && setup.rpm > 0) {
      spinning = true;
      angle = setup.rpm >= 1 ? spinT * rpmToRadPerSec(setup.rpm) : (rpmToRadPerSec(setup.rpm) * 3600 * t) % (Math.PI * 2);
    }

    // lab gravity arrow (always down on screen)
    ctx.strokeStyle = 'rgba(255,181,71,0.85)';
    ctx.fillStyle = 'rgba(255,181,71,0.85)';
    ctx.lineWidth = 2;
    // top-right corner, clear of the dish rim
    arrow(ctx, w - 14, 8, w - 14, 42, 8);
    ctx.font = '700 15px "Barlow Condensed", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('g', w - 27, 20);

    if (lightIn.checked) {
      const lg = ctx.createLinearGradient(0, 0, w * 0.45, 0);
      lg.addColorStop(0, 'rgba(255,230,140,0.22)');
      lg.addColorStop(1, 'rgba(255,230,140,0)');
      ctx.fillStyle = lg;
      ctx.fillRect(0, 0, w * 0.45, h);
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // dish + agar
    const agar = ctx.createRadialGradient(-R * 0.3, -R * 0.35, R * 0.1, 0, 0, R);
    agar.addColorStop(0, 'rgba(236,232,190,0.30)');
    agar.addColorStop(1, 'rgba(200,214,160,0.16)');
    ctx.fillStyle = agar;
    ctx.beginPath();
    ctx.arc(0, 0, R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,215,255,0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(160,215,255,0.2)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, R + 5, 0, Math.PI * 2);
    ctx.stroke();

    // dish number written on the lid: shows which way up the dish is
    ctx.save();
    ctx.translate(0, -R * 0.74);
    ctx.fillStyle = 'rgba(230,240,255,0.72)';
    ctx.font = `700 ${Math.max(14, Math.round(R * 0.22))}px "Barlow Condensed", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), 0, 0);
    ctx.restore();

    // plants
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const p of run.plants) {
      const nr = pointsAt(p.root, t);
      const ns = pointsAt(p.shoot, t);
      if (nr > 1) {
        ctx.strokeStyle = 'rgba(244,241,226,0.28)';
        ctx.lineWidth = 0.8;
        drawHairs(ctx, p.root, nr, k);
        ctx.strokeStyle = '#f4f1e2';
        ctx.lineWidth = Math.max(1.4, k * 0.55);
        drawOrgan(ctx, p.root, nr, k);
      }
      if (ns > 1) {
        ctx.strokeStyle = '#5ef08a';
        ctx.lineWidth = Math.max(1.6, k * 0.7);
        drawOrgan(ctx, p.shoot, ns, k);
        const len = p.shoot.len[ns - 1];
        if (len > 3.5) {
          const tx = p.shoot.x[ns - 1] * k;
          const ty = p.shoot.y[ns - 1] * k;
          const th = p.shoot.th[ns - 1];
          const size = Math.min(1, (len - 3.5) / 4) * k * 2.2;
          ctx.fillStyle = '#3fd979';
          for (const s of [-1, 1]) {
            ctx.save();
            ctx.translate(tx, ty);
            ctx.rotate(th + s * 0.9);
            ctx.beginPath();
            ctx.ellipse(size * 0.9, 0, size, size * 0.6, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }
      // seed
      ctx.save();
      ctx.translate(p.sx * k, p.sy * k);
      ctx.rotate(p.seedAngle);
      ctx.fillStyle = nr > 0 ? '#9a6a35' : '#b07a3e';
      ctx.beginPath();
      ctx.ellipse(0, 0, k * 1.4, k * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    if (spinning) {
      // curved "spinning" indicator
      ctx.strokeStyle = 'rgba(0,168,136,0.9)';
      ctx.fillStyle = 'rgba(0,168,136,0.9)';
      ctx.lineWidth = 2;
      const a0 = -Math.PI * 0.9 + angle;
      ctx.beginPath();
      ctx.arc(cx, cy, R + 13, a0, a0 + 1.1);
      ctx.stroke();
      const ax = cx + Math.cos(a0 + 1.1) * (R + 13);
      const ay = cy + Math.sin(a0 + 1.1) * (R + 13);
      const ta = a0 + 1.1 + Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(ax + Math.cos(ta) * 7, ay + Math.sin(ta) * 7);
      ctx.lineTo(ax + Math.cos(ta - 2.4) * 6, ay + Math.sin(ta - 2.4) * 6);
      ctx.lineTo(ax + Math.cos(ta + 2.4) * 6, ay + Math.sin(ta + 2.4) * 6);
      ctx.fill();
    }

  };

  const loop = visibleLoop(root, (dt) => {
    spinT += dt;
    if (playing) {
      t = Math.min(HOURS, t + dt * hoursPerSec);
      if (t >= HOURS) setPlaying(false);
      updateStats();
      updateCharts(false);
    }
    runs.forEach((r, i) => drawDish(dishes[i], r, i));
  });

  /* ---------------- events ---------------- */
  playBtn.addEventListener('click', () => {
    if (!playing && t >= HOURS) t = 0;
    setPlaying(!playing);
  });
  $('[data-act="restart"]', root).addEventListener('click', () => {
    t = 0;
    updateStats();
    updateCharts();
    setPlaying(true);
  });
  $('[data-act="reseed"]', root).addEventListener('click', () => {
    seed = Math.floor(Math.random() * 1e6);
    recompute();
  });
  timeIn.addEventListener('input', () => {
    t = Number(timeIn.value);
    setPlaying(false);
    updateStats();
    updateCharts();
    loop.redraw();
  });
  $$<HTMLButtonElement>('[data-speed]', root).forEach((b) =>
    b.addEventListener('click', () => {
      hoursPerSec = Number(b.dataset.speed);
      $$('[data-speed]', root).forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    }),
  );
  const setRpm = (v: number): void => {
    rpm = v;
    rpmIn.value = String(rpmToSlider(v));
    $('[data-out="rpm"]', root).textContent = formatRpm(v);
    recompute();
  };
  rpmIn.addEventListener('input', () => setRpm(sliderToRpm(Number(rpmIn.value))));
  $$<HTMLButtonElement>('[data-rpm]', root).forEach((b) => b.addEventListener('click', () => setRpm(Number(b.dataset.rpm))));
  extraIn.addEventListener('change', () => {
    extra = extraIn.value as ExtraMode;
    recompute();
  });
  lightIn.addEventListener('change', recompute);
  root.addEventListener('keydown', (e) => {
    if (e.key === ' ' && (e.target as HTMLElement).tagName !== 'INPUT' && (e.target as HTMLElement).tagName !== 'BUTTON') {
      e.preventDefault();
      playBtn.click();
    }
  });

  recompute();
  if (reducedMotion()) {
    t = HOURS;
    updateStats();
    updateCharts();
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          if (t === 0) setPlaying(true);
          io.disconnect();
        }
      },
      { threshold: 0, rootMargin: '0px 0px -20% 0px' },
    );
    io.observe(root);
  }
}

/** Expose a way for kiosk mode to restart the time-lapse. */
export function restartExperiment(): void {
  document.querySelector<HTMLButtonElement>('#experiment-sim [data-act="restart"]')?.click();
}
