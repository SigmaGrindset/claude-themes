import { readFile } from 'node:fs/promises';
import { hooks } from '../../src/page/hooks';
import { test, expect, type ClaudePage, type Message, type PageOptions } from './claude';

const PAPER = { on: true, theme: 'paper', tweaks: {} };
const OFF = { on: false, theme: 'paper', tweaks: {} };
test.describe.configure({ timeout: 90_000 });

/** Clicks the toolbar icon and returns the saved file. */
async function report(claude: ClaudePage) {
  const [download] = await Promise.all([claude.page.waitForEvent('download'), claude.clickToolbarIcon()]);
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

// Every word is made up, so finding one in the report means that page content got into it.
const TITLE = 'Quibbledorf marzipanov';
const MESSAGES: Message[] = [
  { from: 'you', html: '<div><textarea class="bg-surface-1 editorish">zanzibarov draft</textarea></div><p>zanzibarov</p>' },
  {
    from: 'claude',
    html: `<p>wobblethorpe</p><x-flumadiddle>flumadiddle</x-flumadiddle>
<div data-not-prose="true"><div role="group"><pre class="code-block__code language-kerfuffleton.txt"><code class="lang-kerfuffleton"><span class="token keyword" style="color:rgb(198, 120, 221)">gobsmackery</span> <span class="token string" style="color:rgb(152, 195, 121);--word:'gobsmackery'">gobsmackery</span> <span class="token keyword" style="color:rgb(198, 120, 221)">gobsmackery</span> <span class="lang-gobsmackery" style="color:var(--word, 'gobsmackery')">x</span><span style="color:var(--word, gobsmackery too)">x</span><span style="color:var(--shiki-token-comment)">x</span></code></pre></div></div>`,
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
  }
  document.querySelector('[data-testid=transcript-row]')?.setAttribute('role', 'snickerdoodlez.pdf');
  document.querySelector('[data-perf-row=human]')?.setAttribute('data-testid', 'my snickerdoodlez');
  const cover = document.createElement('x-snickerdoodlez');
  cover.setAttribute('style', 'position:absolute;inset:0;pointer-events:none;background:rgb(1, 2, 3) url("blob:snickerdoodlez")');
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
  expect(lines[1]).toContain('background-color: rgba(0, 0, 0, 0); background-image: none; position: static; overflow: visible; width: 1020px; max-width: none; padding: 0px;');
  for (const name of ['margin', 'gap', 'z-index', 'isolation', 'contain', 'backdrop-filter']) expect(lines[1]).toContain(`; ${name}: `);
  // The sidebar comes first in the report, so what they share is described there.
  expect(text).toMatch(/\n {2}\d+\. html\.cds-root \[data-ct data-mode=light data-theme=claude\]\n/);
  expect(section(text, 'sidebar: 1 match').filter((line) => /^ {2}\d+\. /.test(line)).map((line) => /\d+\. ([a-z]+)/.exec(line)![1])).toEqual(['div', 'aside', 'div', 'body', 'html']);
  expect(lines.at(-1)).toMatch(/^ {2}\d+\. [a-z]+, above$/);
});

test('the report shows no page content, whatever carries it', async ({ claude }) => {
  await claude.save(PAPER);
  await claude.open('chat', PRIVATE);
  await expect(claude.page.locator('x-snickerdoodlez')).toHaveCount(1);
  const text = await report(claude);
  for (const word of WORDS) expect(text.toLowerCase(), word).not.toContain(word);
  expect(text).toContain('data-title');
  expect(text).not.toContain('data-title=');
  expect(text).toContain('language-*');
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
  expect(section(text, 'Code tokens in the first code block')).toEqual(['  classes: token, keyword, string, lang-*', '  colors: rgb(198, 120, 221), rgb(152, 195, 121), (hidden), var(--shiki-token-comment)']);
});

test('the report names what could cover the scene', async ({ claude }) => {
  await claude.save(PAPER);
  await claude.open('chat');
  expect(await report(claude)).toContain('\nOpaque over more than a quarter of the main area: 0\n');
  await claude.page.evaluate(() => {
    const add = (name: string, style: string) => {
      const el = document.createElement('div');
      el.className = name;
      el.setAttribute('style', `position:absolute;top:0;left:260px;${style}`);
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
  await expect.poll(() => claude.page.evaluate(() => [...document.fonts].filter((font) => font.family.includes('CT ')).length)).toBe(8);
  const text = await report(claude);
  expect(text).toContain('Inside html: canvas#ct-scene, head, body');
  expect(section(text, 'Fonts')).toEqual(expect.arrayContaining(['  CT Figtree: loaded', '  CT Plex Mono: loaded', '  CT Newsreader: not used']));
});

test('the report works while themes are off, also after an error, and on a page without any hook', async ({ claude }) => {
  await claude.save(OFF);
  await claude.open('chat');
  const off = await report(claude);
  expect(off).toContain('Themes: off');
  expect(off).toContain('chatPage: 1 match');
  expect(section(off, 'Opaque over more than a quarter of the main area: 5').map((line) => line.replace(/\d+/, 'N'))).toEqual(['  N. body, above', ...Array<string>(3).fill('  N. div, above'), '  N. main, above']);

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
  expect(await report(claude)).toContain('Themes: off');
});
