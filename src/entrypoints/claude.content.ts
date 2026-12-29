import { defineContentScript } from 'wxt/utils/define-content-script';
import { createGuard } from '../guard';
import { createPage } from '../page/page';
import { createStore, resolve } from '../settings';

export default defineContentScript({
  matches: ['https://claude.ai/*'],
  runAt: 'document_start',
  main() {
    const guard = createGuard((error) => {
      console.error('Claude themes turned itself off on this page', error);
      page.dispose();
    });
    const page = createPage(guard);
    const store = createStore(guard);
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const show = () => page.show(resolve(store.current, reducedMotion.matches));

    store.subscribe(show);
    reducedMotion.addEventListener('change', guard(show));
    // load() starts before the copy is shown, so a copy that makes showing fail is still corrected. It is asynchronous, so the copy shows before the first paint.
    // Without a copy, nothing shows until storage has answered, so a saved Off is respected.
    const copy = store.start();
    guard(() => store.load())();
    if (copy) guard(show)();
  },
});
