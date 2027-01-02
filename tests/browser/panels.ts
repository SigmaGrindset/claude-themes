import type { Page } from '@playwright/test';
import { each, mix, parseHex, type Hex, type Rgb } from '../../src/color';
import { shownBehind, type Material } from '../../src/material';
import type { Look } from '../../src/settings';
import { defaultLook, themes } from '../../src/themes';
import { expect, pixels, rgb, type ClaudePage, type Kind, type LAYOUT_THEMES, type Message, type PageOptions } from './claude';

export type Layout = (typeof LAYOUT_THEMES)[number];

export const SIDEBAR = 288;
export const BOX = '[data-cds=ChatComposer]';
export const HOLDER = 'main > [data-log] > [data-chat-input-container]';
export const LIST = '[data-testid=transcript-list]';
export const SCROLLER = '[data-claude-chat-column]';
export const TITLE = '[data-testid=chat-header]';

export const css = (hex: Hex) => `rgb(${parseHex(hex).join(', ')})`;
export const look = (theme: Layout, material: Material): Look => ({ ...defaultLook(theme), material });
/** What a part in this color looks like with that behind it. */
export const over = (color: Hex, behind: Rgb, theme: Layout, material: Material = 'tint') => mix(parseHex(color), behind, shownBehind(look(theme, material)));
export const pageColor = (theme: Layout) => parseHex(themes[theme].colors.bg);
/** What is behind the text of a chat without a scene: the page color, in themes with a sheet with the shade over it. */
export const behindChat = (theme: Layout): Rgb => {
  const { colors, defaults } = themes[theme];
  return colors.sheet ? each(mix(parseHex(colors.sheet), parseHex(colors.bg), defaults.through), Math.round) : parseHex(colors.bg);
};

interface Opened { material: Material; floating?: boolean; kind?: Kind; options?: PageOptions; size?: { width: number; height: number } }

/** Without a scene, so every color can be worked out. */
export async function openPanels(claude: ClaudePage, theme: Layout, { material, floating = false, kind = 'chat', options = {}, size = { width: 1428, height: 800 } }: Opened) {
  await claude.page.setViewportSize(size);
  await claude.save({ on: true, theme, material, floating, tweaks: { [theme]: { scene: 'none' } } });
  await claude.open(kind, options);
  await expect(claude.page.locator('html')).toHaveAttribute('data-ct', theme);
}

export const pixel = async (page: Page, x: number, y: number) => (await pixels(page, { x, y, width: 1, height: 1 }))[0]![0]!;
export const boxOf = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;
/** Inside of a part, right below the middle of its top edge, where it has no text. */
export const insideOf = async (page: Page, selector: string) => {
  const { x, y, width } = await boxOf(page, selector);
  return pixel(page, x + width / 2, y + 4);
};
export const scrollTo = (page: Page, share: number) =>
  page.locator(SCROLLER).evaluate(async (el, to) => {
    el.scrollTop = to * (el.scrollHeight - el.clientHeight);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, share);

/** One red message that is much higher than the window. */
export const TALL: Message[] = [{ from: 'claude', status: 'none', html: '<div id="tall" style="height:3000px;background:rgb(255, 0, 0)"></div>' }];
export const paintTall = (page: Page, color: string) => page.locator('#tall').evaluate((el, to) => void (el.style.background = to), color);
/** In the middle of the messages: the first and the last row in which that message can be seen at all. */
export const rowsOfTall = async (page: Page) => {
  const isRed = (await pixels(page, { x: 900, y: 0, width: 1, height: 800 })).flat().map((color) => {
    const [r, g, b] = rgb(color);
    return r - Math.max(g, b) > 60;
  });
  return { first: isRed.indexOf(true), last: isRed.lastIndexOf(true) };
};
/** Messages are gone at the message box, and not much earlier. They fade out in the room above it that belongs to its holder. */
export async function expectEndsAboveBox(page: Page) {
  const { y } = await boxOf(page, HOLDER);
  const { last } = await rowsOfTall(page);
  expect(last).toBeLessThan((await boxOf(page, BOX)).y);
  expect(Math.abs(last - y)).toBeLessThan(20);
}
