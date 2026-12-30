import type { Page } from '@playwright/test';
import { contrast } from '../../src/color';
import { test, expect, longChat, pixels, rgb, type ClaudePage } from './claude';

const SHEET = 'rgb(250, 251, 251)';
const SOLID = [250, 251, 251];
/** The sheet at 88% over the plain page color, and the 1px line on the sheet. */
const SHEET_NARROW = [245, 247, 248];
const LINE = [219, 223, 226];
const BG = 'rgb(207, 220, 226)';
const FIELD = 'rgb(255, 255, 255)';

test.describe.configure({ timeout: 90_000 });

const SIDEBAR = 260;
/** The messages fade out over this much of the message box's area. */
const FADE = 24;
/** Between the title bar and the first message, so the sheet has no text on it here. */
const FREE_ROW = 54;
/** High enough that the chat needs no scrollbar, which would lie over the edge of the sheet. */
const HIGH = 1100;
const MESSAGES_AND_BOX = ['[data-testid=transcript-list]', '[data-testid=transcript-row]', '[data-perf-row=human]', '[data-perf-row=assistant]', '[data-cds-part=composer-card]'];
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

/** The room kept free for a scrollbar on each side of the chat, and how wide the scrollbar is if there is one. */
const sidesOf = (page: Page) =>
  page.locator('[data-claude-chat-column]').evaluate((el: HTMLElement) => {
    const gutter = (el.offsetWidth - el.clientWidth) / 2;
    return { gutter, scrollbar: el.scrollHeight > el.clientHeight ? gutter : 0 };
  });

/** What is free on each side of the messages in a narrow window: 24px where a scrollbar takes 10px, as on claude.ai. */
const marginOf = async (page: Page) => 14 + (await sidesOf(page)).gutter;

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

test('with the activity pane open, the sheet and the messages fit in the room that is left', async ({ claude }) => {
  await open(claude, { width: 1800 }, { activity: true });
  expect(sheetIn(await row(claude.page, FREE_ROW, 1520))).toEqual({ left: 214, width: 832 });
  await claude.page.setViewportSize({ width: 1200, height: 800 });
  const margin = await marginOf(claude.page);
  for (const part of MESSAGES_AND_BOX) expect(await claude.page.locator(part).first().boundingBox(), part).toMatchObject({ x: SIDEBAR + margin, width: 660 - 2 * margin });
});

for (const width of [1000, 560]) {
  test(`at a chat width of ${width}px the sheet, the messages and the message box are that wide`, async ({ claude }) => {
    const { page } = claude;
    await open(claude, { width: 1800 }, {}, { width });
    const left = (1540 - width) / 2;
    expect(sheetIn(await row(page, FREE_ROW, 1800))).toEqual({ left: left - 56, width: width + 112 });
    const expectWidth = async (when: string) => {
      for (const part of MESSAGES_AND_BOX) expect(await page.locator(part).first().boundingBox(), `${part} ${when}`).toMatchObject({ x: SIDEBAR + left, width });
    };
    await expectWidth('as the page is');
    await page.addStyleTag({ content: '[data-testid=transcript-row],article{max-width:48rem}' });
    await expectWidth('with a width of its own');
    // For parts of the chat that no rule of ours knows.
    expect(await claude.style('[data-rocksteady-sizer]', '--transcript-width')).toBe(`${width}px`);
  });
}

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
  await open(claude, { width: 1252, height: HIGH }, {}, { scene: 'none' });
  expect(sheetIn(await row(claude.page, FREE_ROW, 1252))).toEqual({ left: 80, width: 832 });
  await claude.page.setViewportSize({ width: 1251, height: HIGH });
  expectBlend((await row(claude.page, FREE_ROW, 1251)).slice(100, 890), SHEET_NARROW);
  await claude.page.setViewportSize({ width: 900, height: HIGH });
  expectBlend(await row(claude.page, FREE_ROW, 900), SHEET_NARROW);
});

