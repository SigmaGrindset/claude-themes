import type { Page } from '@playwright/test';
import { contrast, parseHex, type Hex } from '../../src/color';
import { shades } from '../../src/page/variables';
import { defaultLook, themes } from '../../src/themes';
import type { ThemeId } from '../../src/themes/types';
import { test, expect, codeCard, fontsAreLoaded, LAYOUT_THEMES, pixels, rgb, rowHtml, textIn, type ClaudePage, type Message } from './claude';

test.describe.configure({ timeout: 90_000 });
const SLOW = { timeout: 15_000 };

const CLEAR = 'rgba(0, 0, 0, 0)';
const LIST = '[data-testid=transcript-list]';
const BUBBLE = '.cds-message-bubble';
const YOURS = '[data-testid=user-message]';
const EDITOR = '[data-cds=TextArea]';
const CARD = '[data-cds-part=composer-card]';
const CHIN = '[data-cds=ChatComposerChin]';
const BOX = '[data-cds=ChatComposer]';
const LINE = '.greeting-line';
const BELOW = '[data-below-box]';
/** The part below the box that holds the section, next to two empty ones. */
const INNER = `${BELOW} > div > div:has(section)`;
const WITH_SHEET = ['aurora', 'paper', 'dunes'] as const;

const look = (theme: ThemeId, tweaks: object = {}) => ({ on: true, theme, tweaks: { [theme]: tweaks } });
/** For what doesn't depend on the scene. */
const plain = (theme: ThemeId, tweaks: object = {}) => look(theme, { scene: 'none', ...tweaks });
const css = (hex: Hex) => `rgb(${parseHex(hex).join(', ')})`;
const colorOf = (theme: ThemeId, name: 'text' | 'field' | 'bg') => css(themes[theme].colors[name]);

const boxOf = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;
const tooWide = (page: Page, selector: string) => page.locator(selector).first().evaluate((el) => el.scrollWidth - el.clientWidth);
/** On New chat claude.ai's own bar reaches 8px out of the page. */
const expectNoWider = async (page: Page) => expect(await tooWide(page, 'main')).toBeLessThanOrEqual(8);
const expectTheme = (claude: ClaudePage, theme: ThemeId) => expect(claude.page.locator('html')).toHaveAttribute('data-ct', theme);
const expectScene = (claude: ClaudePage) => expect(claude.page.locator('#ct-scene')).toBeVisible(SLOW);
const you = (html: string, more: Partial<Message> = {}): Message => ({ from: 'you', html, ...more });
const reply = (html: string): Message => ({ from: 'claude', html });

test.describe('your messages', () => {
  test('Aurora has them in navy bubbles on the right, and replies plain on the shade', async ({ claude }) => {
    const { page } = claude;
    await claude.save(plain('aurora'));
    await claude.open('chat', { messages: [you('<p>Short one</p>'), reply('<p>An answer.</p>'), you(`<p>${'Some words of a longer question. '.repeat(5)}</p>`)] });
    const list = await boxOf(page, LIST);
    for (const bubble of await page.locator(BUBBLE).all()) {
      await expect(bubble).toHaveCSS('background-color', 'rgb(28, 39, 71)');
      await expect(bubble).toHaveCSS('border-radius', '10px');
      await expect(bubble).toHaveCSS('padding', '11px 17px');
      const { x, width } = (await bubble.boundingBox())!;
      expect(x + width).toBeCloseTo(list.x + list.width, 1);
      expect(width).toBeLessThanOrEqual(0.82 * list.width + 0.1);
    }
    expect((await page.locator(BUBBLE).last().boundingBox())!.width).toBeCloseTo(0.82 * list.width, 0);
    for (const part of ['[data-perf-row=assistant]', '[data-testid=assistant-message]', '[data-cds=Prose]', '.standard-markdown', '.standard-markdown p']) {
      expect(await claude.style(part, 'background-color'), part).toBe(CLEAR);
    }
  });

  test('Paper has them on lifted white cards', async ({ claude }) => {
    await claude.save(plain('paper'));
    await claude.open('chat');
    expect(await claude.style(BUBBLE, 'background-color')).toBe('rgb(255, 255, 255)');
    expect(await claude.style(BUBBLE, 'border-radius')).toBe('4px');
    expect(await claude.style(BUBBLE, 'box-shadow')).toBe('rgba(20, 45, 62, 0.22) 0px 1px 2px 0px, rgba(20, 45, 62, 0.34) 0px 8px 18px -8px');
  });

  test('Dunes has a short one as a large heading at the left, where the reply starts too', async ({ claude }) => {
    const { page } = claude;
    await claude.save(plain('dunes'));
    await claude.open('chat', { messages: [you('<p>A short question</p>'), reply('<p>An answer.</p>')] });
    expect(await claude.style(YOURS, 'font-size')).toBe('25.92px');
    expect(await claude.style(YOURS, 'font-family')).toContain('CT Newsreader');
    expect(await claude.style(YOURS, 'font-weight')).toBe('400');
    expect(await claude.style(YOURS, 'color')).toBe(css(shades(defaultLook('dunes')).accentText));
    expect(await claude.style(BUBBLE, 'background-color')).toBe(CLEAR);
    expect(await claude.style(BUBBLE, 'box-shadow')).toBe('none');
    const textLeft = (selector: string) =>
      page.locator(selector).first().evaluate((el) => {
        const text = document.createRange();
        text.selectNodeContents(el);
        return text.getBoundingClientRect().left;
      });
    expect(await textLeft(`${YOURS} p`)).toBeCloseTo(await textLeft('.standard-markdown p'), 1);
    const list = await boxOf(page, LIST);
    const bubble = await boxOf(page, BUBBLE);
    expect(bubble.x + bubble.width).toBeCloseTo(list.x + list.width, 1);
    expect((await boxOf(page, '[data-testid=user-message-actions]')).x).toBeLessThanOrEqual(list.x + 4);
  });

  for (const theme of WITH_SHEET) {
    test(`an open editor has normal text and the full width in ${theme}`, async ({ claude }) => {
      const { page } = claude;
      await claude.save(plain(theme));
      await claude.open('chat', { messages: [you('A short question', { editing: true }), reply('<p>An answer.</p>')] });
      expect(await claude.style(EDITOR, 'font-size')).toBe(`${themes[theme].textSize}px`);
      expect(await claude.style(EDITOR, 'font-family')).toBe(await claude.style('body', 'font-family'));
      expect(await claude.style(EDITOR, 'color')).toBe(colorOf(theme, 'text'));
      expect(await claude.style(BUBBLE, 'background-color')).toBe(colorOf(theme, 'field'));
      const list = await boxOf(page, LIST);
      for (const part of [BUBBLE, EDITOR]) {
        const box = await boxOf(page, part);
        expect(box.x, part).toBeCloseTo(list.x, 1);
        expect(box.width, part).toBeCloseTo(list.width, 1);
      }
    });
  }
});

