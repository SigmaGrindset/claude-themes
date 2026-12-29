import { defineContentScript } from 'wxt/utils/define-content-script';
import { createGuard } from '../guard';
import { createPage } from '../page/page';
import { defaultLook } from '../themes';

export default defineContentScript({
  matches: ['https://claude.ai/*'],
  runAt: 'document_start',
  main() {
    const guard = createGuard((error) => {
      console.error('Claude themes turned itself off on this page', error);
      page.dispose();
    });
    const page = createPage(guard);
    // Paper stays hard-coded until saved settings arrive.
    page.show(defaultLook('paper'));
  },
});
