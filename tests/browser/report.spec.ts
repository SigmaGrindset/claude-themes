import { readFile } from 'node:fs/promises';
import { hooks } from '../../src/page/hooks';
import { test, expect, longChat, type ClaudePage, type Message, type PageOptions } from './claude';

const PAPER = { on: true, theme: 'paper', tweaks: {} };
const OFF = { on: false, theme: 'paper', tweaks: {} };
test.describe.configure({ timeout: 90_000 });

/** Returns the saved file. */
async function report(claude: ClaudePage) {
  const [download] = await Promise.all([claude.page.waitForEvent('download'), claude.saveReport()]);
  expect(download.suggestedFilename()).toBe('claude-themes-report.txt');
  return readFile(await download.path(), 'utf8');
}

/** The lines below a heading, up to the next empty line. */
const section = (text: string, heading: string) => {
  const lines = text.split('\n');
  const start = lines.indexOf(heading);
  expect(start, `${heading} in the report`).toBeGreaterThan(-1);
  return lines.slice(start + 1, lines.indexOf('', start));
};

const THEMELESS = '     without the theme: ';
const valuesIn = (line: string) => Object.fromEntries(line.trim().split('; ').map((pair) => [pair.slice(0, pair.indexOf(': ')), pair.slice(pair.indexOf(': ') + 2)]));
/** The described elements: how each is named, its values, and the ones it has without the theme where those differ. */
const described = (text: string) => {
  const lines = text.split('\n');
  return lines.flatMap((line, i) => {
    if (!/^ {2}\d+\. (?!.*, above$)/.test(line)) return [];
    const third = lines[i + 2]!;
    return [{ name: line.replace(/^ {2}\d+\. /, ''), now: valuesIn(lines[i + 1]!), without: third.startsWith(THEMELESS) ? valuesIn(third.slice(THEMELESS.length)) : null }];
  });
};
const describedAs = (text: string, part: string) => described(text).find(({ name }) => name.includes(part))!;

// Every word is made up, so finding one in the report means that page content got into it.
const TITLE = 'Quibbledorf marzipanov';
const MESSAGES: Message[] = [
  { from: 'you', html: '<div><textarea class="bg-surface-1 editorish">zanzibarov draft</textarea></div><p>zanzibarov</p>' },
  {
    from: 'claude',
    html: `<p>wobblethorpe</p><x-flumadiddle>flumadiddle</x-flumadiddle>
<div data-not-prose="true" class="kerfuffleton"><div role="group" class="flex language_kerfuffleton"><pre class="code-block__code hljs kerfuffleton language-kerfuffleton.txt"><code class="lang-kerfuffleton"><span class="token keyword" style="color:rgb(198, 120, 221)">gobsmackery</span> <span class="token string hljs-string language_gobsmackery gobsmackery" style="color:rgb(152, 195, 121);--word:'gobsmackery'">gobsmackery</span> <span class="token keyword" style="color:rgb(198, 120, 221)">gobsmackery</span> <span class="lang-gobsmackery" style="color:var(--word, 'gobsmackery')">x</span><span style="color:var(--word, gobsmackery too)">x</span><span style="color:var(--shiki-token-comment)">x</span></code></pre></div></div>`,
  },
];
/** Names and content in every place an element can carry them. */
const SCRIPT = `
  document.title = 'snickerdoodlez';
  for (const selector of ['html', 'main', '[data-claude-chat-column]', '[data-testid=transcript-row]', '[data-testid=user-message]', 'pre', 'textarea']) {
    const el = document.querySelector(selector);
    if (!el) continue;
    for (const name of ['data-title', 'id', 'title', 'aria-label', 'name', 'data-message-id']) el.setAttribute(name, 'snickerdoodlez');
    el.classList.add('bg-[url(snickerdoodlez.png)]', 'snickerdoodlez@example.com', '3f2a9c1e-snickerdoodlez');
    el.style.setProperty('--title', '"snickerdoodlez"');
    el.style.setProperty('container-name', 'chat-3f2a9c1e');
  }
  document.querySelector('[data-testid=transcript-row]')?.setAttribute('role', 'snickerdoodlez.pdf');
  document.querySelector('[data-perf-row=human]')?.setAttribute('data-testid', 'my snickerdoodlez');
  const cover = document.createElement('x-snickerdoodlez');
  cover.setAttribute('style', 'position:absolute;inset:0;pointer-events:none;background:rgb(1, 2, 3) url("blob:snickerdoodlez");mask-image:url("snickerdoodlez.png")');
  document.querySelector('main')?.append(cover);`;
