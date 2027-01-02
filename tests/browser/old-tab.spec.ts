import type { Page } from '@playwright/test';
import { test, expect, RENAMED, serviceWorker, type ClaudePage } from './claude';

test.describe.configure({ timeout: 90_000 });

const PAPER = { on: true, theme: 'paper', material: 'solid', floating: false, tweaks: {} };
const PAPER_BG = 'rgb(207, 220, 226)';
const REFRESH = 'Claude themes was updated. Refresh this page to save your changes.';

const html = (page: Page) => page.locator('html');
const panel = (page: Page) => page.getByRole('complementary', { name: 'Theme settings' });
const line = (page: Page) => panel(page).getByRole('status');
const inPanel = (page: Page, name: string) => panel(page).getByRole('button', { name, exact: true });
const themeButton = (page: Page) => page.getByRole('button', { name: 'Theme', exact: true });
const copyOf = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('claude-themes')!) as unknown);
/** All but the fonts, which such a tab can't load anymore. */
const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('could not load the font')) errors.push(message.text());
  });
  return errors;
};

test('after a new build is loaded, the look stays, every change shows, and the panel says that nothing is saved', async ({ claude }) => {
  const { page } = claude;
  const errors = errorsOf(page);
  await claude.save(PAPER);
  await claude.open('new', { without: RENAMED.greeting });
  await expect(html(page)).toHaveAttribute('data-ct-lost', 'greeting', { timeout: 20_000 });
  // For good, because an extension from the command line doesn't come back.
  await (await serviceWorker(page.context())).evaluate(() => chrome.runtime.reload()).catch(() => {});
  await expect.poll(() => claude.inExtension(() => chrome.runtime?.id === undefined)).toBe(true);

  await themeButton(page).click();
  await expect(line(page)).toHaveText(REFRESH);
  await expect(panel(page).locator('.problem')).toHaveCSS('padding-top', '10px');
  await expect(inPanel(page, 'Save page report')).toBeHidden();
  for (const [name, id] of [['Aurora', 'aurora'], ['Minimal', 'minimal']] as const) {
    await inPanel(page, name).click();
    await expect(html(page)).toHaveAttribute('data-ct', id);
    await expect(inPanel(page, name)).toHaveAttribute('aria-pressed', 'true');
  }
  await panel(page).getByRole('tab', { name: 'Adjust' }).click();
  await panel(page).getByLabel('Custom accent').fill('#123456');
  await expect(html(page)).toHaveCSS('--cds-fill-brand', '#123456');
  // A save would be over by now.
  await page.waitForTimeout(500);
  expect(await copyOf(page)).toEqual(PAPER);
  await inPanel(page, 'Close').click();
  await expect(themeButton(page)).toBeVisible();
  await expect(html(page)).toHaveAttribute('data-ct', 'minimal');
  expect(errors).toEqual([]);
});

/** Takes the connection away the way Chrome does. Unlike with a new build, a refresh brings it back. */
const disconnect = (claude: ClaudePage) =>
  claude.inExtension(() => {
    const gone = () => {
      throw new Error('Extension context invalidated.');
    };
    // Another value would be ignored.
    Object.defineProperty(chrome.runtime, 'id', { get: () => undefined });
    chrome.runtime.getURL = gone;
    chrome.storage.local.set = gone;
  });

test('an open panel says it with the first change, once, and after a refresh the saved theme is there from the start', async ({ claude }) => {
  const { page } = claude;
  const errors = errorsOf(page);
  await claude.save(PAPER);
  await claude.open('chat');
  await claude.clickToolbarIcon();
  await disconnect(claude);
  await inPanel(page, 'Dunes').click();
  await expect(html(page)).toHaveAttribute('data-ct', 'dunes');
  await expect(line(page)).toHaveText(REFRESH);
  const text = await line(page).evaluateHandle((status) => status.firstChild!.firstChild!);
  await panel(page).getByRole('switch').click();
  await expect(html(page)).not.toHaveAttribute('data-ct');
  // The icon doesn't open the panel in such a tab.
  await expect(panel(page)).toContainText('Themes are off, so claude.ai looks as usual. Pick a theme to turn them back on.');
  await expect(panel(page).getByText('toolbar')).toBeHidden();
  // Written again, screen readers would say it again.
  expect(await line(page).evaluate((status, node) => status.contains(node), text)).toBe(true);

  await page.addInitScript(() => requestAnimationFrame(() => Object.assign(window, { first: getComputedStyle(document.documentElement).backgroundColor })));
  await page.reload();
  await expect.poll(() => page.evaluate(() => (window as { first?: string }).first)).toBe(PAPER_BG);
  await claude.clickToolbarIcon();
  await expect(inPanel(page, 'Paper')).toHaveAttribute('aria-pressed', 'true');
  await expect(line(page)).toHaveText('');
  expect(errors).toEqual([]);
});

test('the toolbar icon asks for a refresh in a claude.ai tab without our script, until that tab loads a page', async ({ claude }) => {
  const { page } = claude;
  await claude.open('chat');
  const worker = await serviceWorker(page.context());
  const errors: string[] = [];
  worker.on('console', (message) => errors.push(message.text()));
  /** The title and the badge of the icon in each claude.ai tab. */
  const icons = () =>
    worker.evaluate(async () => {
      const tabs = await chrome.tabs.query({ url: 'https://claude.ai/*' });
      return Promise.all(tabs.map(async ({ id: tabId }) => [await chrome.action.getTitle({ tabId }), await chrome.action.getBadgeText({ tabId })]));
    });
  // For Chrome its own error page has the address that failed, but it has no script of ours.
  await page.route('**', (route) => route.abort());
  await page.reload().catch(() => {});
  await expect(page).toHaveURL(/^chrome-error:/);
  await claude.clickToolbarIcon();
  await expect.poll(icons).toEqual([['Refresh this page to use Claude themes', '!']]);
  await page.unrouteAll();
  await claude.openTab('chat');
  expect(await icons()).toEqual([['Refresh this page to use Claude themes', '!'], ['Claude themes', '']]);

  await page.reload();
  await expect.poll(icons).toEqual([['Claude themes', ''], ['Claude themes', '']]);
  await claude.clickToolbarIcon();
  await expect(panel(page)).toBeVisible();
  expect(errors).toEqual([]);
});
