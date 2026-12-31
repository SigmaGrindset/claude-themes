import type { Page } from '@playwright/test';
import { contrast, mix, parseHex, type Hex } from '../../src/color';
import { shades } from '../../src/page/variables';
import { defaultLook, themes } from '../../src/themes';
import { test, expect, codeCard, expectBlend, fontsAreLoaded, longChat, pixels, rgb, rowHtml, type ClaudePage, type Message, type PageOptions } from './claude';

test.describe.configure({ timeout: 90_000 });

const { colors } = themes.minimal;
const CLEAR = 'rgba(0, 0, 0, 0)';
const FRAME = '[data-app-frame]';
const SIDEBAR = '.dframe-sidebar';
const STAGE = '[data-stage]';
const TITLE_BAR = '[data-testid=chat-header]';
const PANE = '[data-claude-chat-column]';
const SIDE_PANE = '[data-testid=chat-side-pane]';
const ACTIVITY = '[data-testid=activity-panel]';
const BOX = '[data-cds=ChatComposer]';
const CARD = '[data-cds-part=composer-card]';
const ROW = '[data-testid=transcript-row]';
const YOURS = '[data-perf-row=human]';
const REPLY = '[data-perf-row=assistant]';
const BUBBLE = '.cds-message-bubble';
const YOUR_TEXT = '[data-testid=user-message] p';
const REPLY_TEXT = '.standard-markdown p';
const STATUS = '[data-testid=TurnStatus]';
/** The room for the labels, and where text starts in what is left. */
const GUTTER = 72;
const TEXT_START = 4;
const LINE_HEIGHT = 24.75;

const css = (hex: Hex) => `rgb(${parseHex(hex).join(', ')})`;
/** The theme's line over a solid color, in whole numbers like the colors on the screen. */
const lineOn = (hex: Hex) => mix(parseHex(hex), [214, 220, 216], 0.13).map(Math.round);
const you = (html: string, more: Partial<Message> = {}): Message => ({ from: 'you', html, ...more });
const reply = (html: string, more: Partial<Message> = {}): Message => ({ from: 'claude', html, ...more });
const SHORT_CHAT = [you('<p>A question</p>'), reply('<p>An answer.</p>')];

/** In a window of 1500 x 900, and without a scene unless the test is about it. */
async function open(claude: ClaudePage, kind: Parameters<ClaudePage['open']>[0], options: PageOptions = {}, tweaks: object = {}) {
  await claude.page.setViewportSize({ width: 1500, height: 900 });
  await claude.save({ on: true, theme: 'minimal', tweaks: { minimal: { scene: 'none', ...tweaks } } });
  await claude.open(kind, options);
  await expect(claude.page.locator('html')).toHaveAttribute('data-ct', 'minimal');
}

const edgesOf = (page: Page, selector: string) =>
  page.locator(selector).first().evaluate((el) => {
    const { left, top, right, bottom } = el.getBoundingClientRect();
    return { left, top, right, bottom };
  });

/** In the middle of each side, the outermost pixel has the color of the line, and the next one that of the tile. */
async function expectTile(page: Page, selector: string, color: Hex, line: readonly number[] = lineOn(color)) {
  const { left, top, right, bottom } = await edgesOf(page, selector);
  const seen = await pixels(page, { x: left, y: top, width: right - left, height: bottom - top });
  const [width, height] = [seen[0]!.length, seen.length];
  const [x, y] = [Math.floor(width / 2), Math.floor(height / 2)];
  // The line lies over the tile's own background, and that of the chat is see-through too.
  expectBlend([seen[0]![x]!, seen[height - 1]![x]!, seen[y]![0]!, seen[y]![width - 1]!], line, selector === PANE ? 2 : 1);
  expectBlend([seen[1]![x]!, seen[height - 2]![x]!, seen[y]![1]!, seen[y]![width - 2]!], parseHex(color));
  await expect(page.locator(selector).first(), `corners of ${selector}`).toHaveCSS('border-radius', '0px');
}

const scrollTo = (page: Page, share: number) => page.locator(PANE).evaluate((el, at) => el.scrollTo(0, at * (el.scrollHeight - el.clientHeight)), share);

