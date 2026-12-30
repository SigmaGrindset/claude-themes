import type { Page } from '@playwright/test';
import { test, expect } from './claude';

test.describe.configure({ timeout: 90_000 });
const SLOW = { timeout: 15_000 };
const paper = (tweaks: object = {}) => ({ on: true, theme: 'paper', tweaks: { paper: tweaks } });

// Chrome names a variable font after its lightest cut, such as "Figtree Light".
const FIGTREE = expect.stringMatching(/^Figtree[^(]*$/);
const LITERATA = expect.stringMatching(/^Literata[^(]*$/);

/** The fonts Chrome really used for the text of an element. */
async function usedFonts(page: Page, selector: string) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument');
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector });
  const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
  await cdp.detach();
  return fonts.map(({ familyName, isCustomFont }) => `${familyName}${isCustomFont ? '' : ' (from the computer)'}`);
}

const letters = (page: Page) =>
  page.evaluate(() => {
    const widthIn = (family: string) => {
      const span = document.createElement('span');
      span.style.cssText = `position:absolute;white-space:nowrap;font:400 40px ${family}`;
      span.textContent = 'č ć ž š đ Č Ć Ž Š Đ';
      document.body.append(span);
      const { width } = span.getBoundingClientRect();
      span.remove();
      return width;
    };
    return { ours: widthIn('"CT Figtree", system-ui, sans-serif'), fallback: widthIn('system-ui, sans-serif') };
  });

const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && message.text().startsWith('Claude themes')) errors.push(message.text());
  });
  return errors;
};

test('č ć ž š đ show in the bundled font, and nothing is asked of another host', async ({ claude }) => {
  const { page } = claude;
  const hosts = new Set<string>();
  page.context().on('request', (request) => hosts.add(new URL(request.url()).host));
  await claude.save(paper());
  await claude.open('chat', { messages: [{ from: 'you', html: '<p id="croatian">č ć ž š đ</p>' }, { from: 'claude', html: '<p><em id="slanted">č ć ž š đ</em> <code>đ</code></p>' }] });
  await expect.poll(() => usedFonts(page, '#croatian'), SLOW).toEqual([FIGTREE]);
  await expect.poll(() => usedFonts(page, '#slanted'), SLOW).toEqual([FIGTREE]);
  const { ours, fallback } = await letters(page);
  expect(Math.abs(ours - fallback)).toBeGreaterThan(2);
  const extension = await claude.inExtension(() => location.host + '|' + chrome.runtime.id);
  const [site, id] = extension.split('|');
  expect([...hosts].filter((host) => host !== site && host !== id)).toEqual([]);
});

test('code is in Plex Mono, and the font weights follow the theme', async ({ claude }) => {
  await claude.save(paper());
  await claude.open('chat');
  await expect.poll(() => usedFonts(claude.page, 'pre code'), SLOW).toEqual(['IBM Plex Mono']);
  expect(await claude.style('html', '--cds-font-axis-wght-body')).toBe('"wght" 400,');
  expect(await claude.style('html', '--cds-font-wght-header')).toBe('"wght" 600');
  expect(await claude.style('html', '--cds-font-weight-control')).toBe('500');
  expect(await claude.style('body', 'font-family')).toBe('"CT Figtree", system-ui, sans-serif');
});

test('a chosen font replaces the theme font, live', async ({ claude }) => {
  await claude.save(paper());
  await claude.open('chat');
  await expect.poll(() => usedFonts(claude.page, 'li'), SLOW).toEqual([FIGTREE]);
  await claude.save(paper({ font: 'literata' }));
  await expect.poll(() => usedFonts(claude.page, 'li'), SLOW).toEqual([LITERATA]);
  await claude.save(paper({ font: 'system' }));
  await expect.poll(() => claude.style('body', 'font-family')).toBe('system-ui, sans-serif');
});

test('a font that does not load leaves the theme on, says so once, and is tried again', async ({ claude }) => {
  const { page } = claude;
  const errors = errorsOf(page);
  await claude.save(paper());
  await claude.open('chat');
  await expect.poll(() => usedFonts(page, 'li'), SLOW).toEqual([FIGTREE]);
  await claude.inExtension(() => {
    const world = globalThis as unknown as { realFetch: typeof fetch };
    world.realFetch = fetch;
    globalThis.fetch = () => Promise.reject(new Error('made up'));
  });
  await claude.save(paper({ font: 'literata' }));
  await expect.poll(() => errors.length).toBe(1);
  expect(errors[0]).toContain('CT Literata');
  await claude.save(paper({ font: 'literata', dim: 0.1 }));
  await expect.poll(() => claude.style('body', 'font-family')).toBe('"CT Literata", Georgia, serif');
  await expect(page.locator('html')).toHaveAttribute('data-ct', 'paper');
  await claude.inExtension(() => void (globalThis.fetch = (globalThis as unknown as { realFetch: typeof fetch }).realFetch));
  await claude.save(paper({ font: 'literata', dim: 0.2 }));
  await expect.poll(() => usedFonts(page, 'li'), SLOW).toEqual([LITERATA]);
  expect(errors).toHaveLength(1);
});
