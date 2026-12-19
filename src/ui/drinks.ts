// Tab "Getränke": Nochmal, time offset, drink buttons, custom drinks, tonight's log.
import { BEER, factor, grams } from '../model';
import { esc, fmt, label, num, sub, tm } from '../format';
import { actionTarget, $, segHTML, setHTML, setText } from './dom';
import { addCustom, addDrink, deleteCustom, deleteEntry, editTime, resetEvening } from './actions';
import { allDrinks, commit, lastDrink, onRender, store } from './store';

const OFFSETS: [number, string][] = [[0, 'jetzt'], [15, 'vor 15 min'], [30, 'vor 30 min'], [60, 'vor 60 min']];

function renderDrinks(): void {
  const { S, M } = store;
  if (!M) return;
  const f = factor(S.set);
  const ds = M.ds;

  // Nochmal
  const again = $<HTMLButtonElement>('again');
  const ld = lastDrink();
  again.hidden = !ld;
  if (ld) {
    again.dataset.v = ld.id;
    setText($('againN'), label(ld));
    setText($('againP'), `≈ +${fmt(grams(ld) * f)} ‰`);
    again.setAttribute('aria-label', `Nochmal ${label(ld)}, ungefähr plus ${fmt(grams(ld) * f)} Promille`);
  }

  setHTML($('offSeg'), segHTML('off', OFFSETS, S.ui.off));

  setHTML(
    $('drinks'),
    allDrinks()
      .map((d) => {
        const c = ds.filter((x) => x.def === d.id).length;
        return `<button type="button" class="dr" data-act="add" data-v="${esc(d.id)}"><span class="n">${esc(d.name)}</span><span class="v">${esc(sub(d))}</span><span class="p">≈ +${fmt(grams(d) * f)} ‰</span>${c ? `<span class="c"><span class="vh">heute </span>${c}<span class="vh">×</span></span>` : ''}</button>`;
      })
      .join(''),
  );

  setHTML(
    $('clist'),
    S.custom
      .map((d) => `<span>${esc(label(d))} · ${esc(num(d.abv))} %${d.carb ? ' · Kohlensäure' : ''}<button type="button" data-act="delc" data-v="${esc(d.id)}" aria-label="${esc(d.name)} entfernen">×</button></span>`)
      .join(''),
  );

  // log, newest first
  const g = ds.reduce((s, d) => s + grams(d), 0);
  setText(
    $('sum'),
    ds.length ? `${ds.length} ${ds.length === 1 ? 'Getränk' : 'Getränke'} · ${Math.round(g)} g Alkohol · entspricht ≈ ${fmt(g / grams(BEER), 1)} × Bier 0,5 l` : '',
  );
  const sorted = [...S.drinks].sort((a, b) => b.t - a.t);
  const log = $('log');
  // do not replace the list while a time field is being edited
  if (log.contains(document.activeElement) && document.activeElement instanceof HTMLInputElement) return;
  setHTML(
    log,
    sorted.length
      ? sorted
          .map(
            (d) =>
              `<li><input type="time" data-time="${esc(d.id)}" value="${tm(d.t)}" aria-label="Uhrzeit von ${esc(label(d))} ändern"><div><div class="nm">${esc(d.name)}</div><div class="sm">${esc(sub(d))}</div></div><span class="g">${fmt(grams(d), 1)} g</span><button type="button" class="x" data-act="del" data-v="${esc(d.id)}" aria-label="${esc(label(d))} löschen">×</button></li>`,
          )
          .join('')
      : '<li class="empty">Noch nichts eingetragen. Tipp oben auf ein Getränk.</li>',
  );
}

export function initDrinks(): void {
  const sec = $('tab-getraenke');
  sec.addEventListener('click', (e) => {
    const b = actionTarget(e);
    if (!b) return;
    const v = b.dataset.v ?? '';
    switch (b.dataset.act) {
      case 'add':
      case 'again':
        addDrink(v);
        break;
      case 'off':
        store.S.ui.off = +v;
        commit();
        break;
      case 'del':
        deleteEntry(v);
        break;
      case 'delc':
        deleteCustom(v);
        break;
      case 'reset':
        resetEvening();
        break;
    }
  });

  const log = $('log');
  log.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement;
    const id = el.dataset.time;
    if (!id || !el.value) return;
    editTime(id, el.value);
  });
  // re-render after editing, in case updates were held back while the field had focus
  log.addEventListener('focusout', () => setTimeout(renderDrinks));

  $<HTMLFormElement>('custForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const ok = addCustom(
      $<HTMLInputElement>('cName').value.trim(),
      +$<HTMLInputElement>('cMl').value,
      +$<HTMLInputElement>('cAbv').value,
      $<HTMLInputElement>('cCarb').checked,
    );
    if (ok) form.reset();
  });

  onRender(renderDrinks);
}
