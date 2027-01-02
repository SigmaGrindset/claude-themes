import type { Page } from '@playwright/test';
import { contrast, each, mix, parseHex, type Hex, type Rgb } from '../../src/color';
import { shades } from '../../src/page/variables';
import { defaultLook, themes } from '../../src/themes';
import { test, expect, expectBlend, longChat, pixels, RENAMED, rgb, type ClaudePage } from './claude';

const SHEET = 'rgb(250, 251, 251)';
const SIDE = 'rgb(243, 246, 246)';
/** The line below the title bar, over that. */
const LINE = [213, 219, 222];
const BG = 'rgb(207, 220, 226)';
const FIELD = 'rgb(255, 255, 255)';
const WITH_SHEET = ['aurora', 'paper', 'dunes'] as const;
type WithSheet = (typeof WITH_SHEET)[number];

test.describe.configure({ timeout: 90_000 });

const SIDEBAR = 288;
/** Between the title bar and the first message, so there is no text here. */
const FREE_ROW = 54;
/** Around the messages the shade has its full strength up to here, and has faded out this much further away. */
const EXTRA = 10;
const FADE = 260;
/** Below the message box. */
const BELOW = 12;
/** High enough that the chat needs no scrollbar. */
const HIGH = 1100;
const BOX = '[data-cds=ChatComposer]';
const SCROLLER = '[data-claude-chat-column]';
const MESSAGES_AND_BOX = ['[data-testid=transcript-list]', '[data-testid=transcript-row]', '[data-perf-row=human]', '[data-perf-row=assistant]', BOX];
const paper = (tweaks: object = {}) => ({ on: true, theme: 'paper', tweaks: { paper: tweaks } });
const css = (hex: Hex) => `rgb(${parseHex(hex).join(', ')})`;

/** The page color with the shade over it at full strength. */
const shade = (id: WithSheet, through: number = themes[id].defaults.through): Rgb => each(mix(parseHex(themes[id].colors.sheet!), parseHex(themes[id].colors.bg), through), Math.round);

/** One row of the main area, from the sidebar to `right`. Numbers below count from the sidebar. */
const row = async (page: Page, y: number, right: number) => (await pixels(page, { x: SIDEBAR, y, width: right - SIDEBAR, height: 1 }))[0]!;

async function open(claude: ClaudePage, size: { width: number; height?: number }, options: Parameters<ClaudePage['open']>[1] = {}, tweaks: object = {}, theme: WithSheet = 'paper') {
  await claude.page.setViewportSize({ height: 800, ...size });
  await claude.save({ on: true, theme, tweaks: { [theme]: tweaks } });
  await claude.open('chat', options);
  if (!('scene' in tweaks)) await expect(claude.page.locator('#ct-scene')).toBeVisible({ timeout: 15_000 });
}

/** Chrome makes each pixel of a gradient up to 1 darker or brighter, so its steps can't be seen. */
const same = (a: string, b: string) => rgb(a).every((value, i) => Math.abs(value - rgb(b)[i]!) <= 1);

/** On the plain page color: at full strength behind `width` px of messages around `middle`, then fading out evenly on both sides. */
function expectShade(colors: string[], middle: number, width: number, strongest = shade('paper')) {
  const half = width / 2 + EXTRA;
  expectBlend(colors.slice(Math.max(0, Math.ceil(middle - half)), Math.floor(middle + half)), strongest);
  const red = (at: number) => rgb(colors[at]!)[0];
  const from = Math.max(0, Math.floor(middle - half - FADE)), to = Math.min(colors.length, Math.ceil(middle + half + FADE));
  for (const color of [...colors.slice(0, from), ...colors.slice(to)]) expect(color, 'where the shade has ended').toBe(BG);
  // Nowhere an edge that could be seen.
  for (let at = from + 1; at < to; at++) expect(Math.abs(red(at) - red(at - 1)), `beside ${at}`).toBeLessThanOrEqual(2);
  for (const at of [40, 130, 220]) {
    const [left, right] = [middle - half - at, middle + half + at];
    if (left < 0 || right >= colors.length) continue;
    expect(red(Math.round(left)), `${at}px from the messages`).toBeLessThan(red(Math.round(left) + 40));
    expect(Math.abs(red(Math.round(left)) - red(Math.round(right)))).toBeLessThanOrEqual(2);
  }
}

