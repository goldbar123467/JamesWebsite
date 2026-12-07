/**
 * Markup for every section of the page. Text comes from ../content.ts.
 */
import {
  abstract,
  background,
  conclusion,
  futureDirections,
  hypothesis,
  materials,
  measurements,
  observations,
  procedure,
  question,
  resultPhotos,
  site,
  takeaways,
} from '../content';
import { esc } from '../lib/dom';
import { icon } from '../lib/icons';
import { DEFAULT_PARAMS, makeDishes, simulateAll, statsAt } from '../physics/plantModel';
import { dishSvg } from '../sims/dishSvg';
import { DISH_COLORS, experimentMarkup } from '../sims/experimentSim';
import { orbitSimMarkup } from '../sims/orbitSim';
import { prototypeMarkup } from '../sims/prototypeSim';
import { statolithMarkup } from '../sims/statolithSim';

export interface NavItem {
  id: string;
  label: string;
}

export const NAV: NavItem[] = [
  { id: 'abstract', label: 'Abstract' },
  { id: 'question', label: 'Question' },
  { id: 'research', label: 'Research' },
  { id: 'clinostat', label: 'Clinostat' },
  { id: 'prototype', label: 'Prototype' },
  { id: 'procedure', label: 'Procedure' },
  { id: 'experiment', label: 'Experiment' },
  { id: 'results', label: 'Results' },
  { id: 'conclusion', label: 'Conclusion' },
  { id: 'future', label: 'Future' },
];

const head = (num: string, kicker: string, title: string, lede?: string): string => `
  <header class="section-head reveal">
    <span class="section-num" aria-hidden="true">${num}</span>
    <div class="section-heading">
      <p class="kicker">${esc(kicker)}</p>
      <h2 class="section-title">${esc(title)}</h2>
    </div>
    ${lede ? `<p class="section-lede">${lede}</p>` : ''}
  </header>`;

/* ───────────── nav ───────────── */
export function navMarkup(): string {
  return `
  <div class="scroll-progress" aria-hidden="true"><i></i></div>
  <header class="nav" id="nav">
    <a class="brand" href="#top" aria-label="Back to top">
      <span class="brand-mark" aria-hidden="true"><i></i></span>
      <span class="brand-text">James’s <span>Gravity</span></span>
    </a>
    <nav aria-label="Sections">
      <ul class="nav-links">
        ${NAV.map((n) => `<li><a href="#${n.id}" data-nav="${n.id}">${esc(n.label)}</a></li>`).join('')}
      </ul>
    </nav>
    <div class="nav-actions">
      <button class="icon-btn" data-act="share" aria-label="Show QR code to open this site on a phone" title="QR code">${icon('qr')}</button>
      <button class="icon-btn" data-act="kiosk" aria-label="Start kiosk mode (auto-tour for the science fair table)" title="Kiosk mode (K)">${icon('kiosk')}</button>
      <button class="icon-btn nav-toggle" aria-label="Open menu" aria-expanded="false">${icon('menu')}</button>
    </div>
  </header>`;
}

