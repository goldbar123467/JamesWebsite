import QRCode from 'qrcode';
import { measurements, quiz, site } from '../content';
import { $, $$, esc, svgEl } from '../lib/dom';
import { icon } from '../lib/icons';
import { reducedMotion } from '../lib/motion';
import { DISH_COLORS, restartExperiment } from '../sims/experimentSim';
import type { HeroScene } from './hero3d';
import { NAV } from './sections';

/* ───────────── nav: progress bar, scroll-spy, mobile menu ───────────── */
export function initNav(): void {
  const nav = $('#nav');
  const bar = $<HTMLElement>('.scroll-progress i');
  const links = $$<HTMLAnchorElement>('[data-nav]');
  const toggle = $<HTMLButtonElement>('.nav-toggle');
  const onScroll = (): void => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
    nav.classList.toggle('is-scrolled', window.scrollY > 40);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const sections = NAV.map((n) => document.getElementById(n.id)).filter((s): s is HTMLElement => !!s);
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          links.forEach((a) => a.classList.toggle('is-active', a.dataset.nav === e.target.id));
        }
      }
    },
    { rootMargin: '-45% 0px -50% 0px' },
  );
  sections.forEach((s) => io.observe(s));

  const setOpen = (open: boolean): void => {
    nav.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    toggle.innerHTML = icon(open ? 'x' : 'menu');
  };
  toggle.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
  links.forEach((a) => a.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) setOpen(false);
  });
}

/* ───────────── hero: gravity switch, scroll fade ───────────── */
export function initHeroUi(scene: HeroScene | null): void {
  const hero = $('.hero');
  const sw = $<HTMLButtonElement>('.gswitch', hero);
  const gOut = $('[data-g]', hero);
  let g = 0;
  let target = 0;
  let raf = 0;
  const animateG = (): void => {
    g += (target - g) * 0.12;
    if (Math.abs(target - g) < 0.004) g = target;
    gOut.textContent = g.toFixed(2);
    raf = g === target ? 0 : requestAnimationFrame(animateG);
  };
  sw.addEventListener('click', () => {
    const on = sw.getAttribute('aria-checked') !== 'true';
    sw.setAttribute('aria-checked', String(on));
    $('.gswitch-state', sw).textContent = on ? 'ON' : 'OFF';
    $('.g-hint', hero).textContent = on
      ? 'Gravity is on: everything falls to the bottom.'
      : 'Flip it and watch the floating seeds fall.';
    hero.classList.toggle('g-on', on);
    target = on ? 1 : 0;
    if (!raf) raf = requestAnimationFrame(animateG);
    scene?.setGravity(on);
  });

  const content = $('.hero-content', hero);
  window.addEventListener(
    'scroll',
    () => {
      const u = Math.min(1, window.scrollY / (hero.offsetHeight * 0.8));
      content.style.setProperty('--fade', String(u));
    },
    { passive: true },
  );
}

/* ───────────── procedure tabs + agar calculator ───────────── */
export function initProcedure(): void {
  const tabs = $$<HTMLButtonElement>('#procedure [role="tab"]');
  const select = (i: number, focus = false): void => {
    tabs.forEach((t, j) => {
      t.setAttribute('aria-selected', String(i === j));
      t.tabIndex = i === j ? 0 : -1;
      $(`#phase-${j}`).hidden = i !== j;
    });
    if (focus) tabs[i].focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i));
    t.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') select((i + 1) % tabs.length, true);
      if (e.key === 'ArrowLeft') select((i - 1 + tabs.length) % tabs.length, true);
    });
  });
  const dishes = $<HTMLInputElement>('[data-in="dishes"]');
  const upd = (): void => {
    const n = Math.max(1, Math.min(40, Number(dishes.value) || 1));
    const water = n * 25;
    $('[data-out="water"]').textContent = `${water} mL`;
    $('[data-out="agar"]').textContent = `${((water * 1.5) / 100).toFixed(2).replace(/\.?0+$/, '')} g`;
  };
  dishes.addEventListener('input', upd);
  upd();
}

