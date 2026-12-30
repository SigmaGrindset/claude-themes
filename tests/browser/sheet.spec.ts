import type { Page } from '@playwright/test';
import { test, expect, longChat, pixels, type ClaudePage } from './claude';

const SHEET = 'rgb(250, 251, 251)';
/** The sheet at 88% over the plain page color, and the 1px line on the sheet. */
const SHEET_NARROW = [245, 247, 248];
const LINE = [219, 223, 226];
const BG = 'rgb(207, 220, 226)';

test.describe.configure({ timeout: 90_000 });

const SIDEBAR = 260;
/** Between the title bar and the first message, so the sheet has no text on it here. */
const FREE_ROW = 54;
const paper = (tweaks: object = {}) => ({ on: true, theme: 'paper', tweaks: { paper: tweaks } });

/** One row of the main area, from the sidebar to `right`. Numbers below count from the sidebar. */
const row = async (page: Page, y: number, right: number) => (await pixels(page, { x: SIDEBAR, y, width: right - SIDEBAR, height: 1 }))[0]!;
/** Blended colors may be 1 off per channel, depending on what draws them. */
const expectBlend = (colors: string[], blend: number[]) => {
  for (const color of new Set(colors)) color.match(/\d+/g)!.forEach((value, i) => expect(Math.abs(Number(value) - blend[i]!), color).toBeLessThanOrEqual(1));
};
const sheetIn = (colors: string[]) => ({ left: colors.indexOf(SHEET), width: colors.lastIndexOf(SHEET) - colors.indexOf(SHEET) + 1 });

async function open(claude: ClaudePage, size: { width: number; height?: number }, options: Parameters<ClaudePage['open']>[1] = {}, tweaks: object = {}) {
  await claude.page.setViewportSize({ height: 800, ...size });
  await claude.save(paper(tweaks));
  await claude.open('chat', options);
  if (!('scene' in tweaks)) await expect(claude.page.locator('#ct-scene')).toBeVisible({ timeout: 15_000 });
}

const scrollTo = (page: Page, where: number) =>
  page.locator('[data-claude-chat-column]').evaluate(async (el, share) => {
    el.scrollTop = share * (el.scrollHeight - el.clientHeight);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return el.scrollTop;
  }, where);

test('the sheet is 832px wide in the middle of the chat, with the scene on both sides', async ({ claude }) => {
  await open(claude, { width: 1400 });
  const colors = await row(claude.page, FREE_ROW, 1400);
  expect(sheetIn(colors)).toEqual({ left: 154, width: 832 });
  expect(new Set(colors.slice(154, 154 + 832))).toEqual(new Set([SHEET]));
  for (const side of [colors.slice(0, 110), colors.slice(-110)]) expect(new Set(side).size).toBeGreaterThan(10);
});

test('the sheet stays where it is while the messages scroll', async ({ claude }) => {
  await open(claude, { width: 1400 }, { messages: longChat });
  for (const where of [0.5, 1]) {
    expect(await scrollTo(claude.page, where)).toBeGreaterThan(500);
    for (const y of [60, 300, 600]) expect(sheetIn(await row(claude.page, y, 1400)), `${where} of the way down, at ${y}`).toEqual({ left: 154, width: 832 });
  }
});

test('the sheet follows the chat when a side pane opens', async ({ claude }) => {
  await open(claude, { width: 1800 }, { sidePane: true });
  expect(sheetIn(await row(claude.page, FREE_ROW, 1400))).toEqual({ left: 154, width: 832 });
});

test('the chat width setting moves the sheet, the messages and the message box together', async ({ claude }) => {
  await open(claude, { width: 1400 }, {}, { width: 600 });
  expect(sheetIn(await row(claude.page, FREE_ROW, 1400))).toEqual({ left: 214, width: 712 });
  for (const part of ['[data-testid=transcript-list]', '[data-cds-part=composer-card]']) expect(await claude.page.locator(part).boundingBox(), part).toMatchObject({ x: 530, width: 600 });
});

test('Paper has a shadow on both sides of the sheet, fading into the page color', async ({ claude }) => {
  await open(claude, { width: 1400 }, {}, { scene: 'none' });
  const colors = await row(claude.page, FREE_ROW, 1400);
  const brightness = (at: number) => Number(/\d+/.exec(colors[at]!)![0]);
  const right = 154 + 832;
  for (const [near, step] of [[153, -1], [right, 1]] as const) {
    expect(brightness(near)).toBeLessThan(brightness(near + step * 4));
    expect(brightness(near + step * 4)).toBeLessThan(brightness(near + step * 12));
    expect(colors[near + step * 45]).toBe(BG);
  }
  expect(brightness(right)).toBeLessThan(brightness(153));
});

test('with less than 80px of scene on each side, the sheet turns 88% solid', async ({ claude }) => {
  await open(claude, { width: 1252 }, {}, { scene: 'none' });
  expect(sheetIn(await row(claude.page, FREE_ROW, 1252))).toEqual({ left: 80, width: 832 });
  await claude.page.setViewportSize({ width: 1251, height: 800 });
  expectBlend((await row(claude.page, FREE_ROW, 1251)).slice(100, 890), SHEET_NARROW);
  await claude.page.setViewportSize({ width: 900, height: 800 });
  expectBlend(await row(claude.page, FREE_ROW, 900), SHEET_NARROW);
});