/* ───────────── hero ───────────── */
export function heroMarkup(): string {
  let i = 0;
  const letters = site.title
    .toUpperCase()
    .split(/\s+/)
    .map((word) => `<span class="hero-word">${[...word].map((c) => `<span style="--i:${i++}">${esc(c)}</span>`).join('')}</span>`)
    .join(' ');
  return `
  <section class="hero" id="top" aria-label="Introduction">
    <canvas class="hero-canvas" aria-hidden="true"></canvas>
    <div class="hero-fallback" aria-hidden="true"></div>
    <div class="hero-vignette" aria-hidden="true"></div>
    <div class="hero-content">
      <p class="eyebrow"><span class="pill">${esc(site.projectLabel)}</span><span>by ${esc(site.student)}</span></p>
      <h1 class="hero-title" aria-label="${esc(site.title)}"><span class="hero-title-inner" aria-hidden="true">${letters}</span></h1>
      <p class="hero-sub">${esc(site.subtitle)}</p>
      <p class="hero-typed" aria-live="off"><span data-typed></span><span class="caret" aria-hidden="true"></span></p>
      <div class="hero-cta">
        <a class="btn btn-primary btn-lg" href="#experiment">${icon('play')}Watch the experiment</a>
        <a class="btn btn-ghost btn-lg" href="#prototype">${icon('chip')}Meet the prototype</a>
      </div>
    </div>
    <div class="hero-gravity">
      <button class="gswitch" role="switch" aria-checked="false" aria-label="Earth gravity">
        <span class="gswitch-track"><span class="gswitch-thumb"></span></span>
        <span class="gswitch-text"><span class="gswitch-label">Earth gravity</span><span class="gswitch-state">OFF</span></span>
      </button>
      <div class="g-read" aria-live="polite"><strong data-g>0.00</strong><span>g</span></div>
    </div>
    <div class="hero-hud" aria-hidden="true">
      <span class="hud-corner tl"></span><span class="hud-corner tr"></span><span class="hud-corner bl"></span><span class="hud-corner br"></span>
      <div class="hud-line"><i></i>CLINOSTAT · 12 RPM</div>
      <div class="hud-line"><i></i>SPECIMEN · <em>Lepidium sativum</em> (cress)</div>
    </div>
    <a class="scroll-cue" href="#abstract" aria-label="Scroll to the abstract"><span></span></a>
  </section>`;
}

/* ───────────── abstract ───────────── */
function abstractSection(): string {
  return `
  <section class="section" id="abstract">
    ${head('01', 'Abstract', 'My Abstract')}
    <div class="abstract-grid">
      <p class="lead reveal">${esc(abstract)}</p>
      <div class="stats reveal">
        <div class="stat"><span class="stat-val"><span data-count="90">0</span>%</span><span class="stat-label">of Earth’s gravity still pulls on the ISS</span></div>
        <div class="stat"><span class="stat-val"><span data-count="17500">0</span></span><span class="stat-label">mph: the speed that keeps it “missing” Earth</span></div>
        <div class="stat"><span class="stat-val">20–25<small>s</small></span><span class="stat-label">of weightlessness per parabolic flight</span></div>
        <div class="stat"><span class="stat-val">10–15</span><span class="stat-label">RPM: how fast my clinostat turns</span></div>
      </div>
    </div>
  </section>`;
}

/* ───────────── question + hypothesis ───────────── */
function questionSection(): string {
  const runs = simulateAll(makeDishes(12, 'backup'), DEFAULT_PARAMS);
  const KEY = /^(microgravity|plants|normal|gravity)\W*$/i;
  const words = question
    .split(' ')
    .map((w, i) => `<span style="--i:${i}"${KEY.test(w) ? ' class="hl"' : ''}>${esc(w)}</span>`)
    .join(' ');
  return `
  <section class="section" id="question">
    ${head('02', 'The question', 'My Question')}
    <blockquote class="big-question reveal"><p>${words}</p></blockquote>
    <div class="hypo" id="hypothesis">
      ${head('03', 'The hypothesis', 'My Hypothesis')}
      <div class="hypo-grid">
        <div class="hypo-card reveal">
          <p class="hypo-if">${esc(hypothesis.ifThen)}</p>
          <p class="hypo-because"><span class="tag">Because</span>${esc(hypothesis.because)}</p>
        </div>
        <div class="predictions reveal">
          ${hypothesis.predictions
            .map((p, i) => {
              const run = runs[p.dish - 1];
              return `
            <figure class="prediction" style="--dish:${DISH_COLORS[i]}">
              ${dishSvg(run, DEFAULT_PARAMS.hours, `Predicted dish ${p.dish}: ${p.label}`, { spinDeg: p.dish === 3 ? 25 : 0 })}
              <figcaption><strong>#${p.dish} ${esc(p.label)}</strong><span>${esc(p.text)}</span></figcaption>
            </figure>`;
            })
            .join('')}
          <p class="fine">Predicted dishes drawn by the computer model (see the Experiment section).</p>
        </div>
      </div>
    </div>
  </section>`;
}

