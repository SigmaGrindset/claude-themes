import { browser, type Browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';

/** What Chrome says when a tab has no script of ours. */
const NOBODY = 'Receiving end does not exist';

async function toggle({ id, url }: Browser.tabs.Tab) {
  if (id === undefined) return;
  try {
    await browser.tabs.sendMessage(id, 'toggle-panel');
  } catch (error) {
    if (!String(error).includes(NOBODY)) throw error;
    if (!url?.startsWith('https://claude.ai/')) return;
    // The tab is older than the extension. Chrome forgets both when it loads a page.
    await browser.action.setTitle({ tabId: id, title: 'Refresh this page to use Claude themes' });
    await browser.action.setBadgeText({ tabId: id, text: '!' });
  }
}

export default defineBackground(() => {
  browser.action.onClicked.addListener((tab) => {
    toggle(tab).catch((error) => console.error('Claude themes could not open the panel', error));
  });
});
