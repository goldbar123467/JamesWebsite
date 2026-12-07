/**
 * Virtual twin of the real clinostat: drag the potentiometer, watch the servo turn the dish,
 * see the same numbers the Arduino calculates, and optionally connect the real one over USB.
 */
import sketchSource from '../../arduino/clinostat/clinostat.ino?raw';
import { $, $$, esc, fmt } from '../lib/dom';
import { visibleLoop } from '../lib/motion';
import {

  SWEET_SPOT_RPM,
  VERDICT_TEXT,
  microsToRpm,
  parseSerialLine,
  potToMicros,
  speedVerdict,
} from '../physics/clinostat';
import { DEFAULT_PARAMS, simulateDish, pointsAt, type Organ } from '../physics/plantModel';
import { prototypePhotos } from '../content';

const C = { x: 740, y: 215 }; // servo shaft / dish centre in the SVG
const DISH_PX = 112;

interface Part {
  id: string;
  /** short name for the part buttons on phones */
  short: string;
  n: number;
  title: string;
  text: string;
  x: number;
  y: number;
}

const PARTS: Part[] = [
  { id: 'arduino', short: 'Arduino', n: 1, x: 158, y: 292, title: 'Arduino-compatible board', text: 'The brain. About 50 times a second it reads the knob and tells the servo how fast to turn.' },
  { id: 'breadboard', short: 'Breadboard', n: 2, x: 560, y: 470, title: 'Breadboard', text: 'Connects the parts without soldering. The long + and − rails carry 5\u00a0V power and ground (GND) to everything.' },
  { id: 'pot', short: 'Speed knob', n: 3, x: 498, y: 380, title: 'Potentiometer (10\u00a0kΩ)', text: 'The speed knob. It’s a variable resistor: turning it changes the voltage on pin A0 from 0\u00a0V to 5\u00a0V, which the Arduino reads as a number from 0\u00a0to\u00a01023.' },
  { id: 'servo', short: 'Servo motor', n: 4, x: 812, y: 252, title: 'Continuous-rotation servo', text: 'A motor that can spin all the way around. The length of each control pulse sets the speed: 1500\u00a0µs means stop, a little longer means a slow turn.' },
  { id: 'dish', short: 'Dish', n: 5, x: 628, y: 112, title: 'Petri dish #3', text: 'Taped to the servo horn. It turns about 10–15 times a minute, so the seeds never feel gravity from one direction for long.' },
  { id: 'stand', short: 'Stand', n: 6, x: 900, y: 438, title: 'Support stand', text: 'Holds the motor sideways and high enough that the dish clears the table.' },
  { id: 'usb', short: 'USB cable', n: 7, x: 24, y: 292, title: 'USB cable', text: 'Uploads the code and powers the board. With this website it can also stream live speed readings from the real clinostat.' },
];

interface Wire {
  id: string;
  color: string;
  from: string;
  to: string;
  why: string;
  d: string;
}

const WIRES: Wire[] = [
  { id: 'w5v', color: '#ef4444', from: 'Arduino 5V', to: 'Breadboard\u00a0+\u00a0rail', why: 'Power for the knob and the servo', d: 'M118 437 C118 494 296 500 302 420 C306 372 314 340 334 340' },
  { id: 'wgnd', color: '#4b5563', from: 'Arduino GND', to: 'Breadboard\u00a0−\u00a0rail', why: 'Ground: completes every circuit', d: 'M138 437 C138 508 288 514 292 420 C296 378 310 354 334 354' },
  { id: 'wp1', color: '#ef4444', from: 'Potentiometer outer pin', to: '+\u00a0rail\u00a0(5V)', why: 'Top of the knob’s voltage range', d: 'M436 432 C410 438 394 384 400 340' },
  { id: 'wp3', color: '#4b5563', from: 'Potentiometer other outer pin', to: '−\u00a0rail\u00a0(GND)', why: 'Bottom of the knob’s voltage range', d: 'M464 432 C490 438 506 392 500 354' },
  { id: 'wa0', color: '#facc15', from: 'Potentiometer middle pin', to: 'Arduino\u00a0A0', why: 'The knob’s voltage, read as 0–1023', d: 'M450 432 C452 522 214 524 200 437' },
  { id: 'wsig', color: '#fb923c', from: 'Servo orange (signal)', to: 'Arduino\u00a0pin\u00a08', why: 'Speed pulses from the Arduino', d: 'M782 224 C832 262 812 420 702 446 C606 468 566 292 470 282 C344 268 212 254 190 313' },
  { id: 'wsv', color: '#dc2626', from: 'Servo red (power)', to: 'Breadboard\u00a05V', why: 'Power for the motor', d: 'M782 229 C826 268 806 424 696 450 C626 468 592 362 552 340' },
  { id: 'wsg', color: '#92400e', from: 'Servo brown (ground)', to: 'Breadboard\u00a0GND', why: 'Ground for the motor', d: 'M782 234 C820 274 800 428 690 454 C630 472 604 384 552 354' },
];