test('with the activity pane open, the sheet turns 88% solid by the room that is left', async ({ claude }) => {
  await open(claude, { width: 1532, height: HIGH }, { activity: true }, { scene: 'none' });
  expect(sheetIn((await row(claude.page, FREE_ROW, 1532)).slice(0, 992))).toEqual({ left: 80, width: 832 });
  await claude.page.setViewportSize({ width: 1531, height: HIGH });
  expectBlend((await row(claude.page, FREE_ROW, 1531)).slice(100, 890), SHEET_NARROW);
  await claude.page.setViewportSize({ width: 1300, height: HIGH });
  expectBlend((await row(claude.page, FREE_ROW, 1300)).slice(0, 760), SHEET_NARROW);
});

test('in a zoomed page the sheet is never solid and 88% solid at once', async ({ claude }) => {
  const { page } = claude;
  await open(claude, { width: 1800 }, {}, { scene: 'none' });
  await claude.zoomTo(1.25);
  // One screen pixel is 0.8px here.
  for (const [width, solid] of [[900, false], [990.4, false], [991.2, false], [992, true], [992.8, true], [1100, true]] as const) {
    await page.locator('[data-claude-chat-column]').evaluate((el: HTMLElement, w) => Object.assign(el.style, { alignSelf: 'start', width: `${w}px` }), width);
    const [middle] = await pixels(page, { x: 500, y: 60, width: 200, height: 1 });
    if (solid) expect(new Set(middle), `${width}px`).toEqual(new Set([SHEET]));
    else expectBlend(middle!, SHEET_NARROW);
  }
});

test('in a narrow window the scene shows faintly through the sheet, and the text keeps a margin', async ({ claude }) => {
  await open(claude, { width: 900, height: HIGH });
  const colors = await row(claude.page, FREE_ROW, 900);
  expect(new Set(colors).size).toBeGreaterThan(5);
  for (const color of colors) for (const value of color.match(/\d+/g)!) expect(Number(value)).toBeGreaterThan(220);
  const margin = await marginOf(claude.page);
  for (const part of MESSAGES_AND_BOX) expect(await claude.page.locator(part).first().boundingBox(), part).toMatchObject({ x: SIDEBAR + margin, width: 640 - 2 * margin });
});

for (const [theme, sheet, bg, line, width] of [
  ['aurora', 'rgb(12, 19, 38)', 'rgb(10, 16, 32)', [33, 41, 59], 832],
  ['dunes', 'rgb(31, 18, 24)', 'rgb(33, 20, 26)', [64, 48, 50], 812],
] as const) {
  test(`${theme} has a sheet with a thin line on both sides`, async ({ claude }) => {
    await claude.page.setViewportSize({ width: 1400, height: 800 });
    await claude.save({ on: true, theme, tweaks: { [theme]: { scene: 'none' } } });
    await claude.open('chat');
    const colors = await row(claude.page, FREE_ROW, 1400);
    const left = (1140 - width) / 2;
    expect(new Set(colors.slice(left, left + width))).toEqual(new Set([sheet]));
    expectBlend([colors[left - 1]!, colors[left + width]!], [...line]);
    expect(new Set([...colors.slice(0, left - 1), ...colors.slice(left + width + 1, 1120)])).toEqual(new Set([bg]));
  });
}

test('without a sheet the scene shows behind the whole chat', async ({ claude }) => {
  await claude.page.setViewportSize({ width: 1400, height: 800 });
  await claude.save({ on: true, theme: 'minimal', tweaks: {} });
  await claude.open('chat', { messages: [{ from: 'claude', html: '<p>An answer.</p>' }] });
  await expect(claude.page.locator('#ct-scene')).toBeVisible({ timeout: 15_000 });
  // Below the answer and above the message box.
  const empty = await pixels(claude.page, { x: SIDEBAR + 20, y: 200, width: 1080, height: 400 });
  expect(new Set(empty.flat()).size).toBeGreaterThan(15);
});

test('without a sheet the title bar is solid too, in the color of the sidebar', async ({ claude }) => {
  await claude.page.setViewportSize({ width: 1400, height: 800 });
  await claude.save({ on: true, theme: 'minimal', tweaks: {} });
  await claude.open('chat', { messages: longChat });
  await scrollTo(claude.page, 0.5);
  const bar = await pixels(claude.page, { x: SIDEBAR, y: 0, width: 1400 - SIDEBAR, height: 45 });
  for (const y of [0, 4, 40, 43]) expect(new Set(bar[y]), `row ${y}`).toEqual(new Set(['rgb(31, 38, 39)']));
  expectBlend(bar[44]!, [55, 62, 62]);
});

