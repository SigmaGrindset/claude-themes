import type { Page } from '@playwright/test';
import { contrast, parseHex, type Hex } from '../../src/color';
import { hooks, LOST, type HookName } from '../../src/page/hooks';
import { themes } from '../../src/themes';
import { THEME_IDS, type ThemeId } from '../../src/themes/types';
import { test, expect, codeCard, expectBlend, pixels, RENAMED, rgb, rowHtml, textIn, type ClaudePage, type Kind, type Message, type PageOptions } from './claude';

test.describe.configure({ timeout: 90_000, mode: 'parallel' });
/** Reported after 4 seconds, and taken back within 5. */
const SLOW = { timeout: 20_000 };

const look = (theme: ThemeId, tweaks: object = {}) => ({ on: true, theme, tweaks: { [theme]: { motion: 0, ...tweaks } } });
const plain = (theme: ThemeId) => look(theme, { scene: 'none' });
const OFF = { on: false, theme: 'paper', tweaks: {} };
const css = (hex: Hex) => `rgb(${parseHex(hex).join(', ')})`;

const YOURS: Message = { from: 'you', html: '<p>A short question</p>' };
const REPLY: Message = {
  from: 'claude',
  html: `<h2>A heading</h2><p>An answer with <a href="/x" style="color:var(--cds-text-link-color)">a link</a> and <code>code</code>.</p><ul><li>A point</li></ul><blockquote><p>A quote</p></blockquote>${codeCard}`,
};
const CHAT = [YOURS, REPLY];

const html = (page: Page) => page.locator('html');
const scene = (page: Page) => page.locator('#ct-scene');
const panel = (page: Page) => page.getByRole('complementary', { name: 'Theme settings' });
const line = (page: Page) => panel(page).getByRole('status');
const expectLost = (page: Page, ...names: HookName[]) => expect(html(page)).toHaveAttribute(LOST, names.join(' '), SLOW);
const expectNothingLost = (page: Page) => expect(html(page)).not.toHaveAttribute(LOST, /.*/, SLOW);
const boxOf = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;

/** What tells who wrote each message: the label next to it, and the font, the color and the backgrounds of its text. */
const looksOf = (page: Page) =>
  page.locator('article').evaluateAll((articles) =>
    articles.map((article) => {
      const text = article.querySelector('p')!;
      const { font, color } = getComputedStyle(text);
      const behind = [];
      for (let el: Element = text; el !== article; el = el.parentElement!) behind.push(getComputedStyle(el).backgroundColor);
      return { label: getComputedStyle(article, '::before').content, font, color, behind: behind.filter((background) => background !== 'rgba(0, 0, 0, 0)') };
    }),
  );

const openPanel = async (claude: ClaudePage) => {
  await claude.clickToolbarIcon();
  await expect(panel(claude.page)).toBeVisible();
};
/** From here on, whatever is missing would be reported as soon as the panel opens. */
const wouldReport = (page: Page) => page.waitForFunction(() => performance.now() - (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming).domContentLoadedEventEnd > 4200);

const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
};

test.describe('a page that has everything', () => {
  const PAGES: [string, Kind, PageOptions][] = [
    ['a chat', 'chat', {}],
    ['an empty chat', 'chat', { messages: [] }],
    ['a message with nothing but a file', 'chat', { messages: [{ from: 'you', html: '', attachment: 'notes.txt' }] }],
    ["a chat that can't be continued", 'chat', { script: "document.querySelector('[data-chat-input-container]').remove()" }],
    ['New chat', 'new', {}],
    ['a private chat', 'new', { privateChat: true }],
    ['another page', 'other', {}],
    ['the Code page', 'code', {}],
    ['the login page', 'login', {}],
  ];
  for (const [what, kind, options] of PAGES) {
    test(`nothing is reported on ${what}`, async ({ claude }) => {
      const { page } = claude;
      await claude.open(kind, options);
      await wouldReport(page);
      await openPanel(claude);
      await expect(line(page)).toHaveText('');
      await expect(panel(page).getByRole('button', { name: 'Save page report' })).toBeHidden();
      await expect(html(page)).not.toHaveAttribute(LOST);
    });
  }
});