const WORDS = ['quibbledorf', 'marzipanov', 'zanzibarov', 'draft', 'wobblethorpe', 'flumadiddle', 'kerfuffleton', 'gobsmackery', 'snickerdoodlez', 'example.com', '3f2a9c1e', 'http', 'blob'];
const PRIVATE: PageOptions = { title: TITLE, messages: MESSAGES, script: SCRIPT };

test('the report lists every hook with its number of matches', async ({ claude }) => {
  await claude.save(PAPER);
  await claude.open('chat', { sidePane: true, activity: true, notice: true });
  const text = await report(claude);
  for (const [name, { selector }] of Object.entries(hooks)) {
    const count = await claude.page.locator(selector).count();
    expect(text).toContain(`\n${name}: ${count} ${count === 1 ? 'match' : 'matches'}\n`);
  }
  expect(text).toContain('\nnotices: 1 match\n');
  expect(text).toContain('\ngreeting: 0 matches\n');
  expect(text).toContain('Window: 1280 x 720, pixel ratio 1');
  expect(text).toContain('Themes: on');
});

test('the report describes a match and what it is inside of', async ({ claude }) => {
  await claude.save(PAPER);
  await claude.open('chat');
  const text = await report(claude);
  const lines = section(text, 'chatPage: 1 match');
  expect(lines[0]).toMatch(/^ {2}\d+\. main \[data-holds-transcript data-page data-testid=chat-column\]$/);
  const { now } = describedAs(text, 'data-testid=chat-column');
  expect(now).toMatchObject({ 'background-color': 'rgba(0, 0, 0, 0)', 'background-image': 'none', display: 'flex', position: 'static', overflow: 'visible', width: '992px', height: '720px', 'max-width': 'none', padding: '0px', 'container-type': 'normal', 'container-name': 'none' });
  for (const name of ['margin', 'gap', 'z-index', 'isolation', 'contain', 'backdrop-filter', 'mask-image', 'box-shadow']) expect(now).toHaveProperty(name);
  // The sidebar comes first in the report, so what they share is described there.
  expect(text).toMatch(/\n {2}\d+\. html\.cds-root \[data-ct data-mode=light data-theme=claude\]\n/);
  expect(section(text, 'sidebar: 1 match').filter((line) => /^ {2}\d+\. /.test(line)).map((line) => /\d+\. ([a-z]+)/.exec(line)![1])).toEqual(['div', 'aside', 'div', 'div', 'div', 'body', 'html']);
  expect(lines.at(-1)).toMatch(/^ {2}\d+\. [a-z]+, above$/);
});

test('the report describes each part of the title bar and of the sidebar', async ({ claude }) => {
  await claude.save(PAPER);
  await claude.open('chat', { title: TITLE });
  const text = await report(claude);
  const named = (heading: string) => section(text, heading).filter((line) => /^ {2}\d+\. (?!.*, above$)/.test(line)).map((line) => line.replace(/^ {2}\d+\. /, ''));
  expect(named('Directly inside the title bar: 2')).toEqual(['span', 'button']);
  // The list of chats is a hook of its own, so it comes earlier.
  expect(section(text, 'Directly inside the sidebar: 3').filter((line) => /^ {2}\d+\. (header|nav|footer)/.test(line))).toHaveLength(3);
  expect(section(text, 'Directly inside the title bar: 2')[1]).toContain('padding: ');
  for (const word of ['quibbledorf', 'marzipanov']) expect(text.toLowerCase()).not.toContain(word);
});