test.describe('the gaps', () => {
  for (const kind of ['chat', 'new', 'other'] as const) {
    test(`are 5px around the sidebar and the page on ${kind}, and the window itself never scrolls`, async ({ claude }) => {
      const { page } = claude;
      const expectStage = async (left: number, width: number) => {
        expect(await edgesOf(page, STAGE), `at ${width}px`).toEqual({ left, top: 5, right: width - 5, bottom: 895 });
        for (const part of ['html', 'body', FRAME]) {
          expect(await page.locator(part).evaluate((el) => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]), `${part} at ${width}px`).toEqual([0, 0]);
        }
      };
      await open(claude, kind);
      for (const width of [1500, 900]) {
        await claude.resize(width);
        expect(await edgesOf(page, SIDEBAR)).toEqual({ left: 5, top: 5, right: 293, bottom: 895 });
        await expectStage(298, width);
      }
      for (const width of [700, 620, 500]) {
        await claude.resize(width);
        await expectStage(5, width);
      }
      await open(claude, kind, { closed: true });
      await expectStage(5, 1500);
    });
  }

  test('are 5px inside the frame of a private chat too', async ({ claude }) => {
    await open(claude, 'new', { privateChat: true });
    expect(await edgesOf(claude.page, FRAME)).toEqual({ left: 8, top: 50, right: 1492, bottom: 892 });
    expect(await edgesOf(claude.page, STAGE)).toEqual({ left: 13, top: 55, right: 1487, bottom: 887 });
  });

  test('are 5px around the Code page, whose sidebar is one tile', async ({ claude }) => {
    const { page } = claude;
    await open(claude, 'code');
    expect(await edgesOf(page, SIDEBAR)).toEqual({ left: 5, top: 5, right: 293, bottom: 895 });
    expect(await edgesOf(page, 'main')).toEqual({ left: 5, top: 5, right: 1495, bottom: 895 });
    await expectTile(page, SIDEBAR, colors.side);
    expect(await claude.style('[data-testid=sidebar]', 'border-top-width')).toBe('0px');
  });
});

test.describe('the sidebar', () => {
  test('is a tile, also while a closed one shows over the page', async ({ claude }) => {
    const { page } = claude;
    await open(claude, 'chat');
    await expectTile(page, SIDEBAR, colors.side);
    await open(claude, 'chat', { closed: true });
    await page.locator(FRAME).evaluate((el) => el.setAttribute('data-hovering', 'true'));
    expect(await edgesOf(page, SIDEBAR)).toEqual({ left: 5, top: 5, right: 293, bottom: 895 });
    expect((await edgesOf(page, STAGE)).left).toBe(5);
    await expectTile(page, SIDEBAR, colors.side);
  });

  test('has a 2px accent line at the left of the current page', async ({ claude }) => {
    const { page } = claude;
    await open(claude, 'chat');
    const leftOf = async (row: string) => {
      const { left, top, bottom } = await edgesOf(page, row);
      return pixels(page, { x: left, y: top, width: 4, height: bottom - top });
    };
    const accent = css(themes.minimal.defaults.accents[0]);
    for (const [first, second, third, fourth] of await leftOf('.sb-row[data-selected]')) {
      expect([first, second]).toEqual([accent, accent]);
      expect([third, fourth]).not.toContain(accent);
    }
    expect((await leftOf('.sb-row:not([data-selected])')).flat()).not.toContain(accent);
  });

  test("shows claude.ai's focus ring on the current page while it has the keyboard focus", async ({ claude }) => {
    const { page } = claude;
    await open(claude, 'chat');
    const line = await claude.style('.sb-row[data-selected]', 'box-shadow');
    // In the order of the Tab key: a row that is a link, and one with a link in it.
    for (const [name, tag] of [['New chat', 'A'], ['Sample chat', 'LI']] as const) {
      const row = page.locator('.sb-row', { hasText: name });
      expect(await row.evaluate((el) => el.tagName)).toBe(tag);
      const setCurrent = (on: boolean) => row.evaluate((el, value) => el.toggleAttribute('data-selected', value), on);
      const shadow = () => row.evaluate((el) => getComputedStyle(el).boxShadow);
      await setCurrent(false);
      expect(await shadow(), name).toBe('none');
      await page.keyboard.press('Tab');
      await expect(page.getByRole('link', { name })).toBeFocused();
      const ring = await shadow();
      expect(ring, name).toContain('inset');
      await setCurrent(true);
      expect(await shadow(), name).toBe(ring);
      await page.getByRole('link', { name }).blur();
      expect(await shadow(), name).toBe(line);
    }
  });
});