for (const width of [1400, 900]) {
  test(`the title bar is solid across the main area at ${width}px, with a line below`, async ({ claude }) => {
    await open(claude, { width }, { messages: longChat });
    await scrollTo(claude.page, 0.5);
    const bar = await pixels(claude.page, { x: SIDEBAR, y: 0, width: width - SIDEBAR, height: 45 });
    // The title and the button are in the rows between these.
    for (const y of [0, 4, 40, 43]) expect(new Set(bar[y]), `row ${y}`).toEqual(new Set([SHEET]));
    expectBlend(bar[44]!, LINE);
    expect(await claude.page.locator('[data-testid=chat-header]').evaluate((el) => getComputedStyle(el, '::before').display)).toBe('none');
  });

  test(`messages scrolling under the message box don't show around it at ${width}px`, async ({ claude }) => {
    await open(claude, { width }, { messages: longChat });
    const { page } = claude;
    const holder = (await page.locator('[data-chat-input-container]').boundingBox())!;
    const card = (await page.locator('[data-cds-part=composer-card]').boundingBox())!;
    const area = { x: SIDEBAR, y: holder.y + FADE, width: width - SIDEBAR, height: holder.height - FADE };
    expect(area.y + area.height).toBe(800);
    const sheet = { left: Math.max(0, card.x - 56 - SIDEBAR), right: Math.min(area.width - (await sidesOf(page)).scrollbar, card.x + card.width + 56 - SIDEBAR) };
    let first: string[][] | null = null;
    for (const where of [0, 0.31, 0.62, 1]) {
      await scrollTo(page, where);
      const seen = (await pixels(page, area)).map((colors) => colors.slice(sheet.left, sheet.right));
      first ??= seen;
      // The shadow of the box may come out 1 off.
      const changed = seen.flatMap((colors, y) => colors.filter((color, x) => color !== first![y]![x] && rgb(color).some((value, i) => Math.abs(value - rgb(first![y]![x]!)[i]!) > 1)));
      expect(changed, `${where} of the way down`).toEqual([]);
      // As far from the box as its shadow is gone.
      expectBlend(seen.flatMap((colors) => colors.slice(0, card.x - 20 - SIDEBAR - sheet.left)), SOLID);
    }
  });

  test(`messages fade out right above the message box, as far as the sheet reaches, at ${width}px`, async ({ claude }) => {
    const { page } = claude;
    const red = '<div style="height:3000px;margin:0 -400px;background:rgb(255, 0, 0)"></div>';
    await open(claude, { width }, { messages: [{ from: 'claude', html: red }] }, { scene: 'none' });
    await scrollTo(page, 0.5);
    const { y } = (await page.locator('[data-chat-input-container]').boundingBox())!;
    const seen = await pixels(page, { x: SIDEBAR, y, width: width - SIDEBAR, height: FADE + 1 });
    const sheet = width === 1400 ? { left: 154, right: 154 + 832 } : { left: 0, right: 640 - (await sidesOf(page)).scrollbar };
    for (const x of [sheet.left, sheet.left + 10, sheet.right - 1]) {
      const greens = seen.map((colors) => Number(colors[x]!.match(/\d+/g)![1]));
      expect(greens[0], `top row at ${x}`).toBeLessThan(20);
      expect(greens, `going down at ${x}`).toEqual([...greens].sort((a, b) => a - b));
      expect(seen.at(-1)![x], `where the solid part starts at ${x}`).toBe(SHEET);
    }
    if (width === 1400) for (const x of [sheet.left - 1, sheet.right]) expect(new Set(seen.map((colors) => colors[x])), `beside the sheet at ${x}`).toEqual(new Set(['rgb(255, 0, 0)']));
  });
}

