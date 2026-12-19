// Pure BAC simulation (no DOM). Ported 1:1 from prototype.html.
// Every drink goes into the blood with a first-order absorption curve,
// the liver removes alcohol at a constant rate (zero order).

export const H = 3_600_000;
export const MIN = 60_000;

export type Sex = 'm' | 'w';
export type Stomach = 'leer' | 'snack' | 'meal';
export type Beta = 'slow' | 'mid' | 'fast';

export interface Settings {
  kg: number;
  sex: Sex;
  stom: Stomach;
  beta: Beta;
}

export interface DrinkDef {
  id: string;
  name: string;
  ml: number;
  abv: number;
  carb?: number;
  note?: string;
}

/** A logged drink. Same shape as in the prototype's localStorage data. */
export interface Entry {
  id: string;
  def: string;
  name: string;
  ml: number;
  abv: number;
  carb: number;
  note: string;
  t: number;
}

/** Anything the simulation can absorb: a real drink or a virtual "pace" drink with fixed grams. */
export interface SimDrink {
  t: number;
  ml?: number;
  abv?: number;
  g?: number;
  carb?: number;
}

export interface Level {
  a: number;
  b: number;
  c: string;
  k: string;
  s: string;
  t: string;
}

export const DEF: DrinkDef[] = [
  { id: 'b03', name: 'Bier', ml: 300, abv: 4.5 },
  { id: 'b04', name: 'Bier', ml: 400, abv: 4.5 },
  { id: 'b05', name: 'Bier', ml: 500, abv: 4.5 },
  { id: 'w01', name: 'Wein', ml: 100, abv: 12 },
  { id: 'w02', name: 'Wein', ml: 200, abv: 12 },
  { id: 'sekt', name: 'Sekt', ml: 100, abv: 11, carb: 1 },
  { id: 'shot', name: 'Shot', ml: 20, abv: 40 },
  { id: 'jag', name: 'Jägermeister', ml: 20, abv: 35 },
  { id: 'gt', name: 'Gin Tonic', ml: 40, abv: 40, carb: 1, note: 'Gin' },
  { id: 'ld', name: 'Longdrink', ml: 40, abv: 37.5, carb: 1, note: 'Spirituose' },
];

/** The reference drink for "× Bier 0,5 l". */
export const BEER = DEF[2];

export const LV: Level[] = [
  { a: 0, b: 0.3, c: '#ddd8cb', k: 'Leicht angeheitert', s: 'Leicht locker', t: 'Entspannung und leichte Enthemmung. Konzentration und Reaktion sind schon messbar etwas schlechter.' },
  { a: 0.3, b: 0.5, c: '#f3d76b', k: 'Reaktion leidet', s: 'Reaktion leidet', t: 'Reaktionszeit wird länger, Entfernungen und Geschwindigkeiten werden schlechter eingeschätzt. Am Steuer ab 0,3 ‰ strafbar, wenn du auffällig fährst.' },
  { a: 0.5, b: 0.8, c: '#f4b63f', k: 'Enthemmt', s: 'Enthemmt', t: 'Deutlich langsamere Reaktion, Risikobereitschaft und Selbstüberschätzung steigen, Sehen im Dunkeln wird schlechter. Ab 0,5 ‰ am Steuer eine Ordnungswidrigkeit.' },
  { a: 0.8, b: 1.1, c: '#ef8d34', k: 'Tunnelblick', s: 'Tunnelblick', t: 'Das Blickfeld engt sich ein, Gleichgewicht und Koordination lassen nach, oft Euphorie. Ab 1,1 ‰ gilt man am Steuer als absolut fahruntüchtig (Straftat).' },
  { a: 1.1, b: 2, c: '#e2583a', k: 'Rausch: Torkeln, Lallen', s: 'Torkeln, Lallen', t: 'Sprechstörungen, Torkeln, starke Enthemmung, Stimmungsschwankungen bis zu Aggressivität. Sturz- und Verletzungsgefahr, erste Erinnerungslücken. Ab 1,6 ‰ auch auf dem Fahrrad eine Straftat.' },
  { a: 2, b: 3, c: '#c42a3a', k: 'Betäubung: Filmriss', s: 'Filmriss', t: 'Starke Koordinationsstörungen, Verwirrtheit, Erbrechen, Filmriss. Nicht mehr allein lassen; wenn jemand wegdämmert, stabile Seitenlage.' },
  { a: 3, b: 4, c: '#841a3c', k: 'Bewusstlosigkeit möglich', s: 'Bewusstlos', t: 'Bewusstlosigkeit, Reflexe fallen aus, Erstickungsgefahr durch Erbrochenes, Unterkühlung. Lebensgefahr: 112 rufen.' },
  { a: 4, b: 9, c: '#46102b', k: 'Lebensgefahr', s: 'Lebensgefahr', t: 'Koma, Atemlähmung und Kreislaufversagen möglich. Sofort 112 rufen.' },
];

export const STOM: Record<Stomach, { ka: number; def: number; l: string }> = {
  leer: { ka: 4, def: 0.1, l: 'Nüchtern' },
  snack: { ka: 2.2, def: 0.15, l: 'Snack' },
  meal: { ka: 1.3, def: 0.2, l: 'Gegessen' },
};
export const BETA: Record<Beta, { v: number; l: string }> = {
  slow: { v: 0.1, l: '0,10' },
  mid: { v: 0.13, l: '0,13' },
  fast: { v: 0.16, l: '0,16' },
};
export const SEX: Record<Sex, { r: number; l: string }> = {
  m: { r: 0.7, l: 'Mann' },
  w: { r: 0.6, l: 'Frau' },
};