test.describe('the chat', () => {
  test('is a tile 5px below the title bar, which is a tile too', async ({ claude }) => {
    const { page } = claude;
    await open(claude, 'chat', { messages: SHORT_CHAT });
    for (const [width, left] of [[1500, 298], [900, 298], [500, 5]] as const) {
      await claude.resize(width);
      expect(await edgesOf(page, TITLE_BAR)).toEqual({ left, top: 5, right: width - 5, bottom: 50 });
      expect(await edgesOf(page, PANE)).toEqual({ left, top: 55, right: width - 5, bottom: 895 });
      await expectTile(page, TITLE_BAR, colors.side);
      await expectTile(page, PANE, colors.bg);
    }
  });

  test('keeps scrolled messages out of the title bar and the gap below it', async ({ claude }) => {
    const { page } = claude;
    await open(claude, 'chat', { messages: longChat });
    await scrollTo(page, 0.5);
    const seen = await pixels(page, { x: 298, y: 5, width: 1197, height: 50 });
    // The title and the button are in the rows between these.
    for (const y of [1, 4, 40, 43]) expect(new Set(seen[y]!.slice(1, -1)), `row ${y}`).toEqual(new Set([css(colors.side)]));
    for (const row of seen.slice(45)) expect(new Set(row)).toEqual(new Set([css(colors.bg)]));
  });

  for (const tweaks of [{ scene: 'contour' }, { scene: 'dunes', dim: 0 }] as const) {
    test(`lets the scene show through as much as its text allows over ${tweaks.scene}`, async ({ claude }) => {
      const { page } = claude;
      await open(claude, 'chat', { messages: SHORT_CHAT }, tweaks);
      await expect(page.locator('#ct-scene')).toBeVisible({ timeout: 15_000 });
      const { paneSolid, muted, accentText } = shades({ ...defaultLook('minimal'), ...tweaks });
      // Below the messages and above the message box.
      const area = { x: 310, y: 300, width: 1170, height: 450 };
      const seen = (await pixels(page, area)).flat();
      await page.addStyleTag({ content: `#root ${PANE}{background:none !important}` });
      const scene = (await pixels(page, area)).flat();
      const blends = new Map(seen.map((color, i) => [`${scene[i]!} ${color}`, [scene[i]!, color]]));
      expect(new Set(seen).size).toBeGreaterThan(5);
      for (const [behind, color] of blends.values()) {
        const blend = mix(rgb(behind!), parseHex(colors.bg), paneSolid);
        rgb(color!).forEach((value, i) => expect(Math.abs(value - blend[i]!), `${color} over ${behind}`).toBeLessThanOrEqual(1.5));
      }
      // What draws the page may round the blend, which is less than 1%.
      for (const [text, least] of [[colors.text, 7], [muted, 4.5], [accentText, 4.5]] as const) {
        expect(Math.min(...[...new Set(seen)].map((color) => contrast(parseHex(text), rgb(color)))), text).toBeGreaterThanOrEqual(0.99 * least);
      }
    });
  }
});

