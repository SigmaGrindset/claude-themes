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
    // With a copy in the page, show it before the first frame. Without one, wait for storage, so a saved Off is respected.
    if (store.start()) guard(show)();
    guard(() => store.load())();
  },
});