/* ───────────── background research ───────────── */
function researchSection(): string {
  const ways = [
    { name: 'Drop tower', secs: 5, label: '≈ 5 s', note: 'A capsule falls down a tall shaft (NASA’s tallest gives about 5 s).' },
    { name: 'Parabolic flight', secs: 25, label: '20–25 s', note: 'A plane flies up-and-over arcs; passengers float at the top of each one.' },
    { name: 'Clinostat (simulated)', secs: 3.5 * 86400, label: 'days', note: 'Doesn’t remove gravity: keeps turning so its direction averages out. Great for slow-growing plants.' },
    { name: 'Space station', secs: 182 * 86400, label: 'months', note: 'Real, continuous free fall. Astronauts often stay about 6 months.' },
  ];
  const max = Math.log10(ways[3].secs);
  const min = 0; // log10(1 s)
  return `
  <section class="section" id="research">
    ${head('04', 'Background', 'My Background Research', esc(background.definition))}
    <div class="fact-grid">
      ${background.facts
        .map(
          (f, i) => `
        <article class="fact reveal" style="--d:${i * 80}ms">
          <span class="fact-icon">${icon(f.icon)}</span>
          <h3>${esc(f.title)}</h3>
          <p>${esc(f.body)}</p>
        </article>`,
        )
        .join('')}
    </div>
    ${orbitSimMarkup()}
    <div class="ways reveal">
      <div class="ways-head">
        <h3>How long can each method make microgravity?</h3>
        <p class="muted">Log scale: each step to the right is 10× longer.</p>
      </div>
      <div class="ways-chart" role="list">
        ${ways
          .map(
            (w) => `
          <div class="way" role="listitem" tabindex="0" aria-label="${esc(w.name)}: ${esc(w.label)}. ${esc(w.note)}">
            <span class="way-name">${esc(w.name)}</span>
            <span class="way-track"><span class="way-bar${w.name.startsWith('Clinostat') ? ' is-sim' : ''}" style="--w:${(((Math.log10(w.secs) - min) / (max - min)) * 100).toFixed(1)}%"></span><span class="way-val">${esc(w.label)}</span></span>
            <span class="way-note">${esc(w.note)}</span>
          </div>`,
          )
          .join('')}
        <div class="way-axis" aria-hidden="true">${[
          ['1 s', 1],
          ['1 min', 60],
          ['1 hour', 3600],
          ['1 day', 86400],
          ['1 month', 30 * 86400],
        ]
          .map(([l, s]) => `<span style="left:${(((Math.log10(Number(s)) - min) / (max - min)) * 100).toFixed(1)}%">${l}</span>`)
          .join('')}</div>
      </div>
    </div>
  </section>`;
}

/* ───────────── clinostat explainer ───────────── */
function clinostatSection(): string {
  return `
  <section class="section" id="clinostat">
    ${head('05', 'How it works', 'Tricking a Plant on Earth', 'A clinostat can’t switch gravity off. Instead it keeps turning the plant, so “down” never stays in one place long enough for the plant to notice.')}
    ${statolithMarkup()}
  </section>`;
}

/* ───────────── prototype ───────────── */
function prototypeSection(): string {
  return `
  <section class="section" id="prototype">
    ${head('06', 'The build', 'My Prototype', 'A working virtual twin of my clinostat. It uses the same numbers as the real Arduino code, and it can connect to the real one over USB.')}
    ${prototypeMarkup()}
  </section>`;
}

/* ───────────── materials ───────────── */
function materialsSection(): string {
  return `
  <section class="section" id="materials">
    ${head('07', 'What I used', 'My Materials')}
    <div class="materials">
      ${materials
        .map(
          (g, gi) => `
        <article class="mat-group reveal" style="--d:${gi * 90}ms">
          <header><span class="fact-icon">${icon(g.icon)}</span><h3>${esc(g.group)}</h3><span class="count">${g.items.length}</span></header>
          <ul>${g.items.map((m) => `<li><span>${esc(m.name)}</span>${m.note ? `<small>${esc(m.note)}</small>` : ''}</li>`).join('')}</ul>
        </article>`,
        )
        .join('')}
    </div>
  </section>`;
}

