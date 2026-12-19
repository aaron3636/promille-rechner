import { describe, expect, it } from 'vitest';
import {
  BEER, DEF, DEFAULT_SETTINGS, H, MIN, STOM, SEX, BETA,
  computeModel, factor, grams, paceDrinks, peakStats, simulate,
  type Entry, type Settings, type DrinkDef,
} from './model';

const T0 = Date.UTC(2026, 11, 19, 19, 0); // fixed start, 20:00 in Germany

let n = 0;
function entry(d: DrinkDef, t: number): Entry {
  return { id: 'e' + n++, def: d.id, name: d.name, ml: d.ml, abv: d.abv, carb: d.carb ? 1 : 0, note: d.note ?? '', t };
}
const byId = (id: string) => DEF.find((d) => d.id === id)!;

const SETTINGS: Settings[] = [
  DEFAULT_SETTINGS,
  { kg: 60, sex: 'w', stom: 'leer', beta: 'slow' },
  { kg: 95, sex: 'm', stom: 'meal', beta: 'fast' },
];

/** A few evenings with mixed drinks, to check general properties. */
function scenarios(): { drinks: Entry[]; now: number }[] {
  return [
    { drinks: [entry(BEER, T0)], now: T0 + 20 * MIN },
    { drinks: [0, 40, 70, 95, 130].map((m, i) => entry(i === 3 ? byId('shot') : BEER, T0 + m * MIN)), now: T0 + 150 * MIN },
    { drinks: [entry(byId('sekt'), T0), entry(byId('gt'), T0 + 30 * MIN), entry(byId('w02'), T0 + 90 * MIN)], now: T0 + 4 * H },
    { drinks: [entry(byId('jag'), T0), entry(byId('jag'), T0 + 5 * MIN), entry(byId('ld'), T0 + 10 * MIN)], now: T0 + 11 * MIN },
    { drinks: [], now: T0 },
  ];
}

describe('BAC model', () => {
  it('80 kg man, Snack, 0,13: 10 × Bier 0,5 l over 5 h → ≈ 1,9 ‰ at the end', () => {
    // one beer every 30 minutes (0:00 … 4:30), value read at 5:00
    const drinks = Array.from({ length: 10 }, (_, i) => entry(BEER, T0 + i * 30 * MIN));
    const m = computeModel({ drinks, set: DEFAULT_SETTINGS, paceHours: 2, preview: BEER, now: T0 + 5 * H });
    expect(Math.abs(m.cur - 1.9)).toBeLessThanOrEqual(0.15);
  });

  it('a single Bier 0,5 l: Widmark maximum 0,2–0,3 ‰, simulated peak 0,10–0,15 ‰', () => {
    // Widmark maximum without any breakdown: grams × (1 − deficit) / (kg × r)
    const widmark = grams(BEER) * factor(DEFAULT_SETTINGS);
    expect(widmark).toBeGreaterThanOrEqual(0.2);
    expect(widmark).toBeLessThanOrEqual(0.3);
    // with absorption and breakdown running at the same time, the real peak is lower
    const s = simulate([{ ...BEER, t: T0 }], T0, T0 + 6 * H, DEFAULT_SETTINGS);
    const { pv } = peakStats(s, 0);
    expect(pv).toBeGreaterThanOrEqual(0.1);
    expect(pv).toBeLessThanOrEqual(0.15);
  });

  it('carbonated drinks absorb faster: higher BAC 15 min after the drink', () => {
    const plain = simulate([{ ml: 100, abv: 11, t: T0 }], T0, T0 + 4 * H, DEFAULT_SETTINGS);
    const fizzy = simulate([{ ml: 100, abv: 11, carb: 1, t: T0 }], T0, T0 + 4 * H, DEFAULT_SETTINGS);
    expect(fizzy[15]).toBeGreaterThan(plain[15]);
    expect(peakStats(fizzy, 0).pv).toBeGreaterThan(peakStats(plain, 0).pv);
  });

  it('BAC is never negative and returns to 0 after drinking stops', () => {
    for (const set of SETTINGS) {
      for (const { drinks, now } of scenarios()) {
        const m = computeModel({ drinks, set, paceHours: 3, preview: byId('gt'), now });
        for (const s of [m.base, m.pace, m.next]) if (s) expect(Math.min(...s)).toBeGreaterThanOrEqual(0);
        if (m.sb.pv > 0) expect(m.sb.zi).toBeGreaterThan(m.ni);
        // the same drinks plus the 3 h pace drinks, simulated until 48 h after the last drink
        const all = [...drinks, ...paceDrinks(m.rate, now, 3), { ...byId('gt'), t: now }];
        const end = Math.max(...all.map((d) => d.t)) + 48 * H;
        const s = simulate(all, m.t0, end, set);
        expect(Math.min(...s)).toBeGreaterThanOrEqual(0);
        expect(s[s.length - 1]).toBe(0);
        // after the last drink: once back at 0, it stays at 0
        const last = Math.round((Math.max(...all.map((d) => d.t)) - m.t0) / MIN);
        const zi = s.findIndex((v, i) => i >= last && v === 0);
        expect(zi).toBeGreaterThanOrEqual(last);
        expect(Math.max(...s.subarray(zi))).toBe(0);
      }
    }
  });

  it('pace and +1 forecasts are never below the "stop now" forecast', () => {
    for (const set of SETTINGS) {
      for (const paceHours of [1, 2, 3]) {
        for (const { drinks, now } of scenarios()) {
          const m = computeModel({ drinks, set, paceHours, preview: byId('w01'), now });
          for (let i = 0; i < m.base.length; i++) {
            expect(m.next[i]).toBeGreaterThanOrEqual(m.base[i] - 1e-6);
            if (m.pace) expect(m.pace[i]).toBeGreaterThanOrEqual(m.base[i] - 1e-6);
          }
        }
      }
    }
  });

  it('pace rate uses the last window of at most 2 h and at least 1 h', () => {
    // 4 beers in the last 2 h, 2 older ones that do not count
    const drinks = [-200, -150, -110, -80, -50, -20].map((m) => entry(BEER, T0 + m * MIN));
    const m = computeModel({ drinks, set: DEFAULT_SETTINGS, paceHours: 2, preview: BEER, now: T0 });
    expect(m.rate).toBeCloseTo((4 * grams(BEER)) / 2, 10);
    // 1 beer 10 min ago: window is 1 h
    const m2 = computeModel({ drinks: [entry(BEER, T0 - 10 * MIN)], set: DEFAULT_SETTINGS, paceHours: 2, preview: BEER, now: T0 });
    expect(m2.rate).toBeCloseTo(grams(BEER), 10);
  });
});

