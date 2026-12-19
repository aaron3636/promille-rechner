// Tab "Übersicht": current value, stats, chart, risk ladder, legend, controls.
import { BEER, LV, MIN, grams, levelIndex, type PeakStats } from '../model';
import { dayTm, dur, esc, fmt, label, range, tm } from '../format';
import { attachTooltip, drawChart } from '../chart';
import type { Show, View } from '../storage';
import { actionTarget, $, segHTML, setHTML, setText } from './dom';
import { allDrinks, commit, onRender, store } from './store';
import { levelInfo, paintDot } from './shell';

const DASH: Record<string, [string, string]> = {
  lp: ['var(--ink)', 'none'],
  ls: ['var(--s1)', '7 5'],
  lw: ['var(--s2)', '12 4 2 4'],
  ln: ['var(--s3)', '2 5'],
};
const lineIcon = (k: string) =>
  `<svg width="30" height="10" aria-hidden="true"><line x1="1" y1="5" x2="29" y2="5" style="stroke-width:2.5;fill:none;stroke:${DASH[k][0]};stroke-dasharray:${DASH[k][1]}"/></svg>`;

function draw(): void {
  const { S, M } = store;
  if (M) drawChart($('chart') as unknown as SVGSVGElement, M, { view: S.ui.view, show: S.ui.show });
}

function renderOverview(): void {
  const { S, M } = store;
  if (!M) return;
  const { ni, sb, sp, sn, now, ds, cur } = M;
  const li = levelIndex(cur);

  // big number and level
  setText($('cur'), fmt(cur));
  const info = levelInfo(cur, ds.length > 0, sb.pv);
  setText($('curlvl'), info.name);
  paintDot($('curdot'), info.color);

  // stats
  if (sb.pi > ni + 1 && sb.pv > cur + 0.005) {
    setText($('pk'), fmt(sb.pv) + ' ‰');
    setText($('pkl'), 'Höchstwert um ' + tm(M.t0 + sb.pi * MIN));
  } else {
    setText($('pk'), cur > 0 ? 'sinkt' : '–');
    setText($('pkl'), cur > 0 ? 'Höchstwert erreicht' : 'Höchstwert');
  }
  if (sb.zi >= 0) {
    const t = M.t0 + sb.zi * MIN;
    setText($('zero'), dayTm(t, now));
    setText($('zerol'), '0,0 ‰ in ' + dur(t - now));
  } else {
    setText($('zero'), cur > 0 ? '> 24 h' : 'jetzt');
    setText($('zerol'), 'Wieder 0,0 ‰');
  }
  const g = ds.reduce((s, d) => s + grams(d), 0);
  setText($('tot'), String(ds.length));
  setText($('totl'), (ds.length === 1 ? 'Getränk · ' : 'Getränke · ') + Math.round(g) + ' g');

  // risk ladder, highest level on top
  const sel = S.ui.sel ?? li;
  setHTML(
    $('lad'),
    '<div class="hd">Risiko</div>' +
      LV.map((l, i) => [l, i] as const)
        .reverse()
        .map(
          ([l, i]) =>
            `<button type="button" data-act="lv" data-v="${i}" class="${i === li && cur >= 0.02 ? 'on' : ''} ${i === sel ? 'sel' : ''}" aria-pressed="${i === sel}" aria-label="${l.a.toLocaleString('de-DE')} bis ${l.b.toLocaleString('de-DE')} Promille: ${l.k}${i === li && cur >= 0.02 ? ' (aktuell)' : ''}"><span class="sw" style="background:${l.c}"></span><span class="tx"><b>${range(i)}</b><span class="s">${l.s}</span></span></button>`,
        )
        .join(''),
  );
  const L = LV[sel];
  setHTML($('detail'), `<span class="sw" style="background:${L.c}"></span><div><h3>${range(sel)} ‰ · ${L.k}</h3><p>${L.t}</p></div>`);

  // legend chips with key numbers
  const pkTxt = (s: PeakStats | null) => (s && s.pi > ni + 1 ? `Spitze ${fmt(s.pv)} ‰ um ${tm(M.t0 + s.pi * MIN)}` : s ? 'ab jetzt sinkend' : '');
  const bierH = M.rate / grams(BEER);
  setHTML(
    $('legend'),
    `<div class="static">${lineIcon('lp')}<span>Bisher</span></div>` +
      `<button type="button" data-act="show" data-v="stop" aria-pressed="${!!S.ui.show.stop}">${lineIcon('ls')}<span>Wenn du jetzt aufhörst<small>${sb.zi >= 0 ? '0,0 ‰ ca. ' + dayTm(M.t0 + sb.zi * MIN, now) : cur > 0 ? 'über 24 h' : 'nüchtern'}</small></span></button>` +
      (M.pace
        ? `<button type="button" data-act="show" data-v="pace" aria-pressed="${!!S.ui.show.pace}">${lineIcon('lw')}<span>Weiter wie bisher (${S.ui.pace} h)<small>≈ ${fmt(bierH, 1)} × Bier 0,5 l pro h · ${pkTxt(sp)}</small></span></button>`
        : '') +
      `<button type="button" data-act="show" data-v="next" aria-pressed="${!!S.ui.show.next}">${lineIcon('ln')}<span>+1 ${esc(label(M.pd))} jetzt<small>${pkTxt(sn)}</small></span></button>`,
  );

  // controls
  setHTML(
    $('prev'),
    allDrinks().map((d) => `<option value="${esc(d.id)}"${d.id === M.pd.id ? ' selected' : ''}>${esc(label(d))}</option>`).join(''),
  );
  $<HTMLSelectElement>('prev').value = M.pd.id;
  setHTML($('paceSeg'), segHTML('pace', [[1, '1 h'], [2, '2 h'], [3, '3 h']], S.ui.pace));
  setHTML($('viewSeg'), segHTML('view', [['3', '+3 h'], ['6', '+6 h'], ['z', 'bis 0,0']], S.ui.view));

  draw();
}

export function initOverview(): void {
  const sec = $('tab-uebersicht');
  sec.addEventListener('click', (e) => {
    const b = actionTarget(e);
    if (!b) return;
    const { S } = store;
    const v = b.dataset.v ?? '';
    switch (b.dataset.act) {
      case 'view':
        S.ui.view = v as View;
        break;
      case 'pace':
        S.ui.pace = +v;
        break;
      case 'show': {
        const k = v as keyof Show;
        S.ui.show[k] = S.ui.show[k] ? 0 : 1;
        break;
      }
      case 'lv':
        S.ui.sel = S.ui.sel === +v ? null : +v;
        commit();
        $('detail').scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        return;
      default:
        return;
    }
    commit();
  });

  $<HTMLSelectElement>('prev').addEventListener('change', (e) => {
    store.S.ui.prev = (e.target as HTMLSelectElement).value;
    commit();
  });

  const svg = $('chart') as unknown as SVGSVGElement;
  attachTooltip(svg, $('tip'), () => ({ M: store.M, show: store.S.ui.show }));
  // redraw when the size changes, also when the tab becomes visible
  new ResizeObserver(() => draw()).observe(svg);

  onRender(renderOverview);
}