/* ───────────── quiz ───────────── */
export function initQuiz(): void {
  const root = $('#quiz-root');
  let score = 0;
  let answered = 0;
  const render = (): void => {
    score = 0;
    answered = 0;
    root.innerHTML = `
      ${quiz
        .map(
          (q, qi) => `
        <fieldset class="q" data-q="${qi}">
          <legend><span class="q-n">${qi + 1}</span>${esc(q.q)}</legend>
          <div class="q-opts">${q.options.map((o, oi) => `<button type="button" class="q-opt" data-o="${oi}">${esc(o)}</button>`).join('')}</div>
          <p class="q-why" hidden></p>
        </fieldset>`,
        )
        .join('')}
      <div class="quiz-score" hidden>
        <div class="qs-main"><p class="kicker">Your score</p><strong data-out="score"></strong><span data-out="scoreMsg"></span><button class="btn btn-primary" data-act="retry">Try again</button></div>
        <div class="qs-review" data-out="review"></div>
      </div>`;
    $$('.q', root).forEach((fs) => {
      const qi = Number(fs.dataset.q);
      $$<HTMLButtonElement>('.q-opt', fs).forEach((b) =>
        b.addEventListener('click', () => {
          if (fs.classList.contains('is-done')) return;
          fs.classList.add('is-done');
          const oi = Number(b.dataset.o);
          const right = oi === quiz[qi].answer;
          if (right) score++;
          answered++;
          b.classList.add(right ? 'is-right' : 'is-wrong');
          b.insertAdjacentHTML('afterbegin', icon(right ? 'check' : 'x'));
          if (!right) {
            const correct = $$('.q-opt', fs)[quiz[qi].answer];
            correct.classList.add('is-right');
            correct.insertAdjacentHTML('afterbegin', icon('check'));
            correct.setAttribute('aria-label', `${correct.textContent ?? ''} (correct answer)`);
          }
          $$<HTMLButtonElement>('.q-opt', fs).forEach((x) => (x.disabled = true));
          const why = $('.q-why', fs);
          why.innerHTML = `<strong>${right ? 'Correct.' : 'The answer:'}</strong> ${esc(quiz[qi].why)}`;
          why.hidden = false;
          if (answered === quiz.length) {
            const box = $('.quiz-score', root);
            box.hidden = false;
            $('[data-out="score"]', box).textContent = `${score} of ${quiz.length}`;
            $('[data-out="scoreMsg"]', box).textContent =
              score === quiz.length
                ? 'Perfect score. Ready for astronaut training!'
                : score >= 3
                  ? 'Nice work, space botanist.'
                  : 'Every answer is in the simulations above. Have a play, then try again.';
            const missed = quiz
              .map((q, i) => ({ q, i }))
              .filter(({ i }) => root.querySelector(`.q[data-q="${i}"] .q-opt.is-wrong`) !== null);
            $('[data-out="review"]', box).innerHTML = missed.length
              ? `<p class="qs-title">Worth another look</p><ul>${missed
                  .map(({ q, i }) => `<li><span class="q-n">${i + 1}</span><span class="qs-topic">${esc(q.topic)}</span><a href="#${q.see.id}">See ${esc(q.see.label)}</a></li>`)
                  .join('')}</ul>`
              : '<p class="qs-title">Nothing to review</p><p class="qs-none">You got every one. Try the clinostat sim at 120 RPM and see the fake gravity for yourself.</p>';
            $('[data-act="retry"]', box).addEventListener('click', render);
          }
        }),
      );
    });
  };
  render();
}

/* ───────────── QR share + kiosk mode ───────────── */
const shareUrl = (): string => site.publicUrl || `${location.origin}${location.pathname}`;