test.describe('long messages in Dunes', () => {
  const LARGE = '25.92px';
  const NORMAL = '16px';
  const text = (length: number) => `<p>${'word '.repeat(80).slice(0, length - 1)}.</p>`;
  const sizes = (page: Page) => page.locator(YOURS).evaluateAll((all) => all.map((el) => getComputedStyle(el).fontSize));
  const expectSizes = (page: Page, expected: string[]) => expect.poll(() => sizes(page)).toEqual(expected);
  const marks = (page: Page) => page.locator('[data-ct-long]').count();
  const add = (page: Page, message: Message) =>
    page.evaluate((row) => document.querySelector('[data-rocksteady-sizer]')!.insertAdjacentHTML('beforeend', row), rowHtml(message, 99));

  test('are at normal size in the accent color, from 201 characters or two paragraphs on', async ({ claude }) => {
    await claude.save(plain('dunes'));
    await claude.open('chat', { messages: [you(text(200)), you(text(201)), you('<p>One</p><p>Two</p>'), you('')] });
    await expectTheme(claude, 'dunes');
    expect(await sizes(claude.page)).toEqual([LARGE, NORMAL, NORMAL, LARGE]);
    const long = claude.page.locator(YOURS).nth(1);
    await expect(long).toHaveCSS('color', css(shades(defaultLook('dunes')).accentText));
    await expect(long).toHaveCSS('line-height', '26.88px');
    expect(await long.evaluate((el) => getComputedStyle(el).fontFamily)).toBe(await claude.style('body', 'font-family'));
  });

  test('are found when they are added, after going to a chat in the page, and when their text changes', async ({ claude }) => {
    const { page } = claude;
    await claude.save(plain('dunes'));
    await claude.open('new', { messages: [you(text(201))] });
    await expectTheme(claude, 'dunes');
    await claude.goTo('chat');
    await expectSizes(page, [NORMAL]);
    await add(page, you(text(200)));
    await add(page, you(text(300)));
    await expectSizes(page, [NORMAL, LARGE, NORMAL]);

    const change = (how: (el: Element, value: string) => void, value = '') => page.locator(YOURS).first().evaluate(how, value);
    await change((el, value) => void ((el.querySelector('p')!.firstChild as Text).data = value), 'Short now');
    await expectSizes(page, [LARGE, LARGE, NORMAL]);
    await change((el, value) => void (el.querySelector('p')!.textContent = value), 'x'.repeat(201));
    await expectSizes(page, [NORMAL, LARGE, NORMAL]);
    await change((el, value) => void (el.outerHTML = value), '<div data-testid="user-message"><p>Replaced</p></div>');
    await expectSizes(page, [LARGE, LARGE, NORMAL]);
    await change((el, value) => el.insertAdjacentHTML('beforeend', value), '<p>Another paragraph</p>');
    await expectSizes(page, [NORMAL, LARGE, NORMAL]);
    await change((el) => el.lastElementChild!.remove());
    await expectSizes(page, [LARGE, LARGE, NORMAL]);
  });

  test('attachments are at the left with their own text, and a message with nothing else causes no error', async ({ claude }) => {
    const { page } = claude;
    const errors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error' && message.text().startsWith('Claude themes')) errors.push(message.text());
    });
    await claude.save(plain('dunes'));
    await claude.open('chat', { messages: [you('', { attachment: 'notes.txt' }), you('<p>With a file</p>', { attachment: 'notes.txt' })] });
    await expectTheme(claude, 'dunes');
    await add(page, you('', { attachment: 'more.txt' }));
    await add(page, you(text(201)));
    await expectSizes(page, [LARGE, NORMAL]);
    const list = await boxOf(page, LIST);
    for (const file of await page.locator('.attachment').all()) {
      expect((await file.boundingBox())!.x).toBeCloseTo(list.x + 4, 1);
      await expect(file).toHaveCSS('font-family', await claude.style('body', 'font-family'));
      await expect(file).toHaveCSS('color', colorOf('dunes', 'text'));
    }
    expect(await marks(page)).toBe(1);
    expect(errors).toEqual([]);
  });

  test('are marked in Dunes only, and nothing is watched in another theme, after Off or after an error', async ({ claude }) => {
    const { page } = claude;
    await claude.save(plain('aurora'));
    await claude.open('chat', { messages: [you(text(201))] });
    await expectTheme(claude, 'aurora');
    expect(await marks(page)).toBe(0);
    await claude.save(plain('dunes'));
    await expectSizes(page, [NORMAL]);

    for (const settings of [plain('aurora'), { ...plain('dunes'), on: false }]) {
      await claude.save(settings);
      await expect.poll(() => marks(page)).toBe(0);
      await add(page, you(text(300)));
      expect(await marks(page)).toBe(0);
      await claude.save(plain('dunes'));
      await expect.poll(() => marks(page)).toBeGreaterThan(1);
    }

    await claude.inExtension(() => {
      WebGL2RenderingContext.prototype.drawArrays = () => {
        throw new Error('made up');
      };
    });
    const turnedOff = page.waitForEvent('console', (message) => message.text().startsWith('Claude themes turned itself off'));
    await claude.save(look('dunes'));
    await turnedOff;
    expect(await marks(page)).toBe(0);
    await add(page, you(text(300)));
    expect(await marks(page)).toBe(0);
  });

  test('a streaming reply is not read', async ({ claude }) => {
    const { page } = claude;
    await claude.save(plain('dunes'));
    await claude.open('chat', { messages: [you('<p>Question</p>'), reply('<p>Start</p>')] });
    await expectTheme(claude, 'dunes');
    await claude.inExtension(() => {
      const world = globalThis as unknown as { read: string[] };
      world.read = [];
      const watch = (owner: object, name: string) => {
        const real = Object.getOwnPropertyDescriptor(owner, name)!;
        const get = function (this: Node) {
          world.read.push(this instanceof Element && this.matches('[data-testid=user-message]') ? 'yours' : 'something else');
          return real.get!.call(this);
        };
        Object.defineProperty(owner, name, { ...real, get });
      };
      watch(Node.prototype, 'textContent');
      watch(Node.prototype, 'nodeValue');
      watch(CharacterData.prototype, 'data');
      watch(HTMLElement.prototype, 'innerText');
      watch(Element.prototype, 'innerHTML');
    });
    const read = () => claude.inExtension(() => (globalThis as unknown as { read: string[] }).read);
    await page.locator('.standard-markdown').evaluate(async (el) => {
      for (let i = 0; i < 30; i++) {
        (el.firstElementChild!.firstChild as Text).data += ' more';
        el.insertAdjacentHTML('beforeend', '<p>Another <strong>part</strong></p>');
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
    });
    expect(await read()).toEqual([]);
    await add(page, you(text(201)));
    await expect.poll(read).toEqual(['yours']);
  });
});

