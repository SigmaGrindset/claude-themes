import { browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { createGuard } from '../guard';
import { createPage } from '../page/page';
import { saveReport } from '../page/report';
import { createPanel } from '../panel/panel';
import { createStore, resolve } from '../settings';

export default defineContentScript({
  matches: ['https://claude.ai/*'],
  runAt: 'document_start',
  main() {
    let failed = false;
    const guard = createGuard((error) => {
      failed = true;
      console.error('Claude themes turned itself off on this page', error);
      page.dispose();
      panel.dispose();
    });
    const page = createPage(guard);
    const store = createStore(guard);
    const panel = createPanel(guard, store);
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const show = () => {
      const look = resolve(store.current, reducedMotion.matches);
      page.show(look);
      panel.show(look);
    };

    browser.runtime.onMessage.addListener((message) => {
      if (message === 'toggle-panel' && !failed) return guard(panel.toggle)();
      if (message !== 'toggle-panel' && message !== 'save-report') return;
      // Not guarded, so a report can still be saved after an error has turned the themes off, and can't turn them off itself.
      try {
        saveReport(page.withoutTheme);
      } catch (error) {
        console.error('Claude themes could not save the page report', error);
      }
    });

    store.subscribe(show);
    reducedMotion.addEventListener('change', guard(show));
    // load() starts before the copy is shown, so a copy that makes showing fail is still corrected. It is asynchronous, so the copy shows before the first paint.
    // Without a copy, nothing shows until storage has answered, so a saved Off is respected.
    const copy = store.start();
    guard(() => store.load())();
    if (copy) guard(show)();
  },
});