/** The room kept free for a scrollbar on each side of the chat. */
const gutterOf = (page: Page) => page.locator(SCROLLER).evaluate((el: HTMLElement) => (el.offsetWidth - el.clientWidth) / 2);

/** What is free on each side of the messages in a narrow window: 24px where a scrollbar takes 10px, as on claude.ai. */
const marginOf = async (page: Page) => 14 + (await gutterOf(page));

const scrollTo = (page: Page, where: number) =>
  page.locator(SCROLLER).evaluate(async (el, share) => {
    el.scrollTop = share * (el.scrollHeight - el.clientHeight);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return el.scrollTop;
  }, where);

for (const theme of WITH_SHEET) {
  test(`${theme} shows its background behind the messages, and more of it with the slider further right`, async ({ claude }) => {
    /** How much the background changes where the messages are, below the only one, from its darkest to its brightest spot. */
    const seen = async () => {
      const colors = new Set((await pixels(claude.page, { x: 700, y: 320, width: 500, height: 300 })).flat());
      const values = [...colors].map((color) => rgb(color).reduce((sum, value) => sum + value));
      return Math.max(...values) - Math.min(...values);
    };
    await open(claude, { width: 1828, height: 900 }, { messages: [{ from: 'you', html: '<p>Hi</p>' }] }, { motion: 0 }, theme);
    const atFirst = await seen();
    expect(atFirst).toBeGreaterThan(20);
    const change = (through: number) => claude.save({ on: true, theme, tweaks: { [theme]: { motion: 0, through } } });
    await change(0.8);
    await expect.poll(seen, { timeout: 15_000 }).toBeGreaterThan(atFirst * 1.5);
    await change(0);
    await expect.poll(seen, { timeout: 15_000 }).toBeLessThanOrEqual(3);
  });

  test(`the shade of ${theme} is as strong behind all of the messages, and fades out on both sides`, async ({ claude }) => {
    await open(claude, { width: 1828 }, {}, { scene: 'none' }, theme);
    const colors = await row(claude.page, FREE_ROW, 1828);
    const { width } = themes[theme].defaults;
    expectBlend(colors.slice(770 - width / 2 - EXTRA, 770 + width / 2 + EXTRA), shade(theme));
    expect(new Set([...colors.slice(0, 770 - width / 2 - EXTRA - FADE), ...colors.slice(770 + width / 2 + EXTRA + FADE, 1520)])).toEqual(new Set([css(themes[theme].colors.bg)]));
  });
}

test('the shade has no edge, and goes from nothing to all of the sheet color with the slider', async ({ claude }) => {
  await open(claude, { width: 1828, height: HIGH }, {}, { scene: 'none' });
  expectShade(await row(claude.page, FREE_ROW, 1828), 770, 720);
  for (const through of [0, 1]) {
    await claude.save(paper({ scene: 'none', through }));
    await expect.poll(async () => (await row(claude.page, FREE_ROW, 1828))[770]).toBe(through ? BG : SHEET);
  }
  expect(new Set(await row(claude.page, FREE_ROW, 1828))).toEqual(new Set([BG]));
});

test('the shade stays where it is while the messages scroll', async ({ claude }) => {
  await open(claude, { width: 1828 }, { messages: longChat }, { scene: 'none' });
  // Up to the messages.
  const left = async (y: number) => (await row(claude.page, y, 1828)).slice(0, 380);
  const before = await left(FREE_ROW);
  for (const where of [0.5, 1]) {
    expect(await scrollTo(claude.page, where)).toBeGreaterThan(500);
    for (const y of [60, 300, 600, 799]) expect((await left(y)).filter((color, x) => !same(color, before[x]!)), `${where} of the way down, at ${y}`).toEqual([]);
  }
});

test('the shade follows the chat when a side pane or the activity pane opens', async ({ claude }) => {
  await open(claude, { width: 2569, height: HIGH }, { sidePane: true }, { scene: 'none' });
  expectShade(await row(claude.page, FREE_ROW, 1428), 570, 720);
  await open(claude, { width: 1828, height: HIGH }, { activity: true }, { scene: 'none' });
  expectShade((await row(claude.page, FREE_ROW, 1828)).slice(0, 1260), 630, 720);
});

