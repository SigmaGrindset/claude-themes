import type { Locator, Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { contrast, type Hex, parseHex } from '../../src/color';
import type { Material } from '../../src/material';
import { shades } from '../../src/page/variables';
import { LIMITS } from '../../src/settings';
import { defaultLook, themes } from '../../src/themes';
import { PICTURE_IDS } from '../../src/pictures';
import { THEME_IDS, type ThemeId } from '../../src/themes/types';
import { test, expect, fontsAreLoaded, LAYOUT_THEMES, pixels, RENAMED, rgb, rowHtml, type ClaudePage, type PageOptions } from './claude';

const SLOW = { timeout: 15_000 };
/** How wide the panel is where there is room. */
const PANEL = 328;
test.describe.configure({ timeout: 90_000 });

const settings = (theme: ThemeId, tweaks: object = {}, on = true, material: Material = 'solid') => ({ on, theme, material, floating: false, tweaks });
const OFF = settings('paper', {}, false);

const panelOf = (page: Page) => page.getByRole('complementary', { name: 'Theme settings' });
const buttonOf = (page: Page) => page.getByRole('button', { name: 'Theme', exact: true });
const hostOf = (page: Page) => page.locator('#ct-panel');
const html = (page: Page) => page.locator('html');
const messageBox = (page: Page) => page.getByRole('textbox', { name: 'Message' });
const theme = (page: Page, id: ThemeId) => panelOf(page).getByRole('button', { name: themes[id].name, exact: true });
const off = (page: Page) => panelOf(page).getByRole('button', { name: 'Off', exact: true });
const reset = (page: Page) => panelOf(page).getByRole('button', { name: 'Reset to theme' });
const close = (page: Page) => panelOf(page).getByRole('button', { name: 'Close' });
const control = (page: Page, label: string) => panelOf(page).getByLabel(label, { exact: true });

const savedIn = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('claude-themes')!) as { on: boolean; theme: string; tweaks: Record<string, object> });
const variable = (page: Page, name: string) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n), name);
const css = (color: Hex) => `rgb(${parseHex(color).join(', ')})`;
/** The part of the panel that has the focus, by its name. */
const focused = (page: Page) =>
  page.evaluate(() => {
    const el = document.activeElement?.shadowRoot?.activeElement ?? document.activeElement;
    return el?.getAttribute('aria-label') ?? (el instanceof HTMLSelectElement || el instanceof HTMLInputElement ? el.labels?.[0]?.textContent : el?.textContent);
  });

const openPanel = async (claude: ClaudePage) => {
  await claude.clickToolbarIcon();
  await expect(panelOf(claude.page)).toBeVisible();
};

const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && message.text().startsWith('Claude themes')) errors.push(message.text());
  });
  return errors;
};

