import { defineContentScript } from 'wxt/utils/define-content-script';

export default defineContentScript({
  matches: ['https://claude.ai/*'],
  runAt: 'document_start',
  main() {
    document.documentElement.setAttribute('data-ct', 'on');
  },
});