test("the report also gives the page's own values, where the theme changes them", async ({ claude }) => {
  await claude.save(PAPER);
  await claude.open('chat', { mode: 'dark', notice: true });
  const text = await report(claude);
  expect(describedAs(text, 'data-testid=transcript-list')).toMatchObject({ now: { width: '720px', padding: '12px 0px 0px' }, without: { padding: '12px 12px 0px' } });
  expect(describedAs(text, 'data-testid=transcript-row')).toMatchObject({ now: { width: '720px', 'max-width': 'none' }, without: { width: '768px', 'max-width': '768px' } });
  for (const { name, now, without } of described(text)) {
    for (const [property, value] of Object.entries(without ?? {})) expect(now[property], `${property} of ${name}`).not.toBe(value);
  }
  // The theme switches the page to light, so that is what its own values are read in.
  const untouched = await claude.withoutExtension('chat', { mode: 'light', notice: true });
  for (const part of ['[data-testid=chat-column]', '[data-claude-chat-column]', '[data-testid=chat-header]', '[data-testid=transcript-list]', '[data-chat-input-container]', '[data-shows]', '[data-notice]', '.cds-message-bubble', '[data-reply-words]']) {
    const { now, without } = describedAs(text, part.replace(/[[\]]/g, ''));
    const own = await untouched.locator(part).first().evaluate((el, names) => Object.fromEntries(names.map((property) => [property, getComputedStyle(el).getPropertyValue(property)])), Object.keys(now));
    expect({ ...now, ...without }, part).toEqual(own);
  }
});

test('making the report changes nothing on the page', async ({ claude }) => {
  const { page } = claude;
  await page.setViewportSize({ width: 1400, height: 800 });
  await claude.save({ ...PAPER, tweaks: { paper: { width: 560 } } });
  const long = '<p>' + 'Some more words to fill a few lines. '.repeat(20) + '</p>';
  await claude.open('chat', { messages: longChat.map((message) => ({ ...message, html: message.html + long })) });
  await expect(page.locator('#ct-scene')).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => page.evaluate(() => [...document.fonts].filter((font) => font.family.includes('CT ')).length), { timeout: 15_000 }).toBe(8);
  await page.addStyleTag({ content: '[data-log]{scroll-behavior:smooth}*{transition:all 4s}[data-testid=transcript-list]{transition:all 4s !important}' });
  await page.evaluate(() => {
    const world = window as unknown as { started: string[] };
    world.started = [];
    document.addEventListener('transitionrun', (event) => world.started.push(event.propertyName), true);
    const own = new CSSStyleSheet();
    own.replaceSync('.own{color:red}');
    document.adoptedStyleSheets = [own, ...document.adoptedStyleSheets];
  });
  const state = () =>
    page.evaluate(async () => {
      for (let i = 0; i < 3; i++) await new Promise((resolve) => requestAnimationFrame(resolve));
      const scroller = document.querySelector('[data-claude-chat-column]')!;
      const sheets = document.adoptedStyleSheets.map((sheet) => sheet.cssRules[0]!.cssText.slice(0, 20));
      return { top: scroller.scrollTop, sheets, transition: getComputedStyle(scroller).transitionDuration, running: document.getAnimations().length, started: (window as unknown as { started: string[] }).started };
    });
  // At the top there is no scroll position to put back, which would apply the theme along the way.
  for (const share of [0, 0.4, 1]) {
    await page.locator('[data-claude-chat-column]').evaluate((el, at) => el.scrollTo({ top: at * (el.scrollHeight - el.clientHeight), behavior: 'instant' }), share);
    const before = await state();
    expect(before).toMatchObject({ transition: '4s', running: 0, started: [] });
    const picture = await page.screenshot();
    await page.evaluate(() => {
      const world = window as unknown as { tops: Set<number> };
      const tops = (world.tops = new Set());
      const scroller = document.querySelector('[data-claude-chat-column]')!;
      const watch = () => {
        tops.add(scroller.scrollTop);
        if (world.tops === tops) requestAnimationFrame(watch);
      };
      watch();
    });
    const text = await report(claude);
    expect(await page.evaluate(() => [...(window as unknown as { tops: Set<number> }).tops]), 'scroll position in every frame').toEqual([before.top]);
    expect(await state()).toEqual(before);
    expect(picture.equals(await page.screenshot())).toBe(true);
    // With transitions on, these would still have the theme's values.
    expect(describedAs(text, 'data-testid=transcript-list').without).toMatchObject({ width: expect.any(String), padding: '12px 12px 0px' });
    expect(describedAs(text, 'data-testid=chat-header').without).toHaveProperty('background-color');
  }
});