test.describe('the message box', () => {
  test('is one square box in line with the content of the messages, 10px above the end of the chat, with an accent line while it has the focus', async ({ claude }) => {
    const { page } = claude;
    await open(claude, 'chat', { messages: [...longChat, reply(codeCard)] });
    // The labels are next to the content, or above it where there is little room.
    for (const [width, gutter] of [[1500, GUTTER], [900, 0], [620, GUTTER], [619, 0], [500, 0]] as const) {
      await claude.resize(width);
      const row = await edgesOf(page, ROW);
      const code = await page.locator('[data-not-prose] > [role=group]').last().evaluate((el) => [el.getBoundingClientRect().left, el.getBoundingClientRect().right]);
      const { left, right, bottom } = await edgesOf(page, BOX);
      expect([left, right], `at ${width}px`).toEqual([row.left + gutter, row.right]);
      expect([left, right], `code at ${width}px`).toEqual(code);
      // The pane's own line is 1px.
      expect(bottom, `at ${width}px`).toBe((await edgesOf(page, PANE)).bottom - 11);
      await expectTile(page, BOX, colors.field);
    }
    expect([await claude.style(CARD, 'background-color'), await claude.style(CARD, 'box-shadow')]).toEqual([CLEAR, 'none']);
    await page.locator('[role=textbox]').focus();
    await expectTile(page, BOX, colors.field, parseHex(themes.minimal.defaults.accents[0]));
  });

  for (const width of [560, 1100]) {
    test(`is in line with the content at a chat width of ${width}px`, async ({ claude }) => {
      await open(claude, 'chat', { messages: SHORT_CHAT }, { width });
      const row = await edgesOf(claude.page, ROW);
      expect(row.right - row.left).toBe(width);
      expect(await edgesOf(claude.page, BOX)).toMatchObject({ left: row.left + GUTTER, right: row.right });
    });
  }

  test('hides the messages that scroll under it and below it, and has no band of color beside it', async ({ claude }) => {
    const { page } = claude;
    const RED = 'rgb(255, 0, 0)';
    await open(claude, 'chat', { messages: [reply(`<div style="height:3000px;margin:0 -400px;background:${RED}"></div>`)] });
    for (const width of [1500, 500]) {
      await claude.resize(width);
      await scrollTo(page, 0.5);
      const pane = await edgesOf(page, PANE);
      const box = await edgesOf(page, BOX);
      const seen = await pixels(page, { x: box.left - 10, y: box.top - 10, width: box.right - box.left + 20, height: pane.bottom - 1 - box.top + 10 });
      const inside = (row: string[]) => row.slice(10, -10);
      expect(new Set(seen.slice(0, 10).flatMap(inside)), `above it at ${width}px`).toEqual(new Set([RED]));
      expect(new Set(seen.map((row) => row[0])), `beside it at ${width}px`).toEqual(new Set([RED]));
      expect(seen.slice(10).flatMap(inside), `in it at ${width}px`).not.toContain(RED);
      expectBlend(seen.slice(-10).flatMap(inside), parseHex(colors.bg));
    }
  });

  test('has a notice above it on a surface of its own, so no message shows through', async ({ claude }) => {
    const { page } = claude;
    await open(claude, 'chat', { messages: longChat, notice: true });
    await scrollTo(page, 0.5);
    expect(await claude.style('[data-testid=notice-region-slot-shift]', 'background-color')).toBe(css(colors.side));
  });
});