test.describe('a part that claude.ai has renamed', () => {
  /** The scene goes where text would be on it without this part. */
  const SOLID = { chat: ['chatPage', 'scroller'], new: ['newPage', 'greeting', 'composer'] };
  const BOX = ['composer', 'composerCard', 'composerHolder', 'composerChin'] as const;
  const cases = [
    ...(Object.keys(RENAMED) as (keyof typeof RENAMED)[]).map((name) => [name === 'newPage' || name === 'greeting' ? 'new' : 'chat', name] as const),
    ...BOX.map((name) => ['new', name] as const),
  ];

  for (const [kind, name] of cases) {
    test(`${name} on ${kind === 'chat' ? 'a chat' : 'New chat'}: the panel says so, and the rest of every theme stays, and stays readable`, async ({ claude }) => {
      const { page } = claude;
      await page.setViewportSize({ width: 1500, height: 900 });
      await claude.save(look('minimal'));
      await claude.open(kind, { messages: CHAT, without: RENAMED[name] });
      await expectLost(page, name);
      await openPanel(claude);
      await expect(line(page)).toHaveText(`Not themed on this page: ${hooks[name].label}.`);
      await claude.clickToolbarIcon();
      await expect(panel(page)).toBeHidden();

      for (const theme of THEME_IDS) {
        const { colors } = themes[theme];
        await claude.save(look(theme));
        await expect(html(page)).toHaveAttribute('data-ct', theme);
        expect(await claude.style('html', 'background-color')).toBe(css(colors.bg));
        await (SOLID[kind].includes(name) ? expect(scene(page)).toBeHidden() : expect(scene(page)).toBeVisible(SLOW));
        await expectLost(page, name);
        if (kind === 'chat') {
          const [yours, reply] = await looksOf(page);
          expect(yours, `your message in ${theme}`).not.toEqual(reply);
        }
        const parts = await textIn(page, 'body');
        expect(parts.length).toBeGreaterThan(10);
        for (const { text, color, behindAll } of parts) {
          const least = text.startsWith('Good evening') ? 3 : 4.5;
          // What draws the page may blend up to 2 color levels off, which is less than 1%.
          for (const behind of behindAll) expect(contrast(rgb(color), rgb(behind)), `${text} in ${color} on ${behind} in ${theme}`).toBeGreaterThanOrEqual(0.99 * least);
        }
      }
    });
  }

  test('several parts are named in one line, each once', async ({ claude }) => {
    const { page } = claude;
    await claude.open('chat', { without: [...RENAMED.composer, ...RENAMED.composerCard, ...RENAMED.messageList, ...RENAMED.messageArticle] });
    await expectLost(page, 'messageList', 'messageArticle', 'composer', 'composerCard');
    await openPanel(claude);
    await expect(line(page)).toHaveText('Not themed on this page: chat width, message box.');
  });

  /** Between the sidebar and the messages, from the title bar down. */
  const BESIDE = { x: 320, y: 100, width: 100, height: 780 };
  /** Nothing but the page color. claude.ai draws it over itself at the message box, which can round to the next color. */
  const expectSolid = async (page: Page, theme: ThemeId, area: typeof BESIDE) => expectBlend((await pixels(page, area)).flat(), parseHex(themes[theme].colors.bg));
  for (const theme of ['minimal', 'paper'] as const) {
    test(`without the scrolling area a chat in ${theme} is one solid color behind the messages and the message box`, async ({ claude }) => {
      const { page } = claude;
      await page.setViewportSize({ width: 1700, height: 900 });
      await claude.save(look(theme));
      await claude.open('chat', { messages: CHAT, without: RENAMED.scroller });
      await expectLost(page, 'scroller');
      await expect(scene(page)).toBeHidden();
      const { x, y, height } = await boxOf(page, '[data-cds=ChatComposer]');
      if (theme === 'minimal') return expectSolid(page, theme, { ...BESIDE, height: y - BESIDE.y }); // Its message box is as wide as the page.
      await expectSolid(page, theme, BESIDE);
      // Right beside the message box, where the sheet would be.
      await expectSolid(page, theme, { x: x - 50, y, width: 20, height });
    });

    test(`without the chat page a chat in ${theme} is one solid color`, async ({ claude }) => {
      const { page } = claude;
      await page.setViewportSize({ width: 1700, height: 900 });
      await claude.save(look(theme));
      await claude.open('chat', { messages: CHAT, without: RENAMED.chatPage });
      await expect(html(page)).toHaveAttribute('data-ct', theme);
      await expectSolid(page, theme, BESIDE);
      await expect(scene(page)).toBeHidden();
    });
  }
});

