import { describe, expect, it } from 'vitest';
import { defaults, merge } from './storage';

describe('storage', () => {
  it('reads data saved by prototype.html unchanged and adds the new UI fields', () => {
    const proto = {
      drinks: [{ id: 'e1', def: 'b05', name: 'Bier', ml: 500, abv: 4.5, carb: 0, note: '', t: 1_700_000_000_000 }],
      custom: [{ id: 'c1', name: 'Aperol', ml: 200, abv: 11, carb: 1 }],
      set: { kg: 72, sex: 'w', stom: 'meal', beta: 'fast' },
      ui: { view: 'z', pace: 3, prev: 'c1', show: { stop: 1, pace: 0, next: 1 }, off: 0, sel: 4 },
      sample: false,
    };
    const s = merge(JSON.parse(JSON.stringify(proto)));
    expect(s.drinks).toEqual(proto.drinks);
    expect(s.custom).toEqual(proto.custom);
    expect(s.set).toEqual(proto.set);
    expect(s.ui).toEqual({ ...proto.ui, tab: 'getraenke', last: null });
    expect(s.sample).toBe(false);
  });

  it('falls back to defaults for missing or broken values', () => {
    expect(merge(null)).toEqual(defaults());
    const s = merge({ set: { kg: 'x', stom: 'pizza' }, ui: { pace: 9, tab: 'foo' }, drinks: [{ id: 1 }, null] });
    expect(s.set).toEqual(defaults().set);
    expect(s.ui.pace).toBe(2);
    expect(s.ui.tab).toBe('getraenke');
    expect(s.drinks).toEqual([]);
  });
});
