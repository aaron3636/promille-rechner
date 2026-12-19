// localStorage persistence. Same key and data shape as prototype.html,
// so existing data stays compatible. New UI fields are additions only.
import { BETA, DEF, MIN, SEX, STOM, type DrinkDef, type Entry, type Settings } from './model';

export const KEY = 'promille-rechner-v1';

export type Tab = 'getraenke' | 'uebersicht';
export type View = '3' | '6' | 'z';
export interface Show { stop: number; pace: number; next: number }

export interface UiState {
  view: View;
  pace: number;
  /** drink for the "+1" forecast */
  prev: string;
  show: Show;
  /** "Getrunken vor … min" offset for the next entry */
  off: number;
  /** selected risk level, null = current level */
  sel: number | null;
  // --- new in the PWA ---
  /** last open tab */
  tab: Tab;
  /** drink for "Nochmal", null = latest logged drink */
  last: string | null;
}

export interface State {
  drinks: Entry[];
  custom: DrinkDef[];
  set: Settings;
  ui: UiState;
  sample: boolean;
}

export const defaults = (): State => ({
  drinks: [],
  custom: [],
  set: { kg: 80, sex: 'm', stom: 'snack', beta: 'mid' },
  ui: { view: '6', pace: 2, prev: 'b05', show: { stop: 1, pace: 1, next: 1 }, off: 0, sel: null, tab: 'getraenke', last: null },
  sample: false,
});

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const pick = <T extends string>(v: unknown, ok: readonly T[], d: T): T => (ok.includes(v as T) ? (v as T) : d);

const validEntry = (e: unknown): e is Entry =>
  isObj(e) && typeof e.id === 'string' && isNum(e.t) && isNum(e.ml) && isNum(e.abv) && typeof e.name === 'string';
const validDrink = (d: unknown): d is DrinkDef =>
  isObj(d) && typeof d.id === 'string' && typeof d.name === 'string' && isNum(d.ml) && isNum(d.abv) && d.ml > 0;

/** Merge saved data over the defaults, like the prototype, and drop invalid values. */
export function merge(s: unknown): State {
  const d = defaults();
  if (!isObj(s)) return d;
  const set = isObj(s.set) ? s.set : {};
  const ui = isObj(s.ui) ? s.ui : {};
  const show = isObj(ui.show) ? ui.show : {};
  const kg = isNum(set.kg) && set.kg >= 35 && set.kg <= 220 ? Math.round(set.kg) : d.set.kg;
  return {
    ...(s as Partial<State>),
    drinks: Array.isArray(s.drinks) ? s.drinks.filter(validEntry) : [],
    custom: Array.isArray(s.custom) ? s.custom.filter(validDrink) : [],
    set: {
      ...(set as Partial<Settings>),
      kg,
      sex: pick(set.sex, Object.keys(SEX) as Settings['sex'][], d.set.sex),
      stom: pick(set.stom, Object.keys(STOM) as Settings['stom'][], d.set.stom),
      beta: pick(set.beta, Object.keys(BETA) as Settings['beta'][], d.set.beta),
    },
    ui: {
      ...(ui as Partial<UiState>),
      view: pick(ui.view, ['3', '6', 'z'] as const, d.ui.view),
      pace: [1, 2, 3].includes(ui.pace as number) ? (ui.pace as number) : d.ui.pace,
      prev: typeof ui.prev === 'string' ? ui.prev : d.ui.prev,
      show: { ...d.ui.show, ...(show as Partial<Show>) },
      off: [0, 15, 30, 60].includes(ui.off as number) ? (ui.off as number) : 0,
      sel: isNum(ui.sel) && ui.sel >= 0 && ui.sel <= 7 ? ui.sel : null,
      tab: pick(ui.tab, ['getraenke', 'uebersicht'] as const, d.ui.tab),
      last: typeof ui.last === 'string' ? ui.last : null,
    },
    sample: s.sample === true,
  };
}

/** Returns null when nothing (valid) is saved yet. */
export function load(): State | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s: unknown = JSON.parse(raw);
    return isObj(s) ? merge(s) : null;
  } catch {
    return null;
  }
}

export function save(s: State): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked: the app keeps working in memory */
  }
}

/** Ask the browser not to evict our data (best effort). */
export function requestPersist(): void {
  try {
    navigator.storage?.persist?.().catch(() => {});
  } catch {
    /* not supported */
  }
}

/** The sample evening from the prototype: 4 × Bier 0,5 l and a shot over the last 160 minutes. */
export function sampleEvening(now = Date.now()): Entry[] {
  const b = DEF[2];
  const sh = DEF[6];
  return ([[b, 160], [b, 105], [b, 65], [sh, 35], [b, 15]] as const).map(([d, m], i) => ({
    id: 's' + i, def: d.id, name: d.name, ml: d.ml, abv: d.abv, carb: 0, note: '', t: now - m * MIN,
  }));
}
