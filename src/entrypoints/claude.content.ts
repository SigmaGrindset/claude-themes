import { browser } from 'wxt/browser';
import { defineContentScript } from 'wxt/utils/define-content-script';
import { createGuard, runAll } from '../guard';
import { createCheck } from '../page/check';
import { createPage } from '../page/page';
import { saveReport } from '../page/report';
import { createPanel } from '../panel/panel';
import { createStore, resolve } from '../settings';

export default defineContentScript({
  matches: ['https://claude.ai/*'],
  runAt: 'document_start',
  main(ctx) {
    let failed = false;
    const guard = createGuard((error) => {
      failed = true;
      console.error('Claude themes turned itself off on this page', error);
      try {
        // The check first, because it tells the panel that nothing is lost anymore.
        runAll(check.dispose, panel.dispose, page.dispose, () => ctx.abort());
      } catch {
        // The first error is the one to know about, and there is nothing left to do.
      }
    });
    // Can't turn the themes off, and still works after an error has done that.
    const report = () => {
      try {
        saveReport(page.withoutTheme);
      } catch (error) {
        console.error('Claude themes could not save the page report', error);
      }
    };
    const page = createPage(guard);
    const store = createStore(guard);
    const panel = createPanel(guard, store, { opened: () => check.now(), saveReport: report });
    const check = createCheck(guard, { keepSheet: page.keepSheet, report: panel.setProblems });
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const show = () => {
      const look = resolve(store.current, reducedMotion.matches);
      page.show(look);
      panel.show(look);
      check.watch(look !== null);
    };

    // Only the tests send 'save-report'.
    browser.runtime.onMessage.addListener((message) => {
      if (message === 'toggle-panel' && !failed) return guard(panel.toggle)();
      if (message === 'toggle-panel' || message === 'save-report') report();
    });

    store.subscribe(show);
    reducedMotion.addEventListener('change', guard(show));
    ctx.addEventListener(window, 'wxt:locationchange', guard(check.restart));
    // load() starts before the copy is shown, so a copy that makes showing fail is still corrected. It is asynchronous, so the copy shows before the first paint.
    // Without a copy, nothing shows until storage has answered, so a saved Off is respected.
    const copy = store.start();
    guard(() => store.load())();
    if (copy) guard(show)();
  },
});