/* ───────────── procedure ───────────── */
function procedureSection(): string {
  let n = 0;
  return `
  <section class="section" id="procedure">
    ${head('08', 'Step by step', 'My Procedure')}
    <div class="phase-tabs reveal" role="tablist" aria-label="Procedure steps">
      ${procedure
        .map(
          (p, i) => `<button role="tab" id="tab-${i}" aria-controls="phase-${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${icon(p.icon)}<span><small>${esc(p.phase)}</small>${esc(p.title)}</span></button>`,
        )
        .join('')}
    </div>
    ${procedure
      .map(
        (p, i) => `
      <div class="phase" role="tabpanel" id="phase-${i}" aria-labelledby="tab-${i}" ${i === 0 ? '' : 'hidden'}>
        <ol class="steps">
          ${p.steps
            .map((s) => {
              n++;
              return `<li class="step"><span class="step-num">${n}</span><div><h4>${esc(s.title)}</h4><p>${esc(s.text)}</p></div></li>`;
            })
            .join('')}
        </ol>
        ${
          i === 1
            ? `<div class="agar-calc">
                <h4>${icon('flask')} Agar calculator</h4>
                <label>Dishes <input type="number" min="1" max="40" value="4" data-in="dishes" /></label>
                <p><strong data-out="water">100 mL</strong> water + <strong data-out="agar">1.5 g</strong> agar-agar powder</p>
                <p class="fine">Same ratio as the procedure: 1.5 g per 100 mL, about 25 mL per half-full dish.</p>
              </div>`
            : ''
        }
      </div>`,
      )
      .join('')}
  </section>`;
}

/* ───────────── experiment ───────────── */
function experimentSection(): string {
  return `
  <section class="section section-wide" id="experiment">
    ${head('09', 'Simulation', 'Run the Experiment', 'All four dishes from the procedure, as a time-lapse. Dish #2 is turned 90° once its roots reach about 1 cm, just like in Step 3.')}
    ${experimentMarkup()}
  </section>`;
}

/* ───────────── results ───────────── */
function resultsSection(): string {
  const runs = simulateAll(makeDishes(12, 'backup'), DEFAULT_PARAMS);
  const pred = runs.slice(0, 3).map((r, i) => {
    const s = statsAt(r, DEFAULT_PARAMS.hours);
    return `<tr><th scope="row"><i class="swatch" style="background:${DISH_COLORS[i]}"></i>#${i + 1} ${esc(r.config.short)}</th><td>${s.meanRootMm.toFixed(0)} mm</td><td>${Math.round(s.agreement * 100)}%</td><td>${esc(hypothesis.predictions[i].text)}</td></tr>`;
  });
  const measured = measurements.length
    ? `<div class="measured reveal" id="measured"></div>`
    : import.meta.env.DEV
      ? `<div class="dev-note">Dev tip: add your real root measurements to <code>measurements</code> in <code>src/content.ts</code>. Charts and a table appear here automatically. This note only shows while developing.</div>`
      : '';
  const photos = resultPhotos.length
    ? `<div class="gallery reveal">${resultPhotos.map((p) => `<figure class="gallery-item"><img src="${esc(p.src)}" alt="${esc(p.alt)}" loading="lazy" /><figcaption>${esc(p.caption)}</figcaption></figure>`).join('')}</div>`
    : '';
  return `
  <section class="section" id="results">
    ${head('10', 'What happened', 'My Results')}
    <div class="results-grid">
      <div class="observation reveal">
        <span class="fact-icon">${icon('sprout')}</span>
        <p class="kicker">My observation</p>
        ${observations.map((o) => `<p class="obs-text">“${esc(o)}”</p>`).join('')}
        <p class="muted">See the real dishes and the model at the table, side by side.</p>
      </div>
      <div class="howto reveal">
        <h3>How to read the dishes</h3>
        <ul class="howto-list">
          <li>${icon('ruler')}<span><strong>Root length.</strong> Measure each root from the seed to the tip with a ruler.</span></li>
          <li>${icon('compass')}<span><strong>Root direction.</strong> Do the roots point the same way (toward “down”) or every which way?</span></li>
          <li>${icon('camera')}<span><strong>Compare.</strong> Line up photos of dish #1, #2 and #3 taken at the same hour.</span></li>
        </ul>
      </div>
    </div>
    ${measured}
    ${photos}
    <div class="pred-table reveal">
      <h3>What the model predicts at hour ${DEFAULT_PARAMS.hours}</h3>
      <div class="table-scroll">
        <table>
          <thead><tr><th scope="col">Dish</th><th scope="col">Avg root length</th><th scope="col">Roots pointing the same way</th><th scope="col">What it looks like</th></tr></thead>
          <tbody>${pred.join('')}</tbody>
        </table>
      </div>
      <p class="fine">Model predictions, not measurements. <a href="#experiment">Run the simulation</a> to watch them grow.</p>
    </div>
  </section>`;
}