test.describe('the labels', () => {
  /** Where the label of an article is, and the first line of the text next to it. The baseline is what the letters stand on. */
  const linesOf = (page: Page, article: string, text: string) =>
    page.locator(article).first().evaluate((el, selector) => {
      const context = document.createElement('canvas').getContext('2d')!;
      const heights = (font: string) => {
        context.font = font;
        const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = context.measureText('x');
        return { up, down };
      };
      const box = el.getBoundingClientRect();
      const label = getComputedStyle(el, '::before');
      const [top, height] = [parseFloat(label.top), parseFloat(label.height)];
      const { up, down } = heights(label.font);
      const inside = document.createRange();
      const beside = el.querySelector(selector)!;
      inside.selectNodeContents(beside);
      const line = inside.getClientRects()[0]!;
      return {
        article: { left: box.left, width: box.width },
        label: { left: box.left + parseFloat(label.left), top, baseline: box.top + top + (height - up - down) / 2 + up },
        text: { left: line.left, baseline: line.top + heights(getComputedStyle(beside).font).up },
      };
    }, text);

  const CASES: [what: string, message: Message, article: string, text: string, top: number][] = [
    ['your message', you('<p>A question</p>'), YOURS, YOUR_TEXT, 24],
    ['a reply', reply('<p>An answer.</p>', { status: 'none' }), REPLY, REPLY_TEXT, 8],
    ["a reply below claude.ai's status line", reply('<p>An answer.</p>'), REPLY, STATUS, 4],
    ['a reply above a status line', reply('<p>An answer.</p>', { status: 'below' }), REPLY, REPLY_TEXT, 8],
  ];

  for (const [what, message, article, text, top] of CASES) {
    test(`are in line with ${what}, or above it where the messages are narrower than 560px`, async ({ claude }) => {
      const { page } = claude;
      await open(claude, 'chat', { messages: [message] });
      await fontsAreLoaded(page);
      // The messages are 60px narrower than a window with the sidebar closed.
      for (const [width, messages] of [[1500, 800], [900, 547], [620, 560], [619, 559], [500, 440]] as const) {
        await claude.resize(width);
        const at = `at ${width}px`;
        const seen = await linesOf(page, article, text);
        const row = await edgesOf(page, ROW);
        expect(seen.article, at).toEqual({ left: row.left, width: messages });
        expect(seen.label.left, at).toBeCloseTo(row.left + TEXT_START, 1);
        expect(seen.label.top, at).toBe(top);
        const isBeside = messages >= 560;
        expect(seen.text.left, at).toBeCloseTo(row.left + TEXT_START + (isBeside ? GUTTER : 0), 1);
        expect(Math.abs(seen.text.baseline - seen.label.baseline - (isBeside ? 0 : LINE_HEIGHT)), at).toBeLessThanOrEqual(1);
      }
    });
  }

  for (const width of [560, 1100]) {
    test(`are next to the messages at a chat width of ${width}px`, async ({ claude }) => {
      await open(claude, 'chat', { messages: SHORT_CHAT }, { width });
      for (const [article, text] of [[YOURS, YOUR_TEXT], [REPLY, REPLY_TEXT]] as const) {
        const seen = await linesOf(claude.page, article, text);
        expect(seen.article.width).toBe(width);
        expect(seen.text.left).toBeCloseTo(seen.article.left + GUTTER + TEXT_START, 1);
      }
    });
  }

  const labelStyle = (page: Page, article: string) =>
    page.locator(article).first().evaluate((el) => {
      const { content, color, fontFamily, fontSize, lineHeight } = getComputedStyle(el, '::before');
      return { content, color, fontFamily, fontSize, lineHeight };
    });

  for (const [what, tweaks] of [['with the settings of the theme', {}], ['with another accent color and font', { accent: '#0040ff', font: 'literata' }]] as const) {
    test(`are small and in Plex Mono, yours in the accent text color, ${what}`, async ({ claude }) => {
      await open(claude, 'chat', { messages: SHORT_CHAT }, tweaks);
      const { accentText, muted } = shades({ ...defaultLook('minimal'), ...tweaks, scene: 'none' });
      const shared = { fontFamily: expect.stringContaining('CT Plex Mono'), fontSize: '13px', lineHeight: `${LINE_HEIGHT}px` };
      // Nothing after the slash means that a screen reader skips it.
      expect(await labelStyle(claude.page, YOURS)).toEqual({ ...shared, content: '"you" / ""', color: css(accentText) });
      expect(await labelStyle(claude.page, REPLY)).toEqual({ ...shared, content: '"claude" / ""', color: css(muted) });
      await claude.page.evaluate(() => document.documentElement.setAttribute('data-cds-contrast', 'more'));
      expect((await labelStyle(claude.page, REPLY)).color).toBe(css(colors.text));
    });
  }

  test('are not copied with a message', async ({ claude }) => {
    await open(claude, 'chat', { messages: SHORT_CHAT });
    for (const [article, text] of [[YOURS, 'A question'], [REPLY, 'An answer.']] as const) {
      const copied = await claude.page.locator(article).evaluate((el) => {
        getSelection()!.selectAllChildren(el);
        return getSelection()!.toString();
      });
      expect(copied).toContain(text);
      expect(copied).not.toMatch(/\b(you|claude)\b/);
    }
  });

  test('are there from the start on a new message, also on one that is only a file or only code', async ({ claude }) => {
    const { page } = claude;
    await open(claude, 'chat', { messages: SHORT_CHAT });
    const seen = await page.evaluate(
      (rows) =>
        rows.map((html) => {
          document.querySelector('[data-rocksteady-sizer]')!.insertAdjacentHTML('beforeend', html);
          const article = [...document.querySelectorAll('article')].at(-1)!;
          const { left, top } = article.querySelector('.attachment, [data-not-prose]')!.getBoundingClientRect();
          const row = article.getBoundingClientRect();
          const label = getComputedStyle(article, '::before');
          return { label: label.content, labelTop: label.top, left: left - row.left, top: `${top - row.top}px` };
        }),
      [rowHtml(you('', { attachment: 'notes.txt' }), 98), rowHtml(reply(codeCard, { status: 'none' }), 99)],
    );
    expect(seen).toEqual([
      { label: '"you" / ""', labelTop: '24px', left: GUTTER + TEXT_START, top: '24px' },
      { label: '"claude" / ""', labelTop: '8px', left: GUTTER, top: '8px' },
    ]);
  });
});

