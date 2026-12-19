// State changes triggered by the user. Each one saves, renders and,
// where useful, shows an undo toast.
import { H, MIN, type Entry } from '../model';
import { label } from '../format';
import { go } from '../router';
import { commit, findDrink, store } from './store';
import { toast } from './toast';

const uid = (p: string) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function haptic(): void {
  try {
    navigator.vibrate?.(12);
  } catch {
    /* not supported */
  }
}

export function addDrink(id: string): void {
  const { S } = store;
  const d = findDrink(id);
  if (!d) return;
  if (S.sample) {
    S.drinks = [];
    S.sample = false;
  }
  const off = S.ui.off;
  const e: Entry = {
    id: uid('e'), def: d.id, name: d.name, ml: d.ml, abv: d.abv, carb: d.carb ? 1 : 0, note: d.note || '', t: Date.now() - off * MIN,
  };
  S.drinks.push(e);
  S.ui.prev = d.id;
  S.ui.last = d.id;
  S.ui.off = 0;
  S.ui.sel = null;
  commit();
  haptic();
  toast(`${label(d)} ${off ? 'vor ' + off + ' min ' : ''}eingetragen`, {
    undo: () => {
      S.drinks = S.drinks.filter((x) => x.id !== e.id);
      commit();
    },
    view: () => go('uebersicht'),
  });
}

export function deleteEntry(id: string): void {
  const { S } = store;
  const i = S.drinks.findIndex((x) => x.id === id);
  if (i < 0) return;
  const [r] = S.drinks.splice(i, 1);
  commit();
  toast(`${label(r)} gelöscht`, {
    undo: () => {
      S.drinks.push(r);
      commit();
    },
  });
}

export function resetEvening(): void {
  const { S } = store;
  const old = S.drinks;
  const wasSample = S.sample;
  S.drinks = [];
  S.sample = false;
  S.ui.sel = null;
  commit();
  toast('Neuer Abend gestartet', {
    undo: () => {
      S.drinks = old;
      S.sample = wasSample;
      commit();
    },
  });
}

export function clearSample(): void {
  store.S.drinks = [];
  store.S.sample = false;
  commit();
}

/** New time "HH:MM": keep the date closest to the original time, never in the future. */
export function editTime(id: string, value: string): void {
  const { S } = store;
  const d = S.drinks.find((x) => x.id === id);
  if (!d || !/^\d{1,2}:\d{2}/.test(value)) return;
  const [hh, mm] = value.split(':').map(Number);
  const dt = new Date(d.t);
  dt.setHours(hh, mm, 0, 0);
  let t = dt.getTime();
  if (t - d.t > 12 * H) t -= 24 * H;
  if (d.t - t > 12 * H) t += 24 * H;
  if (t > Date.now()) t -= 24 * H;
  d.t = t;
  S.sample = false;
  commit();
}

export function addCustom(name: string, ml: number, abv: number, carb: boolean): boolean {
  if (!name || !(ml > 0) || !(abv > 0)) return false;
  store.S.custom.push({ id: uid('c'), name, ml, abv, carb: carb ? 1 : 0 });
  commit();
  toast(`${name} als Knopf gespeichert`);
  return true;
}

export function deleteCustom(id: string): void {
  const { S } = store;
  const i = S.custom.findIndex((x) => x.id === id);
  if (i < 0) return;
  const [r] = S.custom.splice(i, 1);
  const { prev, last } = S.ui;
  if (S.ui.prev === id) S.ui.prev = 'b05';
  if (S.ui.last === id) S.ui.last = null;
  commit();
  toast(`${r.name} entfernt`, {
    undo: () => {
      S.custom.splice(i, 0, r);
      S.ui.prev = prev;
      S.ui.last = last;
      commit();
    },
  });
}
