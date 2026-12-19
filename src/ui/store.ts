// App state, the computed model, and the render loop.
import { DEF, computeModel, type DrinkDef, type Model } from '../model';
import { defaults, save, type State } from '../storage';

export const store: { S: State; M: Model | null } = { S: defaults(), M: null };

const renderers: (() => void)[] = [];
export const onRender = (fn: () => void): void => { renderers.push(fn); };

export const allDrinks = (): DrinkDef[] => DEF.concat(store.S.custom);
export const findDrink = (id: string | null | undefined): DrinkDef | undefined =>
  id ? allDrinks().find((d) => d.id === id) : undefined;

/** Drink for the "+1" forecast; defaults to Bier 0,5 l like the prototype. */
export const previewDrink = (): DrinkDef => findDrink(store.S.ui.prev) ?? DEF[2];

/** Drink for "Nochmal": the last one added, else the latest logged drink. */
export function lastDrink(): DrinkDef | undefined {
  const d = findDrink(store.S.ui.last);
  if (d) return d;
  const sorted = [...store.S.drinks].sort((a, b) => b.t - a.t);
  for (const e of sorted) {
    const def = findDrink(e.def);
    if (def) return def;
  }
  return undefined;
}

export function render(): void {
  const { S } = store;
  store.M = computeModel({ drinks: S.drinks, set: S.set, paceHours: S.ui.pace, preview: previewDrink(), now: Date.now() });
  for (const r of renderers) r();
}

/** Save and render. */
export function commit(): void {
  save(store.S);
  render();
}