function organPath(o: Organ, n: number, k: number): string {
  let d = '';
  for (let i = 0; i < n; i += 4) d += `${i ? 'L' : 'M'}${(o.x[i] * k).toFixed(1)} ${(o.y[i] * k).toFixed(1)}`;
  if (n > 1) d += `L${(o.x[n - 1] * k).toFixed(1)} ${(o.y[n - 1] * k).toFixed(1)}`;
  return d;
}

function dishPlants(): string {
  const run = simulateDish({ id: 3, name: 'Clinostat', short: 'Clinostat', setup: { kind: 'clinostat', rpm: 12 } }, { ...DEFAULT_PARAMS, seed: 32 });
  const k = DISH_PX / 45;
  const t = 62;
  let roots = '';
  let shoots = '';
  let seeds = '';
  for (const p of run.plants) {
    const nr = pointsAt(p.root, t);
    const ns = pointsAt(p.shoot, t);
    if (nr > 1) roots += `<path d="${organPath(p.root, nr, k)}"/>`;
    if (ns > 1) shoots += `<path d="${organPath(p.shoot, ns, k)}"/>`;
    seeds += `<ellipse cx="${(p.sx * k).toFixed(1)}" cy="${(p.sy * k).toFixed(1)}" rx="3.4" ry="2.1" transform="rotate(${((p.seedAngle * 180) / Math.PI).toFixed(0)} ${(p.sx * k).toFixed(1)} ${(p.sy * k).toFixed(1)})"/>`;
  }
  return `<g class="tw-roots">${roots}</g><g class="tw-shoots">${shoots}</g><g class="tw-seeds">${seeds}</g>`;
}

function breadboardHoles(): string {
  let s = '';
  for (let r = 0; r < 7; r++) for (let c = 0; c < 24; c++) s += `<rect x="${334 + c * 9.6}" y="${382 + r * 9}" width="3.4" height="3.4" rx="0.8"/>`;
  for (let c = 0; c < 24; c++) {
    s += `<rect x="${334 + c * 9.6}" y="338.3" width="3.4" height="3.4" rx="0.8"/>`;
    s += `<rect x="${334 + c * 9.6}" y="352.3" width="3.4" height="3.4" rx="0.8"/>`;
  }
  return s;
}