test.describe('what falls back by itself, before anything is reported', () => {
  const ROW = '[data-testid=transcript-row]';

  test("claude.ai's own limit on the width of the messages stays when the message list is not found", async ({ claude }) => {
    const { page } = claude;
    await page.setViewportSize({ width: 1700, height: 900 });
    await claude.save(plain('paper'));
    await claude.open('chat', { messages: CHAT, without: RENAMED.messageList });
    await expect(html(page)).toHaveAttribute('data-ct', 'paper');
    const box = await boxOf(page, '[data-cds=ChatComposer]');
    for (const part of [ROW, 'article']) for (const row of await page.locator(part).all()) expect(await row.boundingBox(), part).toMatchObject({ x: box.x, width: box.width });
  });

  /** The parts it takes to tell your message from a reply without its bubble. */
  const NO_BUBBLE = { minimal: ['userMessage', 'userBubble', 'messageArticle'], dunes: ['userMessage', 'userBubble', 'userText'] } as const;
  for (const theme of ['minimal', 'dunes'] as const) {
    for (const name of NO_BUBBLE[theme]) {
      test(`without ${name}, your message in ${theme} is in a normal bubble at the right`, async ({ claude }) => {
        const { page } = claude;
        await claude.save(plain(theme));
        await claude.open('chat', { messages: [{ from: 'you', html: '<p>A short question</p>', attachment: 'notes.txt' }, REPLY], without: RENAMED[name] });
        await expect(html(page)).toHaveAttribute('data-ct', theme);
        const bubble = name === 'userBubble' ? '.renamed-0' : '.cds-message-bubble';
        expect(await claude.style(bubble, 'background-color')).toBe(css(themes[theme].colors.field));
        expect(await claude.style(bubble, 'padding')).toBe('12px 16px');
        expect(await claude.style('.cds-user-message-body p', 'font-size')).toBe(`${themes[theme].textSize}px`);
        expect(await claude.style('.cds-user-message-body p', 'color')).toBe(css(themes[theme].colors.text));
        const article = await boxOf(page, 'article');
        const right = article.x + article.width - parseFloat(await claude.style('article', 'padding-right'));
        for (const part of [bubble, '.attachment', '[data-testid=user-message-actions]']) {
          const { x, width } = await boxOf(page, part);
          expect(x + width, part).toBeCloseTo(right, 1);
          expect(width, part).toBeLessThan(article.width / 2);
        }
      });
    }

    test(`a message with nothing but a file is still at the left in ${theme}`, async ({ claude }) => {
      const { page } = claude;
      await claude.save(plain(theme));
      await claude.open('chat', { messages: [{ from: 'you', html: '', attachment: 'notes.txt' }, REPLY] });
      await expect(html(page)).toHaveAttribute('data-ct', theme);
      const article = await boxOf(page, 'article');
      for (const part of ['.attachment', '[data-testid=user-message-actions]']) expect((await boxOf(page, part)).x, part).toBe(article.x + (theme === 'minimal' ? 72 : 0) + 4);
    });
  }
});