test.describe('opening and closing', () => {
  test('the Theme button opens the panel and is hidden while it is open, and Close brings it back', async ({ claude }) => {
    const { page } = claude;
    await claude.open('new');
    await buttonOf(page).click();
    await expect(panelOf(page)).toBeVisible();
    await expect(buttonOf(page)).toBeHidden();
    await close(page).click();
    await expect(panelOf(page)).toBeHidden();
    await expect(buttonOf(page)).toBeVisible();
  });

  test('the toolbar icon opens and closes it, without saving a report', async ({ claude }) => {
    const { page } = claude;
    let downloads = 0;
    page.on('download', () => downloads++);
    await claude.open('chat');
    for (let i = 0; i < 2; i++) {
      await claude.clickToolbarIcon();
      await expect(panelOf(page)).toBeVisible();
      await claude.clickToolbarIcon();
      await expect(panelOf(page)).toBeHidden();
    }
    expect(downloads).toBe(0);
  });

  test('a click on the page leaves it open', async ({ claude }) => {
    const { page } = claude;
    await claude.open('chat');
    await openPanel(claude);
    await messageBox(page).click();
    await page.keyboard.type('hello');
    await expect(messageBox(page)).toHaveText('hello');
    await expect(panelOf(page)).toBeVisible();
  });

  test('opening moves the focus to the chosen theme, and closing gives it back', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper'));
    await claude.open('new');
    await messageBox(page).focus();
    await openPanel(claude);
    expect(await focused(page)).toBe('Paper');
    await page.keyboard.press('Escape');
    await expect(messageBox(page)).toBeFocused();

    await buttonOf(page).click();
    expect(await focused(page)).toBe('Paper');
    await close(page).click();
    expect(await focused(page)).toBe('Theme');

    // Also from a place in the panel that takes no focus.
    await messageBox(page).focus();
    await openPanel(claude);
    await panelOf(page).getByText('Accent', { exact: true }).click();
    await claude.clickToolbarIcon();
    await expect(messageBox(page)).toBeFocused();
  });

  test('closing leaves the focus alone when it has moved to another part of the page', async ({ claude }) => {
    const { page } = claude;
    await claude.open('chat');
    await openPanel(claude);
    await messageBox(page).click();
    await claude.clickToolbarIcon();
    await expect(panelOf(page)).toBeHidden();
    await expect(messageBox(page)).toBeFocused();
  });

  test('the focus goes to the first theme when another tab turns themes off and the control that has it is gone', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper'));
    await claude.open('chat');
    await openPanel(claude);
    for (const label of ['Chat width', 'Font', 'Custom accent']) {
      await control(page, label).focus();
      await claude.save(OFF);
      await expect(control(page, label)).toBeHidden();
      expect(await focused(page), label).toBe('Minimal');
      await claude.save(settings('paper'));
      await expect(control(page, label)).toBeVisible();
    }
    // A control that stays keeps it, and so does the page.
    await close(page).focus();
    await claude.save(OFF);
    await expect(control(page, 'Font')).toBeHidden();
    expect(await focused(page)).toBe('Close');
    await claude.save(settings('paper'));
    await expect(control(page, 'Font')).toBeVisible();
    await messageBox(page).focus();
    await claude.save(OFF);
    await expect(control(page, 'Font')).toBeHidden();
    await expect(messageBox(page)).toBeFocused();
  });

  test('it opens while the page has no body yet', async ({ claude }) => {
    const { page } = claude;
    const errors = errorsOf(page);
    await claude.save(settings('paper'));
    await claude.open('chat');
    let deliver = () => {};
    const waiting = new Promise<void>((resolve) => (deliver = resolve));
    await page.route('https://claude.ai/**', async (route) => {
      if (route.request().resourceType() === 'document') {
        return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><head><script src="/slow.js"></script></head><body>Page</body></html>' });
      }
      await waiting;
      return route.fulfill({ contentType: 'text/javascript', body: '' });
    });
    await page.goto('https://claude.ai/chat/1', { waitUntil: 'commit' });
    await expect(html(page)).toHaveAttribute('data-ct', 'paper');
    expect(await page.evaluate(() => document.body)).toBeNull();
    await openPanel(claude);
    expect(await focused(page)).toBe('Paper');
    deliver();
    await expect(page.getByText('Page', { exact: true })).toBeVisible();
    await expect(panelOf(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(buttonOf(page)).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe('off', () => {
  const text = "Themes are off. Pick one to turn them back on. The Claude themes icon in Chrome's toolbar opens this panel.";
  const rows = ['Background', 'Font', 'Chat width', 'Dim scene', 'Motion', 'Custom accent'];

  test('Off, close, the toolbar icon and Aurora: the page has its earlier tweaks again', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('aurora', { aurora: { accent: '#a9a4f5' }, paper: { width: 600 } }));
    await claude.open('chat');
    await openPanel(claude);
    await expect(off(page)).toHaveAttribute('aria-pressed', 'false');
    for (const label of rows) await expect(control(page, label)).toBeVisible();
    await expect(panelOf(page).getByText(text)).toBeHidden();

    await off(page).click();
    await expect(html(page)).not.toHaveAttribute('data-ct');
    await expect(off(page)).toHaveAttribute('aria-pressed', 'true');
    await expect(panelOf(page).getByRole('button', { pressed: true })).toHaveCount(1);
    for (const label of rows) await expect(control(page, label)).toBeHidden();
    await expect(panelOf(page).getByText(text)).toBeVisible();
    await expect(reset(page)).toBeDisabled();

    await close(page).click();
    await expect(hostOf(page)).toHaveCount(0);
    expect(await page.evaluate(() => [...document.documentElement.children].map((el) => el.tagName))).toEqual(['HEAD', 'BODY']);

    await openPanel(claude);
    expect(await focused(page)).toBe('Minimal');
    await theme(page, 'aurora').click();
    await expect(html(page)).toHaveAttribute('data-ct', 'aurora');
    expect(await variable(page, '--cds-fill-brand')).toBe('#a9a4f5');
    expect(await savedIn(page)).toEqual(settings('aurora', { aurora: { accent: '#a9a4f5' }, paper: { width: 600 } }));
    for (const label of rows) await expect(control(page, label)).toBeVisible();
  });

  test('Reset to theme does nothing while it is greyed out, by mouse and by keyboard', async ({ claude }) => {
    const { page } = claude;
    const saved = { aurora: { accent: '#a9a4f5' } };
    await claude.save(settings('aurora', saved));
    await claude.open('chat');
    await openPanel(claude);
    await off(page).click();
    // It takes the focus, but a real click would wait until it is enabled.
    await reset(page).click({ force: true });
    expect(await focused(page)).toBe('Reset to theme');
    for (const key of ['Enter', 'Space']) await page.keyboard.press(key);
    expect(await savedIn(page)).toEqual(settings('aurora', saved, false));
    await theme(page, 'aurora').click();
    await expect.poll(() => variable(page, '--cds-fill-brand')).toBe('#a9a4f5');
    await expect(reset(page)).toBeEnabled();
  });

  test('there is no Theme button while themes are off, also when another tab turns them off', async ({ claude }) => {
    const { page } = claude;
    await claude.open('new');
    await expect(buttonOf(page)).toBeVisible();
    await claude.save(OFF);
    await expect(hostOf(page)).toHaveCount(0);
    await claude.save(settings('paper'));
    await expect(buttonOf(page)).toBeVisible();
  });
});

test.describe('controls', () => {
  /** The panel is open, and what it changes is in storage and on the page after a reload too. */
  const survives = async (claude: ClaudePage, check: () => Promise<void>) => {
    await check();
    // Saving takes up to 200ms, and the page's own copy would hide that it is missing.
    await claude.page.waitForTimeout(400);
    await claude.page.evaluate(() => localStorage.removeItem('claude-themes'));
    await claude.page.reload();
    await expect(html(claude.page)).toHaveAttribute('data-ct');
    await check();
    await openPanel(claude);
  };

  test('theme, background, accent, custom accent, font and width change the page at once, and survive a reload', async ({ claude }) => {
    const { page } = claude;
    await claude.open('chat');
    await openPanel(claude);
    for (const id of ['aurora', 'dunes', 'paper'] as const) {
      await theme(page, id).click();
      await expect(html(page)).toHaveAttribute('data-ct', id);
      await expect(theme(page, id)).toHaveAttribute('aria-pressed', 'true');
      await expect(panelOf(page).locator('.themes [aria-pressed=true]')).toHaveCount(1);
    }
    await survives(claude, () => expect(html(page)).toHaveAttribute('data-ct', 'paper'));

    await expect(page.locator('#ct-scene')).toHaveCount(1);
    await control(page, 'Background').selectOption({ label: 'None' });
    await survives(claude, () => expect(page.locator('#ct-scene')).toHaveCount(0));
    await expect(control(page, 'Background')).toHaveValue('none');

    const second = themes.paper.defaults.accents[1];
    await control(page, `Accent 2, ${second}`).click();
    await survives(claude, () => expect.poll(() => variable(page, '--cds-fill-brand')).toBe(second));
    await expect(control(page, `Accent 2, ${second}`)).toHaveAttribute('aria-pressed', 'true');
    await expect(control(page, 'Custom accent')).toHaveAttribute('aria-pressed', 'false');

    await control(page, 'Custom accent').fill('#123456');
    await survives(claude, () => expect.poll(() => variable(page, '--cds-fill-brand')).toBe('#123456'));
    await expect(control(page, 'Custom accent')).toHaveValue('#123456');
    await expect(panelOf(page).locator('.accents [aria-pressed=true]')).toHaveCount(1);
    await expect(control(page, 'Custom accent')).toHaveAttribute('aria-pressed', 'true');

    await control(page, 'Font').selectOption({ label: 'Literata' });
    await survives(claude, () => expect.poll(() => variable(page, '--cds-font-sans')).toContain('Literata'));

    await control(page, 'Chat width').fill('600');
    await survives(claude, () => expect(page.locator('[data-testid=transcript-row]').first()).toHaveCSS('width', '600px'));
    expect(await savedIn(page)).toEqual(settings('paper', { paper: { scene: 'none', accent: '#123456', font: 'literata', width: 600 } }, true, 'tint'));
  });

  test('dim and motion change the scene at once, and survive a reload', async ({ claude }) => {
    const { page } = claude;
    // Scene only, between the sidebar and where the shade begins.
    const area = { x: 290, y: 100, width: 50, height: 200 };
    /** How far the scene is from the page color at most, per channel. */
    const depth = async () => Math.max(...(await pixels(page, area)).flat().flatMap((color) => rgb(color).map((value, i) => Math.abs(value - parseHex(themes.paper.colors.bg)[i]!))));
    await claude.save(settings('paper', { paper: { width: 560 } }));
    await claude.resize(1500);
    await claude.open('chat');
    await openPanel(claude);
    await expect.poll(depth, SLOW).toBeGreaterThan(30);
    await control(page, 'Dim scene').fill('0.9');
    await survives(claude, async () => {
      await expect(page.locator('#ct-scene')).toBeVisible(SLOW);
      await expect.poll(depth, SLOW).toBeLessThan(20);
    });
    await control(page, 'Dim scene').fill('0');
    await control(page, 'Motion').fill('2');
    await survives(claude, async () => {
      await expect(page.locator('#ct-scene')).toBeVisible(SLOW);
      const before = await page.screenshot({ clip: area });
      await expect.poll(async () => before.equals(await page.screenshot({ clip: area })), SLOW).toBe(false);
    });
    await expect(control(page, 'Motion')).toHaveValue('2');
    expect(await savedIn(page)).toEqual(settings('paper', { paper: { width: 560, dim: 0, motion: 2 } }));
  });

  test('many changes in one frame reach the page once, with the last value', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper'));
    await claude.open('chat');
    await openPanel(claude);
    for (const [label, values, tweak] of [['Chat width', [600, 700, 800, 640], { width: 640 }], ['Custom accent', ['#111111', '#222222', '#333333'], { accent: '#333333' }]] as const) {
      const writes = await control(page, label).evaluate(async (input: HTMLInputElement, list) => {
        const next = () => new Promise((resolve) => requestAnimationFrame(resolve));
        await next();
        let changes = 0;
        // The page's copy is written with each change.
        let last = localStorage.getItem('claude-themes');
        const look = () => {
          const now = localStorage.getItem('claude-themes');
          if (now !== last) changes++;
          last = now;
        };
        for (const value of list) {
          input.value = `${value}`;
          input.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
          look();
        }
        const inFrame = changes;
        await next();
        await next();
        look();
        return { inFrame, changes };
      }, [...values]);
      expect(writes, label).toEqual({ inFrame: 0, changes: 1 });
      expect((await savedIn(page)).tweaks.paper).toMatchObject(tweak);
    }
  });

  test('Reset to theme on Aurora leaves the tweaks of Paper alone', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('aurora', { aurora: { width: 600, accent: '#123456' }, paper: { width: 900 } }));
    await claude.open('chat');
    await openPanel(claude);
    await expect(control(page, 'Chat width')).toHaveValue('600');
    await reset(page).click();
    await expect(reset(page)).toBeDisabled();
    // Still in the panel, or the next key press would go to the page.
    expect(await focused(page)).toBe('Reset to theme');
    await expect(control(page, 'Chat width')).toHaveValue('720');
    expect(await variable(page, '--cds-fill-brand')).toBe(themes.aurora.defaults.accents[0]);
    expect(await savedIn(page)).toEqual(settings('aurora', { paper: { width: 900 } }));
    await theme(page, 'paper').click();
    await expect(reset(page)).toBeEnabled();
    await expect(control(page, 'Chat width')).toHaveValue('900');
  });

  test('an open panel follows what another tab changes', async ({ claude }) => {
    const { page } = claude;
    await claude.open('chat');
    await openPanel(claude);
    await claude.save(settings('dunes', { dunes: { scene: 'none', font: 'mono', width: 1000, dim: 0.5, motion: 1.5, accent: '#cfc08a' } }));
    await expect(theme(page, 'dunes')).toHaveAttribute('aria-pressed', 'true');
    for (const [label, value] of [['Background', 'none'], ['Font', 'mono'], ['Chat width', '1000'], ['Dim scene', '0.5'], ['Motion', '1.5'], ['Custom accent', '#cfc08a']] as const) {
      await expect(control(page, label), label).toHaveValue(value);
    }
    await expect(control(page, 'Accent 3, #cfc08a')).toHaveAttribute('aria-pressed', 'true');
    await expect(reset(page)).toBeEnabled();
  });

  test('the slider for the background behind the text changes the chat at once, survives a reload, and is only there in themes that have it', async ({ claude }) => {
    const { page } = claude;
    const shade = () => page.locator('[data-claude-chat-column]').evaluate((el) => getComputedStyle(el).backgroundImage);
    await claude.save(settings('dunes'));
    await claude.open('chat');
    await openPanel(claude);
    await expect(control(page, 'Behind text')).toHaveValue('0.34');
    const before = await shade();
    await control(page, 'Behind text').fill('0.7');
    let after = '';
    await survives(claude, async () => {
      await expect.poll(shade).not.toBe(before);
      after ||= await shade();
      expect(await shade()).toBe(after);
    });
    expect(await savedIn(page)).toEqual(settings('dunes', { dunes: { through: 0.7 } }));
    await theme(page, 'aurora').click();
    await expect(control(page, 'Behind text')).toHaveValue('0.42');
    await theme(page, 'minimal').click();
    await expect(control(page, 'Motion')).toBeVisible();
    await expect(control(page, 'Behind text')).toBeHidden();
    await theme(page, 'dunes').click();
    await expect(control(page, 'Behind text')).toHaveValue('0.7');
    await reset(page).click();
    await expect(control(page, 'Behind text')).toHaveValue('0.34');
  });

  test('every control has a name, says its value, and is reached and used with the keyboard', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper'));
    await claude.open('chat');
    await openPanel(claude);
    const controls = panelOf(page).locator('button, select, input').filter({ visible: true });
    const names = [
      ...THEME_IDS.map((id) => themes[id].name), 'Off', 'Background',
      ...themes.paper.defaults.accents.map((color, i) => `Accent ${i + 1}, ${color}`), 'Custom accent',
      'Font', 'Chat width', 'Dim scene', 'Behind text', 'Motion', 'Reset to theme', 'Close',
    ];
    await expect(controls).toHaveCount(names.length);
    for (const [i, name] of names.entries()) await expect(controls.nth(i)).toHaveAccessibleName(name);

    const [[narrow, wide], [, dimmest], [, fastest]] = [LIMITS.width, LIMITS.dim, LIMITS.motion];
    for (const [label, value, says] of [
      ['Chat width', narrow, '560 pixels'], ['Chat width', wide, '1100 pixels'], ['Dim scene', 0.3, '30%'], ['Dim scene', dimmest, '90%'],
      ['Behind text', 0, '0% of the background shows'], ['Behind text', 0.42, '42% of the background shows'], ['Behind text', 1, '100% of the background shows'], ['Motion', 0, '0, still'], ['Motion', fastest, '2'],
    ] as const) {
      await control(page, label).fill(`${value}`);
      await expect(control(page, label), label).toHaveAttribute('aria-valuetext', says);
    }
    await reset(page).click();

    await theme(page, 'minimal').focus();
    for (const name of names) {
      // The color picker is one stop.
      expect(await focused(page)).toBe(name);
      await page.keyboard.press('Tab');
    }
    await theme(page, 'aurora').focus();
    await page.keyboard.press('Enter');
    await expect(html(page)).toHaveAttribute('data-ct', 'aurora');
    await theme(page, 'dunes').focus();
    await page.keyboard.press('Space');
    await expect(html(page)).toHaveAttribute('data-ct', 'dunes');
    await control(page, 'Chat width').focus();
    await page.keyboard.press('ArrowRight');
    await expect(control(page, 'Chat width')).toHaveValue('720');
    await expect(page.locator('[data-testid=transcript-row]').first()).toHaveCSS('width', '720px');
    await control(page, 'Font').focus();
    await page.keyboard.type('Fig');
    await expect(control(page, 'Font')).toHaveValue('figtree');
    await off(page).focus();
    await page.keyboard.press('Space');
    await expect(html(page)).not.toHaveAttribute('data-ct');
  });
});