function twinSvg(): string {
  const pins = (y: number, x0: number, n: number): string =>
    Array.from({ length: n }, (_, i) => `<rect x="${x0 + i * 10}" y="${y}" width="5" height="5" rx="1" class="tw-pin"/>`).join('');
  return `
  <svg class="twin" viewBox="-10 78 970 434" role="img" aria-labelledby="twin-title">
    <title id="twin-title">Interactive diagram of the clinostat: Arduino board, breadboard with a speed knob, and a servo motor turning a petri dish on a stand</title>
    <defs>
      <radialGradient id="tw-agar" cx="35%" cy="30%" r="80%"><stop offset="0" stop-color="rgba(236,232,190,0.34)"/><stop offset="1" stop-color="rgba(200,214,160,0.14)"/></radialGradient>
      <linearGradient id="tw-wood" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#9a6a3e"/><stop offset="1" stop-color="#6b4526"/></linearGradient>
      <linearGradient id="tw-table" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="rgba(56,140,255,0.10)"/><stop offset="1" stop-color="rgba(56,140,255,0)"/></linearGradient>
      <filter id="tw-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    </defs>
    <rect x="-10" y="472" width="970" height="40" fill="url(#tw-table)"/>
    <line x1="-10" x2="960" y1="472" y2="472" stroke="rgba(120,190,255,0.25)"/>

    <!-- stand -->
    <g class="tw-part" data-part="stand">
      <rect x="610" y="452" width="280" height="20" rx="3" fill="url(#tw-wood)"/>
      <rect x="726" y="236" width="28" height="218" fill="url(#tw-wood)"/>
      <rect x="708" y="236" width="64" height="12" rx="2" fill="#8a5d36"/>
    </g>

    <!-- servo (behind the dish) -->
    <g class="tw-part" data-part="servo">
      <rect x="688" y="186" width="18" height="10" rx="2" fill="#1a43b0"/>
      <rect x="774" y="186" width="18" height="10" rx="2" fill="#1a43b0"/>
      <rect x="698" y="182" width="84" height="64" rx="6" fill="#1d4fd0" stroke="#3b6cf0"/>
      <text x="740" y="240" class="tw-label" text-anchor="middle">SERVO</text>
    </g>

    <!-- wires -->
    <g class="tw-wires">
      ${WIRES.map((w) => `<g class="tw-wire" data-wire="${w.id}"><path class="tw-wire-hit" d="${w.d}"/><path class="tw-wire-shadow" d="${w.d}"/><path class="tw-wire-core" d="${w.d}" stroke="${w.color}"/></g>`).join('')}
      <path class="tw-usb" d="M26 334 C4 334 2 352 2 378 L2 470"/>
      <rect x="-6" y="466" width="16" height="22" rx="3" fill="#c9d3dd" stroke="#8b98a6"/>
    </g>

    <!-- arduino -->
    <g class="tw-part" data-part="arduino">
      <rect x="26" y="318" width="42" height="34" rx="3" fill="#c9d3dd" stroke="#8b98a6" data-part-extra="usb"/>
      <rect x="40" y="300" width="240" height="150" rx="10" fill="#0f7c8c" stroke="#0a5d69" stroke-width="2"/>
      <rect x="30" y="402" width="34" height="30" rx="3" fill="#20262e"/>
      <rect x="108" y="306" width="164" height="14" rx="2" fill="#1b1f24"/>
      ${pins(310.5, 112, 16)}
      <rect x="78" y="430" width="196" height="14" rx="2" fill="#1b1f24"/>
      ${pins(434.5, 82, 19)}
      <rect x="160" y="366" width="96" height="28" rx="2" fill="#1b1f24"/>
      ${Array.from({ length: 9 }, (_, i) => `<rect x="${166 + i * 10}" y="362" width="3" height="4" fill="#9aa5b1"/><rect x="${166 + i * 10}" y="394" width="3" height="4" fill="#9aa5b1"/>`).join('')}
      <text x="98" y="352" class="tw-board-text">ARDUINO</text>
      <text x="98" y="366" class="tw-board-sub">compatible board</text>
      <circle cx="252" cy="340" r="4" fill="#4ade80" class="tw-led"/>
      <text x="234" y="344" class="tw-pin-label" text-anchor="end">ON</text>
      <text x="190" y="332" class="tw-pin-label" text-anchor="middle">8</text>
      <text x="118" y="426" class="tw-pin-label" text-anchor="middle">5V</text>
      <text x="138" y="426" class="tw-pin-label" text-anchor="middle">GND</text>
      <text x="200" y="426" class="tw-pin-label" text-anchor="middle">A0</text>
    </g>

    <!-- breadboard -->
    <g class="tw-part" data-part="breadboard">
      <rect x="320" y="322" width="250" height="140" rx="8" fill="#e9eef3" stroke="#c5ced8"/>
      <line x1="332" x2="560" y1="333" y2="333" stroke="#ef4444" stroke-width="2"/>
      <line x1="332" x2="560" y1="362" y2="362" stroke="#3b82f6" stroke-width="2"/>
      <text x="326" y="345" class="tw-rail plus">+</text>
      <text x="326" y="359" class="tw-rail minus">−</text>
      <g fill="#b3bdc8">${breadboardHoles()}</g>
    </g>

    <!-- potentiometer -->
    <g class="tw-part" data-part="pot">
      <line x1="436" y1="420" x2="436" y2="432" class="tw-leg"/><line x1="450" y1="420" x2="450" y2="432" class="tw-leg"/><line x1="464" y1="420" x2="464" y2="432" class="tw-leg"/>
      <rect x="426" y="378" width="48" height="44" rx="5" fill="#1e63c9" stroke="#3b82f6"/>
      <g class="tw-knob" tabindex="0" role="slider" aria-label="Potentiometer speed knob" aria-valuemin="0" aria-valuemax="1023" aria-valuenow="410">
        <circle cx="450" cy="400" r="30" class="tw-knob-hit"/>
        <circle cx="450" cy="400" r="19" fill="#1f2630" stroke="#5b6573" stroke-width="2"/>
        <g class="tw-knob-rot">
          ${Array.from({ length: 12 }, (_, i) => `<line x1="450" y1="383" x2="450" y2="386" stroke="#3c4652" stroke-width="2" transform="rotate(${i * 30} 450 400)"/>`).join('')}
          <line x1="450" y1="400" x2="450" y2="385" stroke="#e8f3ff" stroke-width="3" stroke-linecap="round"/>
        </g>
      </g>
    </g>

    <!-- horn + dish (they turn) -->
    <g class="tw-spin tw-part" data-part="dish">
      <circle cx="${C.x}" cy="${C.y}" r="${DISH_PX + 6}" fill="#0c1828"/>
      <g opacity="0.28">
        <rect x="${C.x - 38}" y="${C.y - 6}" width="76" height="12" rx="6" fill="#eef2f6"/>
        <rect x="${C.x - 6}" y="${C.y - 38}" width="12" height="76" rx="6" fill="#eef2f6"/>
        <circle cx="${C.x}" cy="${C.y}" r="7" fill="#c9d3dd"/>
      </g>
      <circle cx="${C.x}" cy="${C.y}" r="${DISH_PX + 12}" fill="none" stroke="rgba(160,215,255,0.22)" stroke-width="8"/>
      <circle cx="${C.x}" cy="${C.y}" r="${DISH_PX + 6}" fill="rgba(160,215,255,0.06)" stroke="rgba(160,215,255,0.75)" stroke-width="2"/>
      <circle cx="${C.x}" cy="${C.y}" r="${DISH_PX}" fill="url(#tw-agar)"/>
      <g transform="translate(${C.x} ${C.y})">
        <path d="M-5 50 h10 v22 h10 l-15 20 l-15 -20 h10z" fill="rgba(255,181,71,0.55)"/>
        <text x="0" y="-78" class="tw-dish-num" text-anchor="middle">3</text>
        ${dishPlants()}
      </g>
    </g>

    <!-- servo outline, seen "through" the dish (it sits behind it) -->
    <g class="tw-ghost" aria-hidden="true">
      <rect x="698" y="182" width="84" height="64" rx="6"/>
    </g>

    <!-- hotspots -->
    <g class="tw-hotspots">
      ${PARTS.map((p) => `<g class="tw-hot" data-hot="${p.id}" tabindex="0" role="button" aria-label="${esc(p.title)}"><circle class="tw-hot-hit" cx="${p.x}" cy="${p.y}" r="26"/><circle cx="${p.x}" cy="${p.y}" r="15"/><text x="${p.x}" y="${p.y + 5.5}" text-anchor="middle">${p.n}</text></g>`).join('')}
    </g>
  </svg>`;
}

