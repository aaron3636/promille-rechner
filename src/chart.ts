// SVG chart: past line, three forecasts, risk bands, "jetzt" marker,
// drink markers, peak labels and a crosshair tooltip. Ported from prototype.html.
import { H, LV, MIN, at, type Model, type PeakStats } from './model';
import { fmt, tm } from './format';
import type { Show, View } from './storage';

export interface ChartOpts { view: View; show: Show }

interface Geom { m: { l: number; r: number; t: number; b: number }; pw: number; xs: number; xe: number }
const geoms = new WeakMap<SVGSVGElement, Geom>();

export function drawChart(svg: SVGSVGElement, M: Model, { view, show: sh }: ChartOpts): void {
  const W = svg.clientWidth;
  const Hh = svg.clientHeight;
  if (!W || !Hh) return; // hidden tab
  svg.setAttribute('viewBox', `0 0 ${W} ${Hh}`);
  const m = { l: 34, r: 12, t: 14, b: 28 };
  const pw = W - m.l - m.r;
  const ph = Hh - m.t - m.b;
  const { now, t0, ni, base, pace, next, ds } = M;

  const xs = ds.length ? Math.max(t0 - 10 * MIN, now - 14 * H) : now - H;
  let xe: number;
  if (view === '3') xe = now + 3 * H;
  else if (view === '6') xe = now + 6 * H;
  else {
    let z = now + 2 * H;
    ([[M.sb, 1], [M.sp, sh.pace], [M.sn, sh.next]] as [PeakStats | null, number][]).forEach(([s, on]) => {
      if (s && on && s.zi >= 0) z = Math.max(z, t0 + s.zi * MIN + 30 * MIN);
    });
    xe = Math.min(z, now + 24 * H);
  }

  const iOf = (t: number) => Math.round((t - t0) / MIN);
  const series: [Float32Array | null, unknown][] = [[base, 1], [pace, sh.pace && pace], [next, sh.next]];
  let mx = 0;
  for (const [s, on] of series) {
    if (!on || !s) continue;
    for (let i = Math.max(0, iOf(xs)); i <= iOf(xe) && i < s.length; i++) if (s[i] > mx) mx = s[i];
  }
  const ym = mx * 1.12 <= 1 ? 1 : Math.min(Math.ceil(mx * 1.12 * 2) / 2, 6);
  const X = (t: number) => m.l + ((t - xs) / (xe - xs)) * pw;
  const Y = (v: number) => m.t + ph - (Math.min(v, ym) / ym) * ph;
  let o = '';

  // risk bands
  for (const l of LV) {
    if (l.a >= ym) break;
    o += `<rect x="${m.l}" width="${pw}" y="${Y(Math.min(l.b, ym))}" height="${Y(l.a) - Y(Math.min(l.b, ym))}" fill="${l.c}" class="bd"/>`;
  }
  // y axis
  const ys = ym <= 1.2 ? 0.2 : ym <= 2.5 ? 0.5 : 1;
  for (let v = 0; v <= ym + 1e-9; v += ys) {
    const y = Y(v);
    o += `<line class="grid" x1="${m.l}" x2="${m.l + pw}" y1="${y}" y2="${y}"/><text x="${m.l - 6}" y="${y + 4}" text-anchor="end">${fmt(v, 1)}</text>`;
  }
  // x axis
  const span = (xe - xs) / H;
  const stp = [1, 2, 3, 4, 6, 12].find((s) => pw / (span / s) >= 52) || 12; // 12 h step added for narrow charts
  const d0 = new Date(xs);
  d0.setMinutes(0, 0, 0);
  let tt = d0.getTime() + H;
  while (tt < xe) {
    const hr = new Date(tt).getHours();
    if (hr % stp === 0) {
      const x = X(tt);
      o += `<line class="ax" x1="${x}" x2="${x}" y1="${m.t + ph}" y2="${m.t + ph + 4}"/><text x="${x}" y="${m.t + ph + 18}" text-anchor="middle">${String(hr).padStart(2, '0')}:00</text>`;
    }
    tt += H;
  }
  o += `<line class="ax" x1="${m.l}" x2="${m.l + pw}" y1="${m.t + ph}" y2="${m.t + ph}"/>`;

  // lines
  const stepI = Math.max(1, Math.floor((xe - xs) / MIN / pw));
  const path = (s: Float32Array, a: number, b: number) => {
    let p = '';
    const ia = iOf(a);
    const ib = iOf(b);
    for (let i = ia; i <= ib; i += stepI) p += (p ? 'L' : 'M') + X(t0 + i * MIN).toFixed(1) + ' ' + Y(at(s, i)).toFixed(1);
    p += 'L' + X(t0 + ib * MIN).toFixed(1) + ' ' + Y(at(s, ib)).toFixed(1);
    return p;
  };
  if (sh.next) o += `<path class="l-next" d="${path(next, now, xe)}"/>`;
  if (sh.pace && pace) o += `<path class="l-pace" d="${path(pace, now, xe)}"/>`;
  if (sh.stop) o += `<path class="l-stop" d="${path(base, now, xe)}"/>`;
  if (ds.length) o += `<path class="l-past" d="${path(base, Math.max(xs, t0), now)}"/>`;

  // now
  const xn = X(now);
  o += `<line class="now" x1="${xn}" x2="${xn}" y1="${m.t - 4}" y2="${m.t + ph}"/><text class="nowt" x="${xn + 5}" y="${m.t + 8}">jetzt</text>`;

  // drink markers
  for (const d of ds) if (d.t >= xs) o += `<circle class="dk" cx="${X(d.t)}" cy="${Y(at(base, iOf(d.t)))}" r="3.5"/>`;

  // peak labels
  const labs: [number, number][] = [];
  ([[M.sb, sh.stop, 'var(--s1)'], [M.sp, sh.pace && pace, 'var(--s2)'], [M.sn, sh.next, 'var(--s3)']] as [PeakStats | null, unknown, string][]).forEach(
    ([s, on, c]) => {
      if (!s || !on || s.pi <= ni + 1) return;
      const t = t0 + s.pi * MIN;
      if (t > xe) return;
      const x = X(t);
      const y = Y(s.pv);
      if (labs.some((q) => Math.abs(q[0] - x) < 40 && Math.abs(q[1] - y) < 16)) return;
      labs.push([x, y]);
      o += `<circle cx="${x}" cy="${y}" r="4" style="fill:${c}"/><text class="pkv" x="${Math.min(x, m.l + pw - 20)}" y="${y - 9}" text-anchor="middle">${fmt(s.pv)}</text>`;
    },
  );
  o += `<line class="cross" x1="0" x2="0" y1="${m.t}" y2="${m.t + ph}" style="display:none"/>`;
  svg.innerHTML = o;
  geoms.set(svg, { m, pw, xs, xe });
}