// ---------------------------------------------------------------------------
// Parity: the original functions from prototype.html, copied unchanged
// except that the global state S is a parameter.
// ---------------------------------------------------------------------------
/* eslint-disable */
type ProtoState = { drinks: Entry[]; custom: DrinkDef[]; set: Settings; ui: { pace: number; prev: string } };
function protoModel(S: ProtoState, now: number) {
  const allDrinks = () => DEF.concat(S.custom);
  const grams = (d: any) => (d.g != null ? d.g : d.ml * d.abv / 100 * .789);
  const factor = () => (1 - STOM[S.set.stom].def) / (S.set.kg * SEX[S.set.sex].r);
  function sim(list: any[], t0: number, t1: number) {
    const st = STOM[S.set.stom], f = factor(), b = BETA[S.set.beta].v / 60;
    const ds = list.map((d) => ({ t: d.t, C: grams(d) * f, k: st.ka * (d.carb ? 1.35 : 1) / 60 }));
    const n = Math.round((t1 - t0) / MIN) + 1, out = new Float32Array(n);
    let B = 0, prev = 0;
    for (let i = 0; i < n; i++) {
      const t = t0 + i * MIN; let A = 0;
      for (const d of ds) { const m = (t - d.t) / MIN; if (m > 0) A += d.C * (1 - Math.exp(-d.k * m)); }
      B += A - prev; prev = A; B -= b; if (B < 0) B = 0; out[i] = B;
    }
    return out;
  }
  function paceRate(ds: any[], now: number) {
    if (!ds.length) return 0;
    const first = Math.min(...ds.map((d) => d.t));
    const win = Math.min(2 * H, Math.max(H, now - first));
    return ds.filter((d) => d.t > now - win).reduce((s, d) => s + grams(d), 0) / (win / H);
  }
  function stats(s: any, ni: number) {
    let pi = ni, pv = s[ni] || 0;
    for (let i = ni; i < s.length; i++) if (s[i] > pv) { pv = s[i]; pi = i; }
    let zi = -1; if (pv > 0) for (let i = pi; i < s.length; i++) if (s[i] <= 0) { zi = i; break; }
    return { pi, pv, zi };
  }
  const ds = S.drinks.filter((d) => d.t <= now + MIN);
  const t0 = Math.floor((ds.length ? Math.min(...ds.map((d) => d.t)) : now) / MIN) * MIN;
  const t1 = now + 24 * H, ni = Math.round((now - t0) / MIN);
  const base = sim(ds, t0, t1);
  const rate = paceRate(ds, now), vd: any[] = [];
  for (let k = 0; k < S.ui.pace * 6; k++) vd.push({ t: now + (k + .5) * 10 * MIN, g: rate / 6 });
  const pace = ds.length ? sim((ds as any[]).concat(vd), t0, t1) : null;
  const pd = allDrinks().find((x) => x.id === S.ui.prev) || DEF[2];
  const next = sim((ds as any[]).concat({ ...pd, t: now }), t0, t1);
  return { t0, ni, base, pace, next, rate, sb: stats(base, ni), sp: pace ? stats(pace, ni) : null, sn: stats(next, ni) };
}

describe('parity with prototype.html', () => {
  it('gives identical series and stats for the same inputs', () => {
    const custom: DrinkDef[] = [{ id: 'c1', name: 'Aperol Spritz', ml: 200, abv: 11, carb: 1 }];
    for (const set of SETTINGS) {
      for (const pace of [1, 2, 3]) {
        for (const { drinks, now } of scenarios()) {
          for (const prev of ['b05', 'gt', 'c1']) {
            const preview = [...DEF, ...custom].find((d) => d.id === prev)!;
            const p = protoModel({ drinks, custom, set, ui: { pace, prev } }, now);
            const m = computeModel({ drinks, set, paceHours: pace, preview, now });
            expect(m.t0).toBe(p.t0);
            expect(m.ni).toBe(p.ni);
            expect(m.rate).toBe(p.rate);
            expect(m.base).toEqual(p.base);
            expect(m.pace).toEqual(p.pace);
            expect(m.next).toEqual(p.next);
            expect(m.sb).toEqual(p.sb);
            expect(m.sp).toEqual(p.sp);
            expect(m.sn).toEqual(p.sn);
          }
        }
      }
    }
  });
});