test('the theme stays when making the report fails', async ({ claude }) => {
  const { page } = claude;
  await claude.save(PAPER);
  await claude.open('chat', { messages: longChat });
  await page.locator('[data-claude-chat-column]').evaluate((el) => el.scrollTo(0, 300));
  await claude.inExtension(() => {
    const real = window.getComputedStyle;
    const themed = document.adoptedStyleSheets[0]!;
    window.getComputedStyle = (...args) => {
      if (!document.adoptedStyleSheets.includes(themed)) throw new Error('made up');
      return real(...args);
    };
  });
  const failed = page.waitForEvent('console', (message) => message.text().startsWith('Claude themes could not save the page report'));
  await claude.saveReport();
  await failed;
  await expect(page.locator('html')).toHaveAttribute('data-ct', 'paper');
  expect(await page.evaluate(() => document.adoptedStyleSheets.length)).toBe(1);
  expect(await claude.style('[data-testid=transcript-list]', 'max-width')).toBe('none');
  expect(await page.locator('[data-claude-chat-column]').evaluate((el) => el.scrollTop)).toBe(300);
});

test('the report shows no page content, whatever carries it', async ({ claude }) => {
  await claude.save(PAPER);
  await claude.open('chat', PRIVATE);
  await expect(claude.page.locator('x-snickerdoodlez')).toHaveCount(1);
  const text = await report(claude);
  for (const word of WORDS) expect(text.toLowerCase(), word).not.toContain(word);
  expect(text).toContain('data-title');
  expect(text).not.toContain('data-title=');
  expect(text).toContain('pre.code-block__code.hljs.(hidden).language-*');
  expect(text).toContain('(custom element)');
});

test('the report is made without asking the page for text', async ({ claude }) => {
  await claude.save(PAPER);
  await claude.open('chat', PRIVATE);
  await claude.inExtension(() => {
    const trap = (owner: object, names: string[]) => {
      for (const name of names) {
        const get = () => {
          throw new Error(`the report read ${name}`);
        };
        Object.defineProperty(owner, name, { configurable: true, get });
      }
    };
    trap(Node.prototype, ['textContent', 'nodeValue']);
    trap(HTMLElement.prototype, ['innerText', 'outerText', 'title']);
    trap(Element.prototype, ['innerHTML', 'outerHTML']);
    trap(CharacterData.prototype, ['data']);
    trap(HTMLTextAreaElement.prototype, ['value', 'defaultValue']);
    trap(Document.prototype, ['title', 'URL', 'cookie']);
  });
  expect(await report(claude)).toContain('chatPage: 1 match');
});

test('the report shows an open message editor, and the colors of the code', async ({ claude }) => {
  await claude.save(PAPER);
  await claude.open('chat', PRIVATE);
  const text = await report(claude);
  const editors = section(text, 'Text editors in messages: 1');
  expect(editors[0]).toMatch(/^ {2}\d+\. textarea\.bg-surface-1\.editorish/);
  expect(editors[1]).toContain('background-color: ');
  expect(section(text, 'Code tokens in the first code block')).toEqual(['  classes: token, keyword, string, hljs-string, (hidden), lang-*', '  colors: rgb(198, 120, 221), rgb(152, 195, 121), (hidden), var(--shiki-token-comment)']);
});