test.describe('custom accents', () => {
  for (const [id, accent] of [['aurora', '#000000'], ['paper', '#ffffff']] as const) {
    test(`${accent} in ${themes[id].name} keeps links, the send button and the panel readable`, async ({ claude }) => {
      const { page } = claude;
      const { colors } = themes[id];
      await claude.save(settings(id));
      await claude.open('chat', { messages: [{ from: 'claude', html: '<p>A <a href="/x" style="color:var(--cds-text-link-color)">link</a></p>' }] });
      await openPanel(claude);
      await control(page, 'Custom accent').fill(accent);
      await expect.poll(() => variable(page, '--cds-fill-brand')).toBe(accent);
      const link = rgb(await claude.style('article a', 'color'));
      for (const surface of [colors.sheet!, colors.bg, colors.menu]) expect(contrast(link, parseHex(surface))).toBeGreaterThanOrEqual(4.5);
      const send = '[aria-label=Send]';
      expect(await claude.style(send, 'background-color')).toBe(css(accent));
      expect(contrast(rgb(await claude.style(send, 'color')), parseHex(accent))).toBeGreaterThanOrEqual(4.5);
      const mark = await theme(page, id).evaluate((el) => getComputedStyle(el).outlineColor);
      expect(contrast(rgb(mark), parseHex(colors.menu))).toBeGreaterThanOrEqual(4.5);
    });
  }
});