export const DEFAULT_SETTINGS: Settings = { kg: 80, sex: 'm', stom: 'snack', beta: 'mid' };

/** Carbonated drinks absorb this much faster. */
export const CARB_FACTOR = 1.35;
/** Density of ethanol in g/ml. */
export const ETHANOL_DENSITY = 0.789;

/** Grams of pure alcohol: ml × abv/100 × 0.789 (or fixed grams for virtual drinks). */
export function grams(d: { ml?: number; abv?: number; g?: number }): number {
  return d.g != null ? d.g : (d.ml ?? 0) * (d.abv ?? 0) / 100 * ETHANOL_DENSITY;
}

/** ‰ per gram that eventually reaches the blood: (1 − deficit) / (kg × r). */
export function factor(s: Settings): number {
  return (1 - STOM[s.stom].def) / (s.kg * SEX[s.sex].r);
}

/** Simulate BAC in 1-minute steps from t0 to t1 (inclusive). */
export function simulate(list: SimDrink[], t0: number, t1: number, s: Settings): Float32Array {
  const st = STOM[s.stom];
  const f = factor(s);
  const b = BETA[s.beta].v / 60;
  const ds = list.map((d) => ({ t: d.t, C: grams(d) * f, k: st.ka * (d.carb ? CARB_FACTOR : 1) / 60 }));
  const n = Math.round((t1 - t0) / MIN) + 1;
  const out = new Float32Array(n);
  let B = 0;
  let prev = 0;
  for (let i = 0; i < n; i++) {
    const t = t0 + i * MIN;
    let A = 0;
    for (const d of ds) {
      const m = (t - d.t) / MIN;
      if (m > 0) A += d.C * (1 - Math.exp(-d.k * m));
    }
    B += A - prev;
    prev = A;
    B -= b;
    if (B < 0) B = 0;
    out[i] = B;
  }
  return out;
}

/** Grams per hour over the last window; window = min(2 h, max(1 h, time since first drink)). */
export function paceRate(ds: SimDrink[], now: number): number {
  if (!ds.length) return 0;
  const first = Math.min(...ds.map((d) => d.t));
  const win = Math.min(2 * H, Math.max(H, now - first));
  return ds.filter((d) => d.t > now - win).reduce((sum, d) => sum + grams(d), 0) / (win / H);
}

/** Virtual drinks every 10 minutes for `hours` hours at `rate` g/h. */
export function paceDrinks(rate: number, now: number, hours: number): SimDrink[] {
  const vd: SimDrink[] = [];
  for (let k = 0; k < hours * 6; k++) vd.push({ t: now + (k + 0.5) * 10 * MIN, g: rate / 6 });
  return vd;
}

export interface PeakStats {
  /** index of the peak (≥ ni) */
  pi: number;
  /** peak value */
  pv: number;
  /** index where BAC is back to 0 after the peak, −1 if not within the series */
  zi: number;
}

export function peakStats(s: ArrayLike<number>, ni: number): PeakStats {
  let pi = ni;
  let pv = s[ni] || 0;
  for (let i = ni; i < s.length; i++) if (s[i] > pv) { pv = s[i]; pi = i; }
  let zi = -1;
  if (pv > 0) for (let i = pi; i < s.length; i++) if (s[i] <= 0) { zi = i; break; }
  return { pi, pv, zi };
}

/** Value at index i, clamped to the series. */
export const at = (s: ArrayLike<number>, i: number): number => (i < 0 ? 0 : s[Math.min(i, s.length - 1)] || 0);

export function levelIndex(v: number): number {
  let i = 0;
  LV.forEach((l, j) => { if (v >= l.a) i = j; });
  return i;
}

export interface ModelInput {
  drinks: Entry[];
  set: Settings;
  /** duration of the "Weiter wie bisher" forecast in hours (1, 2 or 3) */
  paceHours: number;
  /** drink for the "+1 Getränk" forecast */
  preview: DrinkDef;
  now: number;
}

export interface Model {
  now: number;
  t0: number;
  t1: number;
  /** index of "now" in the series */
  ni: number;
  /** drinks that count (not in the future) */
  ds: Entry[];
  /** "stop now": past and forecast without more drinks */
  base: Float32Array;
  /** "keep drinking at the same pace", null without drinks */
  pace: Float32Array | null;
  /** "one more drink now" */
  next: Float32Array;
  /** pace in grams per hour */
  rate: number;
  pd: DrinkDef;
  sb: PeakStats;
  sp: PeakStats | null;
  sn: PeakStats;
  /** current BAC */
  cur: number;
}

export function computeModel({ drinks, set, paceHours, preview, now }: ModelInput): Model {
  const ds = drinks.filter((d) => d.t <= now + MIN);
  const t0 = Math.floor((ds.length ? Math.min(...ds.map((d) => d.t)) : now) / MIN) * MIN;
  const t1 = now + 24 * H;
  const ni = Math.round((now - t0) / MIN);
  const base = simulate(ds, t0, t1, set);
  const rate = paceRate(ds, now);
  const pace = ds.length ? simulate([...ds, ...paceDrinks(rate, now, paceHours)], t0, t1, set) : null;
  const next = simulate([...ds, { ...preview, t: now }], t0, t1, set);
  return {
    now, t0, t1, ni, ds, base, pace, next, rate, pd: preview,
    sb: peakStats(base, ni),
    sp: pace ? peakStats(pace, ni) : null,
    sn: peakStats(next, ni),
    cur: at(base, ni),
  };
}
