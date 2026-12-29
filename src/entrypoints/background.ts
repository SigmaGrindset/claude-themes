import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';

export default defineBackground(() => {
  browser.action.onClicked.addListener((tab) => {
    if (tab.id === undefined) return;
    browser.tabs.sendMessage(tab.id, 'toggle-panel').catch(() => {
      // The tab has no content script, so there is nothing to toggle.
    });
  });
});