test.describe('replies', () => {
  for (const [theme, large, small, family] of [
    ['minimal', 20.4, 18.3, 'CT Plex Sans'],
    ['aurora', 21.76, 19.52, 'CT Hanken Grotesk'],
    ['paper', 21.76, 19.52, 'CT Figtree'],
    ['dunes', 24, 21.76, 'CT Newsreader'],
  ] as const) {
    test(`${theme} has headings in its display font, larger than the text, and its own corners on code`, async ({ claude }) => {
      await claude.save(plain(theme));
      const widget = '<div data-not-prose="true"><h3 id="widget">Not a heading of the reply</h3></div>';
      await claude.open('chat', { messages: [reply(`<h1>First</h1><h2>Second</h2><h3>Third</h3><h4>Fourth</h4><p>Text.</p>${codeCard}${widget}`)] });
      const weight = `${themes[theme].headingWeight}`;
      for (const [tag, size] of [['h1', large], ['h2', large], ['h3', small], ['h4', small]] as const) {
        const seen = await claude.page.locator(`.standard-markdown > ${tag}`).evaluate((el) => {
          const { fontSize, fontFamily, fontWeight, fontVariationSettings } = getComputedStyle(el);
          return { fontSize, fontFamily, fontWeight, fontVariationSettings };
        });
        expect(seen, tag).toEqual({ fontSize: `${size}px`, fontFamily: expect.stringContaining(family), fontWeight: weight, fontVariationSettings: `"wght" ${weight}` });
      }
      expect(await claude.style('#widget', 'font-size')).not.toBe(`${small}px`);
      expect(await claude.style('.standard-markdown > p', 'padding')).toBe('0px 55px 0px 4px');
      expect(await claude.style('[data-not-prose] > [role=group]', 'border-radius')).toBe(`${themes[theme].radiusSmall}px`);
    });
  }

  test('rows are spaced by padding, never by margins', async ({ claude }) => {
    const { page } = claude;
    for (const theme of LAYOUT_THEMES) {
      await claude.save(plain(theme));
      await claude.open('chat', { messages: [you('<p>One</p>'), reply('<p>Two</p>'), you('Three', { editing: true })] });
      await expectTheme(claude, theme);
      const margins = await page.locator('[data-testid=transcript-row] > *').evaluateAll((all) => all.map((el) => getComputedStyle(el).margin));
      expect(margins, theme).toEqual(['0px', '0px', '0px']);
    }
    // Dunes is the last one.
    expect(await claude.style('[data-perf-row=human]', 'padding')).toBe('46px 0px 0px');
    expect(await claude.style('[data-perf-row=assistant]', 'padding')).toBe('0px');
  });

  const LINK = `https://example.com/${'long-'.repeat(56)}`;
  const WIDE: Message[] = [
    you(`<p>${LINK}</p>`),
    you(`<p>${'w'.repeat(180)}</p>`),
    reply(`<h2>${'h'.repeat(300)}</h2><p><a href="/x">${LINK}</a> and <code>${'c'.repeat(300)}</code></p><ul><li>${'l'.repeat(300)}</li></ul><blockquote><p>${'q'.repeat(300)}</p></blockquote>
<div class="md-table-scroll"><table><tr>${'<th>Column</th>'.repeat(20)}</tr><tr>${'<td>A value</td>'.repeat(20)}</tr></table></div>
<div data-not-prose="true"><div role="group"><div><pre class="code-block__code"><code>${'x'.repeat(400)}</code></pre></div></div></div>`),
  ];
  /** Boxes and lines of text that reach out of the messages, other than what scrolls inside a table or a code block. */
  const outside = (page: Page) =>
    page.locator(LIST).evaluate((list) => {
      const { left, right } = list.getBoundingClientRect();
      const scrolls = (el: Element): boolean => el !== list && (getComputedStyle(el).overflowX === 'auto' || scrolls(el.parentElement!));
      const walker = document.createTreeWalker(list, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
      const found: string[] = [];
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const parent = node.parentElement!;
        if (scrolls(parent)) continue;
        const text = document.createRange();
        text.selectNode(node);
        for (const box of (node instanceof Element ? node : text).getClientRects()) if (box.left < left - 0.5 || box.right > right + 0.5) found.push(`${node.nodeName} in ${parent.className || parent.tagName}: ${box.left - left} to ${box.right - right}`);
      }
      return found;
    });

  for (const theme of LAYOUT_THEMES) {
    test(`wide tables, long code and long words stay inside the messages in ${theme}`, async ({ claude }) => {
      const { page } = claude;
      await claude.save(plain(theme, { width: 560 }));
      await claude.open('chat', { messages: WIDE });
      await expectTheme(claude, theme);
      for (const width of [1280, 500]) {
        await claude.resize(width);
        expect(await outside(page), `at ${width}px`).toEqual([]);
        for (const part of ['main', '[data-claude-chat-column]', 'body']) expect(await tooWide(page, part), `${part} at ${width}px`).toBeLessThanOrEqual(0);
        for (const part of ['.md-table-scroll', '[data-not-prose] > [role=group] > div']) expect(await tooWide(page, part), `${part} at ${width}px`).toBeGreaterThan(100);
      }
    });
  }
});