test.describe('keys', () => {
  const NAMES = ['keydown', 'keyup', 'keypress', 'beforeinput', 'paste', 'copy', 'cut'];
  /** Everything the page can hear, from the first script on. */
  const LISTENERS = `window.heard = [];
    for (const target of [window, document, document.documentElement]) for (const name of ${JSON.stringify(NAMES)}) for (const capture of [true, false])
      target.addEventListener(name, (event) => window.heard.push(event.key ? name + ' ' + event.key : name), { capture });`;
  const heard = (page: Page) =>
    page.evaluate(() => {
      const world = window as unknown as { heard: string[] };
      return [...new Set(world.heard.splice(0))];
    });

  test('what is typed, pasted and pressed in the panel does not reach the page, and still works there', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper'));
    await claude.open('new', { script: LISTENERS });
    await messageBox(page).focus();
    await page.keyboard.type('a');
    await page.keyboard.press('Control+V');
    await page.keyboard.press('Control+A');
    await page.keyboard.press('Control+C');
    await page.keyboard.type('b');
    await page.keyboard.press('Control+A');
    // The text stays selected, and that is where the browser would cut and paste.
    expect(await heard(page)).toEqual(expect.arrayContaining(['keydown a', 'keypress a', 'keyup a', 'beforeinput', 'paste', 'copy']));

    await buttonOf(page).focus();
    await page.keyboard.press('Enter');
    await expect(panelOf(page)).toBeVisible();
    await control(page, 'Background').focus();
    await page.keyboard.type('Dun');
    await expect(control(page, 'Background')).toHaveValue('dunes');
    await page.waitForTimeout(1100); // A select starts a new word after a second.
    await page.keyboard.press('ArrowDown');
    await expect(control(page, 'Background')).toHaveValue('clouds');
    await control(page, 'Dim scene').focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('PageUp');
    await page.keyboard.press('End');
    await expect(control(page, 'Dim scene')).toHaveValue('0.9');
    await control(page, 'Custom accent').focus();
    await page.keyboard.type('123');
    for (const keys of ['Control+V', 'Control+X', 'Control+C', 'Tab']) await page.keyboard.press(keys);
    for (const name of NAMES) {
      await control(page, 'Font').evaluate((el, type) => el.dispatchEvent(new Event(type, { bubbles: true, composed: true, cancelable: true })), name);
    }
    await theme(page, 'aurora').focus();
    await page.keyboard.press('Space');
    await expect(html(page)).toHaveAttribute('data-ct', 'aurora');
    expect(await heard(page)).toEqual([]);
    await expect(messageBox(page)).toHaveText('b');
  });

  test('Escape closes the panel from anywhere, and the page hears nothing of it', async ({ claude }) => {
    const { page } = claude;
    await claude.open('chat', { script: LISTENERS });
    for (const start of ['the panel', 'the message box', 'nowhere'] as const) {
      await openPanel(claude);
      if (start === 'the message box') await messageBox(page).focus();
      if (start === 'nowhere') await page.evaluate(() => (document.activeElement as HTMLElement).blur());
      await heard(page);
      await page.keyboard.down('Escape');
      await expect(panelOf(page), start).toBeHidden();
      // Held down for a moment.
      await page.keyboard.down('Escape');
      await page.keyboard.up('Escape');
      expect(await heard(page), start).toEqual([]);
      await page.keyboard.press('Escape');
      expect(await heard(page), start).toEqual(['keydown Escape', 'keyup Escape']);
    }
  });

  test('Escape leaves the panel open while it ends the writing of a letter in the message box', async ({ claude }) => {
    const { page } = claude;
    await claude.open('chat', { script: LISTENERS });
    await openPanel(claude);
    await messageBox(page).focus();
    await heard(page);
    const devtools = await page.context().newCDPSession(page);
    await devtools.send('Input.imeSetComposition', { text: 'か', selectionStart: 1, selectionEnd: 1 });
    await page.keyboard.press('Escape');
    expect(await heard(page)).toEqual(expect.arrayContaining(['keydown Escape', 'keyup Escape']));
    await expect(panelOf(page)).toBeVisible();
    await devtools.send('Input.insertText', { text: 'か' });
    await page.keyboard.press('Escape');
    await expect(panelOf(page)).toBeHidden();
  });

  test('Escape works again after a key release that never came', async ({ claude }) => {
    const { page } = claude;
    await claude.open('chat', { script: LISTENERS });
    await openPanel(claude);
    // The release goes to another window.
    await page.evaluate(() => dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    await expect(panelOf(page)).toBeHidden();
    await heard(page);
    await page.keyboard.press('Escape');
    expect(await heard(page)).toEqual(['keydown Escape', 'keyup Escape']);
  });

  for (const key of ['Enter', 'Space']) {
    test(`${key} held down on Close closes the panel, and the page hears nothing of it`, async ({ claude }) => {
      const { page } = claude;
      await claude.open('chat', { script: LISTENERS });
      await messageBox(page).focus();
      await page.keyboard.type('draft');
      const draft = await messageBox(page).innerHTML();
      await openPanel(claude);
      await close(page).focus();
      await heard(page);
      for (let i = 0; i < 4; i++) await page.keyboard.down(key);
      await page.keyboard.up(key);
      await expect(panelOf(page)).toBeHidden();
      await expect(messageBox(page)).toBeFocused();
      expect(await heard(page)).toEqual([]);
      expect(await messageBox(page).innerHTML()).toBe(draft);
      await page.keyboard.press(key);
      expect(await heard(page)).toEqual(expect.arrayContaining([`keydown ${key === 'Space' ? ' ' : key}`, 'beforeinput', `keyup ${key === 'Space' ? ' ' : key}`]));
    });
  }

  test('Enter held down on the Theme button or on Close opens or closes the panel once', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper'));
    await claude.open('chat', { script: LISTENERS });
    const hold = async () => {
      for (let i = 0; i < 4; i++) await page.keyboard.down('Enter');
      await page.keyboard.up('Enter');
    };
    await buttonOf(page).focus();
    await heard(page);
    await hold();
    await expect(panelOf(page)).toBeVisible();
    expect(await focused(page)).toBe('Paper');
    await close(page).focus();
    await hold();
    await expect(panelOf(page)).toBeHidden();
    expect(await focused(page)).toBe('Theme');
    expect(await heard(page)).toEqual([]);
  });

  test('Enter works in the message box after a release on Close that never came', async ({ claude }) => {
    const { page } = claude;
    await claude.open('chat', { script: LISTENERS });
    await messageBox(page).focus();
    await openPanel(claude);
    await close(page).focus();
    await heard(page);
    const devtools = await page.context().newCDPSession(page);
    // Playwright's own keyboard would make the second one a repeat.
    const down = () => devtools.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
    await down();
    await expect(messageBox(page)).toBeFocused();
    expect(await heard(page)).toEqual([]);
    await down();
    expect(await heard(page)).toEqual(['keydown Enter', 'keypress Enter', 'beforeinput']);
  });

  test('while only the Theme button has the focus, the page hears every key but Enter and Space', async ({ claude }) => {
    const { page } = claude;
    await claude.open('chat', { script: LISTENERS });
    for (const key of ['Enter', 'Space']) {
      await buttonOf(page).click();
      await close(page).click();
      expect(await focused(page)).toBe('Theme');
      await heard(page);
      for (const keys of ['Control+k', 'j', 'Escape']) await page.keyboard.press(keys);
      expect(await heard(page)).toEqual([
        'keydown Control', 'keydown k', 'keyup k', 'keyup Control', 'keydown j', 'keypress j', 'keyup j', 'keydown Escape', 'keyup Escape',
      ]);
      await page.keyboard.press(key);
      await expect(panelOf(page)).toBeVisible();
      expect(await heard(page), key).toEqual([]);
      await close(page).click();
    }
  });
});

