// Hash routing (#getraenke, #uebersicht). Every tab switch is a history
// entry, so the phone's back gesture switches tabs. Each tab keeps its
// own scroll position. Overlays (the settings sheet) also get a history
// entry, so "back" closes them first.
import type { Tab } from './storage';

export const TABS: readonly Tab[] = ['getraenke', 'uebersicht'];
const isTab = (v: string): v is Tab => (TABS as readonly string[]).includes(v);

let current: Tab | null = null;
const scroll: Partial<Record<Tab, number>> = {};
let overlayClose: (() => void) | null = null;

export function tabFromHash(): Tab | null {
  const h = decodeURIComponent(location.hash.slice(1));
  return isTab(h) ? h : null;
}

export const currentTab = (): Tab | null => current;

/** Start routing. `show` is called for the first tab and on every change. */
export function initRouter(initial: Tab, show: (tab: Tab) => void): void {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  const apply = () => {
    const fromHash = tabFromHash();
    const next = fromHash ?? current ?? initial;
    if (!fromHash) history.replaceState(history.state, '', '#' + next);
    if (next === current) return;
    if (current) scroll[current] = window.scrollY;
    current = next;
    show(next);
    window.scrollTo(0, scroll[next] ?? 0);
  };

  addEventListener('hashchange', apply);
  addEventListener('popstate', () => {
    // "back" while an overlay is open closes the overlay
    if (overlayClose && !history.state?.overlay) {
      const close = overlayClose;
      overlayClose = null;
      close();
    }
  });
  apply();
}

/** Switch tabs by pushing a new hash (a history entry). */
export function go(tab: Tab): void {
  if (tab !== current) location.hash = tab;
}

/** Scroll the active tab to the top (tap on the active tab button). */
export function scrollTop(): void {
  window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

/**
 * Register an open overlay. `onBack` runs when the user goes back.
 * Returns a function to call when the overlay closes by itself
 * (button, Esc, backdrop); it removes the history entry again.
 */
export function openOverlay(onBack: () => void): () => void {
  history.pushState({ ...(history.state ?? {}), overlay: 1 }, '');
  overlayClose = onBack;
  return () => {
    if (overlayClose !== onBack) return; // already closed by "back"
    overlayClose = null;
    if (history.state?.overlay) history.back();
  };
}
