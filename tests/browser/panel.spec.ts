import type { Locator, Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { contrast, type Hex, parseHex } from '../../src/color';
import { MATERIALS, type Material } from '../../src/material';
import { shades } from '../../src/page/variables';
import { LIMITS } from '../../src/settings';
import { defaultLook, themes } from '../../src/themes';
import { PICTURE_IDS } from '../../src/pictures';
import { THEME_IDS, type ThemeId } from '../../src/themes/types';
import { test, expect, fontsAreLoaded, LAYOUT_THEMES, pixels, RENAMED, rgb, rowHtml, type ClaudePage, type PageOptions } from './claude';

const SLOW = { timeout: 15_000 };
/** How wide the panel is where there is room. */
const PANEL = 352;
test.describe.configure({ timeout: 90_000 });

const settings = (theme: ThemeId, tweaks: object = {}, on = true, material: Material = 'solid') => ({ on, theme, material, floating: false, tweaks });
const OFF = settings('paper', {}, false);

const panelOf = (page: Page) => page.getByRole('complementary', { name: 'Theme settings' });
const buttonOf = (page: Page) => page.getByRole('button', { name: 'Theme', exact: true });
const hostOf = (page: Page) => page.locator('#ct-panel');
const html = (page: Page) => page.locator('html');
const messageBox = (page: Page) => page.getByRole('textbox', { name: 'Message' });
const theme = (page: Page, id: ThemeId) => panelOf(page).getByRole('button', { name: themes[id].name, exact: true });
/** The switch that turns themes on and off. */
const onOff = (page: Page) => panelOf(page).getByRole('switch', { name: 'Themes', exact: true });
type Tab = 'Themes' | 'Adjust';
const tab = (page: Page, name: Tab) => panelOf(page).getByRole('tab', { name, exact: true });
const choice = (page: Page, group: 'Panels' | 'Shape', name: string) => panelOf(page).getByRole('group', { name: group }).getByRole('button', { name, exact: true });
const undo = (page: Page, label: string) => panelOf(page).getByRole('button', { name: `${label}: back to the theme's own`, exact: true });
const reset = (page: Page) => panelOf(page).getByRole('button', { name: /^Reset / });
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

const openPanel = async (claude: ClaudePage, name?: Tab) => {
  await claude.clickToolbarIcon();
  await expect(panelOf(claude.page)).toBeVisible();
  if (name) await tab(claude.page, name).click();
};
/** Another theme, from the Adjust tab and back to it. */
const switchTo = async (page: Page, id: ThemeId) => {
  await tab(page, 'Themes').click();
  await theme(page, id).click();
  await tab(page, 'Adjust').click();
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
    await panelOf(page).getByText('same in all themes').click();
    await claude.clickToolbarIcon();
    await expect(messageBox(page)).toBeFocused();
  });

  test('the chosen theme is in view when the panel opens, and when its tab opens', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('sand'));
    await claude.open('new');
    await openPanel(claude);
    await expect(theme(page, 'sand')).toBeInViewport({ ratio: 1 });
    // With room for the ring around it.
    const [chosen, list] = [(await theme(page, 'sand').boundingBox())!, (await panelOf(page).locator('.themes').boundingBox())!];
    expect(list.y + list.height - chosen.y - chosen.height).toBeGreaterThanOrEqual(5);
    await tab(page, 'Adjust').click();
    await claude.save(settings('ember'));
    await expect(reset(page)).toHaveText('Reset Red clouds');
    await tab(page, 'Themes').click();
    await expect(theme(page, 'ember')).toBeInViewport({ ratio: 1 });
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

  test('the focus goes to the saved theme when another tab turns themes off and the control that has it is gone', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper'));
    await claude.open('chat');
    await openPanel(claude);
    const turnOff = async () => {
      await claude.save(OFF);
      await expect(onOff(page)).not.toBeChecked();
    };
    const turnOn = async () => {
      await claude.save(settings('paper'));
      await expect(onOff(page)).toBeChecked();
    };
    const parts: [Tab, string, Locator][] = [
      ...['Chat width', 'Font', 'Custom accent'].map((label): [Tab, string, Locator] => ['Adjust', label, control(page, label)]),
      ['Themes', 'a look', choice(page, 'Panels', 'Glass')],
      ['Themes', 'a shape', choice(page, 'Shape', 'Floating')],
    ];
    for (const [name, label, part] of parts) {
      await tab(page, name).click();
      await part.focus();
      await turnOff();
      expect(await focused(page), label).toBe('Paper');
      await turnOn();
    }
    // A control that stays keeps it, and so does the page.
    for (const [name, part] of [['Close', close(page)], ['Adjust', tab(page, 'Adjust')]] as const) {
      await part.focus();
      await turnOff();
      expect(await focused(page)).toBe(name);
      await turnOn();
    }
    await messageBox(page).focus();
    await turnOff();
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

test.describe('tabs', () => {
  test('it starts with the themes, and keeps its tab while the page stays', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper'));
    await claude.open('chat');
    await openPanel(claude);
    await expect(tab(page, 'Themes')).toHaveAttribute('aria-selected', 'true');
    await theme(page, 'aurora').click();
    await expect(html(page)).toHaveAttribute('data-ct', 'aurora');
    await expect(theme(page, 'aurora')).toBeVisible();
    const before = await panelOf(page).boundingBox();
    await tab(page, 'Adjust').click();
    await expect(tab(page, 'Adjust')).toHaveAttribute('aria-selected', 'true');
    await expect(tab(page, 'Themes')).toHaveAttribute('aria-selected', 'false');
    await expect(theme(page, 'aurora')).toBeHidden();
    await expect(panelOf(page).getByRole('tabpanel', { name: 'Adjust' })).toBeVisible();
    await expect(panelOf(page).getByRole('tabpanel')).toHaveCount(1);
    expect(await panelOf(page).boundingBox()).toEqual(before);

    await close(page).click();
    await openPanel(claude);
    await expect(control(page, 'Motion')).toBeVisible();
    expect(await focused(page)).toBe('Adjust');
    await claude.goTo('new');
    await expect(control(page, 'Motion')).toBeVisible();

    await page.reload();
    await expect(html(page)).toHaveAttribute('data-ct');
    await openPanel(claude);
    await expect(theme(page, 'aurora')).toBeVisible();
  });

  test('the arrow keys, Home and End go from tab to tab, and the Tab key only stops at the open one', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper'));
    await claude.open('chat');
    await openPanel(claude);
    await tab(page, 'Themes').focus();
    for (const [key, name] of [['ArrowRight', 'Adjust'], ['ArrowRight', 'Themes'], ['ArrowLeft', 'Adjust'], ['ArrowLeft', 'Themes'], ['End', 'Adjust'], ['Home', 'Themes']] as const) {
      await page.keyboard.press(key);
      await expect(tab(page, name), key).toBeFocused();
      await expect(tab(page, name), key).toHaveAttribute('aria-selected', 'true');
    }
    // With another key held down it is not ours.
    await page.keyboard.press('Shift+ArrowRight');
    await expect(tab(page, 'Themes')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Tab');
    await expect(onOff(page)).toBeFocused();

    await onOff(page).click();
    await tab(page, 'Themes').focus();
    await page.keyboard.press('ArrowRight');
    await expect(tab(page, 'Themes')).toBeFocused();
    await expect(theme(page, 'paper')).toBeVisible();
  });
});

