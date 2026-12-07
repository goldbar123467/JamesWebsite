import { svgEl } from './dom';

export interface Point {
  x: number;
  y: number;
}

export interface Series {
  id: string;
  name: string;
  color: string;
  points: Point[];
  /** optional SVG dash pattern, so a series is told apart without color */
  dash?: string;
  /** optional line width (draw a wider line first so an overlapping one stays visible) */
  width?: number;
}

export interface LineChartOptions {
  title: string;
  xLabel: string;
  yLabel: string;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  xTicks: number[];
  yTicks: number[];
  xFormat?: (v: number) => string;
  yFormat?: (v: number) => string;
  /** formats values inside the tooltip / table */
  valueFormat?: (v: number) => string;
  height?: number;
  band?: { from: number; to: number; label: string };
  legend?: boolean;
  /** small vertical line that follows a value (e.g. the current time) */
  cursor?: boolean;
  /** draw a draggable-looking marker dot on the first series at this x */
  markerLabel?: (x: number, y: number) => string;
}

const M = { top: 14, right: 18, bottom: 40, left: 66 };

/**
 * Lightweight, accessible SVG line chart: hairline grid, 2px lines, ringed end dots,
 * crosshair tooltip (pointer + keyboard), legend, and a "view as table" fallback.
 */
export class LineChart {
  readonly root: HTMLElement;
  private svg: SVGSVGElement;
  private gGrid: SVGGElement;
  private gGhost: SVGGElement;
  private gLines: SVGGElement;
  private gOverlay: SVGGElement;
  private tooltip: HTMLDivElement;
  private legendEl: HTMLDivElement | null = null;
  private tableWrap: HTMLDetailsElement;
  private series: Series[] = [];
  private ghosts: Series[] = [];
  private w = 600;
  private h: number;
  private cursorX: number | null = null;
  private markerX: number | null = null;
  private events: { x: number; label: string }[] = [];
  private hoverIndex: number | null = null;

  constructor(
    container: HTMLElement,
    private opts: LineChartOptions,
  ) {
    this.h = opts.height ?? 240;
    this.root = document.createElement('figure');
    this.root.className = 'chart';
    if (opts.legend) {
      this.legendEl = document.createElement('div');
      this.legendEl.className = 'chart-legend';
      this.root.appendChild(this.legendEl);
    }
    const plot = document.createElement('div');
    plot.className = 'chart-plot';
    this.svg = svgEl('svg', { role: 'img', 'aria-label': opts.title, tabindex: 0 });
    this.svg.classList.add('chart-svg');
    this.gGrid = svgEl('g');
    this.gGhost = svgEl('g');
    this.gLines = svgEl('g');
    this.gOverlay = svgEl('g');
    this.svg.append(this.gGrid, this.gGhost, this.gLines, this.gOverlay);
    this.tooltip = document.createElement('div');
    this.tooltip.className = 'chart-tooltip';
    this.tooltip.hidden = true;
    plot.append(this.svg, this.tooltip);
    this.root.appendChild(plot);

    this.tableWrap = document.createElement('details');
    this.tableWrap.className = 'chart-table';
    const sum = document.createElement('summary');
    sum.textContent = 'View data as a table';
    this.tableWrap.appendChild(sum);
    this.tableWrap.addEventListener('toggle', () => this.tableWrap.open && this.renderTable());
    this.root.appendChild(this.tableWrap);
    container.appendChild(this.root);

    new ResizeObserver(() => {
      const w = Math.round(plot.getBoundingClientRect().width);
      if (w > 0 && w !== this.w) {
        this.w = w;
        this.render();
      }
    }).observe(plot);
    this.w = Math.round(plot.getBoundingClientRect().width) || 600;

    this.svg.addEventListener('pointermove', (e) => this.onPointer(e));
    this.svg.addEventListener('pointerleave', () => this.setHover(null));
    this.svg.addEventListener('blur', () => this.setHover(null));
    this.svg.addEventListener('keydown', (e) => this.onKey(e));
    this.render();
  }