function highlightCode(src: string): string {
  const KW = new Set(['const', 'int', 'float', 'void', 'unsigned', 'long', 'if', 'return', 'for', 'while', 'else']);
  const FN = new Set(['setup', 'loop', 'analogRead', 'map', 'millis', 'delay', 'attach', 'writeMicroseconds', 'begin', 'print', 'println']);
  return src
    .trimEnd()
    .split('\n')
    .map((raw) => {
      // keep the indent as padding so a wrapped line hangs under its own start
      const indent = raw.length - raw.trimStart().length;
      const line = raw.trimStart();
      if (!line) return '<span class="ln"> </span>';
      const out: string[] = [];
      // the final \w+ catches tokens like "5V" so no characters are ever skipped
      const re = /(\/\/.*$|\/\*.*?\*\/|^\s*\*.*$|^\s*\/\*.*$|"(?:[^"\\]|\\.)*"|#include\s*<[^>]+>|\b\d+(?:\.\d+)?\b|\b[A-Za-z_]\w*\b|[^\w\s]+|\s+|\w+)/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(line))) {
        const tok = m[0];
        let cls = '';
        if (/^\s*(\/\/|\/\*|\*)/.test(tok) || tok.startsWith('//')) cls = 'c';
        else if (tok.startsWith('"')) cls = 's';
        else if (tok.startsWith('#include')) cls = 'p';
        else if (/^\d/.test(tok)) cls = 'n';
        else if (KW.has(tok)) cls = 'k';
        else if (FN.has(tok)) cls = 'f';
        else if (/^[A-Z][A-Z0-9_]+$/.test(tok)) cls = 'v';
        else if (tok === 'Servo' || tok === 'Serial') cls = 't';
        out.push(cls ? `<span class="tok-${cls}">${esc(tok)}</span>` : esc(tok));
      }
      return `<span class="ln" style="--in:${indent}ch">${out.join('')}</span>`;
    })
    .join('');
}