export function initShareAndKiosk(): void {
  const dialog = $<HTMLDialogElement>('#share-dialog');
  // pure white with a 4-module quiet zone scans most reliably
  const qrOpts = { margin: 4, color: { dark: '#02060f', light: '#ffffff' } };
  // A QR code is pointless on the phone you're already holding: use the phone's own share sheet there.
  const touchOnly = window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(pointer: fine)').matches;
  const nativeShare = touchOnly && typeof navigator.share === 'function';
  if (nativeShare) {
    $$<HTMLElement>('[data-act="share"]').forEach((b) => {
      b.innerHTML = b.classList.contains('icon-btn') ? icon('share') : `${icon('share')}Share`;
      b.setAttribute('aria-label', 'Share this page');
      b.title = 'Share';
    });
  }
  $$('[data-act="share"]').forEach((b) =>
    b.addEventListener('click', async () => {
      const url = shareUrl();
      if (nativeShare) {
        navigator.share({ title: document.title, url }).catch(() => undefined);
        return;
      }
      $('[data-out="url"]', dialog).textContent = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
      $('[data-out="localWarn"]', dialog).hidden = !/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(new URL(url).hostname);
      await QRCode.toCanvas($<HTMLCanvasElement>('canvas.qr', dialog), url, { ...qrOpts, width: 280 });
      dialog.showModal();
    }),
  );
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });
  const copyBtn = $<HTMLButtonElement>('[data-act="copy-link"]', dialog);
  copyBtn.addEventListener('click', async () => {
    const label = $('span', copyBtn);
    try {
      await navigator.clipboard.writeText(shareUrl());
      label.textContent = 'Link copied';
    } catch {
      label.textContent = 'Copy failed';
    }
    setTimeout(() => (label.textContent = 'Copy link'), 1800);
  });

  /* Kiosk: auto-tour through the sections, pausing when someone touches the screen. */
  const order = ['top', ...NAV.map((n) => n.id)];
  const dwell: Record<string, number> = { top: 12, experiment: 26, research: 18, clinostat: 16, prototype: 16 };
  let on = false;
  let idx = 0;
  let timer = 0;
  let pausedUntil = 0;

  const go = (): void => {
    if (!on) return;
    if (performance.now() < pausedUntil) {
      timer = window.setTimeout(go, 1000);
      return;
    }
    idx = (idx + 1) % order.length;
    const id = order[idx];
    document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    if (id === 'experiment') setTimeout(restartExperiment, 900);
    timer = window.setTimeout(go, (dwell[id] ?? 11) * 1000);
  };
  const start = async (): Promise<void> => {
    on = true;
    idx = 0;
    document.body.classList.add('kiosk');
    try {
      await document.documentElement.requestFullscreen?.();
    } catch {
      /* fullscreen not allowed: fine */
    }
    await QRCode.toCanvas($<HTMLCanvasElement>('.kiosk-qr'), shareUrl(), { ...qrOpts, width: 96 });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    timer = window.setTimeout(go, dwell.top * 1000);
  };
  const stop = (): void => {
    on = false;
    clearTimeout(timer);
    document.body.classList.remove('kiosk');
    if (document.fullscreenElement) void document.exitFullscreen?.();
  };
  $$('[data-act="kiosk"]').forEach((b) => b.addEventListener('click', () => (on ? stop() : void start())));
  $('[data-act="kiosk-exit"]').addEventListener('click', stop);
  document.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).closest('input,textarea,select')) return;
    if (e.key === 'Escape' && on) stop();
    if ((e.key === 'k' || e.key === 'K') && !e.metaKey && !e.ctrlKey) on ? stop() : void start();
  });
  const pause = (): void => {
    if (on) pausedUntil = performance.now() + 45_000;
  };
  ['pointerdown', 'wheel', 'touchstart'].forEach((ev) => window.addEventListener(ev, pause, { passive: true }));
}