for (const long of [true, false]) {
  test(`in a narrow window the solid area around the message box reaches both edges of the chat, ${long ? 'up to the scrollbar' : 'also without a scrollbar'}`, async ({ claude }) => {
    const { page } = claude;
    await open(claude, { width: 900 }, { messages: long ? longChat : [{ from: 'claude', html: '<p>An answer.</p>' }] });
    const { gutter, scrollbar } = await sidesOf(page);
    expect(gutter).toBeGreaterThan(0);
    expect(scrollbar).toBe(long ? gutter : 0);
    // Below the footer, where there is no text.
    expectBlend((await row(page, 798, 900)).slice(0, 640 - scrollbar), SOLID);
  });
}

test('the messages and the message box are 720px wide and start at the same left edge', async ({ claude }) => {
  await open(claude, { width: 1400 }, { messages: longChat });
  for (const part of ['[data-testid=transcript-list]', '[data-testid=assistant-message]', '[data-chat-input-container]', '[data-cds-part=composer-card]']) {
    expect(await claude.page.locator(part).first().boundingBox(), part).toMatchObject({ x: 470, width: 720 });
  }
});

for (const width of [1400, 900]) {
  test(`replies and your messages line up with the message box at ${width}px`, async ({ claude }) => {
    const { page } = claude;
    await open(claude, { width });
    const edges = (selector: string) =>
      page.locator(selector).first().evaluate((el) => {
        const text = document.createRange();
        text.selectNodeContents(el);
        const box = el.getBoundingClientRect();
        return { left: box.left, right: box.right, textLeft: text.getBoundingClientRect().left };
      });
    const card = await edges('[data-cds-part=composer-card]');
    expect(Math.abs((await edges('.standard-markdown p')).textLeft - card.left)).toBeLessThanOrEqual(4);
    expect((await edges('.cds-message-bubble')).right).toBeCloseTo(card.right, 1);
    expect(await edges('[data-not-prose]')).toMatchObject({ left: card.left, right: card.right });
  });
}

test('an open editor for a sent message ends where the message box ends', async ({ claude }) => {
  await open(claude, { width: 1400 }, { messages: [{ from: 'you', html: 'One more question', editing: true }, { from: 'claude', html: '<p>An answer.</p>' }] });
  const right = async (selector: string) => {
    const { x, width } = (await claude.page.locator(selector).boundingBox())!;
    return x + width;
  };
  const end = await right('[data-cds-part=composer-card]');
  for (const part of ['.cds-message-bubble', '[data-cds=TextArea]']) expect(await right(part), part).toBeCloseTo(end, 1);
});

test('an open editor for a sent message has the color of a field, and its text is readable', async ({ claude }) => {
  await open(claude, { width: 1400 }, { messages: [{ from: 'you', html: 'One more question', editing: true }] });
  const box = (await claude.page.locator('.cds-message-bubble').boundingBox())!;
  const [below] = await pixels(claude.page, { x: box.x + 20, y: box.y + box.height - 8, width: box.width - 40, height: 1 });
  expect(new Set(below)).toEqual(new Set([FIELD]));
  expect(contrast(rgb(await claude.style('[data-cds=TextArea]', 'color')), rgb(FIELD))).toBeGreaterThanOrEqual(7);
});

test('a scrolling area or a message box inside a message is left as the page has it', async ({ claude }) => {
  await claude.save(paper());
  const editor = '<div data-chat-input-container="true" id="editor"><form data-composer-card-holder="true">Edit</form></div>';
  await claude.open('chat', { messages: [{ from: 'you', html: editor }, { from: 'claude', html: '<div data-autoscroll-container="true" id="log">Log</div>' }] });
  expect(await claude.style('[data-claude-chat-column]', 'background-image')).toContain('gradient');
  expect(await claude.style('#log', 'background-image')).toBe('none');
  expect(await claude.style('main > [data-log] > [data-chat-input-container]', 'border-image-source')).toContain('gradient');
  expect(await claude.style('#editor', 'border-image-source')).toBe('none');
  expect(await claude.style('#editor', 'background-image')).toContain('gradient');
  expect(await claude.style('#editor', 'padding-left')).toBe('12px');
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