  setSeries(series: Series[]): void {
    this.series = series;
    this.renderLegend();
    this.renderLines();
    if (this.hoverIndex !== null) this.setHover(this.hoverIndex);
    if (this.tableWrap.open) this.renderTable();
  }

  /** Faint full-length curves drawn under the live lines (e.g. where each line is heading). */
  setGhosts(series: Series[]): void {
    this.ghosts = series;
    this.renderGhosts();
  }

  setCursor(x: number | null): void {
    this.cursorX = x;
    this.renderOverlay();
  }

  setMarker(x: number | null): void {
    this.markerX = x;
    this.renderOverlay();
  }

  /* ---------------- scales ---------------- */
  private sx = (x: number): number =>
    M.left + ((x - this.opts.xMin) / (this.opts.xMax - this.opts.xMin)) * (this.w - M.left - M.right);
  private sy = (y: number): number =>
    M.top + (1 - (y - this.opts.yMin) / (this.opts.yMax - this.opts.yMin)) * (this.h - M.top - M.bottom);
  private invX = (px: number): number =>
    this.opts.xMin + ((px - M.left) / (this.w - M.left - M.right)) * (this.opts.xMax - this.opts.xMin);

  private render(): void {
    this.svg.setAttribute('viewBox', `0 0 ${this.w} ${this.h}`);
    this.svg.setAttribute('width', String(this.w));
    this.svg.setAttribute('height', String(this.h));
    this.renderGrid();
    this.renderGhosts();
    this.renderLines();
  }

  private renderGhosts(): void {
    this.gGhost.replaceChildren(
      ...this.ghosts.map((s) => {
        const el = svgEl('path', { class: 'chart-ghost', d: this.pathFor(s.points), stroke: s.color });
        if (s.width) el.style.strokeWidth = String(Math.max(1.5, s.width - 1));
        return el;
      }),
    );
  }

  private renderGrid(): void {
    const { opts } = this;
    const g = this.gGrid;
    g.replaceChildren();
    const xf = opts.xFormat ?? ((v: number) => String(v));
    const yf = opts.yFormat ?? ((v: number) => String(v));
    if (opts.band) {
      const x0 = this.sx(opts.band.from);
      const x1 = this.sx(opts.band.to);
      g.appendChild(svgEl('rect', { x: x0, y: M.top, width: Math.max(2, x1 - x0), height: this.h - M.top - M.bottom, class: 'chart-band' }));
      const t = svgEl('text', { x: (x0 + x1) / 2, y: M.top + 12, class: 'chart-band-label', 'text-anchor': 'middle' });
      t.textContent = opts.band.label;
      g.appendChild(t);
    }
    for (const y of opts.yTicks) {
      const py = this.sy(y);
      g.appendChild(svgEl('line', { x1: M.left, x2: this.w - M.right, y1: py, y2: py, class: y === opts.yMin ? 'chart-axis' : 'chart-grid' }));
      const t = svgEl('text', { x: M.left - 8, y: py + 4, class: 'chart-tick', 'text-anchor': 'end' });
      t.textContent = yf(y);
      g.appendChild(t);
    }
    for (const x of opts.xTicks) {
      const px = this.sx(x);
      const t = svgEl('text', { x: px, y: this.h - M.bottom + 18, class: 'chart-tick', 'text-anchor': 'middle' });
      t.textContent = xf(x);
      g.appendChild(t);
    }
    const xl = svgEl('text', { x: (M.left + this.w - M.right) / 2, y: this.h - 4, class: 'chart-axis-title', 'text-anchor': 'middle' });
    xl.textContent = opts.xLabel;
    const yl = svgEl('text', {
      x: -(M.top + (this.h - M.bottom)) / 2,
      y: 14,
      class: 'chart-axis-title',
      'text-anchor': 'middle',
      transform: 'rotate(-90)',
    });
    yl.textContent = opts.yLabel;
    g.append(xl, yl);
  }

  private pathFor(points: Point[]): string {
    let d = '';
    let pen = false;
    for (const p of points) {
      if (!Number.isFinite(p.y)) {
        pen = false;
        continue;
      }
      d += `${pen ? 'L' : 'M'}${this.sx(p.x).toFixed(1)},${this.sy(p.y).toFixed(1)}`;
      pen = true;
    }
    return d;
  }