test('with the activity pane open, the messages fit in the room that is left', async ({ claude }) => {
  await open(claude, { width: 1228 }, { activity: true });
  const margin = await marginOf(claude.page);
  for (const part of MESSAGES_AND_BOX) expect(await claude.page.locator(part).first().boundingBox(), part).toMatchObject({ x: SIDEBAR + margin, width: 660 - 2 * margin });
});

for (const width of [1000, 560]) {
  test(`at a chat width of ${width}px the shade, the messages and the message box follow`, async ({ claude }) => {
    const { page } = claude;
    await open(claude, { width: 1828, height: HIGH }, {}, { width, scene: 'none' });
    expectShade(await row(page, FREE_ROW, 1828), 770, width);
    const expectWidth = async (when: string) => {
      for (const part of MESSAGES_AND_BOX) expect(await page.locator(part).first().boundingBox(), `${part} ${when}`).toMatchObject({ x: SIDEBAR + 770 - width / 2, width });
    };
    await expectWidth('as the page is');
    await page.addStyleTag({ content: '[data-testid=transcript-row],article{max-width:48rem}' });
    await expectWidth('with a width of its own');
    // For parts of the chat that no rule of ours knows.
    expect(await claude.style('[data-rocksteady-sizer]', '--transcript-width')).toBe(`${width}px`);
  });
}

test('in a narrow window the scene shows through the shade across the whole chat, and the text keeps a margin', async ({ claude }) => {
  await open(claude, { width: 928, height: HIGH });
  expect(new Set(await row(claude.page, FREE_ROW, 928)).size).toBeGreaterThan(5);
  const margin = await marginOf(claude.page);
  for (const part of MESSAGES_AND_BOX) expect(await claude.page.locator(part).first().boundingBox(), part).toMatchObject({ x: SIDEBAR + margin, width: 640 - 2 * margin });
  await claude.save(paper({ scene: 'none' }));
  await expect(claude.page.locator('#ct-scene')).toBeHidden();
  expectBlend(await row(claude.page, FREE_ROW, 928), shade('paper'));
});

test('muted text in a chat stands out more than elsewhere, and is normal text with more contrast', async ({ claude }) => {
  await open(claude, { width: 1428 });
  const muted = (selector: string) => claude.page.locator(selector).first().evaluate((el) => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--cds-text-secondary)';
    el.append(probe);
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  });
  const look = shades(defaultLook('paper'));
  expect(look.chatMuted).not.toBe(look.muted);
  expect(await muted('[data-testid=assistant-message]')).toBe(css(look.chatMuted));
  for (const elsewhere of ['[data-testid=sidebar]', '[data-testid=chat-header]']) expect(await muted(elsewhere), elsewhere).toBe(css(look.muted));
  await claude.page.evaluate(() => document.documentElement.setAttribute('data-cds-contrast', 'more'));
  expect(await muted('[data-testid=assistant-message]')).toBe(css(themes.paper.colors.text));
});

for (const width of [1428, 928]) {
  test(`the title bar is solid across the main area at ${width}px, with a line below`, async ({ claude }) => {
    await open(claude, { width }, { messages: longChat });
    await scrollTo(claude.page, 0.5);
    const bar = await pixels(claude.page, { x: SIDEBAR, y: 0, width: width - SIDEBAR, height: 45 });
    // The title and the button are in the rows between these.
    for (const y of [0, 4, 40, 43]) expect(new Set(bar[y]), `row ${y}`).toEqual(new Set([SIDE]));
    expectBlend(bar[44]!, LINE);
    expect(await claude.page.locator('[data-testid=chat-header]').evaluate((el) => getComputedStyle(el, '::before').display)).toBe('none');
  });
}

for (const theme of WITH_SHEET) {
  test(`nothing shows between the sidebar and the title bar in ${theme}, even where the page leaves room there`, async ({ claude }) => {
    await open(claude, { width: 1428 }, {}, { scene: 'none' }, theme);
    await claude.page.addStyleTag({ content: '[data-column]{margin-left:3px}' });
    const rows = await pixels(claude.page, { x: 0, y: 0, width: 1428, height: 45 });
    const side = new Set([css(themes[theme].colors.side)]);
    expect(new Set(rows[1])).toEqual(side);
    expect(new Set(rows.slice(0, 44).flatMap((colors) => colors.slice(SIDEBAR - 6, SIDEBAR + 6)))).toEqual(side);
  });
}