test.describe('the message box', () => {
  for (const theme of LAYOUT_THEMES) {
    test(`is a field with ${theme === 'paper' ? 'a shadow' : 'a thin line around it'} in ${theme}, and has the accent color around it while it has the focus`, async ({ claude }) => {
      const { radiusSmall, defaults } = themes[theme];
      const SHADOW = theme === 'paper' ? ['rgba(20, 45, 62, 0.24) 0px 1px 2px 0px', 'rgba(20, 45, 62, 0.4) 0px 12px 26px -10px'] : [];
      await claude.save(plain(theme));
      // The row below the card is inside the box too.
      for (const [kind, height] of [['chat', 84], ['new', 147]] as const) {
        await claude.open(kind);
        await expectTheme(claude, theme);
        expect(await claude.style(BOX, 'background-color')).toBe(colorOf(theme, 'field'));
        expect(await claude.style(BOX, 'border-radius')).toBe({ minimal: '0px', aurora: '14px', paper: '6px', dunes: '6px' }[theme]);
        expect(await claude.style(`${CARD} button`, 'border-radius')).toBe(`${radiusSmall}px`);
        const edge = async () => (await claude.style(BOX, 'box-shadow')).split(/, (?=rgb)/);
        const [line, ...shadow] = await edge();
        expect(line).toMatch(/^rgba\(.*\) 0px 0px 0px 1px inset$/);
        expect(line!.startsWith(CLEAR)).toBe(theme === 'paper');
        expect(shadow).toEqual(SHADOW);
        await claude.page.locator('[role=textbox]').focus();
        expect(await edge()).toEqual([`${css(defaults.accents[0])} 0px 0px 0px 1px inset`, ...SHADOW]);
        // As high as claude.ai has it.
        expect((await boxOf(claude.page, BOX)).height).toBe(height);
        expect([await claude.style(CARD, 'background-color'), await claude.style(CARD, 'box-shadow')]).toEqual([CLEAR, 'none']);
      }
    });
  }
});