/* ───────────── measured data (only if provided) ───────────── */
export function initMeasured(): void {
  const host = document.getElementById('measured');
  if (!host || !measurements.length) return;
  const all = measurements.flatMap((m) => m.rootLengthsMm);
  const maxLen = Math.max(10, Math.ceil(Math.max(...all) / 10) * 10);
  const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / (a.length || 1);

  // strip plot: one row per dish, a dot per root, a bar for the mean
  const W = 640;
  const rowH = 46;
  const L = 170;
  const H = measurements.length * rowH + 40;
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'measured-svg', role: 'img', 'aria-label': 'Root length of each seedling, by dish' });
  const sx = (v: number): number => L + (v / maxLen) * (W - L - 24);
  for (let v = 0; v <= maxLen; v += maxLen / 5) {
    svg.appendChild(svgEl('line', { x1: sx(v), x2: sx(v), y1: 6, y2: H - 30, class: v === 0 ? 'chart-axis' : 'chart-grid' }));
    const t = svgEl('text', { x: sx(v), y: H - 12, class: 'chart-tick', 'text-anchor': 'middle' });
    t.textContent = `${v} mm`;
    svg.appendChild(t);
  }
  measurements.forEach((m, i) => {
    const y = 10 + i * rowH + rowH / 2;
    const color = DISH_COLORS[m.dish - 1];
    const label = svgEl('text', { x: 8, y: y + 4, class: 'measured-label' });
    label.textContent = `#${m.dish} ${m.label}`;
    svg.appendChild(label);
    const mu = mean(m.rootLengthsMm);
    svg.appendChild(svgEl('rect', { x: sx(0), y: y - 9, width: Math.max(2, sx(mu) - sx(0)), height: 18, rx: 4, fill: color, opacity: 0.22 }));
    m.rootLengthsMm.forEach((v, j) => {
      const c = svgEl('circle', { cx: sx(v), cy: y + ((j % 3) - 1) * 5, r: 5, fill: color, class: 'measured-dot' });
      const title = svgEl('title');
      title.textContent = `#${m.dish} seedling ${j + 1}: ${v} mm`;
      c.appendChild(title);
      svg.appendChild(c);
    });
    const mt = svgEl('text', { x: sx(mu) + 8, y: y - 12, class: 'measured-mean' });
    mt.textContent = `avg ${mu.toFixed(1)} mm`;
    svg.appendChild(mt);
  });

  const agreement = (deg: number[]): number => {
    const cx = mean(deg.map((d) => Math.cos((d * Math.PI) / 180)));
    const cy = mean(deg.map((d) => Math.sin((d * Math.PI) / 180)));
    return Math.hypot(cx, cy);
  };
  const roses = measurements
    .filter((m) => m.rootAnglesDeg?.length)
    .map((m) => {
      const color = DISH_COLORS[m.dish - 1];
      const lines = m
        .rootAnglesDeg!.map((d) => {
          const a = ((90 + d) * Math.PI) / 180; // 0° = down on screen
          return `<line x1="0" y1="0" x2="${(Math.cos(a) * 40).toFixed(1)}" y2="${(Math.sin(a) * 40).toFixed(1)}" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/>`;
        })
        .join('');
      return `<figure class="rose"><svg viewBox="-50 -50 100 100" role="img" aria-label="Root directions in dish ${m.dish}"><circle r="44" class="rose-ring"/><line x1="0" y1="-44" x2="0" y2="44" class="rose-axis"/><line x1="-44" y1="0" x2="44" y2="0" class="rose-axis"/>${lines}<path d="M-4 30 h8 l-4 8z" class="rose-down"/></svg><figcaption><strong>#${m.dish} ${esc(m.label)}</strong><span>${Math.round(agreement(m.rootAnglesDeg!) * 100)}% pointing the same way</span></figcaption></figure>`;
    })
    .join('');

  const rows = measurements
    .map((m) => {
      const l = m.rootLengthsMm;
      return `<tr><th scope="row"><i class="swatch" style="background:${DISH_COLORS[m.dish - 1]}"></i>#${m.dish} ${esc(m.label)}</th><td>${l.length}</td><td>${mean(l).toFixed(1)}</td><td>${Math.min(...l)}–${Math.max(...l)}</td><td>${m.rootAnglesDeg?.length ? `${Math.round(agreement(m.rootAnglesDeg) * 100)}%` : '—'}</td><td>${esc(m.notes ?? '')}</td></tr>`;
    })
    .join('');

  host.innerHTML = `
    <h3>My measurements</h3>
    <div class="measured-plot"></div>
    ${roses ? `<div class="roses">${roses}</div>` : ''}
    <div class="table-scroll"><table>
      <thead><tr><th scope="col">Dish</th><th scope="col">Seedlings</th><th scope="col">Avg root (mm)</th><th scope="col">Range (mm)</th><th scope="col">Pointing the same way</th><th scope="col">Notes</th></tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;
  $('.measured-plot', host).appendChild(svg);
}
