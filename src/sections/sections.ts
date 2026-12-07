/**
 * Markup for every section of the page. Text comes from ../content.ts.
 */
import {
  abstract,
  background,
  finding,
  futureDirections,
  heroSummary,
  hypothesis,
  materials,
  measurements,
  observations,
  procedure,
  question,
  resultPhotos,
  site,
  sources,
  thanks,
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
  /** shown only in the phone/tablet menu (the desktop bar has no room) */
  menuOnly?: boolean;
}

export const NAV: NavItem[] = [
  { id: 'abstract', label: 'Abstract' },
  { id: 'question', label: 'Question' },
  { id: 'research', label: 'Research' },
  { id: 'clinostat', label: 'Clinostat' },
  { id: 'prototype', label: 'Prototype' },
  { id: 'materials', label: 'Materials', menuOnly: true },
  { id: 'procedure', label: 'Procedure' },
  { id: 'experiment', label: 'Experiment' },
  { id: 'results', label: 'Results' },
  { id: 'conclusion', label: 'Conclusion' },
  { id: 'future', label: 'Future' },
  { id: 'quiz', label: 'Quiz' },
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
        ${NAV.map((n) => `<li${n.menuOnly ? ' class="menu-only"' : ''}><a href="#${n.id}" data-nav="${n.id}">${esc(n.label)}</a></li>`).join('')}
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
      <p class="hero-summary">${esc(heroSummary)}</p>
      <div class="hero-cta">
        <a class="btn btn-primary btn-lg" href="#experiment">${icon('play')}Watch the simulation</a>
        <a class="btn btn-ghost btn-lg" href="#prototype">${icon('chip')}Meet the prototype</a>
      </div>
    </div>
    <div class="hero-gravity">
      <button class="gswitch" role="switch" aria-checked="false" aria-label="Earth gravity">
        <span class="gswitch-track"><span class="gswitch-thumb"></span></span>
        <span class="gswitch-text"><span class="gswitch-label">Earth gravity</span><span class="gswitch-state">OFF</span></span>
      </button>
      <div class="g-read" aria-live="polite"><strong data-g>0.00</strong><span>g</span></div>
      <p class="g-hint">Flip it and watch the floating seeds fall.</p>
    </div>
    <div class="hero-hud" aria-hidden="true">
      <span class="hud-corner tl"></span><span class="hud-corner tr"></span><span class="hud-corner bl"></span><span class="hud-corner br"></span>
    </div>
    <a class="scroll-cue" href="#abstract" aria-label="Scroll to the abstract"><span></span></a>
  </section>`;
}

/* ───────────── abstract ───────────── */
function abstractSection(): string {
  return `
  <section class="section" id="abstract">
    ${head('01', 'In one minute', 'My Abstract')}
    <div class="abstract-grid">
      <p class="lead reveal">${esc(abstract)}</p>
      <div class="stats reveal">
        <div class="stat"><span class="stat-val"><span data-count="4">0</span></span><span class="stat-label">petri dishes, one kept as a spare</span></div>
        <div class="stat"><span class="stat-val"><span data-count="9">0</span></span><span class="stat-label">cress seeds per dish</span></div>
        <div class="stat"><span class="stat-val"><span data-count="12">0</span><small>RPM</small></span><span class="stat-label">clinostat speed: one turn every 5&nbsp;s</span></div>
        <div class="stat"><span class="stat-val"><span data-count="${DEFAULT_PARAMS.hours}">0</span></span><span class="stat-label">hours of growing, checked every hour</span></div>
      </div>
    </div>
  </section>`;
}

/* ───────────── question + hypothesis ───────────── */
function questionSection(): string {
  const runs = simulateAll(makeDishes(12, 'backup'), DEFAULT_PARAMS);
  // highlight the two things being compared
  const words = question.split(' ');
  const cls = (w: string, i: number): string => {
    if (/^microgravity\W*$/i.test(w)) return ' class="hl"';
    if (/^normal$/i.test(w) || (/^gravity\W*$/i.test(w) && /^normal$/i.test(words[i - 1] ?? ''))) return ' class="hl hl-2"';
    return '';
  };
  const qWords = words.map((w, i) => `<span style="--i:${i}"${cls(w, i)}>${esc(w)}</span>`).join(' ');
  return `
  <section class="section" id="question">
    ${head('02', 'What I wanted to find out', 'My Question')}
    <blockquote class="big-question reveal"><p>${qWords}</p></blockquote>
    <div class="hypo" id="hypothesis">
      ${head('03', 'What I predicted', 'My Hypothesis')}
      <div class="hypo-grid">
        <div class="hypo-card reveal">
          <p class="hypo-if">${esc(hypothesis.ifThen)}</p>
          <div class="hypo-why">
            <p class="hypo-label">Because</p>
            <p class="hypo-because">${esc(hypothesis.because)}</p>
          </div>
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
          <p class="fine">Predicted dishes drawn by the computer model (see the Experiment section). Dish #4 is kept as a spare.</p>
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
    { name: 'Clinostat (simulated)', secs: (80 / 24) * 86400, label: '≈ 3 days (my run)', note: 'Doesn’t remove gravity: keeps turning so its direction averages out. Great for slow-growing plants.' },
    { name: 'Space station', secs: 182 * 86400, label: '≈ 6 months', note: 'Real, continuous free fall. Astronauts often stay about 6 months.' },
  ];
  const max = Math.log10(365 * 86400); // axis runs from 1 second to 1 year
  const min = 0; // log10(1 s)
  return `
  <section class="section" id="research">
    ${head('04', 'The science behind it', 'My Background Research', esc(background.definition))}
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
        <p class="muted">Log scale: each step to the right is about 10× longer.</p>
        <p class="ways-legend"><span><i class="lg-real"></i>Real free fall</span><span><i class="lg-sim"></i>Simulated (gravity still there)</span></p>
      </div>
      <div class="ways-chart" role="list">
        ${ways
          .map(
            (w) => `
          <div class="way" role="listitem" tabindex="0" aria-label="${esc(w.name)}: ${esc(w.label)}. ${esc(w.note)}">
            <span class="way-name">${esc(w.name)}</span>
            <span class="way-track" style="--f:${((Math.log10(w.secs) - min) / (max - min)).toFixed(3)}"><span class="way-bar${w.name.startsWith('Clinostat') ? ' is-sim' : ''}"></span><span class="way-val">${esc(w.label)}</span></span>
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
          ['1 year', 365 * 86400],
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
          ${
            g.spare?.length
              ? `<details class="spare"><summary>Also in the kit, not used in this build (${g.spare.length})</summary><ul>${g.spare.map((m) => `<li><span>${esc(m.name)}</span></li>`).join('')}</ul></details>`
              : ''
          }
        </article>`,
        )
        .join('')}
    </div>
  </section>`;
}