test.describe('New chat', () => {
  /** The contrast of the greeting with what is right next to its letters, but for the worst 5%. The text of the page is see-through afterwards. */
  async function greetingContrast({ page }: ClaudePage, fontFiles?: number) {
    await fontsAreLoaded(page, fontFiles);
    const area = await boxOf(page, `${LINE} span`);
    const color = rgb(await page.locator(LINE).evaluate((el) => getComputedStyle(el).color));
    const withText = await pixels(page, area);
    await page.addStyleTag({ content: '*{-webkit-text-fill-color:transparent !important}' });
    const without = await pixels(page, area);
    const isLetter = (x: number, y: number) => withText[y]?.[x] !== without[y]?.[x];
    const near = [-2, 0, 2];
    const around = without.flatMap((row, y) => row.filter((_, x) => !isLetter(x, y) && near.some((dy) => near.some((dx) => isLetter(x + dx, y + dy)))));
    expect(around.length).toBeGreaterThan(1000);
    return around.map((behind) => contrast(color, rgb(behind))).sort((a, b) => a - b)[Math.floor(around.length / 20)]!;
  }

  for (const theme of LAYOUT_THEMES) {
    test(`everything but the greeting is on a solid surface in ${theme}, and all of it is readable`, async ({ claude }) => {
      const { page } = claude;
      await page.setViewportSize({ width: 1500, height: 900 });
      await claude.save(look(theme, { motion: 0 }));
      await claude.open('new', { notice: true });
      await expectScene(claude);
      expect(await greetingContrast(claude)).toBeGreaterThanOrEqual(3);
      const { sheet, side } = themes[theme].colors;
      const parts = await textIn(page, 'main');
      const surfaces = Object.fromEntries(parts.map(({ text, behind }) => [text, behind]));
      for (const text of ['+', 'Project', 'Sample model']) expect(surfaces[text], text).toBe(colorOf(theme, 'field'));
      for (const text of ['P', 'Sample notice at the box', 'Recent things', 'View all']) expect(surfaces[text], text).toBe(css(sheet ?? side));
      for (const { text, color, behind } of parts) if (!text.startsWith('Good evening')) expect(contrast(rgb(color), rgb(behind)), `${text} in ${color} on ${behind}`).toBeGreaterThanOrEqual(4.5);
    });
  }

  test('the scene goes up to the top of the window, and there is no sheet', async ({ claude }) => {
    const { page } = claude;
    await page.setViewportSize({ width: 1500, height: 900 });
    await claude.save(look('aurora', { motion: 0 }));
    await claude.open('new');
    await expectScene(claude);
    await page.addStyleTag({ content: 'main > header::before{content:"";position:absolute;inset:0;z-index:-1;background:rgb(255, 0, 0)}' });
    for (const part of ['main', 'main > header', '[data-greets]', '[data-chat-input-container]']) {
      expect(await claude.style(part, 'background-color'), part).toBe(CLEAR);
      expect(await claude.style(part, 'background-image'), part).toBe('none');
    }
    const top = await pixels(page, { x: 288, y: 0, width: 1100, height: 60 });
    for (const y of [0, 20, 44, 59]) expect(new Set(top[y]).size, `colors in row ${y}`).toBeGreaterThan(10);
    // The rows on both sides of the bar's lower edge are nearly the same, but for a star.
    const steps = top[44]!.filter((color, x) => rgb(color).some((value, i) => Math.abs(value - rgb(top[45]![x]!)[i]!) > 12));
    expect(steps.length).toBeLessThan(20);
  });

  for (const [theme, size, weight] of [['minimal', 36, '400'], ['aurora', 46, '500'], ['paper', 46, '600'], ['dunes', 58, '400']] as const) {
    test(`the greeting is ${size}px high in ${theme}, with its icon growing along`, async ({ claude }) => {
      const { page } = claude;
      await page.setViewportSize({ width: 1500, height: 900 });
      await claude.save(plain(theme));
      await claude.open('new');
      await expectTheme(claude, theme);
      const seen = await page.locator(LINE).evaluate((el) => {
        const { fontSize, fontWeight, fontVariationSettings, textWrapStyle } = getComputedStyle(el);
        return { fontSize, fontWeight, fontVariationSettings, textWrapStyle, icon: el.firstElementChild!.getBoundingClientRect().height };
      });
      expect(seen).toEqual({ fontSize: `${size}px`, fontWeight: weight, fontVariationSettings: `"wght" ${weight}`, textWrapStyle: 'balance', icon: expect.closeTo(0.72 * size, 0) });
      expect((await boxOf(page, LINE)).height).toBeLessThan(1.5 * size);
    });
  }

  for (const [theme, scene] of [['minimal', 'contour'], ['minimal', 'dunes'], ['aurora', 'none'], ['paper', 'paper'], ['dunes', 'dunes']] as const) {
    const { greetingSolid } = shades({ ...defaultLook(theme), scene });
    test(`the greeting has ${greetingSolid > 0 ? 'a soft shadow' : 'no shadow'} in ${theme} over ${scene}`, async ({ claude }) => {
      await claude.save(look(theme, { scene, motion: 0 }));
      await claude.open('new');
      await expectTheme(claude, theme);
      const shadow = await claude.style(LINE, 'text-shadow');
      if (greetingSolid === 0) expect(shadow).toBe('none');
      else expect(shadow.match(/0px 0px \d+px/g)).toHaveLength(5);
    });
  }

  // The other themes have pictures, which are measured by hand, because a test build has the same small one for all.
  for (const theme of ['aurora', 'paper', 'dunes', 'clouds', 'peaks', 'ink'] as const) {
    test(`the greeting in ${theme} can be read over its background in windows of any shape`, async ({ claude }) => {
      const { page } = claude;
      await claude.save(look(theme, { motion: 0 }));
      for (const [width, height] of [[1500, 900], [1904, 985], [960, 1200], [700, 600]] as const) {
        await page.setViewportSize({ width, height });
        await claude.open('new');
        await expectTheme(claude, theme);
        await expect(page.locator('#ct-scene')).toBeVisible({ timeout: 15_000 });
        const seen = await greetingContrast(claude, theme === 'peaks' || theme === 'ink' ? 4 : 8);
        expect(seen, `at ${width} x ${height}`).toBeGreaterThanOrEqual(3);
      }
    });
  }

  for (const theme of ['paper', 'dunes'] as const) {
    test(`the greeting in ${theme} is in the middle and never wider than the message box, but for 8px, at any width`, async ({ claude }) => {
      const { page } = claude;
      await claude.save(plain(theme, { scene: theme, motion: 0 }));
      for (const text of ['Good evening, Sample', 'Good evening, and welcome back to another day of work']) {
        await claude.open('new');
        await expectTheme(claude, theme);
        await page.locator(`${LINE} span`).evaluate((el, value) => (el.textContent = value), text);
        for (const width of [500, 620, 760, 900, 1500]) {
          await claude.resize(width);
          const at = `"${text}" at ${width}px`;
          const box = await boxOf(page, BOX);
          const line = await boxOf(page, LINE);
          expect(line.x, at).toBeGreaterThanOrEqual(box.x - 8.1);
          expect(line.x + line.width, at).toBeLessThanOrEqual(box.x + box.width + 8.1);
          expect(box.y - line.y - line.height, at).toBeGreaterThanOrEqual(23.9);
          // The icon and the text together, which is what the eye sees.
          const seen = await page.locator(LINE).evaluate((el) => {
            const parts = [el.firstElementChild!, el.lastElementChild!].flatMap((part) => [...part.getClientRects()]);
            return { left: Math.min(...parts.map((r) => r.left)), right: Math.max(...parts.map((r) => r.right)) };
          });
          expect(Math.abs((seen.left + seen.right) / 2 - box.x - box.width / 2), at).toBeLessThanOrEqual(3);
          await expectNoWider(page);
        }
      }
    });
  }

  for (const width of [560, 1000]) {
    test(`the message box is ${width}px wide where the chat is`, async ({ claude }) => {
      const { page } = claude;
      await page.setViewportSize({ width: 1500, height: 900 });
      await claude.save(plain('aurora', { width }));
      await claude.open('new');
      await expect.poll(async () => (await boxOf(page, CARD)).width).toBe(width);
      expect((await boxOf(page, CARD)).x - 288).toBeCloseTo((1212 - width) / 2, 0);
      expect((await boxOf(page, CHIN)).width).toBe(width);
      await claude.resize(500);
      const card = await boxOf(page, CARD);
      expect(card.x + card.width).toBeLessThanOrEqual(500);
      await expectNoWider(page);
    });
  }

  /** The same part of the window twice, but for what the browser rounds. */
  const expectSame = (seen: string[][], expected: string[][], what: string) => {
    const differs = (color: string, other: string) => color !== other && rgb(color).some((value, i) => Math.abs(value - rgb(other)[i]!) > 2);
    expect(seen.flatMap((row, y) => row.filter((color, x) => differs(color, expected[y]![x]!))).length, `pixels that differ in ${what}`).toBe(0);
  };

  for (const theme of LAYOUT_THEMES) {
    test(`the section below the box is on a surface of its own in ${theme}, with the scene above it, in a wide and a narrow window`, async ({ claude }) => {
      const { page } = claude;
      await claude.save(look(theme, { motion: 0 }));
      for (const width of [1500, 700]) {
        await page.setViewportSize({ width, height: 900 });
        await claude.open('new');
        await expectScene(claude);
        expect((await boxOf(page, '[data-testid=notice-region-slot-shift]')).height).toBe(0);
        const { sheet, side } = themes[theme].colors;
        const inner = await boxOf(page, INNER);
        const section = await boxOf(page, `${BELOW} section`);
        const box = await boxOf(page, BOX);
        const end = box.y + box.height;
        // From below the shadow that Paper's message box throws.
        const gap = { x: box.x, y: end + 24, width: box.width, height: inner.y - end - 28 };
        const seen = await pixels(page, gap);
        const parts = await textIn(page, INNER);
        await page.locator(BELOW).evaluate((el) => el.remove());
        expectSame(seen, await pixels(page, gap), `the gap at ${width}px`);
        for (const { text, color, behind } of parts) {
          expect(contrast(rgb(color), rgb(behind)), `${text} at ${width}px`).toBeGreaterThanOrEqual(4.5);
          expect(behind, `${text} at ${width}px`).toBe(css(sheet ?? side));
        }
        expect(inner.y - end).toBeGreaterThanOrEqual(32);
        expect([section.x - inner.x, section.y - inner.y, inner.y + inner.height - section.y - section.height], `at ${width}px`).toEqual([4, 8, 8]);
      }
    });
  }

  for (const theme of LAYOUT_THEMES) {
    test(`the section below the box is as wide as the box in ${theme}, at any width, with the corners of the theme on it and its cards`, async ({ claude }) => {
      const { page } = claude;
      const { radiusSmall } = themes[theme];
      await claude.save(plain(theme));
      await claude.open('new');
      await expectTheme(claude, theme);
      for (const width of [1500, 760, 620, 500]) {
        await claude.resize(width);
        const box = await boxOf(page, BOX);
        expect(await boxOf(page, INNER), `at ${width}px`).toMatchObject({ x: box.x, width: box.width });
        expect(await boxOf(page, `${BELOW} section`), `at ${width}px`).toMatchObject({ x: box.x + 4, width: box.width - 8 });
        await expectNoWider(page);
      }
      expect(await claude.style(INNER, 'border-radius')).toBe(await claude.style(BOX, 'border-radius'));
      for (const part of ['[data-cds=Card]', '.sb-row']) expect(await claude.style(part, 'border-radius'), part).toBe(`${radiusSmall}px`);
    });
  }

  test('nothing shows below the box when the section is empty or missing', async ({ claude }) => {
    const { page } = claude;
    for (const theme of ['paper', 'dunes'] as const) {
      await claude.save(look(theme, { motion: 0 }));
      for (const width of [1500, 700]) {
        await page.setViewportSize({ width, height: 900 });
        await claude.open('new');
        await expectScene(claude);
        const box = await boxOf(page, BOX);
        const area = { x: box.x - 20, y: box.y + box.height, width: box.width + 40, height: 200 };
        const after = async (change: (el: Element) => void) => {
          await page.locator(BELOW).evaluate(change);
          return pixels(page, area);
        };
        const empty = await after((el) => el.querySelector('section')!.replaceChildren());
        const missing = await after((el) => el.querySelector('section')!.remove());
        const nothing = await after((el) => el.remove());
        expectSame(empty, nothing, `an empty section in ${theme} at ${width}px`);
        expectSame(missing, nothing, `no section in ${theme} at ${width}px`);
      }
    }
  });

  test('text below the box stays on a solid surface when its nesting changes', async ({ claude }) => {
    const { page } = claude;
    await page.setViewportSize({ width: 1500, height: 900 });
    await claude.save(look('dunes', { motion: 0 }));
    const nestings: Record<string, (el: Element) => void> = {
      'with one wrapper less': (el) => el.querySelector('section')!.parentElement!.replaceWith(el.querySelector('section')!),
      'without wrappers': (el) => el.replaceChildren(el.querySelector('section')!),
      'with another part next to it': (el) => el.firstElementChild!.insertAdjacentHTML('beforeend', '<p>Another line</p>'),
    };
    for (const [name, change] of Object.entries(nestings)) {
      await claude.open('new');
      await expectScene(claude);
      await page.locator(BELOW).evaluate(change);
      const parts = await textIn(page, `${BELOW} > *`);
      expect(parts.length, name).toBeGreaterThanOrEqual(5);
      for (const { text, color, behind } of parts) expect(contrast(rgb(color), rgb(behind)), `${text} ${name}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  for (const theme of LAYOUT_THEMES) {
    test(`the message box of a private chat has nothing dashed around it in ${theme}, only above the row below the card`, async ({ claude }) => {
      const { page } = claude;
      await claude.save(plain(theme));
      await claude.open('new', { privateChat: true });
      await expectTheme(claude, theme);
      // Between the corners, which are round in some themes.
      const colorsAlong = async (edge: { x: number; y: number; width: number; height: number }) => new Set((await pixels(page, edge)).flat()).size;
      const { x, y, width, height } = await boxOf(page, CARD);
      const sides = { y: y + 20, width: 1, height: height - 40 };
      expect(await colorsAlong({ x: x + 20, y, width: width - 40, height: 1 }), 'top').toBe(1);
      expect(await colorsAlong({ x, ...sides }), 'left').toBe(1);
      expect(await colorsAlong({ x: x + width - 1, ...sides }), 'right').toBe(1);
      expect(await colorsAlong({ x: x + 20, y: y + height - 1, width: width - 40, height: 1 }), 'bottom').toBeGreaterThan(1);
      expect(await colorsAlong({ x: x + 1, y: y + height - 2, width: width - 2, height: 1 }), 'right above the bottom, where bent ends would be').toBe(1);
      const own = await claude.withoutExtension('new', { privateChat: true });
      expect(height).toBe((await boxOf(own, CARD)).height);
    });

    test(`the note in a private chat is on a surface with room around it in ${theme}`, async ({ claude }) => {
      const { page } = claude;
      const NOTE = '[data-incognito-note]';
      await claude.save(look(theme, { motion: 0 }));
      for (const width of [1500, 700]) {
        await page.setViewportSize({ width, height: 900 });
        await claude.open('new', { privateChat: true });
        await expectScene(claude);
        expect(await claude.style(NOTE, 'padding')).toBe('12px 16px');
        expect(await claude.style(NOTE, 'border-radius')).toBe(await claude.style(BOX, 'border-radius'));
        const note = await boxOf(page, NOTE);
        const box = await boxOf(page, BOX);
        expect(note.y - box.y - box.height).toBeCloseTo(40, 0);
        expect(note.x + note.width / 2).toBeCloseTo(box.x + box.width / 2, 0);
        const { sheet, side } = themes[theme].colors;
        for (const { text, color, behind } of await textIn(page, NOTE)) {
          expect(contrast(rgb(color), rgb(behind)), text).toBeGreaterThanOrEqual(4.5);
          expect(behind, text).toBe(css(sheet ?? side));
        }
      }
    });
  }
});

test('other pages are solid, without a scene, and keep their own layout', async ({ claude }) => {
  const layoutOf = (page: Page) =>
    page.locator('main').evaluate((main) =>
      [main, ...main.querySelectorAll('*')]
        // What sits in a row is as wide as its text, so the font changes it.
        .filter((el) => /^(block|flow-root|flex|grid|list-item)$/.test(getComputedStyle(el).display) && getComputedStyle(el.parentElement!).display !== 'flex')
        .map((el) => {
          const { left, width } = el.getBoundingClientRect();
          return { what: `${el.tagName} ${el.getAttributeNames().join(' ')}`, width, left };
        }),
    );
  for (const [kind, gaps] of [['other', { left: 10, both: 15 }], ['code', { left: 5, both: 10 }]] as const) {
    const plainPage = await claude.withoutExtension(kind);
    const own = await layoutOf(plainPage);
    expect(own.length).toBeGreaterThan(8);
    // Minimal's gaps make the page narrower, and nothing else.
    await plainPage.setViewportSize({ width: 1280 - gaps.both, height: 720 });
    const narrower = (await layoutOf(plainPage)).map(({ what, width, left }) => ({ what, width, left: left + gaps.left }));
    for (const theme of LAYOUT_THEMES) {
      await claude.save(look(theme));
      await claude.open(kind);
      await expectTheme(claude, theme);
      await expect(claude.page.locator('#ct-scene')).toBeHidden();
      for (const part of ['html', 'body', '[data-stage]']) expect(await claude.style(part, 'background-color'), `${part} on ${kind}`).toBe(colorOf(theme, 'bg'));
      expect(await layoutOf(claude.page), `${kind} in ${theme}`).toEqual(theme === 'minimal' ? narrower : own);
    }
  }
});

test("muted text has the color of the main text with claude.ai's higher contrast on", async ({ claude }) => {
  const MUTED = ['blockquote p', `${CHIN} span`, '[data-cds=TurnStatus]', '.code-head span'];
  for (const theme of LAYOUT_THEMES) {
    await claude.save(plain(theme));
    await claude.open('chat', { messages: [you('<p>One</p>'), reply(`<blockquote><p>A quote</p></blockquote>${codeCard}`)] });
    await expectTheme(claude, theme);
    for (const part of MUTED) expect(await claude.style(part, 'color'), part).toBe(css(shades(defaultLook(theme)).muted));
    await claude.page.evaluate(() => document.documentElement.setAttribute('data-cds-contrast', 'more'));
    for (const part of MUTED) expect(await claude.style(part, 'color'), part).toBe(colorOf(theme, 'text'));
  }
});
