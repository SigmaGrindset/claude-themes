import type { Page } from '@playwright/test';
import { contrast, type Rgb } from '../../src/color';
import { test, expect, pixels } from './claude';

test.describe.configure({ timeout: 90_000 });
test.beforeEach(({ claude }) => claude.save({ on: true, theme: 'paper', tweaks: {} }));

const CODE = 'rgb(241, 245, 246)';
const TEXT = 'rgb(29, 52, 72)';
const KEYWORD = 'rgb(15, 98, 131)';
const COLORS: Record<string, string> = {
  '// Adds up a list': 'rgb(93, 114, 130)',
  function: KEYWORD, const: KEYWORD, return: KEYWORD,
  "'sum'": 'rgb(44, 110, 73)',
  '30': 'rgb(168, 72, 44)',
};
const CARD = '[data-not-prose]';

const rgb = (color: string) => color.match(/[\d.]+/g)!.map(Number) as unknown as Rgb;

/** Every piece of text in there, with its color and what the screen shows behind it. */
async function textIn(page: Page, selector: string) {
  // A font that arrives later would move the text.
  await expect.poll(() => page.evaluate(() => [...document.fonts].filter((font) => font.family.includes('CT ')).length), { timeout: 15_000 }).toBe(8);
  const box = page.locator(selector).first();
  await box.scrollIntoViewIfNeeded();
  const { x, y, width, height } = (await box.boundingBox())!;
  const parts = await box.evaluate((el) => {
    const area = el.getBoundingClientRect();
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const found = [];
    while (walker.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      const at = range.getBoundingClientRect();
      const text = walker.currentNode.textContent!.trim();
      if (text) found.push({ text, color: getComputedStyle(walker.currentNode.parentElement!).color, x: Math.floor(at.x + at.width / 2 - area.x), y: Math.floor(at.y + at.height / 2 - area.y) });
    }
    return found;
  });
  await page.addStyleTag({ content: '*{-webkit-text-fill-color:transparent !important}' });
  const behind = await pixels(page, { x, y, width, height });
  return parts.map(({ text, color, ...at }) => ({ text, color, behind: behind[at.y]![at.x]! }));
}

for (const mode of ['dark', 'light'] as const) {
  test(`every part of a code block is readable while the account is on ${mode}`, async ({ claude }) => {
    await claude.page.setViewportSize({ width: 1400, height: 1000 });
    await claude.open('chat', { mode });
    const parts = await textIn(claude.page, CARD);
    expect(parts.length).toBeGreaterThan(20);
    for (const { text, color, behind } of parts) expect(contrast(rgb(color), rgb(behind)), `${text} in ${color} on ${behind}`).toBeGreaterThanOrEqual(4.5);
    expect(new Set(parts.map(({ behind }) => behind))).toEqual(new Set([CODE]));
  });
}

test('keywords, strings, numbers and comments get the colors of the theme, and the rest its text color', async ({ claude }) => {
  await claude.open('chat');
  const parts = await textIn(claude.page, 'pre.code-block__code');
  for (const { text, color } of parts) expect(color, text).toBe(COLORS[text] ?? TEXT);
  expect(Object.keys(COLORS).filter((text) => !parts.some((part) => part.text === text))).toEqual([]);
});

test('code is themed the moment it appears', async ({ claude }) => {
  await claude.open('chat');
  const colors = await claude.page.locator('pre.code-block__code code').evaluate((code) => {
    code.insertAdjacentHTML('beforeend', '<span id="line"><span style="color: rgb(204, 123, 244);">if <i>x</i></span><span style="color: rgb(3, 2, 1);">y</span></span>');
    return [...code.querySelectorAll('#line, #line *')].map((el) => getComputedStyle(el).color);
  });
  expect(colors).toEqual([TEXT, KEYWORD, KEYWORD, TEXT]);
});

test('code is on a solid color, also when its card is not found', async ({ claude }) => {
  await claude.open('chat', { without: ['data-not-prose'] });
  const parts = await textIn(claude.page, 'pre.code-block__code');
  expect(new Set(parts.map(({ behind }) => behind))).toEqual(new Set([CODE]));
});