test('the report names what could cover the scene', async ({ claude }) => {
  await claude.save(PAPER);
  await claude.open('chat');
  expect(await report(claude)).toContain('\nOpaque over more than a quarter of the main area: 0\n');
  await claude.page.evaluate(() => {
    const add = (name: string, style: string) => {
      const el = document.createElement('div');
      el.className = name;
      el.setAttribute('style', `position:absolute;top:0;left:288px;${style}`);
      document.querySelector('main')!.append(el);
    };
    add('large', 'width:600px;height:400px;background:rgb(1, 2, 3)');
    add('small', 'width:300px;height:300px;background:rgb(1, 2, 3)');
    add('clear', 'width:600px;height:400px;background:rgb(1 2 3 / .9)');
    add('mixed', 'width:600px;height:400px;background:oklch(from red l c h / .5)');
    add('modern', 'width:600px;height:400px;background:oklch(from red l c h)');
    add('unseen', 'width:600px;height:400px;background:rgb(1, 2, 3);visibility:hidden');
  });
  const lines = section(await report(claude), 'Opaque over more than a quarter of the main area: 2');
  expect(lines.filter((line) => line.includes('div.')).map((line) => /div\.(\w+)/.exec(line)![1])).toEqual(['large', 'modern']);
});

test('the report shows where the canvas is, and the state of the fonts', async ({ claude }) => {
  await claude.save(PAPER);
  await claude.open('chat');
  // From the second visit on, the canvas is added before the page has a head.
  await claude.open('chat');
  await expect.poll(() => claude.page.evaluate(() => [...document.fonts].filter((font) => font.family.includes('CT ')).length), { timeout: 15_000 }).toBe(8);
  const text = await report(claude);
  expect(text).toContain('Inside html: canvas#ct-scene, head, body, div#ct-panel');
  expect(section(text, 'Fonts')).toEqual(expect.arrayContaining(['  CT Figtree: loaded', '  CT Plex Mono: loaded', '  CT Newsreader: not used']));
  await claude.save({ ...PAPER, theme: 'aurora' });
  await expect(claude.page.locator('html')).toHaveAttribute('data-ct', 'aurora');
  expect(await report(claude)).toContain('Inside html: head, body, div#ct-panel, canvas#ct-scene, canvas#ct-stars');
});

test('the report works while themes are off, also after an error, and on a page without any hook', async ({ claude }) => {
  await claude.save(OFF);
  await claude.open('chat');
  const off = await report(claude);
  expect(off).toContain('Themes: off');
  expect(off).toContain('chatPage: 1 match');
  expect(off).not.toContain('without the theme');
  expect(section(off, 'Opaque over more than a quarter of the main area: 6').map((line) => line.replace(/\d+/, 'N'))).toEqual(['  N. body, above', ...Array<string>(3).fill('  N. div, above'), '  N. main, above', '  N. div, above']);

  await claude.page.evaluate(() => document.body.replaceChildren());
  const empty = await report(claude);
  for (const name of ['sidebar', 'chatPage', 'codeBlock']) expect(empty).toContain(`\n${name}: 0 matches\n`);
  expect(empty).toContain('\nText editors in messages: 0\n');

  await claude.open('chat');
  await claude.inExtension(() => {
    WebGL2RenderingContext.prototype.drawArrays = () => {
      throw new Error('made up');
    };
  });
  const turnedOff = claude.page.waitForEvent('console', (message) => message.text().startsWith('Claude themes turned itself off'));
  await claude.save(PAPER);
  await turnedOff;
  const afterError = await report(claude);
  expect(afterError).toContain('Themes: off');
  expect(afterError).not.toContain('without the theme');
});