test('a notice above the page moves the title bar down, and nothing of it stays where it was', async ({ claude }) => {
  const { page } = claude;
  await open(claude, { width: 1428 }, { notice: true }, { scene: 'none' });
  // Only in a gap like this the surface behind them would show.
  await page.addStyleTag({ content: '[data-column]{margin-left:3px}' });
  for (const height of [20, 80]) {
    await page.addStyleTag({ content: `[data-notice]{box-sizing:border-box;height:${height}px;padding:0 16px;font-size:0}` });
    expect(new Set((await pixels(page, { x: SIDEBAR + 1, y: 0, width: 1, height: 200 })).flat())).toEqual(new Set([BG]));
    const colors = (await pixels(page, { x: 1000, y: 0, width: 1, height: 200 })).flat();
    expect(new Set(colors.slice(0, height)), `a notice of ${height}px`).toEqual(new Set([SHEET]));
    expect(new Set(colors.slice(height, height + 44))).toEqual(new Set([SIDE]));
    expect(colors.slice(height + 45)).not.toContain(SIDE);
  }
});

test('without a sidebar next to it, the title bar is solid by itself', async ({ claude }) => {
  const row = async (width: number) => new Set((await pixels(claude.page, { x: 0, y: 1, width, height: 1 }))[0]);
  await open(claude, { width: 1428 }, { closed: true }, { scene: 'none' });
  expect(await row(1428)).toEqual(new Set([SIDE]));
  await open(claude, { width: 680 }, {}, { scene: 'none' });
  expect(await row(680)).toEqual(new Set([SIDE]));
});

test('the window never scrolls sideways, also when the page asks for it', async ({ claude }) => {
  const { page } = claude;
  await open(claude, { width: 1428 });
  for (const part of ['html', 'body', '[data-frame-hosted]']) expect(await page.locator(part).evaluate((el) => el.scrollWidth - el.clientWidth), part).toBe(0);
  const share = page.getByRole('button', { name: 'Share' });
  const before = await share.boundingBox();
  await share.evaluate((el) => el.scrollIntoView({ inline: 'center', block: 'center' }));
  expect(await share.boundingBox()).toEqual(before);
});

test('New chat and other pages have no bar next to the sidebar', async ({ claude }) => {
  await claude.page.setViewportSize({ width: 1428, height: 800 });
  await claude.save(paper({ scene: 'none' }));
  for (const kind of ['new', 'other'] as const) {
    await claude.open(kind);
    const [row] = await pixels(claude.page, { x: 0, y: 1, width: 1380, height: 1 });
    expect(new Set(row!.slice(0, SIDEBAR)), kind).toEqual(new Set([SIDE]));
    expect(new Set(row!.slice(SIDEBAR)), kind).toEqual(new Set([BG]));
  }
});

for (const theme of WITH_SHEET) for (const width of [1428, 928]) {
  test(`the message box of ${theme} is one solid box over the messages, and nothing shows below it at ${width}px`, async ({ claude }) => {
    const { page } = claude;
    // Not wider than the messages, like everything claude.ai has in there.
    const red = '<div style="height:3000px;background:rgb(255, 0, 0)"></div>';
    await open(claude, { width }, { messages: [{ from: 'claude', html: red }] }, { scene: 'none' }, theme);
    await scrollTo(page, 0.5);
    const box = (await page.locator(BOX).boundingBox())!;
    expect(box.y + box.height).toBe(800 - BELOW);
    const seen = await pixels(page, { ...box, y: box.y - 10, height: box.height + 10 + BELOW });
    const middle = Math.round(box.width / 2);
    // The messages go on right up to the box. Paper's box has a shadow, and there is text in the others' as well.
    const [r, g] = rgb(seen[0]![middle]!);
    expect(r - g).toBeGreaterThan(150);
    const field = css(themes[theme].colors.field);
    // Between the card and the row below it, and at both ends.
    for (const y of [4, Math.round(box.height) - 4]) expect(new Set(seen[10 + y]!.slice(12, -12)), `${y}px into the box`).toEqual(new Set([field]));
    expectBlend(seen.slice(-BELOW).flat(), shade(theme));
  });
}