/* ───────────── conclusion ───────────── */
function conclusionSection(): string {
  return `
  <section class="section" id="conclusion">
    ${head('11', 'What it means', 'My Conclusion')}
    <div class="conclusion-grid">
      <p class="lead reveal">${esc(conclusion)}</p>
      <div class="takeaways">
        ${takeaways.map((t, i) => `<article class="takeaway reveal" style="--d:${i * 80}ms"><span class="takeaway-n">${i + 1}</span><h3>${esc(t.title)}</h3><p>${esc(t.text)}</p></article>`).join('')}
      </div>
    </div>
  </section>`;
}

/* ───────────── future ───────────── */
function futureSection(): string {
  return `
  <section class="section" id="future">
    ${head('12', 'What’s next', 'My Future Directions', esc(futureDirections.summary))}
    <div class="future-grid">
      ${futureDirections.cards.map((c, i) => `<article class="future-card reveal" style="--d:${i * 80}ms"><span class="fact-icon">${icon(c.icon)}</span><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p></article>`).join('')}
    </div>
    <div class="next reveal">
      <h3>${icon('bulb')} If I did this again…</h3>
      <ol>${futureDirections.nextExperiments.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
    </div>
  </section>`;
}

/* ───────────── quiz ───────────── */
function quizSection(): string {
  return `
  <section class="section" id="quiz">
    ${head('13', 'Your turn', 'Quick Quiz', 'Five questions. How much microgravity did you pick up?')}
    <div class="quiz reveal" id="quiz-root"></div>
  </section>`;
}

/* ───────────── footer ───────────── */
export function footerMarkup(): string {
  return `
  <footer class="footer">
    <div class="footer-inner">
      <div>
        <p class="footer-title">Microgravity &amp; Plant Growth</p>
        <p class="muted">A science fair project by ${esc(site.student)}. Built with TypeScript and Vite.</p>
      </div>
      <div class="footer-actions">
        <button class="btn btn-ghost btn-sm" data-act="share">${icon('qr')}QR code</button>
        <button class="btn btn-ghost btn-sm" data-act="kiosk">${icon('kiosk')}Kiosk mode</button>
        <a class="btn btn-ghost btn-sm" href="#top">${icon('up')}Back to top</a>
      </div>
    </div>
  </footer>

  <dialog class="share-dialog" id="share-dialog" aria-labelledby="share-title">
    <form method="dialog">
      <button class="icon-btn dialog-close" aria-label="Close">${icon('x')}</button>
    </form>
    <h2 id="share-title">Explore on your phone</h2>
    <p class="muted">Scan to open this project and try the simulations yourself.</p>
    <canvas class="qr" width="260" height="260" aria-label="QR code"></canvas>
    <p class="share-url" data-out="url"></p>
  </dialog>

  <div class="kiosk-bar" aria-live="polite">
    <span class="kiosk-dot"></span><span>Kiosk mode: touring the project</span>
    <canvas class="kiosk-qr" width="96" height="96" aria-hidden="true"></canvas>
    <button class="btn btn-ghost btn-sm" data-act="kiosk-exit">Exit (Esc)</button>
  </div>`;
}

export function mainMarkup(): string {
  return [
    abstractSection(),
    questionSection(),
    researchSection(),
    clinostatSection(),
    prototypeSection(),
    materialsSection(),
    procedureSection(),
    experimentSection(),
    resultsSection(),
    conclusionSection(),
    futureSection(),
    quizSection(),
  ].join('');
}