/** Tap or drag on the chart: crosshair and a tooltip with all visible values. */
export function attachTooltip(svg: SVGSVGElement, tip: HTMLElement, get: () => { M: Model | null; show: Show }): void {
  let hideT = 0;
  const cross = () => svg.querySelector<SVGLineElement>('.cross');
  const hide = () => {
    tip.style.display = 'none';
    const c = cross();
    if (c) c.style.display = 'none';
  };
  const showAt = (e: PointerEvent) => {
    const g = geoms.get(svg);
    const { M, show: sh } = get();
    if (!g || !M) return;
    clearTimeout(hideT);
    const r = svg.getBoundingClientRect();
    const x = e.clientX - r.left;
    if (x < g.m.l || x > g.m.l + g.pw) {
      hide();
      return;
    }
    const t = g.xs + ((x - g.m.l) / g.pw) * (g.xe - g.xs);
    const i = Math.round((t - M.t0) / MIN);
    let h = `<b>${tm(t)}</b>`;
    if (t <= M.now) h += `<br>Bisher: ${fmt(at(M.base, i))} ‰`;
    else {
      if (sh.stop) h += `<br><span style="color:var(--s1)">━</span> Aufhören: ${fmt(at(M.base, i))} ‰`;
      if (sh.pace && M.pace) h += `<br><span style="color:var(--s2)">━</span> Weiter: ${fmt(at(M.pace, i))} ‰`;
      if (sh.next) h += `<br><span style="color:var(--s3)">━</span> +1: ${fmt(at(M.next, i))} ‰`;
    }
    tip.innerHTML = h;
    tip.style.display = 'block';
    const tw = tip.offsetWidth;
    const left = x + 12 + tw > r.width ? x - 12 - tw : x + 12;
    tip.style.left = Math.max(0, Math.min(left, r.width - tw)) + 'px';
    const c = cross();
    if (c) {
      c.setAttribute('x1', String(x));
      c.setAttribute('x2', String(x));
      c.style.display = '';
    }
  };
  svg.addEventListener('pointermove', showAt);
  svg.addEventListener('pointerdown', showAt);
  svg.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse') hide();
  });
  const later = () => {
    clearTimeout(hideT);
    hideT = window.setTimeout(hide, 2500);
  };
  svg.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse') later();
  });
  svg.addEventListener('pointercancel', later);
}