export function prototypeMarkup(): string {
  const photos = prototypePhotos.length
    ? `<div class="gallery reveal">${prototypePhotos
        .map((p, i) => `<figure class="gallery-item" data-photo="${i}"><img src="${esc(p.src)}" alt="${esc(p.alt)}" loading="lazy" /><figcaption>${esc(p.caption)}</figcaption></figure>`)
        .join('')}</div>`
    : import.meta.env.DEV
      ? `<div class="dev-note">Dev tip: add photos of the real clinostat to <code>public/prototype/</code> and list them in <code>prototypePhotos</code> in <code>src/content.ts</code>. This note only shows while developing.</div>`
      : '';
  return `
  <div class="proto reveal" id="proto">
    <div class="proto-stage">
      ${twinSvg()}
      <p class="proto-hint"><span class="pulse" aria-hidden="true"></span><span class="hint-desk">Drag or turn the <strong>blue knob</strong> to change the speed. Click the numbers to learn each part.</span><span class="hint-touch">Slide the <strong>speed knob</strong> below, then tap a part to learn what it does.</span></p>
      <label class="field proto-range">
        <span class="field-label">Speed knob <output data-out="potRange">410</output></span>
        <input type="range" min="0" max="1023" step="1" value="410" data-in="pot" aria-label="Potentiometer speed knob" />
      </label>
      <div class="part-chips" role="group" aria-label="Parts of the clinostat">
        ${[...PARTS]
          .sort((a, b) => a.n - b.n)
          .map((p) => `<button class="part-chip" data-chip="${p.id}" aria-pressed="${p.id === 'pot'}"><b>${p.n}</b>${esc(p.short)}</button>`)
          .join('')}
      </div>
      <div class="proto-foot">
        <div class="info-card" aria-live="polite">
          <span class="info-num" data-out="infoNum">3</span>
          <div><h4 data-out="infoTitle">${esc(PARTS[2].title)}</h4><p data-out="infoText">${esc(PARTS[2].text)}</p></div>
        </div>
        <dl class="readouts readouts-chain">
          <div><dt>Knob (A0)</dt><dd data-out="pot">410</dd></div>
          <div><dt>Servo pulse</dt><dd data-out="us">1540 µs</dd></div>
          <div><dt>One turn</dt><dd data-out="turn">5.0 s</dd></div>
        </dl>
      </div>
    </div>
    <div class="proto-cards">
      <div class="gauge-card">
        <h3 class="card-label">Dish speed</h3>
        <svg class="gauge" viewBox="0 0 200 134" aria-hidden="true">
          <path class="gauge-track" d="M20 110 A80 80 0 0 1 180 110"/>
          <path class="gauge-band" data-gauge="band"/>
          <path class="gauge-fill" data-gauge="fill"/>
          <line class="gauge-needle" x1="100" y1="110" x2="100" y2="40" data-gauge="needle"/>
          <circle cx="100" cy="110" r="6" class="gauge-hub"/>
          <text x="20" y="132" class="gauge-tick" text-anchor="middle">0</text>
          <text x="180" y="132" class="gauge-tick" text-anchor="middle">30</text>
        </svg>
        <div class="gauge-read"><strong data-out="rpm">12.0</strong><span>RPM</span></div>
        <span class="verdict" data-out="verdict" data-tone="good">In the target zone</span>
      </div>
      <div class="serial-card">
        <header><h3 class="card-label">Serial monitor</h3><span class="live" data-out="live">Simulated</span></header>
        <pre class="serial" data-out="serial" aria-label="Serial output" role="log"></pre>
        <button class="btn btn-ghost btn-block" data-act="serial" hidden>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 2v6M15 2v6M7 8h10v4a5 5 0 0 1-10 0zM12 17v5"/></svg>
          <span>Connect my real clinostat (USB)</span>
        </button>
        <p class="serial-note" data-out="serialNote"></p>
      </div>
      <div class="tap-card">
        <h3 class="card-label">Tap-to-measure RPM</h3>
        <p class="muted">Check the real clinostat: tap each time the dish’s number passes the top.</p>
        <button class="tap-btn" data-act="tap" aria-label="Tap each time the dish completes a turn"><span>TAP</span><small class="kbd-hint">or press T</small></button>
        <div class="tap-read"><strong data-out="tapRpm">—</strong><span>RPM</span></div>
        <p class="tap-status" data-out="tapStatus">Tap at least 3 times.</p>
        <button class="btn btn-ghost btn-sm" data-act="tapReset">Reset</button>
      </div>
    </div>
  </div>

  <details class="wiring-card reveal" open>
    <summary><h3>Wiring</h3><span class="wiring-count">${WIRES.length} connections</span></summary>
    <p class="muted">Hover or tap a connection to light up its wire.</p>
    <ul class="wire-list">
      ${WIRES.map((w) => `<li data-wire="${w.id}" tabindex="0"><i style="background:${w.color}"></i><span><strong>${esc(w.from)}</strong> → ${esc(w.to)}<small>${esc(w.why)}</small></span></li>`).join('')}
    </ul>
  </details>

  <div class="code-card reveal">
    <header>
      <div><h3>The clinostat code</h3><p class="muted">Turns the knob position into motor speed, and reports it over USB.</p></div>
      <div class="code-actions">
        <button class="btn btn-ghost btn-sm" data-act="copy">Copy</button>
        <a class="btn btn-ghost btn-sm" data-act="download" download="clinostat.ino">Download .ino</a>
      </div>
    </header>
    <pre class="code" id="sketch-code" tabindex="0"><code>${highlightCode(sketchSource)}</code></pre>
    <button class="btn btn-ghost btn-sm code-more" data-act="code-more" aria-expanded="false" aria-controls="sketch-code">Show all ${sketchSource.trimEnd().split('\n').length} lines</button>
  </div>
  ${photos}`;
}

