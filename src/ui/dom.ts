// Small DOM helpers.
export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

const last = new WeakMap<Element, string>();
/** Set innerHTML only when it changed: keeps focus, scroll and :active states intact. */
export function setHTML(el: Element, html: string): void {
  if (last.get(el) === html) return;
  el.innerHTML = html;
  last.set(el, html);
}
export function setText(el: Element, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

/** Segmented control buttons with aria-pressed. */
export function segHTML(act: string, opts: [string | number, string][], cur: unknown, k?: string): string {
  return opts
    .map(([v, l]) => `<button type="button" data-act="${act}"${k ? ` data-k="${k}"` : ''} data-v="${v}" aria-pressed="${String(v) === String(cur)}">${l}</button>`)
    .join('');
}

/** Closest element with data-act inside a click event. */
export function actionTarget(e: Event): HTMLElement | null {
  return e.target instanceof Element ? e.target.closest<HTMLElement>('[data-act]') : null;
}