test.describe('the look of the panel', () => {
  const look = (page: Page) =>
    panelOf(page).evaluate((el) => {
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      return {
        color: style.color, background: style.backgroundColor, font: style.fontFamily, scheme: style.colorScheme, corners: style.borderRadius,
        right: innerWidth - box.right, bottom: innerHeight - box.bottom, width: box.width,
      };
    });
  const labelColor = (page: Page) => panelOf(page).getByText('Background', { exact: true }).evaluate((el) => getComputedStyle(el).color);

  test('it follows the theme that is on, and is plain when themes are off', async ({ claude }) => {
    const { page } = claude;
    // Without it nothing slides in, so what is measured is where the panel stays.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await claude.open('chat');
    await openPanel(claude);
    const place = { right: 16, bottom: 16, width: PANEL };
    const fonts = { minimal: 'CT Plex Sans', aurora: 'CT Hanken Grotesk', paper: 'CT Figtree', dunes: 'CT Instrument Sans' };
    for (const id of LAYOUT_THEMES) {
      await theme(page, id).click();
      const { colors, mode, radius } = themes[id];
      expect(await look(page), id).toEqual({ ...place, color: css(colors.text), background: css(colors.menu), font: expect.stringContaining(fonts[id]), scheme: mode, corners: `${radius}px` });
      expect(await labelColor(page)).toBe(css(shades(defaultLook(id)).muted));
      const mark = () => theme(page, id).evaluate((el) => getComputedStyle(el).outlineColor);
      expect(await mark()).toBe(css(shades(defaultLook(id)).accentText));
      await control(page, 'Custom accent').fill('#ffffff');
      await expect.poll(mark).toBe(css(shades({ ...defaultLook(id), accent: '#ffffff' }).accentText));
      await control(page, 'Font').selectOption('mono');
      await expect.poll(async () => (await look(page)).font).toContain('CT Plex Mono');
    }
    await off(page).click();
    const { colors } = themes.dunes;
    expect(await look(page)).toMatchObject({ ...place, color: css(colors.text), background: css(colors.menu), font: 'system-ui, sans-serif' });
    expect(await off(page).evaluate((el) => getComputedStyle(el).outlineColor)).toBe(css(shades(defaultLook('dunes')).accentText));
  });

  test('in a small window it keeps 16px of room and scrolls inside', async ({ claude }) => {
    const { page } = claude;
    await claude.resize(500, 400);
    await claude.open('chat');
    await openPanel(claude);
    // It moves a little while it opens.
    await expect.poll(() => panelOf(page).boundingBox()).toMatchObject({ x: 500 - 16 - PANEL, y: 16, width: PANEL, height: 400 - 32 });
    await close(page).scrollIntoViewIfNeeded();
    await expect(close(page)).toBeInViewport({ ratio: 1 });
    // Narrower than the panel, as with a large page zoom.
    await claude.resize(260, 400);
    expect(await panelOf(page).boundingBox()).toMatchObject({ x: 16, width: 260 - 32 });
    expect(await panelOf(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
  });

  test('nothing moves for someone who asked for less motion, and little for anyone else', async ({ claude }) => {
    const { page } = claude;
    const moves = () =>
      page.evaluate(() => {
        const all = [...document.querySelector('#ct-panel')!.shadowRoot!.querySelectorAll('*')].map((el) => getComputedStyle(el));
        const ms = (list: string) => Math.max(...list.split(',').map((part) => parseFloat(part) * 1000));
        return { animations: all.filter((style) => style.animationName !== 'none').length, longest: Math.max(...all.flatMap((style) => [ms(style.animationDuration), ms(style.transitionDuration)])) };
      });
    await claude.open('chat');
    await openPanel(claude);
    expect((await moves()).longest).toBeLessThanOrEqual(150);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(moves).toEqual({ animations: 0, longest: 0 });
    // The default motion is 0 then, in the panel too.
    await theme(page, 'aurora').click();
    await expect(control(page, 'Motion')).toHaveValue('0');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await expect(control(page, 'Motion')).toHaveValue('1');
  });

  test("the page's styles don't change the panel, and the panel adds none to the page", async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('minimal'));
    await claude.open('chat');
    const pageStyles = () =>
      page.evaluate(() => ({
        sheets: [document.styleSheets.length, document.adoptedStyleSheets.length],
        button: { ...getComputedStyle(document.querySelector('article button')!) },
      }));
    const before = await pageStyles();
    await openPanel(claude);
    expect(await pageStyles()).toEqual(before);
    await fontsAreLoaded(page);
    const picture = () => panelOf(page).screenshot({ animations: 'disabled' });
    await expect.poll(() => thumbnails(page).then((all) => all.every(({ colors }) => colors > 2)), SLOW).toBe(true);
    // A click takes away the ring of the keyboard focus.
    await theme(page, 'minimal').click();
    const own = await picture();
    for (const rule of [
      'button { display: none !important; color: red !important }',
      'html > * { display: none !important; opacity: 0 !important; visibility: hidden !important; transform: scale(.5) !important; font-size: 40px !important; z-index: -1 !important }',
      ':not(html) { display: none !important; position: static !important; filter: invert(1) !important; pointer-events: none !important; width: 5px !important; color-scheme: light !important }',
    ]) {
      const style = await page.addStyleTag({ content: rule });
      expect(own.equals(await picture()), rule).toBe(true);
      await theme(page, 'minimal').click();
      await style.evaluate((el: HTMLElement) => el.remove());
    }
  });

  test('it lies over everything the page shows', async ({ claude }) => {
    const { page } = claude;
    await claude.open('chat');
    await page.evaluate(() => {
      const cover = document.createElement('div');
      cover.setAttribute('style', 'position:fixed;inset:0;z-index:2147483647;background:red');
      document.body.append(cover);
    });
    await openPanel(claude);
    await theme(page, 'dunes').click();
    await expect(html(page)).toHaveAttribute('data-ct', 'dunes');
  });
});

interface Thumbnail { size: number[]; shown: number[]; colors: number; background: string; data: string }
/** What each thumbnail holds: its size, the pixels it has on the screen, and how many colors there are. */
const thumbnails = (page: Page): Promise<Thumbnail[]> =>
  page.evaluate(() =>
    [...document.querySelector('#ct-panel')!.shadowRoot!.querySelectorAll('canvas')].map((canvas) => {
      const { left, top, right, bottom } = canvas.getBoundingClientRect();
      const px = (value: number) => Math.round(value * devicePixelRatio);
      const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
      const colors = new Set(new Uint32Array(data.buffer));
      return {
        size: [canvas.width, canvas.height],
        shown: [px(right) - px(left), px(bottom) - px(top)],
        colors: colors.size,
        background: getComputedStyle(canvas).backgroundColor,
        data: canvas.toDataURL(),
      };
    }),
  );

test.describe('thumbnails', () => {
  const drawn = (page: Page) => expect.poll(async () => (await thumbnails(page)).filter(({ colors }) => colors > 2).length, SLOW).toBe(THEME_IDS.length);

  interface Ran { contexts: number; released: number; draws: number[]; frames: number }
  /** Counts what the extension draws outside of the page's own canvas, and in which frame. */
  const count = (claude: ClaudePage) =>
    claude.inExtension(() => {
      const ran: Ran = { contexts: 0, released: 0, draws: [], frames: 0 };
      (globalThis as unknown as { ran: Ran }).ran = ran;
      const { getContext } = HTMLCanvasElement.prototype;
      const { drawArrays, getExtension } = WebGL2RenderingContext.prototype;
      const inPage = (gl: WebGL2RenderingContext) => (gl.canvas as HTMLCanvasElement).id !== '';
      const tick = () => {
        ran.frames++;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
        if (args[0] === 'webgl2') ran.contexts++;
        return (getContext as (...a: unknown[]) => unknown).apply(this, args);
      } as typeof getContext;
      WebGL2RenderingContext.prototype.drawArrays = function (...args) {
        if (!inPage(this)) ran.draws.push(ran.frames);
        return drawArrays.apply(this, args);
      };
      WebGL2RenderingContext.prototype.getExtension = function (this: WebGL2RenderingContext, name: string) {
        if (name === 'WEBGL_lose_context' && !inPage(this)) ran.released++;
        return (getExtension as (n: string) => unknown).call(this, name);
      } as typeof getExtension;
    });
  const ran = (claude: ClaudePage) => claude.inExtension(() => (globalThis as unknown as { ran: Ran }).ran);

  const isPicture = (id: string) => (PICTURE_IDS as readonly string[]).includes(id);
  /** How many the graphics chip draws. The others are only made smaller. */
  const DRAWN = THEME_IDS.length - PICTURE_IDS.length;

  test('each is drawn once, one per frame, with one graphics context that is let go', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper', { paper: { scene: 'none' }, aurora: { scene: 'none', dim: 0.9 } }));
    await claude.open('chat');
    await count(claude);
    await openPanel(claude);
    await drawn(page);
    const first = await thumbnails(page);
    // The others all have the same picture here.
    expect(new Set(first.slice(0, DRAWN).map(({ data }) => data)).size).toBe(DRAWN);
    const { contexts, released, draws } = await ran(claude);
    expect({ contexts, released }).toEqual({ contexts: 1, released: 1 });
    expect(draws).toHaveLength(DRAWN);
    expect(new Set(draws).size).toBe(DRAWN);

    // They show the themes as they come, so no tweak changes them.
    await control(page, 'Dim scene').fill('0.9');
    await control(page, 'Custom accent').fill('#ff0000');
    await close(page).click();
    await openPanel(claude);
    await page.waitForTimeout(500);
    expect(await thumbnails(page)).toEqual(first);
    expect((await ran(claude)).draws).toHaveLength(DRAWN);
  });

  for (const zoom of [1, 1.5]) {
    test(`each has a pixel for every pixel of the screen at a pixel ratio of ${zoom}`, async ({ claude }) => {
      const { page } = claude;
      await claude.open('chat');
      if (zoom !== 1) await claude.zoomTo(zoom);
      await openPanel(claude);
      await drawn(page);
      for (const { size, shown } of await thumbnails(page)) expect(size).toEqual(shown);
    });
  }

  test('with more pixels than 1.5 for each CSS pixel, they are drawn at 1.5', async ({ claude }) => {
    const { page } = claude;
    await claude.open('chat');
    await claude.zoomTo(2);
    await openPanel(claude);
    await drawn(page);
    for (const { size, shown } of await thumbnails(page)) size.forEach((value, i) => expect(Math.abs(value - shown[i]! * 0.75)).toBeLessThanOrEqual(0.5));
  });

  test("without WebGL, each place shows the theme's background color or its picture", async ({ claude }) => {
    const { page } = claude;
    const errors = errorsOf(page);
    await claude.save(settings('paper', { paper: { scene: 'none' } }));
    await claude.open('chat');
    await claude.inExtension(() => {
      const { getContext } = HTMLCanvasElement.prototype;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
        return args[0] === 'webgl2' ? null : (getContext as (...a: unknown[]) => unknown).apply(this, args);
      } as typeof getContext;
    });
    await openPanel(claude);
    const expected = THEME_IDS.map((id) => ({ empty: !isPicture(id), background: css(themes[id].colors.bg) }));
    await expect.poll(async () => (await thumbnails(page)).map(({ colors, background }) => ({ empty: colors === 1, background })), SLOW).toEqual(expected);
    await theme(page, 'dunes').click();
    await expect(html(page)).toHaveAttribute('data-ct', 'dunes');
    // The page's own scene says that it can't be drawn, the thumbnails don't.
    expect(errors.filter((text) => !text.includes('plain background'))).toEqual([]);
  });
});