/* ---------- minimal Web Serial typings (not in lib.dom yet) ---------- */
interface SerialPortLike {
  open(o: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
}
interface SerialLike {
  requestPort(): Promise<SerialPortLike>;
}

export function initPrototype(): void {
  const root = $('#proto');
  // on a phone the wiring list is two screens long, so start it folded
  const wiring = document.querySelector<HTMLDetailsElement>('.wiring-card');
  if (wiring && window.matchMedia('(max-width: 720px)').matches) wiring.open = false;
  const svg = $<SVGSVGElement>('svg.twin', root);
  const knob = $<SVGGElement>('.tw-knob', svg);
  const knobRot = $<SVGGElement>('.tw-knob-rot', svg);
  const spin = $<SVGGElement>('.tw-spin', svg);
  const serialPre = $('[data-out="serial"]', root);
  const out = (k: string, r: ParentNode = root): HTMLElement => $(`[data-out="${k}"]`, r);

  const potRange = $<HTMLInputElement>('[data-in="pot"]', root);
  let pot = 410;
  let live = false;
  let liveRpm: number | null = null;
  let angle = 0;
  const lines: string[] = [];

  const current = (): { pot: number; us: number; rpm: number } => {
    const us = potToMicros(pot);
    return { pot, us, rpm: live && liveRpm !== null ? liveRpm : microsToRpm(us) };
  };

  /* gauge geometry: 0..30 RPM over a 180° arc */
  const arcPoint = (rpm: number, r = 80): [number, number] => {
    const a = Math.PI * (1 - Math.min(30, Math.max(0, rpm)) / 30);
    return [100 + Math.cos(a) * r, 110 - Math.sin(a) * r];
  };
  const arcPath = (r0: number, r1: number): string => {
    const [x0, y0] = arcPoint(r0);
    const [x1, y1] = arcPoint(r1);
    return `M${x0.toFixed(1)} ${y0.toFixed(1)} A80 80 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  };
  $('[data-gauge="band"]', root).setAttribute('d', arcPath(SWEET_SPOT_RPM[0], SWEET_SPOT_RPM[1]));

  const render = (): void => {
    const c = current();
    knobRot.setAttribute('transform', `rotate(${-135 + (c.pot / 1023) * 270} 450 400)`);
    knob.setAttribute('aria-valuenow', String(c.pot));
    potRange.value = String(c.pot);
    out('potRange').textContent = `${c.pot} → ${c.rpm.toFixed(1)} RPM`;
    knob.setAttribute('aria-valuetext', `${c.rpm.toFixed(1)} RPM`);
    out('pot').textContent = String(c.pot);
    out('us').textContent = `${c.us} µs`;
    out('rpm').textContent = c.rpm.toFixed(1);
    out('turn').textContent = c.rpm > 0.05 ? `${(60 / c.rpm).toFixed(1)} s` : '—';
    const v = VERDICT_TEXT[speedVerdict(c.rpm)];
    const ve = out('verdict');
    ve.textContent = v.label;
    ve.dataset.tone = v.tone;
    $('[data-gauge="fill"]', root).setAttribute('d', c.rpm > 0.05 ? arcPath(0, c.rpm) : '');
    const [nx, ny] = arcPoint(c.rpm, 66);
    const needle = $('[data-gauge="needle"]', root);
    needle.setAttribute('x2', nx.toFixed(1));
    needle.setAttribute('y2', ny.toFixed(1));
  };

  const setPot = (v: number): void => {
    pot = Math.max(0, Math.min(1023, Math.round(v)));
    render();
  };

  /* knob dragging */
  const toSvg = (e: PointerEvent): { x: number; y: number } => {
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const m = svg.getScreenCTM();
    const p = m ? pt.matrixTransform(m.inverse()) : pt;
    return { x: p.x, y: p.y };
  };
  let dragging = false;
  const fromPointer = (e: PointerEvent): void => {
    const p = toSvg(e);
    let deg = (Math.atan2(p.x - 450, -(p.y - 400)) * 180) / Math.PI; // 0 = up, + = clockwise
    deg = Math.max(-135, Math.min(135, deg));
    setPot(((deg + 135) / 270) * 1023);
  };
  knob.addEventListener('pointerdown', (e) => {
    if (live) return;
    dragging = true;
    knob.setPointerCapture(e.pointerId);
    fromPointer(e);
    showPart('pot');
  });
  knob.addEventListener('pointermove', (e) => dragging && fromPointer(e));
  knob.addEventListener('pointerup', () => (dragging = false));
  knob.addEventListener('pointercancel', () => (dragging = false));
  knob.addEventListener('keydown', (e) => {
    if (live) return;
    const step = { ArrowUp: 16, ArrowRight: 16, ArrowDown: -16, ArrowLeft: -16, PageUp: 128, PageDown: -128 } as Record<string, number>;
    if (e.key in step) setPot(pot + step[e.key]);
    else if (e.key === 'Home') setPot(0);
    else if (e.key === 'End') setPot(1023);
    else return;
    e.preventDefault();
  });

  potRange.addEventListener('input', () => {
    if (!live) setPot(Number(potRange.value));
  });

  /* parts info */
  const showPart = (id: string): void => {
    const p = PARTS.find((x) => x.id === id);
    if (!p) return;
    out('infoNum').textContent = String(p.n);
    out('infoTitle').textContent = p.title;
    out('infoText').textContent = p.text;
    $$('.tw-part', svg).forEach((g) => g.classList.toggle('is-active', g.dataset.part === id));
    $$('.tw-hot', svg).forEach((g) => g.classList.toggle('is-active', g.dataset.hot === id));
    $$('.part-chip', root).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.chip === id)));
  };
  $$<HTMLButtonElement>('.part-chip', root).forEach((b) => b.addEventListener('click', () => showPart(b.dataset.chip!)));
  $$('.tw-hot', svg).forEach((g) => {
    g.addEventListener('click', () => showPart(g.dataset.hot!));
    g.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        showPart(g.dataset.hot!);
      }
    });
  });

  /* wires */
  const lightWire = (id: string | null): void => {
    svg.classList.toggle('has-wire', id !== null);
    $$('.tw-wire', svg).forEach((g) => g.classList.toggle('is-lit', g.dataset.wire === id));
    $$('.wire-list li').forEach((li) => li.classList.toggle('is-lit', li.dataset.wire === id));
  };
  $$('.wire-list li').forEach((li) => {
    li.addEventListener('pointerenter', () => lightWire(li.dataset.wire!));
    li.addEventListener('pointerleave', () => lightWire(null));
    li.addEventListener('focus', () => lightWire(li.dataset.wire!));
    li.addEventListener('blur', () => lightWire(null));
    li.addEventListener('click', () => lightWire(li.dataset.wire!));
  });
  $$('.tw-wire', svg).forEach((g) => {
    g.addEventListener('pointerenter', () => lightWire(g.dataset.wire!));
    g.addEventListener('pointerleave', () => lightWire(null));
  });

  /* serial monitor (simulated, or live) */
  const pushLine = (s: string): void => {
    lines.push(s);
    if (lines.length > 7) lines.shift();
    serialPre.textContent = lines.join('\n');
  };
  // like the Arduino IDE's serial monitor with timestamps switched on
  const started = performance.now();
  setInterval(() => {
    if (live || document.hidden) return;
    const c = current();
    const sec = (performance.now() - started) / 1000;
    const stamp = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${(sec % 60).toFixed(2).padStart(5, '0')}`;
    // a real analogRead wobbles by a count or two, so the log does too
    const pot = Math.max(0, Math.min(1023, c.pot + Math.round(Math.random() * 2 - 1)));
    pushLine(`${stamp} -> pot=${pot} us=${c.us} rpm=${c.rpm.toFixed(1)}`);
  }, 250);

