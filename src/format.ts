// German number, volume and time formats (same output as the prototype).
import { LV, MIN } from './model';

export const fmt = (v: number, d = 2): string => v.toFixed(d).replace('.', ',');
export const num = (v: number): string => v.toLocaleString('de-DE');

export const vol = (d: { ml: number }): string =>
  d.ml >= 100 ? num(d.ml / 1000) + ' l' : num(d.ml / 10) + ' cl';
export const label = (d: { name: string; ml: number }): string => d.name + ' ' + vol(d);
export const sub = (d: { ml: number; abv: number; note?: string }): string =>
  (d.note ? vol(d) + ' ' + d.note : vol(d)) + ' · ' + num(d.abv) + ' %';

export const tm = (t: number): string =>
  new Date(t).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

/** Time with "morgen" or the weekday when it is not today. */
export function dayTm(t: number, now = Date.now()): string {
  const d = new Date(t);
  const dd = Math.round((new Date(t).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5);
  return (dd === 1 ? 'morgen ' : dd > 1 ? d.toLocaleDateString('de-DE', { weekday: 'short' }) + ' ' : '') + tm(t);
}

/** "2 h 15 min" or "40 min". */
export function dur(ms: number): string {
  const m = Math.max(0, Math.round(ms / MIN));
  const h = Math.floor(m / 60);
  return h ? `${h} h ${m % 60} min` : `${m} min`;
}

/** "0,3–0,5" or "ab 4,0" for a risk level. */
export const range = (i: number): string => (i === 7 ? 'ab 4,0' : fmt(LV[i].a, 1) + '–' + fmt(LV[i].b, 1));

export const esc = (s: unknown): string =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