test.describe('what is not themed on this page', () => {
  const line = (page: Page) => panelOf(page).getByRole('status');
  const saveReport = (page: Page) => panelOf(page).getByRole('button', { name: 'Save page report' });
  const TEXT = 'Not themed on this page: greeting.';
  /** Takes the greeting away, and changes the address, so the page is checked again. */
  const lose = (page: Page) =>
    page.evaluate(() => {
      document.querySelector('[data-testid=greeting]')!.setAttribute('data-testid', 'renamed');
      history.pushState({}, '', '/new?again');
    });
  const bring = (page: Page) => page.evaluate(() => document.querySelector('[data-testid=renamed]')!.setAttribute('data-testid', 'greeting'));
  /** Where every part of the panel is that can be used, and the panel itself. */
  const places = (page: Page) =>
    panelOf(page).evaluate((panel) =>
      [panel, ...panel.querySelectorAll<HTMLElement>('button:not(.report), select, input, .foot')].map((el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return { x, y, width, height };
      }),
    );
  // Without it nothing slides in, so what is measured is where the panel stays.
  test.beforeEach(({ claude }) => claude.page.emulateMedia({ reducedMotion: 'reduce' }));

  test('one line says it above Reset and Close, and nothing else moves by more than its height', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper'));
    // High enough that the themes don't have to make room for it.
    await claude.resize(1280, 1000);
    await claude.open('new');
    await openPanel(claude);
    await fontsAreLoaded(page);
    const before = await places(page);
    await expect(saveReport(page)).toBeHidden();
    // Screen readers only say what comes into a part that was there before.
    await expect(line(page)).toHaveText('');

    await lose(page);
    await expect(line(page)).toHaveText(TEXT, SLOW);
    const problem = (await line(page).boundingBox())!;
    const report = (await saveReport(page).boundingBox())!;
    const { colors } = themes.paper;
    for (const part of [line(page), saveReport(page)]) await expect(part).toHaveCSS('color', css(shades(defaultLook('paper')).muted));
    expect(contrast(parseHex(shades(defaultLook('paper')).muted), parseHex(colors.menu))).toBeGreaterThanOrEqual(4.5);
    await expect(saveReport(page)).toHaveCSS('text-decoration-line', 'underline');
    expect(report.y).toBeGreaterThanOrEqual(problem.y);
    expect(report.y + report.height).toBeLessThanOrEqual((await reset(page).boundingBox())!.y);

    const during = await places(page);
    const added = during[0]!.height - before[0]!.height;
    expect(added).toBeGreaterThan(20);
    expect(added).toBeLessThan(90);
    // The panel hangs from its bottom, so the row with Reset and Close stays, and the parts above move up together.
    const foot = (await reset(page).boundingBox())!.y - 30;
    expect(during.slice(1)).toEqual(before.slice(1).map((place) => (place.y > foot ? place : { ...place, y: expect.closeTo(place.y - added, 2) })));

    await bring(page);
    await expect(line(page)).toHaveText('', SLOW);
    await expect(saveReport(page)).toBeHidden();
    expect(await places(page)).toEqual(before);
  });

  test('a panel that opens with a problem has the line from the start, and screen readers hear it', async ({ claude }) => {
    const { page } = claude;
    await claude.open('new');
    await lose(page);
    await expect(html(page)).toHaveAttribute('data-ct-lost', 'greeting', SLOW);
    await openPanel(claude);
    const height = (await panelOf(page).boundingBox())!.height;
    // The text comes into the part a moment later for them only, so it is something new in there.
    await expect(line(page)).toMatchAriaSnapshot(`- status: "${TEXT}"`);
    expect((await panelOf(page).boundingBox())!.height).toBe(height);
    await close(page).click();
    await claude.inExtension(() => {
      const world = globalThis as unknown as { said: string[] };
      const status = document.querySelector('#ct-panel')!.shadowRoot!.querySelector('[role=status]')!;
      world.said = [];
      const say = () => {
        const next = [...status.querySelectorAll('*')].some((el) => el.ariaHidden === 'true') ? '' : status.textContent;
        if (status.checkVisibility() && next !== world.said.at(-1)) world.said.push(next);
      };
      new MutationObserver(say).observe(status.closest('aside')!, { subtree: true, childList: true, attributes: true, characterData: true });
    });
    await openPanel(claude);
    await expect.poll(() => claude.inExtension(() => (globalThis as unknown as { said: string[] }).said)).toEqual(['', TEXT]);
  });

  test('it saves the same report as the toolbar icon without a panel, and an error there turns nothing off', async ({ claude }) => {
    const { page } = claude;
    const errors = errorsOf(page);
    await claude.save(settings('paper'));
    await claude.open('new');
    await openPanel(claude);
    await lose(page);
    await expect(line(page)).toHaveText(TEXT, SLOW);
    const saved = async (save: () => Promise<void>) => {
      const [download] = await Promise.all([page.waitForEvent('download'), save()]);
      expect(download.suggestedFilename()).toBe('claude-themes-report.txt');
      return readFile(await download.path(), 'utf8');
    };
    expect(await saved(() => saveReport(page).click())).toBe(await saved(() => claude.saveReport()));
    await expect(panelOf(page)).toBeVisible();

    await claude.inExtension(() => {
      URL.createObjectURL = () => {
        throw new Error('made up');
      };
    });
    await saveReport(page).click();
    await expect.poll(() => errors).toEqual([expect.stringMatching(/^Claude themes could not save the page report/)]);
    await expect(panelOf(page)).toBeVisible();
    await expect(html(page)).toHaveAttribute('data-ct', 'paper');
  });

  test('the focus stays in the panel when the line goes away', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper'));
    await claude.open('new');
    await openPanel(claude);
    await lose(page);
    await expect(saveReport(page)).toBeVisible(SLOW);
    await control(page, 'Motion').focus();
    await page.keyboard.press('Tab');
    expect(await focused(page)).toBe('Save page report');
    await bring(page);
    await expect(saveReport(page)).toBeHidden(SLOW);
    expect(await focused(page)).toBe('Paper');
  });
});

