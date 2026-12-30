import { contrast, parseHex } from '../../src/color';
import { themes } from '../../src/themes';
import { THEME_IDS } from '../../src/themes/types';
import { test, expect, rgb, textIn } from './claude';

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

for (const theme of THEME_IDS) {
  for (const mode of ['dark', 'light'] as const) {
    test(`every part of a code block is readable in ${theme} while the account is on ${mode}`, async ({ claude }) => {
      await claude.save({ on: true, theme, tweaks: {} });
      await claude.page.setViewportSize({ width: 1400, height: 1000 });
      await claude.open('chat', { mode });
      const parts = await textIn(claude.page, CARD);
      expect(parts.length).toBeGreaterThan(20);
      // A color that no theme knows.
      expect(parts.map(({ text }) => text)).toContain('extra');
      for (const { text, color, behind } of parts) expect(contrast(rgb(color), rgb(behind)), `${text} in ${color} on ${behind}`).toBeGreaterThanOrEqual(4.5);
      expect(new Set(parts.map(({ behind }) => behind))).toEqual(new Set([`rgb(${parseHex(themes[theme].colors.code).join(', ')})`]));
    });
  }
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
