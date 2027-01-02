import type { Page } from '@playwright/test';
import { test, expect } from './claude';

const PAPER_BG = 'rgb(207, 220, 226)';
const paper = (accent?: string) => ({ on: true, theme: 'paper', material: 'solid', floating: false, tweaks: accent ? { paper: { accent } } : {} });
const OFF = { on: false, theme: 'paper', material: 'solid', floating: false, tweaks: {} };

const copyOf = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('claude-themes') ?? 'null') as unknown);
const accentOf = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--cds-fill-brand'));

/** Records what the page shows from its very first moments, as the page's own script would see it. */
const RECORDER = `(() => {
  const rec = (window.rec = { first: null, frames: 0, themed: 0, changes: [] });
  new MutationObserver((list) => {
    for (const m of list) if (m.target === document.documentElement) rec.changes.push(m.attributeName);
  }).observe(document, { attributes: true, subtree: true });
  const tick = () => {
    const bg = getComputedStyle(document.documentElement).backgroundColor;
    if (rec.first === null) rec.first = bg;
    if (document.adoptedStyleSheets.length || bg === '${PAPER_BG}') rec.themed++;
    if (++rec.frames < 30) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
})()`;
interface Recording { first: string | null; frames: number; themed: number; changes: string[] }
const recording = (page: Page) => page.evaluate(() => (window as unknown as { rec: Recording }).rec);
const recorded = async (page: Page) => {
  await page.waitForFunction(() => (window as unknown as { rec: Recording }).rec.frames >= 30);
  return recording(page);
};

test('with Paper saved, a reload shows its background in the first painted frame', async ({ claude }) => {
  await claude.save(paper());
  await claude.open('chat');
  await expect(claude.page.locator('html')).toHaveAttribute('data-ct', 'paper');
  await claude.page.addInitScript(RECORDER);
  await claude.page.reload();
  expect((await recorded(claude.page)).first).toBe(PAPER_BG);
});

test('a saved Off never shows a theme, with or without a copy of the settings in the page', async ({ claude }) => {
  await claude.save(OFF);
  await claude.page.addInitScript(RECORDER);
  await claude.open('chat');
  const withoutCopy = await recorded(claude.page);
  expect(withoutCopy.themed).toBe(0);
  expect(withoutCopy.changes).toEqual([]);
  expect(await copyOf(claude.page)).toEqual(OFF);
  await claude.page.reload();
  const withCopy = await recorded(claude.page);
  expect(withCopy.themed).toBe(0);
  expect(withCopy.changes).toEqual([]);
  await expect(claude.page.locator('html')).not.toHaveAttribute('data-ct');
  await expect(claude.page.locator('html')).toHaveAttribute('data-mode', 'dark');
});

test('a corrupt copy falls back to the saved settings, and is corrected', async ({ claude }) => {
  await claude.save(paper('#a8482c'));
  await claude.open('chat');
  await claude.page.evaluate(() => localStorage.setItem('claude-themes', '{not json'));
  await claude.page.reload();
  await expect.poll(() => accentOf(claude.page)).toBe('#a8482c');
  await expect.poll(() => copyOf(claude.page)).toEqual(paper('#a8482c'));
});

test('a copy that disagrees with the saved settings loses, and is corrected', async ({ claude }) => {
  await claude.save(paper('#a8482c'));
  await claude.open('chat');
  await claude.page.evaluate((copy) => localStorage.setItem('claude-themes', JSON.stringify(copy)), OFF);
  await claude.page.reload();
  await expect(claude.page.locator('html')).toHaveAttribute('data-ct', 'paper');
  await expect.poll(() => accentOf(claude.page)).toBe('#a8482c');
  await expect.poll(() => copyOf(claude.page)).toEqual(paper('#a8482c'));
});

test('a change saved while a tab is open shows in a second tab within a second', async ({ claude }) => {
  await claude.save(paper('#0f6283'));
  await claude.open('chat');
  const second = await claude.openTab('chat');
  await expect.poll(() => accentOf(second)).toBe('#0f6283');
  await claude.save(paper('#5d4a94'));
  await expect.poll(() => accentOf(second), { timeout: 1000 }).toBe('#5d4a94');
  await expect.poll(() => accentOf(claude.page), { timeout: 1000 }).toBe('#5d4a94');
  await claude.save(OFF);
  await expect(second.locator('html')).not.toHaveAttribute('data-ct', { timeout: 1000 });
  await expect(claude.page.locator('html')).not.toHaveAttribute('data-ct', { timeout: 1000 });
});

const snapshot = (page: Page) =>
  page.evaluate(() => {
    const html = document.documentElement;
    return {
      mode: html.getAttribute('data-mode'),
      attributes: html.getAttributeNames().sort(),
      sheets: document.adoptedStyleSheets.length,
      body: getComputedStyle(document.body).backgroundColor,
      children: [...html.children].map((child) => child.tagName),
    };
  });

for (const chosen of [null, 'light', 'system']) {
  test(`Off restores the page, also after the page chose ${chosen ?? 'nothing'} while Paper was on`, async ({ claude }) => {
    const choose = (page: Page) => (chosen ? page.evaluate((value) => document.documentElement.setAttribute('data-mode', value), chosen) : Promise.resolve());
    await claude.save(paper());
    await claude.open('chat', { mode: 'dark' });
    await expect(claude.page.locator('html')).toHaveAttribute('data-ct', 'paper');
    await choose(claude.page);
    await expect(claude.page.locator('html')).toHaveAttribute('data-mode', 'light');
    await claude.save(OFF);
    await expect(claude.page.locator('html')).not.toHaveAttribute('data-ct');
    const untouched = await claude.withoutExtension('chat', { mode: 'dark' });
    await choose(untouched);
    expect(await snapshot(claude.page)).toEqual(await snapshot(untouched));
    expect((await snapshot(untouched)).mode).toBe(chosen ?? 'dark');
  });
}