test.describe('the place of the Theme button', () => {
  const ROOM = 8;
  const box = async (locator: Locator) => (await locator.boundingBox())!;
  const composer = (page: Page) => page.locator('[data-cds=ChatComposer]');
  /** In the corner of the window, 16px from both sides. */
  const inCorner = async (page: Page) => {
    const { x, y, width, height } = await box(buttonOf(page));
    const { width: right, height: bottom } = page.viewportSize()!;
    return Math.abs(right - 16 - x - width) < 0.1 && Math.abs(bottom - 16 - y - height) < 0.1;
  };
  /** Right above the message box, 16px from the right. */
  const aboveBox = async (page: Page) => {
    const { x, y, width, height } = await box(buttonOf(page));
    return Math.abs(page.viewportSize()!.width - 16 - x - width) < 0.1 && Math.abs((await box(composer(page))).y - ROOM - y - height) < 0.1;
  };
  /** With a message box that is wider than the messages, so that there is room above it but not in the corner. */
  const openWide = async (claude: ClaudePage, options: PageOptions = {}) => {
    await claude.open('chat', options);
    await claude.page.addStyleTag({ content: '#root [data-chat-input-container]{width:100% !important}' });
  };
  const expectCorner = (page: Page) => expect.poll(async () => (await buttonOf(page).isVisible()) && inCorner(page), SLOW).toBe(true);
  const expectAbove = (page: Page) => expect.poll(async () => (await buttonOf(page).isVisible()) && aboveBox(page), SLOW).toBe(true);
  const expectHidden = async (page: Page) => {
    await expect(buttonOf(page)).toBeHidden(SLOW);
    await expect(hostOf(page)).toHaveCount(1);
  };

  test('it has the look of the mockup', async ({ claude }) => {
    const { page } = claude;
    for (const id of LAYOUT_THEMES) {
      const { colors, radiusSmall } = themes[id];
      await claude.save(settings(id));
      await claude.open('new');
      await expectCorner(page);
      const style = await buttonOf(page).evaluate((el) => {
        const { backgroundColor, borderRadius, padding, fontWeight, color, borderWidth } = getComputedStyle(el);
        return { backgroundColor, borderRadius, padding, fontWeight, color, borderWidth };
      });
      expect(style, id).toEqual({ backgroundColor: css(colors.menu), borderRadius: `${radiusSmall}px`, padding: '6px 13px', fontWeight: '500', color: css(colors.text), borderWidth: '1px' });
    }
  });

  test('beside the message box it is in the corner', async ({ claude }) => {
    const { page } = claude;
    await claude.resize(1500);
    for (const id of LAYOUT_THEMES) {
      await claude.save(settings(id));
      await claude.open('chat');
      await expectCorner(page);
    }
  });

  test('it hides where it would lie over the messages, and the toolbar icon still works', async ({ claude }) => {
    const { page } = claude;
    for (const id of ['minimal', 'aurora'] as const) {
      await claude.save(settings(id));
      await claude.resize(900);
      await claude.open('chat');
      await expectHidden(page);
      await openPanel(claude);
      await close(page).click();
      await expectHidden(page);
      await claude.resize(1500);
      await expectCorner(page);
    }
  });

  test('it leaves the corner when less than 8px are left beside the message box, and hides when it reaches the messages', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper'));
    await claude.resize(1300);
    await claude.open('chat');
    await fontsAreLoaded(page);
    await expectCorner(page);
    // The messages are as wide as the message box.
    const roomLeft = async () => {
      const at = await box(composer(page));
      return (await box(hostOf(page).locator('.open'))).x - at.x - at.width;
    };
    // Each pixel of the window is half a pixel of room.
    await claude.resize(1300 - Math.floor((await roomLeft()) - ROOM) * 2);
    expect(await roomLeft()).toBeGreaterThanOrEqual(ROOM);
    expect(await roomLeft()).toBeLessThan(ROOM + 1);
    await expectCorner(page);
    await claude.resize(page.viewportSize()!.width - 2);
    expect(await roomLeft()).toBeLessThan(ROOM);
    await expectAbove(page);
    await claude.resize(page.viewportSize()!.width - 2 * ROOM);
    expect(await roomLeft()).toBeLessThan(0);
    await expectHidden(page);
  });

  test('on New chat it leaves the corner only where the cards below the message box would really be under it', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper'));
    await claude.resize(900);
    await claude.open('new');
    await fontsAreLoaded(page);
    await expectCorner(page);
    const { height } = await box(buttonOf(page));
    const roomLeft = async () => {
      // With the surface they are on.
      const cards = await box(page.locator('[data-below-box] > div > :has([data-home-artifacts])'));
      return page.viewportSize()!.height - 16 - height - cards.y - cards.height;
    };
    let windowHeight = 900;
    while ((await roomLeft()) >= ROOM) await claude.resize(900, (windowHeight -= 8));
    expect(await roomLeft()).toBeGreaterThanOrEqual(0);
    await page.waitForTimeout(1100);
    await expectCorner(page);
    await claude.resize(900, 640);
    expect(await roomLeft()).toBeLessThan(0);
    await expectAbove(page);
    // Scrolled, there is no room left below the bar at the top, which has buttons too.
    await claude.resize(900, 420);
    await page.locator('main').evaluate((main) => main.scrollTo(0, document.querySelector('[data-cds=ChatComposer]')!.getBoundingClientRect().top - 80));
    expect(await roomLeft()).toBeLessThan(0);
    await expectHidden(page);
  });

  test('it hides while a side pane or the activity panel is open, but not for a closed one', async ({ claude }) => {
    const { page } = claude;
    await claude.resize(1500);
    await claude.save(settings('paper', { paper: { width: 560 } }));
    await claude.open('chat', { activity: true, sidePane: true });
    await expectHidden(page);
    const [activity, side] = [page.locator('[data-testid=activity-panel]'), page.locator('[data-testid=chat-side-pane]')];
    await side.evaluate((el) => el.remove());
    await page.waitForTimeout(1100);
    await expectHidden(page);
    await activity.evaluate((el) => el.setAttribute('inert', ''));
    await expect(activity).toBeHidden();
    await expectCorner(page);
    await activity.evaluate((el) => el.removeAttribute('inert'));
    await expectHidden(page);
  });

  test('it moves with the message box when a long text makes it grow, in the same frame', async ({ claude }) => {
    const { page } = claude;
    await claude.resize(1500);
    await openWide(claude);
    await expectAbove(page);
    const gaps = await page.evaluate(async () => {
      const button = document.querySelector('#ct-panel')!.shadowRoot!.querySelector('.open')!;
      const box = document.querySelector('[data-cds=ChatComposer]')!;
      const row = document.querySelector<HTMLElement>('.composer-row')!;
      // After the frame's own work, so what is measured is what was painted.
      const painted = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
      const seen = [];
      for (const height of [60, 140, 300, 28]) {
        row.style.height = `${height}px`;
        await painted();
        seen.push(box.getBoundingClientRect().top - button.getBoundingClientRect().bottom);
      }
      return seen;
    });
    for (const gap of gaps) expect(gap).toBeCloseTo(ROOM, 1);
  });

  test('it finds its place again when its font arrives and changes its width, in the same frame', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('minimal'));
    await claude.resize(1280, 720);
    await claude.open('new');
    await fontsAreLoaded(page);
    await expectCorner(page);
    // Wider letters and narrow ones again, as from another font. The corner is right beside the cards here.
    const places = await page.evaluate(async () => {
      const button = document.querySelector('#ct-panel')!.shadowRoot!.querySelector<HTMLElement>('.open')!;
      const seen = [];
      for (const spacing of ['5px', '0px', '5px', '0px']) {
        button.style.letterSpacing = spacing;
        await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
        seen.push(Math.round(innerHeight - button.getBoundingClientRect().bottom) === 16 ? 'corner' : 'above');
      }
      return seen;
    });
    expect(places).toEqual(['above', 'corner', 'above', 'corner']);
  });

  test('it stays above a notice at the message box, and hides when there is no room left below the title bar', async ({ claude }) => {
    const { page } = claude;
    await claude.resize(1500);
    await openWide(claude, { notice: true });
    const notice = page.locator('[data-testid=notice-region-slot-shift]');
    await expect.poll(async () => (await box(notice)).y - (await box(buttonOf(page))).y - (await box(buttonOf(page))).height, SLOW).toBeCloseTo(ROOM, 1);

    await openWide(claude);
    await claude.resize(1500, 200);
    await expectAbove(page);
    await claude.resize(1500, 160);
    await expectHidden(page);
  });

  test('it finds its place when the message box comes long after the page', async ({ claude }) => {
    const { page } = claude;
    await claude.resize(1500);
    await openWide(claude, {
      script: `const holder = document.querySelector('[data-chat-input-container]'); const parent = holder.parentNode; holder.remove();
        window.bring = () => parent.append(holder);`,
    });
    await expectCorner(page);
    await page.waitForTimeout(1500);
    await page.evaluate(() => (window as unknown as { bring(): void }).bring());
    await expectAbove(page);
  });

  for (const lost of [['composer'], ['composerCard'], ['composer', 'composerCard']] as const) {
    test(`it finds the message box without ${lost.join(' and ')}`, async ({ claude }) => {
      const { page } = claude;
      const without = lost.flatMap((name) => RENAMED[name]);
      const form = page.locator('[data-composer-card-holder]');
      const gap = async () => (await box(form)).y - (await box(buttonOf(page))).y - (await box(buttonOf(page))).height;
      await claude.resize(1500);
      await openWide(claude, { without });
      await expect(buttonOf(page)).toBeVisible();
      await expect.poll(gap, SLOW).toBeCloseTo(ROOM, 1);
      await page.locator('.composer-row').evaluate((row) => (row.style.height = '200px'));
      await expect.poll(gap).toBeCloseTo(ROOM, 1);
      await claude.resize(900);
      await expectHidden(page);
      // Where the cards reach the corner.
      await claude.resize(900, 640);
      await claude.open('new', { without });
      await expect(buttonOf(page)).toBeVisible();
      await expect.poll(gap, SLOW).toBeCloseTo(ROOM, 1);
    });
  }

  test('it never lies over the messages, also when their list is not found', async ({ claude }) => {
    const { page } = claude;
    await claude.resize(900);
    await claude.open('chat', { without: RENAMED.messageList });
    await expectHidden(page);
  });

  test('it follows the page to another page, and a change of the width', async ({ claude }) => {
    const { page } = claude;
    await claude.resize(1500);
    await openWide(claude);
    await expectAbove(page);
    await claude.goTo('new');
    await expectCorner(page);
    await claude.goTo('chat');
    await expectAbove(page);
    await claude.goTo('other');
    await expectCorner(page);

    await claude.save(settings('paper'));
    await claude.open('chat');
    await expectCorner(page);
    await openPanel(claude);
    await control(page, 'Chat width').fill('1100');
    await close(page).click();
    await expectHidden(page);
    await claude.save(settings('paper', { paper: { width: 700 } }));
    await expectCorner(page);
  });

  test('looking for its place never sends the page an error', async ({ claude }) => {
    const { page } = claude;
    await claude.open('chat', { script: "window.errors = []; addEventListener('error', (event) => errors.push(event.message));" });
    await expect(buttonOf(page)).toBeVisible();
    for (const kind of ['new', 'chat', 'other', 'new'] as const) {
      await claude.goTo(kind);
      await expect(buttonOf(page)).toBeVisible();
    }
    // As when claude.ai draws everything again.
    await page.evaluate(async () => {
      for (let i = 0; i < 5; i++) {
        document.body.replaceWith(document.body.cloneNode(true));
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      }
    });
    expect(await page.evaluate(() => (window as unknown as { errors: string[] }).errors)).toEqual([]);
  });

  test("it is under claude.ai's menus and under a sidebar over the page, but over the page", async ({ claude }) => {
    const { page } = claude;
    await claude.resize(600, 800);
    await claude.open('new');
    await expectCorner(page);
    const { x, y, width, height } = await box(buttonOf(page));
    const onTop = () => page.evaluate(([left, top]) => (document.elementFromPoint(left!, top!) as HTMLElement).closest('#ct-panel, .dframe-sidebar, #menu')?.id, [x + width / 2, y + height / 2]);
    expect(await onTop()).toBe('ct-panel');
    const sidebar = await page.addStyleTag({ content: '.dframe-sidebar{translate:0 !important;visibility:visible !important}' });
    await page.locator('.dframe-sidebar').evaluate((el) => el.removeAttribute('inert'));
    expect(await onTop()).toBe('');
    await sidebar.evaluate((el: HTMLElement) => el.remove());
    expect(await onTop()).toBe('ct-panel');
    await page.evaluate(() => {
      const menu = document.createElement('div');
      menu.id = 'menu';
      menu.setAttribute('style', 'position:fixed;inset:50% 0 0 50%;z-index:10');
      document.body.append(menu);
    });
    expect(await onTop()).toBe('menu');
  });

  test('it looks for its place once a second at most, not for each streamed word, and never in a hidden tab', async ({ claude }) => {
    const { page } = claude;
    await claude.resize(1500);
    await claude.open('chat');
    await expectCorner(page);
    // By then the page has been checked for missing parts, which asks for the message box too.
    await page.waitForTimeout(3000);
    const row = rowHtml({ from: 'claude', html: '<p>A streamed line.</p>' }, 9);
    await page.evaluate((markup) => {
      const list = document.querySelector('[data-rocksteady-sizer]')!;
      setInterval(() => list.insertAdjacentHTML('beforeend', markup), 50);
    }, row);
    await claude.inExtension(() => {
      const world = globalThis as unknown as { looked: number };
      world.looked = 0;
      const { querySelector } = Document.prototype;
      Document.prototype.querySelector = function (this: Document, selector: string) {
        if (selector === '[data-cds=ChatComposer]') world.looked++;
        return querySelector.call(this, selector);
      } as typeof querySelector;
    });
    const looked = () => claude.inExtension(() => (globalThis as unknown as { looked: number }).looked);
    const from = Date.now();
    await page.waitForTimeout(3300);
    const times = await looked();
    expect(times).toBeGreaterThanOrEqual(2);
    expect(times).toBeLessThanOrEqual(Math.ceil((Date.now() - from) / 1000));

    const setHidden = (hidden: boolean) =>
      hidden
        ? claude.inExtension(() => {
            Object.defineProperty(document, 'hidden', { configurable: true, value: true });
            document.dispatchEvent(new Event('visibilitychange'));
          })
        : claude.inExtension(() => {
            delete (document as { hidden?: boolean }).hidden;
            document.dispatchEvent(new Event('visibilitychange'));
          });
    await setHidden(true);
    const atHiding = await looked();
    await page.waitForTimeout(2200);
    expect(await looked()).toBe(atHiding);
    await setHidden(false);
    expect(await looked()).toBeGreaterThan(atHiding);
  });
});

