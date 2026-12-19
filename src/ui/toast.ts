// One toast at a time, with optional "Rückgängig" and "Ansehen" buttons.
import { $ } from './dom';

interface ToastOpts { undo?: () => void; view?: () => void }

let timer = 0;
let current: ToastOpts = {};

function hide(): void {
  $('toast').classList.remove('show');
  current = {};
}

export function toast(msg: string, opts: ToastOpts = {}): void {
  current = opts;
  $('toastMsg').textContent = msg;
  $('toastUndo').hidden = !opts.undo;
  $('toastView').hidden = !opts.view;
  $('toast').classList.add('show');
  clearTimeout(timer);
  timer = window.setTimeout(hide, 5000);
}

export function initToast(): void {
  $('toastUndo').addEventListener('click', () => {
    const f = current.undo;
    hide();
    f?.();
  });
  $('toastView').addEventListener('click', () => {
    const f = current.view;
    hide();
    f?.();
  });
}