test.describe('off', () => {
  const text = "Themes are off, so claude.ai looks as usual. Pick a theme to turn them back on. The Claude themes icon in Chrome's toolbar opens this panel.";

  test('Off, close, the toolbar icon and Aurora: the page has its earlier tweaks again', async ({ claude }) => {
    const { page } = claude;
    const saved = { aurora: { accent: '#a9a4f5' }, paper: { width: 600 } };
    await claude.save(settings('aurora', saved));
    await claude.open('chat');
    await openPanel(claude);
    await expect(onOff(page)).toBeChecked();
    await expect(onOff(page)).toHaveText('On');
    await expect(panelOf(page).getByText(text)).toBeHidden();
    await tab(page, 'Adjust').click();

    await onOff(page).click();
    await expect(html(page)).not.toHaveAttribute('data-ct');
    await expect(onOff(page)).not.toBeChecked();
    await expect(onOff(page)).toHaveText('Off');
    await expect(onOff(page)).toBeFocused();
    await expect(tab(page, 'Adjust')).toBeDisabled();
    await expect(panelOf(page).locator('.themes [aria-pressed=true]')).toHaveCount(0);
    await expect(panelOf(page).getByText(text)).toBeVisible();
    // Greyed out, and a click does not reach them.
    await expect(panelOf(page).locator('section')).toHaveCSS('opacity', '0.4');
    await choice(page, 'Panels', 'Glass').click({ force: true });
    expect(await savedIn(page)).toEqual(settings('aurora', saved, false));
    // The tab takes the focus, so the next key press does not go to the page.
    await tab(page, 'Adjust').click({ force: true });
    expect(await focused(page)).toBe('Adjust');
    await expect(control(page, 'Motion')).toBeHidden();
    await expect(theme(page, 'aurora')).toBeVisible();

    await close(page).click();
    await expect(hostOf(page)).toHaveCount(0);
    expect(await page.evaluate(() => [...document.documentElement.children].map((el) => el.tagName))).toEqual(['HEAD', 'BODY']);

    // On the theme that the switch would bring back.
    await openPanel(claude);
    expect(await focused(page)).toBe('Aurora');
    await theme(page, 'aurora').click();
    await expect(html(page)).toHaveAttribute('data-ct', 'aurora');
    expect(await variable(page, '--cds-fill-brand')).toBe('#a9a4f5');
    expect(await savedIn(page)).toEqual(settings('aurora', saved));
    await expect(tab(page, 'Adjust')).toBeEnabled();

    // The switch brings the same theme back.
    await onOff(page).click();
    await expect(html(page)).not.toHaveAttribute('data-ct');
    await onOff(page).click();
    await expect(html(page)).toHaveAttribute('data-ct', 'aurora');
  });

  test('Reset does nothing while it is greyed out, by mouse and by keyboard', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('aurora'));
    await claude.open('chat');
    await openPanel(claude, 'Adjust');
    await expect(reset(page)).toBeDisabled();
    // It takes the focus, but a real click would wait until it is enabled.
    await reset(page).click({ force: true });
    expect(await focused(page)).toBe('Reset Aurora');
    for (const key of ['Enter', 'Space']) await page.keyboard.press(key);
    expect(await savedIn(page)).toEqual(settings('aurora'));
    await control(page, 'Chat width').fill('600');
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
  const survives = async (claude: ClaudePage, check: () => Promise<void>, name: Tab = 'Adjust') => {
    await check();
    // Saving takes up to 200ms, and the page's own copy would hide that it is missing.
    await claude.page.waitForTimeout(400);
    await claude.page.evaluate(() => localStorage.removeItem('claude-themes'));
    await claude.page.reload();
    await expect(html(claude.page)).toHaveAttribute('data-ct');
    await check();
    await openPanel(claude, name);
  };
  const undos = (page: Page) => panelOf(page).locator('.undo').filter({ visible: true });

  test('theme, accent, custom accent, font and width change the page at once, and survive a reload', async ({ claude }) => {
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
    expect(await savedIn(page)).toEqual(settings('paper', { paper: { accent: '#123456', font: 'literata', width: 600 } }, true, 'tint'));
  });

  test('a look and a shape change the page at once, survive a reload, and are the same in another theme', async ({ claude }) => {
    const { page } = claude;
    const sidebar = async () => (await page.locator('.dframe-sidebar').boundingBox())?.x;
    const box = () => claude.style('[data-cds=ChatComposer]', 'backdrop-filter');
    await claude.save(settings('paper', { paper: { width: 600 } }));
    await claude.open('chat');
    await openPanel(claude);
    await expect(choice(page, 'Panels', 'Solid')).toHaveAttribute('aria-pressed', 'true');
    await expect(choice(page, 'Shape', 'Edge to edge')).toHaveAttribute('aria-pressed', 'true');
    expect(await box()).toBe('none');

    await choice(page, 'Panels', 'Frosted').click();
    await survives(claude, () => expect.poll(box).toContain('blur('), 'Themes');
    await choice(page, 'Shape', 'Floating').click();
    await survives(claude, () => expect.poll(sidebar).toBe(10), 'Themes');
    for (const [group, name, pressed] of [['Panels', 'Frosted', true], ['Panels', 'Solid', false], ['Shape', 'Floating', true], ['Shape', 'Edge to edge', false]] as const) {
      await expect(choice(page, group, name)).toHaveAttribute('aria-pressed', `${pressed}`);
    }
    await theme(page, 'dunes').click();
    await expect(html(page)).toHaveAttribute('data-ct', 'dunes');
    expect(await box()).toContain('blur(');
    expect(await sidebar()).toBe(10);
    expect(await savedIn(page)).toEqual({ ...settings('dunes', { paper: { width: 600 } }, true, 'frost'), floating: true });
  });

  test('in Bare the shape is greyed out and does nothing, and it is back with the next look', async ({ claude }) => {
    const { page } = claude;
    const sidebar = async () => (await page.locator('.dframe-sidebar').boundingBox())?.x;
    await claude.save({ ...settings('paper', {}, true, 'bare'), floating: true });
    await claude.open('chat');
    await openPanel(claude);
    for (const name of ['Edge to edge', 'Floating']) await expect(choice(page, 'Shape', name)).toBeDisabled();
    await choice(page, 'Shape', 'Edge to edge').click({ force: true });
    await page.keyboard.press('Enter');
    expect(await savedIn(page)).toMatchObject({ material: 'bare', floating: true });
    expect(await sidebar()).toBe(0);
    await choice(page, 'Panels', 'Tint').click();
    await expect(choice(page, 'Shape', 'Floating')).toBeEnabled();
    await expect.poll(sidebar).toBe(10);
  });

  test('a changed row has a button that puts it back, and only that one', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper', { dunes: { width: 900 } }));
    await claude.open('chat');
    await openPanel(claude, 'Adjust');
    const { dim, width, accents } = themes.paper.defaults;
    const rows: { label: string; change(): Promise<unknown>; control?: string; own: string }[] = [
      { label: 'Motion', change: () => control(page, 'Motion').fill('1.5'), own: await control(page, 'Motion').inputValue() },
      { label: 'Dim', change: () => control(page, 'Dim').fill('0.5'), own: `${dim}` },
      { label: 'Behind text', change: () => control(page, 'Behind text').fill('0.9'), own: '0.38' },
      { label: 'Accent', change: () => control(page, 'Custom accent').fill('#123456'), control: 'Custom accent', own: accents[0] },
      { label: 'Font', change: () => control(page, 'Font').selectOption('mono'), own: 'theme' },
      { label: 'Chat width', change: () => control(page, 'Chat width').fill('600'), own: `${width}` },
    ];
    await expect(undos(page)).toHaveCount(0);
    for (const { label, change } of rows) {
      await change();
      await expect(undo(page, label), label).toBeVisible();
    }
    await expect(undos(page)).toHaveCount(rows.length);
    for (const [i, { label, control: name = label, own }] of rows.entries()) {
      await undo(page, label).click();
      await expect(undo(page, label), label).toBeHidden();
      await expect(control(page, name), label).toHaveValue(own);
      // The button is gone, and the next key press must not go to the page.
      expect(await focused(page), label).toBe(label === 'Accent' ? `Accent 1, ${accents[0]}` : label);
      await expect(undos(page)).toHaveCount(rows.length - 1 - i);
    }
    expect((await savedIn(page)).tweaks.dunes).toEqual({ width: 900 });
    expect((await savedIn(page)).tweaks.paper ?? {}).toEqual({});
  });

  test("only what differs from the theme is saved, so a value moved back to the theme's own is gone", async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper'));
    await claude.open('chat');
    await openPanel(claude, 'Adjust');
    const { dim, width } = themes.paper.defaults;
    for (const [label, away, back] of [['Dim', 0.4, dim], ['Chat width', 600, width], ['Behind text', 0.9, 0.38]] as const) {
      await control(page, label).fill(`${away}`);
      await expect(undo(page, label)).toBeVisible();
      await control(page, label).fill(`${back}`);
      await expect(undo(page, label)).toBeHidden();
    }
    await expect(reset(page)).toBeDisabled();
    expect((await savedIn(page)).tweaks.paper ?? {}).toEqual({});
  });

  test("values that an earlier version saved although they are the theme's own do not count as changes", async ({ claude }) => {
    const { page } = claude;
    const { dim, width, accents } = themes.aurora.defaults;
    await claude.save(settings('aurora', { aurora: { dim, width, accent: accents[0], font: 'theme', motion: 1 } }));
    await claude.open('chat');
    await openPanel(claude, 'Adjust');
    await expect(undos(page)).toHaveCount(0);
    await expect(reset(page)).toBeDisabled();
    // For someone who asked for less motion, it is one.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(undo(page, 'Motion')).toBeVisible();
    await expect(undos(page)).toHaveCount(1);
  });

  test('a slider that is still moving does not bring back what Reset has cleared', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper', { paper: { width: 600 } }));
    await claude.open('chat');
    await openPanel(claude, 'Adjust');
    await control(page, 'Dim').evaluate((input: HTMLInputElement) => {
      input.value = '0.5';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      (input.getRootNode() as ShadowRoot).querySelector<HTMLElement>('.quiet')!.click();
    });
    await page.waitForTimeout(300);
    await expect(reset(page)).toBeDisabled();
    expect((await savedIn(page)).tweaks.paper ?? {}).toEqual({});
  });

  test('motion stays on for someone who asked for less motion, once they turn it on', async ({ claude }) => {
    const { page } = claude;
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await claude.save(settings('aurora'));
    await claude.open('chat');
    await openPanel(claude, 'Adjust');
    await expect(control(page, 'Motion')).toHaveValue('0');
    await control(page, 'Motion').fill('1');
    await expect.poll(async () => (await savedIn(page)).tweaks).toEqual({ aurora: { motion: 1 } });
    await survives(claude, () => expect(html(page)).toHaveAttribute('data-ct', 'aurora'));
    await expect(control(page, 'Motion')).toHaveValue('1');
    await control(page, 'Motion').fill('0');
    await expect(undo(page, 'Motion')).toBeHidden();
  });

  test('Behind panels is there where something shows through, and keeps its difference in another look', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper'));
    await claude.open('chat');
    await openPanel(claude, 'Adjust');
    const choose = async (name: string) => {
      await tab(page, 'Themes').click();
      await choice(page, 'Panels', name).click();
      await tab(page, 'Adjust').click();
    };
    const sidebar = () => variable(page, '--ct-side');
    await expect(control(page, 'Behind panels')).toBeHidden();
    await choose('Tint');
    await expect(control(page, 'Behind panels')).toHaveValue('0.42');
    const before = await sidebar();
    await control(page, 'Behind panels').fill('0.6');
    await expect.poll(sidebar).not.toBe(before);
    expect((await savedIn(page)).tweaks).toEqual({ paper: { behind: 0.18 } });
    await choose('Glass');
    await expect(control(page, 'Behind panels')).toHaveValue('0.78');
    await choose('Bare');
    await expect(control(page, 'Behind panels')).toBeHidden();
    await choose('Tint');
    await undo(page, 'Behind panels').click();
    await expect(control(page, 'Behind panels')).toHaveValue('0.42');
    await expect.poll(sidebar).toBe(before);
  });

  test('Behind text ends in Bare where nothing is left between the text and the calmer background', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper', { paper: { through: 0.9 } }, true, 'bare'));
    await claude.open('chat');
    await openPanel(claude, 'Adjust');
    await expect(control(page, 'Behind text')).toHaveAttribute('max', '0.75');
    await expect(control(page, 'Behind text')).toHaveAttribute('aria-valuetext', '75% of the background shows');
    await tab(page, 'Themes').click();
    await choice(page, 'Panels', 'Tint').click();
    await tab(page, 'Adjust').click();
    await expect(control(page, 'Behind text')).toHaveValue('0.9');
    await expect(control(page, 'Behind text')).toHaveAttribute('max', '1');
  });

  test('the previews of the looks show the chosen theme', async ({ claude }) => {
    const { page } = claude;
    /** The average color of a canvas. */
    const average = (selector: string) =>
      page.evaluate((at) => {
        const canvas = document.querySelector('#ct-panel')!.shadowRoot!.querySelector<HTMLCanvasElement>(at)!;
        const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
        return [0, 1, 2].map((channel) => data.filter((_, i) => i % 4 === channel).reduce((sum, value) => sum + value, 0) / (data.length / 4));
      }, selector);
    await claude.save(settings('paper'));
    await claude.open('chat');
    await openPanel(claude);
    await expect(panelOf(page).locator('.looks canvas')).toHaveCount(MATERIALS.length);
    for (const id of ['paper', 'dunes', 'mono'] as const) {
      await theme(page, id).click();
      const at = THEME_IDS.indexOf(id);
      await expect.poll(async () => (await thumbnails(page))[at]!.colors, SLOW).toBeGreaterThan(2);
      const expected = await average(`.theme:nth-child(${at + 1}) canvas`);
      for (const material of MATERIALS) {
        // Cut off a little more at the sides than the large one.
        for (const [i, value] of (await average(`.${material} canvas`)).entries()) expect(Math.abs(value - expected[i]!), `${material} on ${id}`).toBeLessThan(12);
      }
    }
  });

  test('there is no choice of background', async ({ claude }) => {
    const { page } = claude;
    await claude.open('chat');
    await openPanel(claude, 'Adjust');
    await expect(panelOf(page).getByRole('combobox')).toHaveCount(1);
    await expect(control(page, 'Font')).toBeVisible();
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
    await openPanel(claude, 'Adjust');
    await expect.poll(depth, SLOW).toBeGreaterThan(30);
    await control(page, 'Dim').fill('0.9');
    await survives(claude, async () => {
      await expect(page.locator('#ct-scene')).toBeVisible(SLOW);
      await expect.poll(depth, SLOW).toBeLessThan(20);
    });
    await control(page, 'Dim').fill('0');
    await control(page, 'Motion').fill('2');
    await survives(claude, async () => {
      await expect(page.locator('#ct-scene')).toBeVisible(SLOW);
      const before = await page.screenshot({ clip: area });
      await expect.poll(async () => before.equals(await page.screenshot({ clip: area })), SLOW).toBe(false);
    });
    await expect(control(page, 'Motion')).toHaveValue('2');
    expect(await savedIn(page)).toEqual(settings('paper', { paper: { width: 560, motion: 2 } }));
  });

  test('many changes in one frame reach the page once, with the last value', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper'));
    await claude.open('chat');
    await openPanel(claude, 'Adjust');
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

  test('Reset on Aurora leaves Paper, the look and the shape alone', async ({ claude }) => {
    const { page } = claude;
    const shared = { material: 'glass', floating: true };
    await claude.save({ ...settings('aurora', { aurora: { width: 600, accent: '#123456' }, paper: { width: 900 } }), ...shared });
    await claude.open('chat');
    await openPanel(claude, 'Adjust');
    await expect(control(page, 'Chat width')).toHaveValue('600');
    await reset(page).click();
    await expect(reset(page)).toBeDisabled();
    // Still in the panel, or the next key press would go to the page.
    expect(await focused(page)).toBe('Reset Aurora');
    await expect(control(page, 'Chat width')).toHaveValue('720');
    expect(await variable(page, '--cds-fill-brand')).toBe(themes.aurora.defaults.accents[0]);
    expect(await savedIn(page)).toEqual({ ...settings('aurora', { paper: { width: 900 } }), ...shared });
    await switchTo(page, 'paper');
    await expect(reset(page)).toBeEnabled();
    await expect(reset(page)).toHaveText('Reset Paper');
    await expect(control(page, 'Chat width')).toHaveValue('900');
  });

  test('an open panel follows what another tab changes', async ({ claude }) => {
    const { page } = claude;
    await claude.open('chat');
    await openPanel(claude);
    await claude.save({ ...settings('dunes', { dunes: { font: 'mono', width: 1000, dim: 0.5, motion: 1.5, accent: '#cfc08a' } }, true, 'glass'), floating: true });
    await expect(theme(page, 'dunes')).toHaveAttribute('aria-pressed', 'true');
    await expect(choice(page, 'Panels', 'Glass')).toHaveAttribute('aria-pressed', 'true');
    await expect(choice(page, 'Shape', 'Floating')).toHaveAttribute('aria-pressed', 'true');
    await tab(page, 'Adjust').click();
    for (const [label, value] of [['Font', 'mono'], ['Chat width', '1000'], ['Dim', '0.5'], ['Motion', '1.5'], ['Custom accent', '#cfc08a']] as const) {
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
    await openPanel(claude, 'Adjust');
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
    await switchTo(page, 'aurora');
    await expect(control(page, 'Behind text')).toHaveValue('0.42');
    await switchTo(page, 'minimal');
    await expect(control(page, 'Motion')).toBeVisible();
    await expect(control(page, 'Behind text')).toBeHidden();
    await switchTo(page, 'dunes');
    await expect(control(page, 'Behind text')).toHaveValue('0.7');
    await reset(page).click();
    await expect(control(page, 'Behind text')).toHaveValue('0.34');
  });

  test('every control has a name, says its value, and is reached and used with the keyboard', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper', {}, true, 'tint'));
    await claude.open('chat');
    await openPanel(claude);
    const controls = panelOf(page).locator('button, select, input').filter({ visible: true });
    const parts: Record<Tab, string[]> = {
      Themes: [...THEME_IDS.map((id) => themes[id].name), 'Solid', 'Tint', 'Frosted', 'Glass', 'Bare', 'Edge to edge', 'Floating'],
      Adjust: ['Motion', 'Dim', 'Behind text', 'Behind panels', ...themes.paper.defaults.accents.map((color, i) => `Accent ${i + 1}, ${color}`), 'Custom accent', 'Font', 'Chat width', 'Reset Paper'],
    };
    for (const name of ['Themes', 'Adjust'] as const) {
      await tab(page, name).click();
      const names = ['Themes', 'Adjust', 'Themes', 'Close', ...parts[name]];
      await expect(controls).toHaveCount(names.length);
      for (const [i, own] of names.entries()) await expect(controls.nth(i)).toHaveAccessibleName(own);
      // Of the two tabs only the open one is a stop, and the color picker is one.
      for (const own of [name, 'Themes', 'Close', ...parts[name]]) {
        expect(await focused(page)).toBe(own);
        await page.keyboard.press('Tab');
      }
    }

    const [[narrow, wide], [, dimmest], [, fastest]] = [LIMITS.width, LIMITS.dim, LIMITS.motion];
    for (const [label, value, says, shows] of [
      ['Chat width', narrow, '560 pixels', '560'], ['Chat width', wide, '1100 pixels', '1100'], ['Dim', 0.3, '30%', '30%'], ['Dim', dimmest, '90%', '90%'],
      ['Behind text', 0, '0% of the background shows', '0%'], ['Behind text', 1, '100% of the background shows', '100%'], ['Behind panels', 0.5, '50% of the background shows', '50%'],
      ['Motion', 0, 'Still', 'Still'], ['Motion', fastest, '2.0x', '2.0x'],
    ] as const) {
      await control(page, label).fill(`${value}`);
      await expect(control(page, label), label).toHaveAttribute('aria-valuetext', says);
      await expect(panelOf(page).locator('.row').filter({ has: page.getByLabel(label, { exact: true }) }).locator('.value'), label).toHaveText(shows);
    }
    await reset(page).click();

    await control(page, 'Chat width').focus();
    await page.keyboard.press('ArrowRight');
    await expect(control(page, 'Chat width')).toHaveValue('740');
    await expect(page.locator('[data-testid=transcript-row]').first()).toHaveCSS('width', '740px');
    await control(page, 'Font').focus();
    await page.keyboard.press('f');
    await expect(control(page, 'Font')).toHaveValue('figtree');
    await tab(page, 'Themes').click();
    await theme(page, 'aurora').focus();
    await page.keyboard.press('Enter');
    await expect(html(page)).toHaveAttribute('data-ct', 'aurora');
    await theme(page, 'dunes').focus();
    await page.keyboard.press('Space');
    await expect(html(page)).toHaveAttribute('data-ct', 'dunes');
    await choice(page, 'Panels', 'Glass').focus();
    await page.keyboard.press('Space');
    await expect(choice(page, 'Panels', 'Glass')).toHaveAttribute('aria-pressed', 'true');
    await onOff(page).focus();
    await page.keyboard.press('Space');
    await expect(html(page)).not.toHaveAttribute('data-ct');
  });
});