test("the page's own container rules still apply, and the sheet switches at the same width with them", async ({ claude }) => {
  const { page } = claude;
  await open(claude, { width: 1252 }, {}, { scene: 'none' });
  await page.addStyleTag({ content: 'main{container:chat-col / inline-size}@container chat-col (width > 100px){[data-testid=transcript-row]{order:3}}' });
  expect(await claude.style('main', 'container-name')).toBe('chat-col');
  expect(await claude.style('[data-testid=transcript-row]', 'order')).toBe('3');
  expect(sheetIn(await row(page, FREE_ROW, 1252))).toEqual({ left: 80, width: 832 });
  await page.setViewportSize({ width: 1251, height: 800 });
  expectBlend((await row(page, FREE_ROW, 1251)).slice(100, 890), SHEET_NARROW);
});

test('in a narrow window the scene shows faintly through the sheet, and the text keeps a margin', async ({ claude }) => {
  await open(claude, { width: 900 });
  const colors = await row(claude.page, FREE_ROW, 900);
  expect(new Set(colors).size).toBeGreaterThan(5);
  for (const color of colors) for (const value of color.match(/\d+/g)!) expect(Number(value)).toBeGreaterThan(220);
  for (const part of ['[data-testid=transcript-list]', '[data-cds-part=composer-card]']) expect(await claude.page.locator(part).boundingBox(), part).toMatchObject({ x: 284, width: 592 });
});

for (const width of [1400, 900]) {
  test(`the title bar is solid across the main area at ${width}px, with a line below`, async ({ claude }) => {
    await open(claude, { width });
    const bar = await pixels(claude.page, { x: SIDEBAR, y: 0, width: width - SIDEBAR, height: 48 });
    for (const y of [0, 4, 46]) expect(new Set(bar[y]), `row ${y}`).toEqual(new Set([SHEET]));
    expectBlend(bar[47]!, LINE);
  });

  test(`messages scrolling under the message box don't show around it at ${width}px`, async ({ claude }) => {
    await open(claude, { width }, { messages: longChat });
    const { page } = claude;
    const holder = (await page.locator('[data-chat-input-container]').boundingBox())!;
    const card = (await page.locator('[data-cds-part=composer-card]').boundingBox())!;
    const area = { x: SIDEBAR, y: holder.y, width: width - SIDEBAR, height: holder.height };
    expect(area.y + area.height).toBe(800);
    const sheet = { left: Math.max(0, card.x - 56 - SIDEBAR), right: Math.min(area.width, card.x + card.width + 56 - SIDEBAR) };
    const looks: string[] = [];
    for (const where of [0, 0.31, 0.62, 1]) {
      await scrollTo(page, where);
      const seen = await pixels(page, area);
      looks.push(seen.map((colors) => colors.slice(sheet.left, sheet.right).join()).join('\n'));
      const beside = seen.flatMap((colors) => [...colors.slice(sheet.left, card.x - 2 - SIDEBAR), ...colors.slice(card.x + card.width + 2 - SIDEBAR, sheet.right)]);
      expect(new Set(beside)).toEqual(new Set([SHEET]));
    }
    expect(new Set(looks).size).toBe(1);
  });
}

test('the messages and the message box are 720px wide and start at the same left edge', async ({ claude }) => {
  await open(claude, { width: 1400 }, { messages: longChat });
  for (const part of ['[data-testid=transcript-list]', '[data-testid=assistant-message]', '[data-chat-input-container]', '[data-cds-part=composer-card]']) {
    expect(await claude.page.locator(part).first().boundingBox(), part).toMatchObject({ x: 470, width: 720 });
  }
});

test('a scrolling area or a message box inside a message is left as the page has it', async ({ claude }) => {
  await claude.save(paper());
  const editor = '<div data-chat-input-container="true" id="editor"><form data-composer-card-holder="true">Edit</form></div>';
  await claude.open('chat', { messages: [{ from: 'you', html: editor }, { from: 'claude', html: '<div data-autoscroll-container="true" id="log">Log</div>' }] });
  expect(await claude.style('[data-claude-chat-column]', 'background-image')).toContain('gradient');
  expect(await claude.style('#log', 'background-image')).toBe('none');
  expect(await claude.style('main > [data-log] > [data-chat-input-container]', 'box-shadow')).toContain('56px');
  expect(await claude.style('#editor', 'box-shadow')).toBe('none');
  expect(await claude.style('#editor', 'max-width')).toBe('768px');
  expect(await claude.style('#editor', 'padding-left')).toBe('24px');
});

test('the scrolling area is still found by its second name', async ({ claude }) => {
  await claude.save(paper());
  await claude.open('chat', { without: ['data-claude-chat-column'] });
  expect(await claude.style('[data-autoscroll-container]', 'background-image')).toContain('gradient');
});

test('panes and notices are solid on chat and new chat, and New chat has no sheet', async ({ claude }) => {
  await claude.save(paper());
  for (const kind of ['chat', 'new'] as const) {
    await claude.open(kind, { sidePane: true, activity: true, notice: true });
    for (const part of ['[data-testid=activity-panel]', '[data-testid=chat-side-pane]', '[data-notice]']) {
      expect(await claude.style(part, 'background-color'), `${part} on ${kind}`).toBe(SHEET);
    }
    expect(await claude.style('[data-shows=banners]', 'background-color')).toBe('rgba(0, 0, 0, 0)');
  }
  expect(await claude.style('[data-log]', 'background-image')).toBe('none');
});

test('parts of the chat that use the page color as their own blend into the sheet', async ({ claude }) => {
  await claude.save(paper());
  await claude.open('chat', { sidePane: true });
  for (const part of ['[data-claude-chat-column]', '[data-testid=chat-header]', '[data-testid=chat-side-pane]']) expect(await claude.style(part, '--cds-surface-1'), part).toBe('#fafbfb');
  expect(await claude.style('html', '--cds-surface-1')).toBe('#cfdce2');
});