  const serialBtn = $<HTMLButtonElement>('[data-act="serial"]', root);
  const nav = navigator as Navigator & { serial?: SerialLike };
  const touchOnly = window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(pointer: fine)').matches;
  if (nav.serial && window.isSecureContext && !touchOnly) {
    serialBtn.hidden = false;
    out('serialNote').textContent = 'Plug the Arduino into this computer with USB (running the code below), then connect.';
  } else {
    out('serialNote').textContent = touchOnly
      ? 'To connect the real clinostat, open this page in Chrome or Edge on a laptop.'
      : 'Tip: open this page in Chrome or Edge on a laptop to connect the real clinostat over USB.';
  }
  let port: SerialPortLike | null = null;
  let reader: ReadableStreamDefaultReader<string> | null = null;
  const disconnect = async (): Promise<void> => {
    live = false;
    liveRpm = null;
    try {
      await reader?.cancel();
    } catch {
      /* already closed */
    }
    try {
      await port?.close();
    } catch {
      /* already closed */
    }
    port = null;
    reader = null;
    root.classList.remove('is-live');
    out('live').textContent = 'Simulated';
    $('span', serialBtn).textContent = 'Connect my real clinostat (USB)';
    render();
  };
  serialBtn.addEventListener('click', async () => {
    if (live) {
      await disconnect();
      return;
    }
    try {
      port = await nav.serial!.requestPort();
      await port.open({ baudRate: 9600 });
      if (!port.readable) throw new Error('Port not readable');
      live = true;
      root.classList.add('is-live');
      out('live').textContent = 'LIVE';
      $('span', serialBtn).textContent = 'Disconnect';
      lines.length = 0;
      pushLine('Connected! Waiting for data…');
      const decoded = port.readable.pipeThrough(new TextDecoderStream() as unknown as ReadableWritablePair<string, Uint8Array>);
      reader = decoded.getReader();
      let buf = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        let idx: number;
        while ((idx = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, idx).trim();
          buf = buf.slice(idx + 1);
          if (!line) continue;
          pushLine(line);
          const d = parseSerialLine(line);
          if (!d) continue;
          if (d.pot !== undefined) pot = Math.max(0, Math.min(1023, d.pot));
          if (d.rpm !== undefined) liveRpm = d.rpm;
          else if (d.us !== undefined) liveRpm = microsToRpm(d.us);
          render();
        }
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'NotFoundError')) {
        pushLine(`Could not connect: ${(err as Error).message}`);
      }
    } finally {
      if (live) await disconnect();
    }
  });

  /* tap timer */
  const taps: number[] = [];
  const tapBtn = $<HTMLButtonElement>('[data-act="tap"]');
  const tap = (): void => {
    const now = performance.now();
    if (taps.length && now - taps[taps.length - 1] > 30_000) taps.length = 0;
    taps.push(now);
    if (taps.length > 7) taps.shift();
    tapBtn.classList.remove('is-tapped');
    void tapBtn.offsetWidth;
    tapBtn.classList.add('is-tapped');
    if (taps.length < 3) {
      out('tapStatus', document).textContent = taps.length === 1 ? 'Keep going…' : 'One more…';
      return;
    }
    const intervals = taps.slice(1).map((t, i) => t - taps[i]);
    const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
    const rpm = 60_000 / avg;
    out('tapRpm', document).textContent = rpm.toFixed(1);
    const v = VERDICT_TEXT[speedVerdict(rpm)];
    out('tapStatus', document).textContent = `${v.label}. ${intervals.length} turns averaged, ${fmt(avg / 1000, 1)} s each.`;
  };
  tapBtn.addEventListener('click', tap);
  $('[data-act="tapReset"]').addEventListener('click', () => {
    taps.length = 0;
    out('tapRpm', document).textContent = '–';
    out('tapStatus', document).textContent = 'Tap at least 3 times.';
  });
  document.addEventListener('keydown', (e) => {
    if ((e.key === 't' || e.key === 'T') && !e.metaKey && !e.ctrlKey && !(e.target as HTMLElement).closest('input,textarea,select')) {
      const r = tapBtn.getBoundingClientRect();
      if (r.bottom > 0 && r.top < window.innerHeight) tap();
    }
  });

  /* code copy / download */
  const dl = $<HTMLAnchorElement>('[data-act="download"]');
  const moreBtn = $<HTMLButtonElement>('[data-act="code-more"]');
  const moreLabel = moreBtn.textContent ?? '';
  moreBtn.addEventListener('click', () => {
    const open = moreBtn.closest('.code-card')!.classList.toggle('is-open');
    moreBtn.setAttribute('aria-expanded', String(open));
    moreBtn.textContent = open ? 'Show less' : moreLabel;
  });
  dl.href = URL.createObjectURL(new Blob([sketchSource], { type: 'text/plain' }));
  $('[data-act="copy"]').addEventListener('click', async (e) => {
    const b = e.currentTarget as HTMLButtonElement;
    try {
      await navigator.clipboard.writeText(sketchSource);
      b.textContent = 'Copied!';
    } catch {
      b.textContent = 'Select & copy';
    }
    setTimeout(() => (b.textContent = 'Copy'), 1800);
  });

  /* spin the dish at the real speed */
  visibleLoop(root, (dt) => {
    const c = current();
    angle = (angle + dt * c.rpm * 6) % 360; // rpm × 360° / 60 s
    spin.setAttribute('transform', `rotate(${angle.toFixed(2)} ${C.x} ${C.y})`);
  });

  showPart('pot');
  render();
}