/* ───────────── procedure ───────────── */
function procedureSection(): string {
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
            .map((s, n) => `<li class="step"><span class="step-num">${n + 1}</span><div><h4>${esc(s.title)}</h4><p>${esc(s.text)}</p></div></li>`)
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
  <section class="section" id="experiment">
    ${head('09', 'Simulation', 'Run the Experiment', 'A computer-simulated time-lapse of all four dishes from my procedure. Dish #2 is turned 90° once its roots reach about 1 cm, just like in Step 3.')}
    ${experimentMarkup()}
  </section>`;
}

/* ───────────── results ───────────── */
const finalRuns = (): ReturnType<typeof simulateAll> => simulateAll(makeDishes(12, 'backup'), DEFAULT_PARAMS);

function resultsSection(): string {
  const runs = finalRuns();
  const H = DEFAULT_PARAMS.hours;
  const cards = runs.slice(0, 3).map((r, i) => {
    const st = statsAt(r, H);
    const pct = Math.round(st.agreement * 100);
    return `
      <article class="pred-card reveal" style="--dish:${DISH_COLORS[i]};--d:${i * 80}ms">
        ${dishSvg(r, H, `Model dish ${i + 1} at hour ${H}`, { spinDeg: i === 2 ? 25 : 0 })}
        <h4><span class="dish-badge">#${i + 1}</span>${esc(r.config.short)}</h4>
        <dl>
          <div><dt>Avg root</dt><dd>${st.meanRootMm.toFixed(0)}<small> mm</small></dd></div>
          <div><dt>Same way</dt><dd>${pct}<small>%</small></dd></div>
        </dl>
        <span class="agree-bar" aria-hidden="true"><i style="width:${pct}%"></i></span>
        <p>${esc(hypothesis.predictions[i].text)}</p>
      </article>`;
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
      <div class="observation reveal${measurements.length ? '' : ' is-pending'}">
        <p class="kicker">${icon('ruler')}My real dishes</p>
        ${
          measurements.length
            ? '<p class="obs-note">My measured root lengths and directions are below.</p>'
            : `<p class="obs-status">Measuring now</p>
        <div class="obs-slots">${[0, 1, 2]
          .map((i) => `<div class="obs-slot" style="--dish:${DISH_COLORS[i]}"><span class="dish-badge">#${i + 1}</span><b>— mm</b><small>— % same way</small></div>`)
          .join('')}</div>
        <p class="obs-note">The real dishes are on display with my poster. Their numbers go here once I’ve measured them.</p>`
        }
        ${observations.map((o) => `<p class="obs-quote"><span>From my notebook:</span> “${esc(o)}”</p>`).join('')}
      </div>
      <div class="howto reveal">
        <h3>How I measure the dishes</h3>
        <ul class="howto-list">
          <li>${icon('ruler')}<span><strong>Root length.</strong> Measure each root from the seed to the tip with a ruler.</span></li>
          <li>${icon('compass')}<span><strong>Root direction.</strong> Do the roots point the same way (toward “down”) or every which way?</span></li>
          <li>${icon('camera')}<span><strong>Compare.</strong> Line up photos of dish #1, #2 and #3 taken at the same hour.</span></li>
        </ul>
      </div>
    </div>
    ${measured}
    ${photos}
    <div class="pred">
      <div class="pred-head reveal">
        <h3><span class="sim-pill">Model</span>What my model predicts at hour ${H}</h3>
        <p class="fine">Simulated, not measured. <a href="#experiment">Run the simulation</a> to watch them grow.</p>
      </div>
      <div class="pred-grid">${cards.join('')}</div>
    </div>
  </section>`;
}

