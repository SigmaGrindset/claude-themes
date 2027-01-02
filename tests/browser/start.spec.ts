import { test, expect, BLOCKED, serviceWorker } from './claude';

test('runs on claude.ai before the page is drawn', async ({ claude }) => {
  await claude.open('chat');
  await expect(claude.page.locator('html')).toHaveAttribute('data-ct', /.+/);
});

test('shows Minimal on the first run', async ({ claude }) => {
  await claude.open('chat');
  await expect(claude.page.locator('html')).toHaveAttribute('data-ct', 'minimal');
  await expect(claude.page.locator('html')).toHaveAttribute('data-mode', 'dark');
});

test('the content script has run before the page script', async ({ claude }) => {
  await claude.save({ on: true, theme: 'paper', tweaks: {} });
  // The first visit has no copy of the settings yet, so the second one is the one that shows at once.
  await claude.open('chat');
  await claude.open('chat', { script: "window.seen = document.documentElement.getAttribute('data-ct')" });
  expect(await claude.page.evaluate(() => (window as unknown as { seen: string }).seen)).toBe('paper');
});

test('builds each kind of page with its own parts', async ({ claude }) => {
  await claude.open('chat', { sidePane: true });
  for (const part of ['[data-testid=sidebar]', '[data-testid=chat-column]', '[data-testid=assistant-message]', '.cds-message-bubble', 'pre.code-block__code', 'table', '[data-testid=chat-side-pane]']) {
    await expect(claude.page.locator(part)).toHaveCount(1);
  }
  await expect(claude.page.locator('[data-testid=transcript-list]')).toContainText('č ć ž š đ');
  await claude.open('new');
  await expect(claude.page.locator('[data-testid=greeting]')).toHaveCount(1);
  await expect(claude.page.locator('[data-testid=chat-side-pane]')).toHaveCount(0);
  await claude.open('other');
  await expect(claude.page.locator('main.dframe-content')).toHaveCount(1);
});

test('builds the page in the mode asked for, with an opaque body', async ({ claude }) => {
  for (const [mode, color] of [['dark', 'rgb(25, 25, 25)'], ['light', 'rgb(250, 249, 245)']] as const) {
    const page = await claude.withoutExtension('chat', { mode });
    await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
    await expect(page.locator('body')).toHaveCSS('background-color', color);
  }
});

test('without leaves out an attribute and a class', async ({ claude }) => {
  await claude.open('chat', { without: ['data-testid=sidebar', '.cds-message-bubble'] });
  await expect(claude.page.locator('[data-testid=sidebar]')).toHaveCount(0);
  await expect(claude.page.locator('.dframe-sidebar')).toHaveCount(1);
  await expect(claude.page.locator('.cds-message-bubble')).toHaveCount(0);
  await expect(claude.page.locator('[data-testid=user-message]')).toHaveCount(1);
});

test('goTo changes the page without a reload', async ({ claude }) => {
  await claude.open('chat');
  await claude.page.evaluate(() => ((window as unknown as { marker: number }).marker = 1));
  await claude.goTo('new');
  await expect(claude.page.locator('[data-testid=greeting]')).toHaveCount(1);
  await expect(claude.page).toHaveURL('https://claude.ai/new');
  expect(await claude.page.evaluate(() => (window as unknown as { marker: number }).marker)).toBe(1);
});

test('requests other than the page are blocked, so nothing reaches the real site', async ({ claude }) => {
  await claude.open('chat');
  const result = await claude.page.evaluate(async () => {
    const res = await fetch('/api/anything');
    return [res.status, await res.text()];
  });
  expect(result).toEqual([404, BLOCKED]);
});

test('the toolbar icon sends toggle-panel to the tab', async ({ claude }) => {
  await claude.open('chat');
  const sw = await serviceWorker(claude.page.context());
  await sw.evaluate(() => {
    const sent: unknown[] = [];
    (globalThis as unknown as { sent: unknown[] }).sent = sent;
    chrome.tabs.sendMessage = ((_id: number, message: unknown) => {
      sent.push(message);
      return Promise.resolve();
    }) as typeof chrome.tabs.sendMessage;
  });
  await claude.clickToolbarIcon();
  await expect.poll(() => sw.evaluate(() => (globalThis as unknown as { sent: unknown[] }).sent)).toEqual(['toggle-panel']);
});

test('save writes the settings to storage', async ({ claude }) => {
  await claude.open('chat');
  await claude.save({ theme: 'sample' });
  const sw = await serviceWorker(claude.page.context());
  expect(await sw.evaluate(() => chrome.storage.local.get('settings'))).toEqual({ settings: { material: 'solid', theme: 'sample' } });
});