test('the text on the tabs and the shapes is readable in every theme', async ({ claude }) => {
  const { page } = claude;
  await claude.open('new');
  await openPanel(claude);
  for (const id of THEME_IDS) {
    await theme(page, id).click();
    await expect(html(page)).toHaveAttribute('data-ct', id);
    for (const part of [tab(page, 'Adjust'), choice(page, 'Shape', 'Floating')]) {
      const [color, behind] = await part.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el.parentElement!).backgroundColor] as const);
      expect(contrast(rgb(color), rgb(behind)), id).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test.describe('custom accents', () => {
  for (const [id, accent] of [['aurora', '#000000'], ['paper', '#ffffff']] as const) {
    test(`${accent} in ${themes[id].name} keeps links, the send button and the panel readable`, async ({ claude }) => {
      const { page } = claude;
      const { colors } = themes[id];
      await claude.save(settings(id));
      await claude.open('chat', { messages: [{ from: 'claude', html: '<p>A <a href="/x" style="color:var(--cds-text-link-color)">link</a></p>' }] });
      await openPanel(claude, 'Adjust');
      await control(page, 'Custom accent').fill(accent);
      await expect.poll(() => variable(page, '--cds-fill-brand')).toBe(accent);
      const link = rgb(await claude.style('article a', 'color'));
      for (const surface of [colors.sheet!, colors.bg, colors.menu]) expect(contrast(link, parseHex(surface))).toBeGreaterThanOrEqual(4.5);
      const send = '[aria-label=Send]';
      expect(await claude.style(send, 'background-color')).toBe(css(accent));
      expect(contrast(rgb(await claude.style(send, 'color')), parseHex(accent))).toBeGreaterThanOrEqual(4.5);
      await tab(page, 'Themes').click();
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
    await tab(page, 'Themes').focus();
    await page.keyboard.press('ArrowRight');
    await control(page, 'Font').focus();
    await page.keyboard.press('l');
    await expect(control(page, 'Font')).toHaveValue('literata');
    await page.keyboard.press('ArrowDown');
    await expect(control(page, 'Font')).toHaveValue('mono');
    await control(page, 'Dim').focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('PageUp');
    await page.keyboard.press('End');
    await expect(control(page, 'Dim')).toHaveValue('0.9');
    await control(page, 'Custom accent').focus();
    await page.keyboard.type('123');
    for (const keys of ['Control+V', 'Control+X', 'Control+C', 'Tab']) await page.keyboard.press(keys);
    for (const name of NAMES) {
      await control(page, 'Font').evaluate((el, type) => el.dispatchEvent(new Event(type, { bubbles: true, composed: true, cancelable: true })), name);
    }
    await tab(page, 'Adjust').focus();
    await page.keyboard.press('ArrowLeft');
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
        right: innerWidth - box.right, bottom: innerHeight - box.bottom, width: box.width, height: box.height,
      };
    });
  const labelColor = (page: Page) => panelOf(page).getByText('same in all themes').evaluate((el) => getComputedStyle(el).color);

  test('it follows the theme that is on, and is plain when themes are off', async ({ claude }) => {
    const { page } = claude;
    // Without it nothing slides in, so what is measured is where the panel stays.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await claude.open('chat');
    await openPanel(claude);
    const place = { right: 16, bottom: 16, width: PANEL, height: 640 };
    const fonts = { minimal: 'CT Plex Sans', aurora: 'CT Hanken Grotesk', paper: 'CT Figtree', dunes: 'CT Instrument Sans' };
    for (const id of LAYOUT_THEMES) {
      await theme(page, id).click();
      const { colors, mode, radius } = themes[id];
      expect(await look(page), id).toEqual({ ...place, color: css(colors.text), background: css(colors.menu), font: expect.stringContaining(fonts[id]), scheme: mode, corners: `${radius}px` });
      expect(await labelColor(page)).toBe(css(shades(defaultLook(id)).muted));
      const mark = () => theme(page, id).evaluate((el) => getComputedStyle(el).outlineColor);
      expect(await mark()).toBe(css(shades(defaultLook(id)).accentText));
      await tab(page, 'Adjust').click();
      await control(page, 'Custom accent').fill('#ffffff');
      await expect.poll(() => onOff(page).locator('i').evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(css(shades({ ...defaultLook(id), accent: '#ffffff' }).accentText));
      await control(page, 'Font').selectOption('mono');
      await expect.poll(async () => (await look(page)).font).toContain('CT Plex Mono');
      await tab(page, 'Themes').click();
    }
    await onOff(page).click();
    const { colors } = themes.dunes;
    expect(await look(page)).toMatchObject({ ...place, color: css(colors.text), background: css(colors.menu), font: 'system-ui, sans-serif' });
  });

  test('in a small window it keeps 16px of room and scrolls inside', async ({ claude }) => {
    const { page } = claude;
    await claude.resize(500, 400);
    await claude.open('chat');
    await openPanel(claude);
    // It moves a little while it opens.
    await expect.poll(() => panelOf(page).boundingBox()).toMatchObject({ x: 500 - 16 - PANEL, y: 16, width: PANEL, height: 400 - 32 });
    /** Each part can be scrolled into view, between the top row and the end of the panel. */
    const expectReached = async (part: Locator) => {
      await part.scrollIntoViewIfNeeded();
      const [at, head, all] = [(await part.boundingBox())!, (await close(page).boundingBox())!, (await panelOf(page).boundingBox())!];
      expect(at.y).toBeGreaterThan(head.y + head.height);
      expect(at.y + at.height).toBeLessThanOrEqual(all.y + all.height);
    };
    for (const [width, height] of [[500, 400], [500, 240], [260, 400]] as const) {
      // The last one is narrower than the panel, as with a large page zoom.
      await claude.resize(width, height);
      expect(await panelOf(page).boundingBox()).toMatchObject({ y: 16, width: Math.min(PANEL, width - 32), height: height - 32 });
      for (const [name, last] of [['Themes', choice(page, 'Shape', 'Floating')], ['Adjust', reset(page)]] as const) {
        await tab(page, name).click();
        await expectReached(last);
        for (const part of [panelOf(page), panelOf(page).getByRole('tabpanel')]) expect(await part.evaluate((el) => el.scrollWidth - el.clientWidth), `${name} at ${width}px`).toBe(0);
      }
    }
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
    await switchTo(page, 'aurora');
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
    [...document.querySelector('#ct-panel')!.shadowRoot!.querySelectorAll<HTMLCanvasElement>('.themes canvas')].map((canvas) => {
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
    await tab(page, 'Adjust').click();
    await control(page, 'Dim').fill('0.9');
    await control(page, 'Custom accent').fill('#ff0000');
    await close(page).click();
    await openPanel(claude, 'Themes');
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
  /** Where the panel and the parts of its top row are. */
  const places = (page: Page) =>
    panelOf(page).evaluate((panel) =>
      [panel, ...panel.querySelectorAll<HTMLElement>('.head button')].map((el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return { x, y, width, height };
      }),
    );
  // Without it nothing slides in, so what is measured is where the panel stays.
  test.beforeEach(({ claude }) => claude.page.emulateMedia({ reducedMotion: 'reduce' }));

  test('one line says it at the bottom of both tabs, and the panel and its top row stay where they are', async ({ claude }) => {
    const { page } = claude;
    await claude.save(settings('paper'));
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
    // Beside the text or below it.
    expect(report.y + report.height / 2).toBeGreaterThan(problem.y);
    const panel = (await panelOf(page).boundingBox())!;
    expect(report.y + report.height).toBeLessThanOrEqual(panel.y + panel.height);
    expect(await places(page)).toEqual(before);
    for (const [name, last] of [['Themes', choice(page, 'Shape', 'Floating')], ['Adjust', reset(page)]] as const) {
      await tab(page, name).click();
      const { y, height } = (await last.boundingBox())!;
      expect(y + height, name).toBeLessThanOrEqual(problem.y);
      await expect(line(page)).toBeVisible();
    }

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
    await choice(page, 'Shape', 'Floating').focus();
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

  test('it is a palette, made of the same as the message box, and solid on other pages', async ({ claude }) => {
    const { page } = claude;
    const style = (name: string) => buttonOf(page).evaluate((el, property) => getComputedStyle(el).getPropertyValue(property), name);
    for (const id of ['minimal', 'paper'] as const) {
      const { colors, radiusSmall } = themes[id];
      for (const material of MATERIALS) {
        await claude.save(settings(id, {}, true, material));
        await claude.open('new');
        await expectCorner(page);
        expect(await box(buttonOf(page)), id).toMatchObject({ width: 36, height: 36 });
        await expect(buttonOf(page).locator('svg path')).toHaveCount(1);
        await expect(buttonOf(page)).toHaveAttribute('title', 'Theme');
        expect([await style('color'), await style('border-radius')], id).toEqual([css(colors.text), `${radiusSmall}px`]);
        for (const name of ['background-color', 'background-image', 'backdrop-filter']) {
          const expected = material === 'solid' && name === 'background-color' ? css(colors.menu) : await claude.style('[data-cds=ChatComposer]', name);
          expect(await style(name), `${name} of ${material} in ${id}`).toBe(expected);
        }
        expect(await style('box-shadow')).toContain('inset');
      }
      await claude.goTo('other');
      await expect.poll(() => style('background-color'), id).toBe(css(colors.menu));
    }
  });

  test('in Bare it has some of the page color behind it over a bright background, on a chat too', async ({ claude }) => {
    const { page } = claude;
    const background = (part: Locator) => part.evaluate((el) => getComputedStyle(el).backgroundColor);
    await claude.save(settings('dunes', {}, true, 'bare'));
    await claude.open('new');
    await expectCorner(page);
    const box = await background(page.locator('[data-cds=ChatComposer]'));
    expect(box).toMatch(/\/ 0\.\d+\)$/);
    expect(await background(buttonOf(page))).toBe(box);
    await claude.open('chat');
    await expectCorner(page);
    expect(await background(buttonOf(page))).toBe(box);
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
    await claude.resize(800, 900);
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
    while ((await roomLeft()) >= ROOM) await claude.resize(800, (windowHeight -= 8));
    expect(await roomLeft()).toBeGreaterThanOrEqual(0);
    await page.waitForTimeout(1100);
    await expectCorner(page);
    await claude.resize(800, 640);
    expect(await roomLeft()).toBeLessThan(0);
    await expectAbove(page);
    // Scrolled, there is no room left below the bar at the top, which has buttons too.
    await claude.resize(800, 420);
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
      await claude.resize(800, 640);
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
    await claude.resize(1480);
    await claude.open('chat');
    await expectCorner(page);
    await openPanel(claude, 'Adjust');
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
