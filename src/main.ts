import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import './styles.css';

import { initPWA } from './pwa';
import { initRouter } from './router';
import { load, merge, requestPersist, sampleEvening } from './storage';
import { initDrinks } from './ui/drinks';
import { initOverview } from './ui/overview';
import { initShell, showTab } from './ui/shell';
import { render, store } from './ui/store';
import { initToast } from './ui/toast';

const saved = load();
store.S = saved ?? merge(null);
if (!saved) {
  // first launch: show a sample evening with a banner
  store.S.drinks = sampleEvening();
  store.S.sample = true;
}

initToast();
initShell();
initDrinks();
initOverview();
render();
initRouter(store.S.ui.tab, showTab);
requestPersist();
initPWA();

// recalculate every 30 seconds and when the app comes back to the foreground
setInterval(render, 30_000);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) render();
});
addEventListener('pageshow', (e) => {
  if (e.persisted) render();
});