  private renderLines(): void {
    const g = this.gLines;
    // reuse elements where possible
    while (g.childNodes.length > this.series.length * 2) g.lastChild?.remove();
    this.series.forEach((s, i) => {
      let path = g.childNodes[i * 2] as SVGPathElement | undefined;
      let dot = g.childNodes[i * 2 + 1] as SVGCircleElement | undefined;
      if (!path) {
        path = svgEl('path', { class: 'chart-line' });
        dot = svgEl('circle', { r: 4, class: 'chart-dot' });
        g.append(path, dot);
      }
      path.setAttribute('d', this.pathFor(s.points));
      path.setAttribute('stroke', s.color);
      path.style.strokeDasharray = s.dash ?? '';
      path.style.strokeWidth = s.width ? String(s.width) : '';
      const last = [...s.points].reverse().find((p) => Number.isFinite(p.y));
      if (last && dot) {
        dot.setAttribute('cx', this.sx(last.x).toFixed(1));
        dot.setAttribute('cy', this.sy(last.y).toFixed(1));
        dot.setAttribute('fill', s.color);
        dot.style.display = '';
      } else if (dot) dot.style.display = 'none';
    });
    this.renderOverlay();
  }

  /** labelled vertical rules for moments that explain the lines (e.g. "dish turned") */
  setEvents(events: { x: number; label: string }[]): void {
    this.events = events;
    this.renderOverlay();
  }

  private renderOverlay(): void {
    const g = this.gOverlay;
    g.replaceChildren();
    for (const ev of this.events) {
      const px = this.sx(ev.x);
      g.appendChild(svgEl('line', { x1: px, x2: px, y1: M.top + 22, y2: this.h - M.bottom, class: 'chart-event' }));
      const t = svgEl('text', { x: px, y: M.top + 12, class: 'chart-event-label', 'text-anchor': 'middle' });
      t.textContent = ev.label;
      g.appendChild(t);
    }
    if (this.cursorX !== null) {
      const px = this.sx(this.cursorX);
      g.appendChild(svgEl('line', { x1: px, x2: px, y1: M.top, y2: this.h - M.bottom, class: 'chart-cursor' }));
    }
    if (this.markerX !== null && this.series[0]) {
      const pts = this.series[0].points;
      const y = interpolate(pts, this.markerX);
      if (Number.isFinite(y)) {
        const px = this.sx(this.markerX);
        const py = this.sy(y);
        g.appendChild(svgEl('line', { x1: px, x2: px, y1: py, y2: this.h - M.bottom, class: 'chart-cursor' }));
        g.appendChild(svgEl('circle', { cx: px, cy: py, r: 6, class: 'chart-marker', fill: this.series[0].color }));
        if (this.opts.markerLabel) {
          const label = this.opts.markerLabel(this.markerX, y);
          const anchorRight = px > this.w * 0.7;
          const t = svgEl('text', {
            x: px + (anchorRight ? -10 : 10),
            // stay below any band label at the top of the plot
            y: Math.max(M.top + 34, py - 12),
            class: 'chart-marker-label',
            'text-anchor': anchorRight ? 'end' : 'start',
          });
          t.textContent = label;
          g.appendChild(t);
        }
      }
    }
    if (this.hoverIndex !== null && this.series[0]) {
      const p = this.series[0].points[this.hoverIndex];
      if (p) {
        const px = this.sx(p.x);
        g.appendChild(svgEl('line', { x1: px, x2: px, y1: M.top, y2: this.h - M.bottom, class: 'chart-crosshair' }));
        for (const s of this.series) {
          const q = s.points[this.hoverIndex];
          if (q && Number.isFinite(q.y)) g.appendChild(svgEl('circle', { cx: px, cy: this.sy(q.y), r: 4, class: 'chart-dot', fill: s.color }));
        }
      }
    }
  }

