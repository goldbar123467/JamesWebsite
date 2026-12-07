export const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Add `.is-visible` to `.reveal` elements as they scroll into view. */
export function initReveal(root: ParentNode = document): void {
  const els = Array.from(root.querySelectorAll<HTMLElement>('.reveal'));
  if (reducedMotion() || !('IntersectionObserver' in window)) {
    els.forEach((el) => el.classList.add('is-visible'));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          e.target.classList.add('is-visible');
          io.unobserve(e.target);
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
  );
  els.forEach((el) => io.observe(el));
}

/** Count numbers up when they appear: <span data-count="17500" data-decimals="0">. */
export function initCounters(root: ParentNode = document): void {
  const els = Array.from(root.querySelectorAll<HTMLElement>('[data-count]'));
  const run = (el: HTMLElement): void => {
    const target = Number(el.dataset.count);
    const decimals = Number(el.dataset.decimals ?? 0);
    const fmtN = (v: number): string =>
      v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    if (reducedMotion()) {
      el.textContent = fmtN(target);
      return;
    }
    const dur = 1600;
    const t0 = performance.now();
    const step = (now: number): void => {
      const u = Math.min(1, (now - t0) / dur);
      const eased = 1 - (1 - u) ** 4;
      el.textContent = fmtN(target * eased);
      if (u < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (e.isIntersecting) {
          run(e.target as HTMLElement);
          io.unobserve(e.target);
        }
      }
    },
    { threshold: 0.4 },
  );
  els.forEach((el) => io.observe(el));
}

/**
 * requestAnimationFrame loop that only runs while `el` is on screen and the tab is visible.
 * The callback gets (dtSeconds, timeSeconds). Returns a handle to force a redraw or stop.
 */
export function visibleLoop(el: Element, frame: (dt: number, t: number) => void): { redraw: () => void; stop: () => void } {
  let onScreen = false;
  let raf = 0;
  let last = 0;
  let stopped = false;
  const tick = (now: number): void => {
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 1 / 60;
    last = now;
    frame(dt, now / 1000);
    raf = onScreen && !document.hidden && !stopped ? requestAnimationFrame(tick) : 0;
  };
  const start = (): void => {
    if (!raf && onScreen && !document.hidden && !stopped) {
      last = 0;
      raf = requestAnimationFrame(tick);
    }
  };
  const io = new IntersectionObserver((entries) => {
    onScreen = entries.some((e) => e.isIntersecting);
    start();
  });
  io.observe(el);
  document.addEventListener('visibilitychange', start);
  return {
    redraw: () => {
      if (!raf) frame(0, performance.now() / 1000);
    },
    stop: () => {
      stopped = true;
      cancelAnimationFrame(raf);
      io.disconnect();
    },
  };
}
