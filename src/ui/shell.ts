// Header (live strip, gear), banner, tab bar and the settings sheet.
import { BETA, H, LV, SEX, STOM, levelIndex, type Settings } from '../model';
import { fmt } from '../format';
import { currentTab, go, openOverlay, scrollTop } from '../router';
import { save, type Tab } from '../storage';
import { actionTarget, $, segHTML, setHTML, setText } from './dom';
import { clearSample, resetEvening } from './actions';
import { commit, onRender, store } from './store';

/** Level name and dot color for a BAC value (same rules as the prototype). */
export function levelInfo(cur: number, hasDrinks: boolean, peak: number): { name: string; color: string | null } {
  if (cur < 0.02) return { name: hasDrinks && peak > 0.02 ? 'Alkohol geht gerade ins Blut' : 'Nüchtern', color: null };
  const l = LV[levelIndex(cur)];
  return { name: l.k, color: l.c };
}

export function paintDot(el: HTMLElement, color: string | null): void {
  el.style.background = color ?? 'transparent';
  el.style.boxShadow = color ? '' : 'inset 0 0 0 2px var(--mut)';
}

/** Show a tab: called by the router. */
export function showTab(tab: Tab): void {
  document.body.dataset.tab = tab;
  for (const s of document.querySelectorAll<HTMLElement>('.tab')) s.hidden = s.dataset.tab !== tab;
  for (const a of document.querySelectorAll<HTMLElement>('.tabbar a')) {
    if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  if (store.S.ui.tab !== tab) {
    store.S.ui.tab = tab;
    save(store.S);
  }
}

function renderShell(): void {
  const { S, M } = store;
  if (!M) return;
  const info = levelInfo(M.cur, M.ds.length > 0, M.sb.pv);
  setText($('stripV'), fmt(M.cur));
  setText($('stripL'), info.name);
  paintDot($('stripDot'), info.color);
  $('strip').setAttribute('aria-label', `Aktuell ${fmt(M.cur)} Promille, ${info.name}. Zur Übersicht`);

  const lastT = M.ds.length ? Math.max(...M.ds.map((d) => d.t)) : 0;
  setHTML(
    $('banner'),
    S.sample
      ? `<div class="banner"><span>Das ist ein Beispielabend. Sobald du ein Getränk einträgst, startet dein eigener Abend.</span><button type="button" data-act="clearSample">Leeren</button></div>`
      : M.ds.length && M.now - lastT > 16 * H && M.cur === 0
        ? `<div class="banner"><span>Der letzte Abend ist vorbei.</span><button type="button" data-act="reset">Neuer Abend</button></div>`
        : '',
  );

  // settings sheet
  setHTML($('sexSeg'), segHTML('set', Object.entries(SEX).map(([k, v]) => [k, v.l]), S.set.sex, 'sex'));
  setHTML($('stomSeg'), segHTML('set', Object.entries(STOM).map(([k, v]) => [k, v.l]), S.set.stom, 'stom'));
  setHTML($('betaSeg'), segHTML('set', Object.entries(BETA).map(([k, v]) => [k, v.l + ' ‰']), S.set.beta, 'beta'));
  const kg = $<HTMLInputElement>('kg');
  if (document.activeElement !== kg) kg.value = String(S.set.kg);
}

function initSheet(): void {
  const sheet = $<HTMLDialogElement>('sheet');
  let release: (() => void) | null = null;

  $('gear').addEventListener('click', () => {
    if (sheet.open) return;
    sheet.showModal();
    release = openOverlay(() => sheet.close());
  });
  sheet.addEventListener('close', () => {
    release?.();
    release = null;
  });
  $('sheetClose').addEventListener('click', () => sheet.close());
  // tap on the backdrop closes the sheet
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) sheet.close();
  });

  sheet.addEventListener('click', (e) => {
    const b = actionTarget(e);
    if (!b || b.dataset.act !== 'set' || !b.dataset.k) return;
    (store.S.set as unknown as Record<string, string>)[b.dataset.k as keyof Settings] = b.dataset.v!;
    commit();
  });

  const kg = $<HTMLInputElement>('kg');
  const applyKg = (final: boolean) => {
    const v = Math.round(+kg.value);
    if (v >= 35 && v <= 220) {
      if (v !== store.S.set.kg) {
        store.S.set.kg = v;
        commit();
      }
    } else if (final) {
      kg.value = String(store.S.set.kg);
    }
  };
  kg.addEventListener('input', () => applyKg(false));
  kg.addEventListener('change', () => applyKg(true));
}

export function initShell(): void {
  $('strip').addEventListener('click', () => go('uebersicht'));

  // a tap on the active tab scrolls it to the top
  for (const a of document.querySelectorAll<HTMLAnchorElement>('.tabbar a')) {
    a.addEventListener('click', (e) => {
      if (a.dataset.tab === currentTab()) {
        e.preventDefault();
        scrollTop();
      }
    });
  }

  $('banner').addEventListener('click', (e) => {
    const a = actionTarget(e)?.dataset.act;
    if (a === 'clearSample') clearSample();
    else if (a === 'reset') resetEvening();
  });

  initSheet();
  onRender(renderShell);
}