  private renderLegend(): void {
    if (!this.legendEl) return;
    const el = this.legendEl;
    el.replaceChildren();
    for (const s of this.series) {
      const item = document.createElement('span');
      item.className = 'chart-legend-item';
      const key = document.createElement('i');
      key.style.background = s.color;
      const label = document.createElement('span');
      label.textContent = s.name;
      item.append(key, label);
      el.appendChild(item);
    }
  }

  private onPointer(e: PointerEvent): void {
    const rect = this.svg.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * this.w;
    const x = this.invX(px);
    const pts = this.series[0]?.points ?? [];
    if (!pts.length) return;
    let best = 0;
    let bestD = Infinity;
    pts.forEach((p, i) => {
      const d = Math.abs(p.x - x);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    this.setHover(best);
  }

  private onKey(e: KeyboardEvent): void {
    const n = this.series[0]?.points.length ?? 0;
    if (!n) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const cur = this.hoverIndex ?? (e.key === 'ArrowRight' ? -1 : n);
      this.setHover(Math.max(0, Math.min(n - 1, cur + (e.key === 'ArrowRight' ? 1 : -1))));
    } else if (e.key === 'Escape') this.setHover(null);
  }

  private setHover(i: number | null): void {
    this.hoverIndex = i;
    this.renderOverlay();
    const tip = this.tooltip;
    if (i === null || !this.series[0]?.points[i]) {
      tip.hidden = true;
      return;
    }
    const p = this.series[0].points[i];
    const vf = this.opts.valueFormat ?? this.opts.yFormat ?? ((v: number) => v.toFixed(1));
    const xf = this.opts.xFormat ?? ((v: number) => String(v));
    tip.replaceChildren();
    const head = document.createElement('div');
    head.className = 'chart-tooltip-head';
    head.textContent = `${this.opts.xLabel}: ${xf(p.x)}`;
    tip.appendChild(head);
    for (const s of this.series) {
      const q = s.points[i];
      const row = document.createElement('div');
      row.className = 'chart-tooltip-row';
      const key = document.createElement('i');
      key.style.background = s.color;
      const val = document.createElement('strong');
      val.textContent = q && Number.isFinite(q.y) ? vf(q.y) : '—';
      const name = document.createElement('span');
      name.textContent = s.name;
      row.append(key, val, name);
      tip.appendChild(row);
    }
    tip.hidden = false;
    const px = this.sx(p.x);
    const plotW = this.svg.getBoundingClientRect().width || this.w;
    const scale = plotW / this.w;
    const left = px * scale;
    tip.style.left = `${left}px`;
    tip.classList.toggle('flip', left > plotW * 0.6);
  }

  private renderTable(): void {
    this.tableWrap.querySelector('table')?.remove();
    const table = document.createElement('table');
    const thead = table.createTHead().insertRow();
    const xf = this.opts.xFormat ?? ((v: number) => String(v));
    const vf = this.opts.valueFormat ?? this.opts.yFormat ?? ((v: number) => v.toFixed(1));
    const th0 = document.createElement('th');
    th0.textContent = this.opts.xLabel;
    thead.appendChild(th0);
    for (const s of this.series) {
      const th = document.createElement('th');
      th.textContent = s.name;
      thead.appendChild(th);
    }
    const body = table.createTBody();
    const pts = this.series[0]?.points ?? [];
    pts.forEach((p, i) => {
      const row = body.insertRow();
      row.insertCell().textContent = xf(p.x);
      for (const s of this.series) {
        const q = s.points[i];
        row.insertCell().textContent = q && Number.isFinite(q.y) ? vf(q.y) : '—';
      }
    });
    this.tableWrap.appendChild(table);
  }
}

export function interpolate(points: Point[], x: number): number {
  if (!points.length) return NaN;
  if (x <= points[0].x) return points[0].y;
  for (let i = 1; i < points.length; i++) {
    if (x <= points[i].x) {
      const a = points[i - 1];
      const b = points[i];
      const u = (x - a.x) / (b.x - a.x || 1);
      return a.y + (b.y - a.y) * u;
    }
  }
  return points[points.length - 1].y;
}