/* ───────────── conclusion ───────────── */
function conclusionSection(): string {
  const runs = finalRuns();
  const pct = (i: number): string => String(Math.round(statsAt(runs[i], DEFAULT_PARAMS.hours).agreement * 100));
  const text = finding.text.replace('{still}', pct(0)).replace('{turned}', pct(1)).replace('{clino}', pct(2));
  return `
  <section class="section" id="conclusion">
    ${head('11', 'What it means', 'My Conclusion')}
    <div class="finding reveal">
      <div class="finding-body">
        <p class="finding-head"><span class="sim-pill">Model</span>${esc(finding.headline)}</p>
        <p class="finding-text">${esc(text)}</p>
        <p class="finding-caveat">${icon('flask')}<span>${esc(finding.caveat)}</span></p>
      </div>
      <figure class="finding-fig">
        <figcaption>Roots pointing the same way at hour ${DEFAULT_PARAMS.hours}</figcaption>
        ${runs
          .slice(0, 3)
          .map(
            (r, i) =>
              `<div class="fb" style="--dish:${DISH_COLORS[i]};--v:${pct(i)}%"><span><b class="dish-badge">#${i + 1}</b>${esc(r.config.short)}</span><strong>${pct(i)}%</strong><i aria-hidden="true"></i></div>`,
          )
          .join('')}
      </figure>
    </div>
    <h3 class="sub-head reveal">Why it matters</h3>
    <div class="takeaways">
      ${takeaways.map((t, i) => `<article class="takeaway reveal" style="--d:${i * 80}ms"><span class="takeaway-n">${i + 1}</span><h4>${esc(t.title)}</h4><p>${esc(t.text)}</p></article>`).join('')}
    </div>
  </section>`;
}

/* ───────────── future ───────────── */
function futureSection(): string {
  return `
  <section class="section" id="future">
    ${head('12', 'What’s next', 'My Future Directions', esc(futureDirections.summary))}
    <div class="next reveal">
      <h3>${icon('bulb')} If I did this again</h3>
      <ol>${futureDirections.nextExperiments.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
    </div>
    <h3 class="sub-head reveal">${esc(futureDirections.fieldTitle)}</h3>
    <div class="future-grid">
      ${futureDirections.cards.map((c, i) => `<article class="future-card reveal" style="--d:${i * 80}ms"><span class="future-icon">${icon(c.icon)}</span><div><h4>${esc(c.title)}</h4><p>${esc(c.text)}</p></div></article>`).join('')}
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
      <div class="footer-about">
        <p class="footer-title">${esc(site.title)}</p>
        <p class="muted">${esc(site.projectLabel)} by ${esc(site.student.replace(/\.$/, ''))}. ${esc(site.subtitle)}.</p>
        ${thanks ? `<p class="footer-thanks">${esc(thanks)}</p>` : ''}
        <div class="footer-actions">
          <button class="btn btn-ghost btn-sm" data-act="share">${icon('qr')}QR code</button>
          <button class="btn btn-ghost btn-sm" data-act="kiosk">${icon('kiosk')}Kiosk mode</button>
          <a class="btn btn-ghost btn-sm" href="#top">${icon('up')}Back to top</a>
        </div>
      </div>
      ${
        sources.length
          ? `<div class="footer-sources">
        <h2 class="footer-h">Sources</h2>
        <ol>${sources
          .map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a><span>${esc(s.by)}</span></li>`)
          .join('')}</ol>
      </div>`
          : ''
      }
    </div>
  </footer>

  <dialog class="share-dialog" id="share-dialog" aria-labelledby="share-title">
    <form method="dialog">
      <button class="icon-btn dialog-close" aria-label="Close">${icon('x')}</button>
    </form>
    <h2 id="share-title">Open it on your phone</h2>
    <p class="muted">Point your phone’s camera at the code to try the simulations yourself.</p>
    <canvas class="qr" width="280" height="280" role="img" aria-label="QR code linking to this website"></canvas>
    <p class="share-url" data-out="url"></p>
    <p class="share-warn" data-out="localWarn" hidden>This is a local address, so phones can’t open it. Put the site online (see README) or set <code>publicUrl</code> in <code>src/content.ts</code>.</p>
    <button class="btn btn-ghost btn-sm" data-act="copy-link"><span>Copy link</span></button>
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