test.describe('when the page is checked', () => {
  interface Seen { at: number; value: string | null }
  /** Writes down every change of what is reported, with the time since the page was loaded. */
  const RECORD = `window.seen = [];
    addEventListener('DOMContentLoaded', () => (window.loaded = performance.now()));
    new MutationObserver(() => window.seen.push({ at: performance.now() - window.loaded, value: document.documentElement.getAttribute('${LOST}') }))
      .observe(document.documentElement, { attributes: true, attributeFilter: ['${LOST}'] });`;
  /** A greeting that the page has at first under another name. */
  const LATE_GREETING = `const greeting = document.querySelector('[data-testid=greeting]');
    greeting.removeAttribute('data-testid');
    window.bring = () => greeting.setAttribute('data-testid', 'greeting');`;
  const seen = (page: Page) => page.evaluate(() => (window as unknown as { seen: Seen[] }).seen);
  const now = (page: Page) => page.evaluate(() => performance.now() - (window as unknown as { loaded: number }).loaded);
  const bring = (page: Page) => page.evaluate(() => (window as unknown as { bring(): void }).bring());
  /** From here on, counts the checks. Each one looks for the sidebar once, and nothing else does. */
  const countLooks = (claude: ClaudePage) =>
    claude.inExtension(() => {
      const world = globalThis as unknown as { looks: number };
      world.looks = 0;
      const { querySelector } = Document.prototype;
      Document.prototype.querySelector = function (this: Document, selector: string) {
        if (selector.includes('data-app-frame-sidebar')) world.looks++;
        return querySelector.call(this, selector);
      } as typeof querySelector;
    });
  const looks = (claude: ClaudePage) => claude.inExtension(() => (globalThis as unknown as { looks: number }).looks);
  // A little under 4 seconds, because the page and the extension don't read the clock at the same moment.
  const EARLY = 3900;

  test('a missing part is reported no sooner than 4 seconds after the load, and taken back when it is there', async ({ claude }) => {
    const { page } = claude;
    await claude.open('new', { script: RECORD + LATE_GREETING });
    await expectLost(page, 'greeting');
    const [first] = await seen(page);
    expect(first!.at).toBeGreaterThan(EARLY);
    await openPanel(claude);
    await expect(line(page)).toHaveText('Not themed on this page: greeting.');
    await bring(page);
    await expectNothingLost(page);
    await expect(line(page)).toHaveText('');
    await expect(scene(page)).toBeVisible(SLOW);
    expect((await seen(page)).map(({ value }) => value)).toEqual(['greeting', null]);
  });

  test('a part that comes within 4 seconds is never reported, also not to someone who opens the panel before', async ({ claude }) => {
    const { page } = claude;
    await claude.open('new', { script: `${RECORD}${LATE_GREETING}addEventListener('DOMContentLoaded', () => setTimeout(window.bring, 3000));` });
    await openPanel(claude);
    await expect(line(page)).toHaveText('');
    await wouldReport(page);
    await claude.clickToolbarIcon();
    await openPanel(claude);
    await expect(line(page)).toHaveText('');
    expect(await seen(page)).toEqual([]);
  });

  test('what goes missing later is found when the panel opens', async ({ claude }) => {
    const { page } = claude;
    await claude.open('new', { script: RECORD });
    await wouldReport(page);
    await page.locator('[data-testid=greeting]').evaluate((el) => el.removeAttribute('data-testid'));
    expect(await seen(page)).toEqual([]);
    await openPanel(claude);
    await expect(line(page)).toHaveText('Not themed on this page: greeting.');
  });

  test('after a page change it is checked again, and what was reported stays until then', async ({ claude }) => {
    const { page } = claude;
    await claude.open('chat', { script: RECORD, without: RENAMED.scroller });
    await expectLost(page, 'scroller');
    // From chat to chat nothing goes off and on.
    await countLooks(claude);
    await claude.goTo('chat', '/chat/7b1d');
    await page.waitForTimeout(6000);
    expect(await looks(claude)).toBeGreaterThanOrEqual(2);
    expect((await seen(page)).map(({ value }) => value)).toEqual(['scroller']);

    const left = await now(page);
    await claude.goTo('new');
    // A lost part of the chat takes nothing away from New chat.
    await expect(scene(page)).toBeVisible(SLOW);
    await expectNothingLost(page);
    expect((await seen(page)).at(-1)!.at - left).toBeGreaterThan(1400);

    const returned = await now(page);
    await claude.goTo('chat');
    await expectLost(page, 'scroller');
    expect((await seen(page)).at(-1)!.at - returned).toBeGreaterThan(EARLY);
    await claude.goTo('other');
    await expectNothingLost(page);
  });

  /** To another page that is still loading: at first there is nothing next to the sidebar. */
  const goToLoading = (page: Page, path: string) =>
    page.evaluate((url) => {
      history.pushState({}, '', url);
      const column = document.querySelector('[data-column]')!;
      const old = [...column.childNodes];
      column.replaceChildren();
      Object.assign(window, { bring: () => column.replaceChildren(...old) });
    }, path);

  test('a lost part of a chat stays lost while the next chat loads', async ({ claude }) => {
    const { page } = claude;
    await claude.open('chat', { script: RECORD, without: RENAMED.scroller });
    await expectLost(page, 'scroller');
    await countLooks(claude);
    await goToLoading(page, '/chat/7b1d');
    // After the first check, and well before the one that reports.
    await page.evaluate(() => void setTimeout((window as unknown as { bring(): void }).bring, 2500));
    await page.waitForTimeout(6000);
    expect(await looks(claude)).toBeGreaterThanOrEqual(2);
    expect((await seen(page)).map(({ value }) => value)).toEqual(['scroller']);
  });

  test('a lost part of a chat is taken back while New chat loads', async ({ claude }) => {
    const { page } = claude;
    await claude.open('chat', { script: RECORD, without: RENAMED.scroller });
    await expectLost(page, 'scroller');
    await goToLoading(page, '/new');
    await expectLost(page, 'newPage');
    expect((await seen(page)).map(({ value }) => value)).toEqual(['scroller', null, 'newPage']);
  });

  const setHidden = (claude: ClaudePage, hidden: boolean) =>
    hidden
      ? claude.inExtension(() => {
          Object.defineProperty(document, 'hidden', { configurable: true, value: true });
          document.dispatchEvent(new Event('visibilitychange'));
        })
      : claude.inExtension(() => {
          delete (document as { hidden?: boolean }).hidden;
          document.dispatchEvent(new Event('visibilitychange'));
        });
  test('nothing is checked or reported in a hidden tab, and it starts over when the tab is shown', async ({ claude }) => {
    const { page } = claude;
    // The themes turn on in a tab that is already hidden.
    await claude.save(OFF);
    await claude.open('new', { script: RECORD, without: RENAMED.greeting });
    await setHidden(claude, true);
    await countLooks(claude);
    await claude.save(look('minimal'));
    await expect(html(page)).toHaveAttribute('data-ct', 'minimal');
    await claude.goTo('new', '/new?again');
    await page.waitForTimeout(6000);
    expect(await looks(claude)).toBe(0);
    expect(await seen(page)).toEqual([]);
    const shown = await now(page);
    await setHidden(claude, false);
    await expectLost(page, 'greeting');
    expect((await seen(page))[0]!.at - shown).toBeGreaterThan(EARLY);

    // What is reported stays while the tab is hidden, and isn't looked for either.
    await setHidden(claude, true);
    const before = await looks(claude);
    await page.waitForTimeout(6000);
    expect(await looks(claude)).toBe(before);
    await expect(html(page)).toHaveAttribute(LOST, 'greeting');
  });

  test('a page with everything on it is checked only once', async ({ claude }) => {
    await claude.open('chat');
    await wouldReport(claude.page);
    await countLooks(claude);
    await claude.goTo('new');
    await expect.poll(() => looks(claude), SLOW).toBe(1);
    await claude.page.waitForTimeout(6000);
    expect(await looks(claude)).toBe(1);
  });

  test('Off takes the report away and stops the checks, and turning themes on starts them like a load', async ({ claude }) => {
    const { page } = claude;
    await claude.open('new', { script: RECORD, without: RENAMED.greeting });
    await expectLost(page, 'greeting');
    await openPanel(claude);
    await expect(line(page)).not.toHaveText('');
    await claude.save(OFF);
    await expect(html(page)).not.toHaveAttribute('data-ct');
    await expect(html(page)).not.toHaveAttribute(LOST);
    await expect(line(page)).toHaveText('');
    await countLooks(claude);
    await claude.goTo('new', '/new?again');
    await claude.clickToolbarIcon();
    await openPanel(claude);
    await page.waitForTimeout(6000);
    expect(await looks(claude)).toBe(0);
    await expect(html(page)).not.toHaveAttribute(LOST);

    const on = await now(page);
    await claude.save(look('paper'));
    await expectLost(page, 'greeting');
    expect((await seen(page)).at(-1)!.at - on).toBeGreaterThan(EARLY);
    await expect(line(page)).toHaveText('Not themed on this page: greeting.');
  });

  test('a change of the settings does not start the wait over', async ({ claude }) => {
    const { page } = claude;
    await claude.open('new', { script: RECORD, without: RENAMED.greeting });
    for (const theme of ['paper', 'dunes', 'aurora', 'minimal', 'paper', 'dunes', 'aurora', 'minimal'] as const) {
      await claude.save(look(theme));
      await page.waitForTimeout(1000);
    }
    expect((await seen(page)).map(({ value }) => value)).toEqual(['greeting']);
  });

  test('our styles come back when the page has replaced the list they are in', async ({ claude }) => {
    const { page } = claude;
    await claude.save(look('paper'));
    await claude.open('chat');
    await expect(html(page)).toHaveAttribute('data-ct', 'paper');
    const replace = () =>
      page.evaluate(() => {
        const own = new CSSStyleSheet();
        own.replaceSync('.own{color:red}');
        document.adoptedStyleSheets = [own];
        return getComputedStyle(document.documentElement).backgroundColor;
      });
    const themed = css(themes.paper.colors.bg);
    await wouldReport(page);
    expect(await replace()).not.toBe(themed);
    await claude.goTo('new');
    await expect(html(page)).toHaveCSS('background-color', themed, SLOW);
    expect(await page.evaluate(() => document.adoptedStyleSheets.length)).toBe(2);
    // And at once when the panel opens.
    expect(await replace()).not.toBe(themed);
    await openPanel(claude);
    await expect(html(page)).toHaveCSS('background-color', themed);
  });

  test('the check reads no text', async ({ claude }) => {
    const { page } = claude;
    const errors = errorsOf(page);
    await claude.save(plain('paper'));
    await claude.open('chat', { messages: CHAT, without: RENAMED.scroller });
    await claude.inExtension(() => {
      const trap = (owner: object, names: string[]) => {
        for (const name of names) {
          const get = () => {
            throw new Error(`the check read ${name}`);
          };
          Object.defineProperty(owner, name, { ...Object.getOwnPropertyDescriptor(owner, name), get });
        }
      };
      trap(Node.prototype, ['textContent', 'nodeValue']);
      trap(HTMLElement.prototype, ['innerText', 'outerText', 'title']);
      trap(Element.prototype, ['innerHTML', 'outerHTML']);
      trap(CharacterData.prototype, ['data']);
      trap(HTMLTextAreaElement.prototype, ['value']);
      trap(Document.prototype, ['title']);
    });
    await expectLost(page, 'scroller');
    await openPanel(claude);
    await expect(line(page)).toHaveText('Not themed on this page: chat scrolling area.');
    expect(errors).toEqual([]);
  });
});