test.describe('your message', () => {
  test('is plain text at the left, with its files and buttons', async ({ claude }) => {
    const { page } = claude;
    await open(claude, 'chat', { messages: [you(`<p>${'Some words of a longer question. '.repeat(8)}</p>`, { attachment: 'notes.txt' }), reply('<p>An answer.</p>')] });
    const { left, right } = await edgesOf(page, YOURS);
    const start = left + GUTTER + TEXT_START;
    expect(await edgesOf(page, BUBBLE)).toMatchObject({ left: start, right });
    for (const part of [YOUR_TEXT, '.attachment', '[data-testid=user-message-actions]']) expect((await edgesOf(page, part)).left, part).toBe(start);
    for (const [property, value] of [['background-color', CLEAR], ['box-shadow', 'none'], ['padding', '0px'], ['border-radius', '0px']] as const) await expect(page.locator(BUBBLE)).toHaveCSS(property, value);
  });

  test('opens the normal editor next to its label, or below it in a narrow chat, as wide as the messages', async ({ claude }) => {
    const { page } = claude;
    await open(claude, 'chat', { messages: [you('A question', { editing: true })] });
    for (const [width, beside, above] of [[1500, GUTTER, 0], [500, 0, LINE_HEIGHT]] as const) {
      await claude.resize(width);
      const at = `at ${width}px`;
      const { left, top, right } = await edgesOf(page, YOURS);
      for (const part of [BUBBLE, '[data-cds=TextArea]']) expect(await edgesOf(page, part), `${part} ${at}`).toMatchObject({ left: left + beside, right });
      expect((await edgesOf(page, BUBBLE)).top - top, at).toBeCloseTo(24 + above, 1);
      const label = await page.locator(YOURS).evaluate((el) => {
        const style = getComputedStyle(el, '::before');
        return { content: style.content, left: style.left, top: style.top };
      });
      expect(label, at).toEqual({ content: '"you" / ""', left: `${TEXT_START}px`, top: '24px' });
    }
    expect(await claude.style(BUBBLE, 'padding')).toBe('12px 16px');
    expect(await claude.style(BUBBLE, 'background-color')).toBe(css(colors.field));
    expect(await claude.style(BUBBLE, 'border-radius')).toBe('0px');
    expect(await claude.style('[data-cds=TextArea]', 'font-size')).toBe('15px');
    expect(await claude.style('[data-cds=TextArea]', 'font-family')).toBe(await claude.style('body', 'font-family'));
  });
});

test.describe('next to the chat', () => {
  test('the activity panel is a tile below the title bar', async ({ claude }) => {
    const { page } = claude;
    await open(claude, 'chat', { activity: true, messages: SHORT_CHAT });
    expect(await edgesOf(page, TITLE_BAR)).toMatchObject({ left: 298, right: 1495 });
    expect(await edgesOf(page, PANE)).toEqual({ left: 298, top: 55, right: 1215, bottom: 895 });
    expect(await edgesOf(page, ACTIVITY)).toEqual({ left: 1220, top: 55, right: 1495, bottom: 895 });
    const row = await edgesOf(page, ROW);
    expect(row.right).toBeLessThan(1215);
    expect(await edgesOf(page, BOX)).toMatchObject({ left: row.left + GUTTER, right: row.right });
    await expectTile(page, ACTIVITY, colors.side);
    await expectTile(page, PANE, colors.bg);
    await page.locator(ACTIVITY).evaluate((el) => el.toggleAttribute('inert', true));
    expect((await edgesOf(page, PANE)).right).toBe(1495);
  });

  test('the activity panel keeps its own size where it is a card, and while it closes', async ({ claude }) => {
    const { page } = claude;
    await open(claude, 'chat', { activity: true });
    await claude.resize(900);
    expect(await edgesOf(page, ACTIVITY)).toEqual({ left: 579, top: 58, right: 887, bottom: 218 });
    expect(await claude.style(ACTIVITY, 'border-radius')).toBe('12px');
    await page.locator(ACTIVITY).evaluate((el: HTMLElement) => Object.assign(el.style, { width: '100px', position: 'relative', right: 'auto', top: 'auto' }));
    expect(await page.locator(ACTIVITY).evaluate((el: HTMLElement) => [el.offsetWidth, getComputedStyle(el).margin])).toEqual([100, '0px']);
  });

  test('the side pane is a tile', async ({ claude }) => {
    const { page } = claude;
    await open(claude, 'chat', { sidePane: true, messages: SHORT_CHAT });
    for (const width of [1500, 900]) {
      await claude.resize(width);
      const pane = await edgesOf(page, PANE);
      expect(pane).toMatchObject({ left: 298, top: 55, bottom: 895 });
      expect((await edgesOf(page, TITLE_BAR)).right).toBe(pane.right);
      expect(await edgesOf(page, SIDE_PANE)).toEqual({ left: pane.right + 5, top: 5, right: width - 5, bottom: 895 });
      await expectTile(page, SIDE_PANE, colors.side);
    }
  });
});