test.describe('living next to the page', () => {
  test('the panel and the button come back when the page removes them, and so does the scene', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper'));
    await claude.open('new');
    await expect(buttonOf(page)).toBeVisible();
    await page.evaluate(() => {
      const world = window as unknown as { added: number };
      world.added = 0;
      new MutationObserver((list) => list.forEach((change) => (world.added += change.addedNodes.length))).observe(document.documentElement, { childList: true });
      document.querySelector('#ct-panel')!.remove();
      document.querySelector('#ct-scene')!.remove();
    });
    await expect(buttonOf(page)).toBeVisible();
    await expect(page.locator('#ct-scene')).toHaveCount(1);
    await openPanel(claude);
    await hostOf(page).evaluate((el) => el.remove());
    await expect(panelOf(page)).toBeVisible();
    await theme(page, 'dunes').click();
    await expect(html(page)).toHaveAttribute('data-ct', 'dunes');
    await page.waitForTimeout(1500);
    // Each came back as often as it was taken away.
    expect(await page.evaluate(() => (window as unknown as { added: number }).added)).toBe(3);
  });

  test('it stays open while the page navigates', async ({ claude }) => {
    const { page } = claude;
    await claude.open('chat');
    await openPanel(claude);
    await claude.goTo('new');
    await claude.goTo('other');
    await expect(panelOf(page)).toBeVisible();
    await expect(buttonOf(page)).toBeHidden();
    await page.keyboard.press('Escape');
    await expect(buttonOf(page)).toBeVisible();
  });

  test('after an error the panel and the button are gone, keys reach the page, and the toolbar icon saves the report', async ({ claude }) => {
    const { page } = claude;
    const errors = errorsOf(page);
    await claude.open('chat');
    await openPanel(claude);
    await claude.inExtension(() => {
      Element.prototype.toggleAttribute = () => {
        throw new Error('made up');
      };
    });
    await close(page).click();
    await expect(hostOf(page)).toHaveCount(0);
    await expect(html(page)).not.toHaveAttribute('data-ct');
    expect(errors).toHaveLength(1);
    const [download] = await Promise.all([page.waitForEvent('download'), claude.clickToolbarIcon()]);
    expect(download.suggestedFilename()).toBe('claude-themes-report.txt');
    await claude.save(settings('paper'));
    await page.waitForTimeout(1500);
    await expect(hostOf(page)).toHaveCount(0);
    await messageBox(page).click();
    await page.keyboard.type('ok');
    await expect(messageBox(page)).toHaveText('ok');
  });
});
