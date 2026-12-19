// Service worker registration with an update prompt.
import { registerSW } from 'virtual:pwa-register';
import { $ } from './ui/dom';

export function initPWA(): void {
  const box = $('upd');
  const updateSW = registerSW({
    onNeedRefresh() {
      box.hidden = false;
    },
    onRegisteredSW(_url, reg) {
      if (!reg) return;
      const check = () => {
        if (navigator.onLine) reg.update().catch(() => {});
      };
      // look for a new version every hour and when the app comes back to the foreground
      setInterval(check, 60 * 60 * 1000);
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) check();
      });
    },
  });
  $('updBtn').addEventListener('click', () => {
    box.hidden = true;
    void updateSW(true);
  });
  $('updX').addEventListener('click', () => {
    box.hidden = true;
  });
}