test("where the message box isn't found, the messages fade out above it", async ({ claude }) => {
  const { page } = claude;
  const red = '<div style="height:3000px;background:rgb(255, 0, 0)"></div>';
  await open(claude, { width: 1428 }, { messages: [{ from: 'claude', html: red }], without: RENAMED.composer }, { scene: 'none' });
  await scrollTo(page, 0.5);
  const holder = (await page.locator('[data-chat-input-container]').boundingBox())!;
  const seen = await pixels(page, holder);
  for (const x of [4, holder.width / 2, holder.width - 4]) {
    const greens = seen.slice(0, 24).map((colors) => rgb(colors[x]!)[1]);
    expect(greens[0], `top row at ${x}`).toBeLessThan(20);
    expect(greens, `going down at ${x}`).toEqual([...greens].sort((a, b) => a - b));
  }
  for (const color of new Set(seen.slice(25).flat())) expect(rgb(color)[0] - rgb(color)[1], color).toBeLessThan(20);
});

test('in a wide window the moon of Dunes stands right of the text', async ({ claude }) => {
  await open(claude, { width: 1828, height: 700 }, { messages: [] }, { through: 1, motion: 0 }, 'dunes');
  // Above the dunes nothing else is this bright.
  const bright = (await pixels(claude.page, { x: SIDEBAR, y: 140, width: 1540, height: 30 })).flatMap((colors) => colors.flatMap((color, x) => (rgb(color)[0] > 200 ? [x] : [])));
  expect(new Set(bright).size).toBeGreaterThan(100);
  expect(Math.min(...new Set(bright))).toBeGreaterThan(770 + themes.dunes.defaults.width / 2);
});

test('a notice at the message box is on a solid surface', async ({ claude }) => {
  await open(claude, { width: 1428 }, { notice: true, messages: longChat });
  expect(await claude.style('[data-testid=notice-region-slot-shift]', 'background-color')).toBe(SHEET);
});

test('the messages and the message box are 720px wide and start at the same left edge', async ({ claude }) => {
  await open(claude, { width: 1428 }, { messages: longChat });
  for (const part of ['[data-testid=transcript-list]', '[data-testid=assistant-message]', '[data-chat-input-container]', BOX]) {
    expect(await claude.page.locator(part).first().boundingBox(), part).toMatchObject({ x: 498, width: 720 });
  }
});

for (const width of [1428, 928]) {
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
  await open(claude, { width: 1428 }, { messages: [{ from: 'you', html: 'One more question', editing: true }, { from: 'claude', html: '<p>An answer.</p>' }] });
  const right = async (selector: string) => {
    const { x, width } = (await claude.page.locator(selector).boundingBox())!;
    return x + width;
  };
  const end = await right('[data-cds-part=composer-card]');
  for (const part of ['.cds-message-bubble', '[data-cds=TextArea]']) expect(await right(part), part).toBeCloseTo(end, 1);
});

test('an open editor for a sent message has the color of a field, and its text is readable', async ({ claude }) => {
  await open(claude, { width: 1428 }, { messages: [{ from: 'you', html: 'One more question', editing: true }] });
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
  expect(await claude.style('main > [data-log] > [data-chat-input-container]', 'background-image')).toBe('none');
  expect(await claude.style('#editor', 'background-image')).toContain('gradient');
  expect(await claude.style('#editor', 'padding-left')).toBe('12px');
});

test('the scrolling area is still found by its second name', async ({ claude }) => {
  await claude.save(paper());
  await claude.open('chat', { without: ['data-claude-chat-column'] });
  expect(await claude.style('[data-autoscroll-container]', 'background-image')).toContain('gradient');
});

test('panes and notices are solid on chat and new chat, and New chat has no shade', async ({ claude }) => {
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

test('parts of the chat that use the page color as their own have the color of the sheet instead', async ({ claude }) => {
  await claude.save(paper());
  await claude.open('chat', { sidePane: true });
  for (const part of ['[data-claude-chat-column]', '[data-testid=chat-side-pane]']) expect(await claude.style(part, '--cds-surface-1'), part).toBe('#fafbfb');
  expect(await claude.style('[data-testid=chat-header]', '--cds-surface-1')).toBe('#f3f6f6');
  expect(await claude.style('html', '--cds-surface-1')).toBe('#cfdce2');
});