test.describe('when something of ours throws', () => {
  /** Everything we could have changed on the page. */
  const stateOf = (page: Page) =>
    page.evaluate(() => ({
      root: Object.fromEntries([...document.documentElement.attributes].map(({ name, value }) => [name, value])),
      inRoot: [...document.documentElement.children].map((el) => el.tagName),
      rules: document.adoptedStyleSheets.flatMap((sheet) => [...sheet.cssRules]).length,
      marks: [...document.querySelectorAll('body, body *')].flatMap((el) => el.getAttributeNames()).filter((name) => name.startsWith('data-ct')),
      background: getComputedStyle(document.body).backgroundColor,
    }));
  const LONG_CHAT: Message[] = [{ from: 'you', html: `<p>${'word '.repeat(80)}</p>` }, REPLY];

  /** What breaks before `fail` runs, which is an error in a click on Close. It has to run right after, or the next check would be the first to fail. */
  const STEPS: Record<string, () => void> = {
    'nothing else': () => (globalThis as unknown as { fail(): void }).fail(),
    'every observer, listener and timer we stop': () => {
      const broken = () => {
        throw new Error('made up, while stopping');
      };
      MutationObserver.prototype.disconnect = broken;
      MutationObserver.prototype.takeRecords = broken;
      ResizeObserver.prototype.disconnect = broken;
      AbortController.prototype.abort = broken;
      Object.assign(window, { cancelAnimationFrame: broken, clearTimeout: broken, clearInterval: broken });
      WebGL2RenderingContext.prototype.getExtension = broken;
      (globalThis as unknown as { fail(): void }).fail();
    },
    'the list of styles': () => {
      const list = Object.getOwnPropertyDescriptor(Document.prototype, 'adoptedStyleSheets')!;
      Object.defineProperty(Document.prototype, 'adoptedStyleSheets', {
        ...list,
        set: () => {
          Object.defineProperty(Document.prototype, 'adoptedStyleSheets', list);
          throw new Error('made up, while stopping');
        },
      });
      (globalThis as unknown as { fail(): void }).fail();
    },
  };
  for (const [what, breakIt] of Object.entries(STEPS)) {
    test(`the page is as with Off and there is one message, also when ${what} throws on the way`, async ({ claude }) => {
      const { page } = claude;
      const errors = errorsOf(page);
      await claude.save(OFF);
      await claude.open('chat', { messages: LONG_CHAT, without: RENAMED.scroller });
      const off = await stateOf(page);
      // Dunes marks long messages, and it takes the scene and the panel to have everything of ours on the page.
      await claude.save(look('dunes'));
      await expectLost(page, 'scroller');
      await openPanel(claude);
      expect((await stateOf(page)).marks).toEqual(['data-ct-long']);
      expect(errors).toEqual([]);

      await claude.inExtension(() => {
        (globalThis as unknown as { fail(): void }).fail = () => {
          Element.prototype.toggleAttribute = () => {
            throw new Error('made up');
          };
          document.querySelector('#ct-panel')!.shadowRoot!.querySelector<HTMLElement>('.foot :last-child')!.click();
        };
      });
      await claude.inExtension(breakIt);
      await expect(html(page)).not.toHaveAttribute('data-ct');
      expect(await stateOf(page)).toEqual(off);
      await page.waitForTimeout(6000);
      expect(await stateOf(page)).toEqual(off);
      expect(errors).toHaveLength(1);
      expect(errors[0]).toMatch(/^Claude themes turned itself off/);
      expect(errors[0]).not.toContain('while stopping');

      const [download] = await Promise.all([page.waitForEvent('download'), claude.clickToolbarIcon()]);
      expect(download.suggestedFilename()).toBe('claude-themes-report.txt');
    });
  }

  test('an error in the check itself turns the themes off too', async ({ claude }) => {
    const { page } = claude;
    const errors = errorsOf(page);
    await claude.save(look('paper'));
    await claude.open('chat');
    await expect(html(page)).toHaveAttribute('data-ct', 'paper');
    await claude.inExtension(() => {
      const { querySelector } = Document.prototype;
      Document.prototype.querySelector = function (this: Document, selector: string) {
        if (selector.includes('data-app-frame-sidebar')) throw new Error('made up');
        return querySelector.call(this, selector);
      } as typeof querySelector;
    });
    await claude.goTo('chat', '/chat/7b1d');
    await expect(html(page)).not.toHaveAttribute('data-ct', /.*/, SLOW);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/^Claude themes turned itself off/);
    await page.locator('[data-rocksteady-sizer]').evaluate((el, row) => el.insertAdjacentHTML('beforeend', row), rowHtml(YOURS, 9));
    await expect(html(page)).not.toHaveAttribute(LOST);
  });
});
