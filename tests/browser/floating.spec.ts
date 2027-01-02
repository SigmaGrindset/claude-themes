import type { Page } from '@playwright/test';
import { LOST } from '../../src/page/hooks';
import { themes } from '../../src/themes';
import { test, expect, expectBlend, LAYOUT_THEMES, pixels, RENAMED, rgb, type Message } from './claude';
import { boxOf, css, expectEndsAboveBox, openPanels, over, pixel, rowsOfTall, scrollTo, SIDEBAR, TALL, TITLE } from './panels';

test.describe.configure({ timeout: 90_000 });

const PARTS = `${TITLE} > *`;
const SHORT: Message[] = [{ from: 'you', html: '<p>Hi</p>' }];
const card = ({ radius }: { radius: number }) => (radius === 0 ? 0 : Math.min(18, Math.max(8, radius + 4)));
const pill = ({ radius }: { radius: number }) => (radius === 0 ? 0 : Math.min(14, Math.max(6, radius)));

/** Where the layer under the sidebar is in the window, and how round it is. */
const surfaceOf = (page: Page) =>
  page.locator('[data-app-frame] > aside').evaluate((el) => {
    const [place, layer] = [el.getBoundingClientRect(), getComputedStyle(el, '::before')];
    const [top, right, bottom, left] = [layer.top, layer.right, layer.bottom, layer.left].map(parseFloat) as [number, number, number, number];
    return { box: { x: place.x + left, y: place.y + top, width: place.width - left - right, height: place.height - top - bottom }, radius: parseFloat(layer.borderTopLeftRadius), clip: layer.clipPath };
  });

for (const theme of LAYOUT_THEMES) {
  test(`the sidebar of ${theme} is a card, and nothing in it sticks out`, async ({ claude }) => {
    const { page } = claude;
    for (const kind of ['chat', 'other'] as const) {
      await openPanels(claude, theme, { material: 'tint', floating: true, kind });
      const { box, radius, clip } = await surfaceOf(page);
      // In Minimal half of that is the gap around its tiles.
      expect(box, kind).toEqual({ x: 10, y: 10, width: SIDEBAR - 10, height: 780 });
      expect(radius).toBe(card(themes[theme]));
      expect(clip).toBe('none');
      expect(await boxOf(page, '.dframe-sidebar')).toEqual(box);
    }
  });

  test(`the title and the button of ${theme} are cards of their own, with the background between them`, async ({ claude }) => {
    const { page } = claude;
    await openPanels(claude, theme, { material: 'tint', floating: true, options: { messages: SHORT } });
    const bar = await boxOf(page, TITLE);
    const [title, share] = [await boxOf(page, `${PARTS}:first-child`), await boxOf(page, `${PARTS}:last-child`)];
    expect(title).toMatchObject({ x: bar.x + 10, y: bar.y + 12, height: 32 });
    expect(share).toMatchObject({ y: bar.y + 12, height: 32 });
    expect(share.x + share.width).toBe(bar.x + bar.width - 12);
    expect(title.width).toBeLessThan(200);
    for (const { x, y } of [title, share]) {
      // Beside the text, in the middle of the height. The shade is the same above and below.
      const below = rgb(await pixel(page, x + 4, y + 36));
      expectBlend([await pixel(page, x + 4, y + 16)], over(themes[theme].colors.side, below, theme), 2);
    }
    const between = (y: number) => pixel(page, title.x + title.width + 60, y);
    // Chrome mixes two nearby colors in a pattern of 8 pixels.
    expect(await between(bar.y + 26)).toBe(await between(bar.y + 2));
    for (const part of ['first', 'last']) expect(await claude.style(`${PARTS}:${part}-child`, 'border-top-left-radius')).toBe(`${pill(themes[theme])}px`);
  });

  for (const material of ['solid', 'tint', 'frost', 'glass'] as const) {
    test(`messages of ${theme} end below the title and above the message box in ${material}`, async ({ claude }) => {
      const { page } = claude;
      await openPanels(claude, theme, { material, floating: true, options: { messages: TALL } });
      await scrollTo(page, 0.5);
      await expectEndsAboveBox(page);
      const bar = await boxOf(page, TITLE);
      const { first } = await rowsOfTall(page);
      expect(first).toBeGreaterThanOrEqual(bar.y + 52);
      expect(first).toBeLessThan(bar.y + 52 + 20);
    });
  }
}

for (const material of ['solid', 'tint', 'frost', 'glass'] as const) {
  test(`no strip shows above the title in ${material}`, async ({ claude }) => {
    const { page } = claude;
    await openPanels(claude, 'paper', { material, floating: true, options: { messages: SHORT } });
    const column = (await pixels(page, { x: 858, y: 0, width: 1, height: 64 })).flat();
    expect(column.slice(8)).toEqual(column.slice(0, -8));
  });
}

/** Puts this into the title bar in place of what is there. */
const withParts = (html: string) => ({ script: `document.querySelector('[data-testid=chat-header]').innerHTML = ${JSON.stringify(html)}` });
const ICON = '<svg width="20" height="20"></svg>';

test('each part of the title bar is a card, however claude.ai nests them', async ({ claude }) => {
  const { page } = claude;
  const cases: Record<string, string> = {
    buttons: `<button id="title">Sample chat</button><button id="share">Share</button><button id="icon" style="width:28px;padding:4px">${ICON}</button>`,
    'an empty and a hidden part': `<i></i><button id="title">Sample chat</button><div style="display:none">x</div><button id="share">Share</button><i hidden>x</i><button id="icon">${ICON}</button><i></i>`,
    'a heading for screen readers': `<h1 class="sr-only">Chat</h1><div id="title"><button>Sample chat</button></div><button id="share">Share</button><button id="icon">${ICON}</button>`,
    'a wrapper without a box': `<div id="title">Sample chat</div><button id="share">Share</button><span data-control="Tooltip" id="icon" style="display: contents"><button style="padding:0">${ICON}</button></span>`,
    'a field for a new title': `<input id="title" value="Sample chat"><button id="share">Share</button><button id="icon">${ICON}</button>`,
  };
  for (const [name, html] of Object.entries(cases)) {
    await openPanels(claude, 'paper', { material: 'tint', floating: true, options: withParts(html) });
    const bar = await boxOf(page, TITLE);
    const [title, share, icon] = [await boxOf(page, '#title'), await boxOf(page, '#share'), await boxOf(page, '#icon')];
    expect(title, name).toMatchObject({ x: bar.x + 10, y: bar.y + 12, height: 32 });
    expect(title.width, name).toBeLessThan(260);
    expect(icon.x + icon.width, name).toBeCloseTo(bar.x + bar.width - 12);
    expect(icon.x - share.x - share.width, name).toBeCloseTo(6);
    expect((await boxOf(page, '#icon svg')).width, name).toBe(20);
    for (const part of ['#title', '#share', '#icon']) {
      expect(await claude.style(part, 'border-radius'), `${part}, ${name}`).toBe(`${pill(themes.paper)}px`);
      expect(await claude.style(part, 'box-shadow'), `${part}, ${name}`).toContain('inset');
    }
  }
});

test('a long title is cut off, and the buttons stay in view', async ({ claude }) => {
  const { page } = claude;
  const long = 'A very long title of a chat '.repeat(12);
  await openPanels(claude, 'paper', { material: 'tint', floating: true, options: withParts(`<div id="title"><span style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${long}</span></div><button id="share">Share</button>`) });
  const bar = await boxOf(page, TITLE);
  const [title, share] = [await boxOf(page, '#title'), await boxOf(page, '#share')];
  expect(share.x + share.width).toBeCloseTo(bar.x + bar.width - 12);
  expect(title.x + title.width).toBeCloseTo(share.x - 6);
});

test('a button in the title bar shows the keyboard focus and the pointer', async ({ claude }) => {
  const { page } = claude;
  await openPanels(claude, 'paper', { material: 'tint', floating: true });
  await page.addStyleTag({ content: '[data-testid=chat-header] button{outline:0}[data-testid=chat-header] button:focus-visible{box-shadow:0 0 0 2px rgb(1, 2, 3)}' });
  const share = page.locator(`${TITLE} > button`);
  const before = await claude.style(`${TITLE} > button`, 'background-image');
  await page.locator('.sb-row a').last().focus();
  await page.keyboard.press('Tab');
  await expect(share).toBeFocused();
  expect(await claude.style(`${TITLE} > button`, 'box-shadow')).toBe('rgb(1, 2, 3) 0px 0px 0px 2px');
  await share.hover();
  expect(await claude.style(`${TITLE} > button`, 'background-image')).not.toBe(before);
});

test('with the sidebar closed, the room that claude.ai leaves for its button stays', async ({ claude }) => {
  const { page } = claude;
  await openPanels(claude, 'paper', { material: 'tint', floating: true, options: { closed: true } });
  await page.addStyleTag({ content: '[data-shut] [data-testid=chat-header]{padding-left:48px}' });
  expect((await boxOf(page, `${PARTS}:first-child`)).x).toBe((await boxOf(page, TITLE)).x + 48);
});

test('the activity panel starts below the cards', async ({ claude }) => {
  const { page } = claude;
  for (const theme of ['paper', 'minimal'] as const) {
    await openPanels(claude, theme, { material: 'tint', floating: true, options: { activity: true } });
    const bar = await boxOf(page, TITLE);
    expect((await boxOf(page, '[data-testid=activity-panel]')).y, theme).toBe(bar.y + 52 + (theme === 'minimal' ? 5 : 0));
  }
});

for (const without of ['messageList', 'scroller'] as const) {
  test(`messages do not show behind the title when the ${without} is lost`, async ({ claude }) => {
    const { page } = claude;
    for (const [material, floating] of [['solid', true], ['tint', true], ['tint', false]] as const) {
      await openPanels(claude, 'aurora', { material, floating, options: { messages: TALL, without: RENAMED[without] } });
      await expect(page.locator('html')).toHaveAttribute(LOST, without, { timeout: 20_000 });
      await page.locator('[data-log]').evaluate((el) => el.scrollTo(0, (el.scrollHeight - el.clientHeight) / 2));
      const bar = await boxOf(page, TITLE);
      expect((await rowsOfTall(page)).first, `${material}, floating: ${floating}`).toBeGreaterThanOrEqual(bar.y + bar.height);
    }
  });
}

test('with only one part, the title bar is a single card', async ({ claude }) => {
  const { page } = claude;
  await openPanels(claude, 'paper', { material: 'tint', floating: true, options: { script: "document.querySelector('[data-testid=chat-header] > button').remove()" } });
  const [bar, part] = [await boxOf(page, TITLE), await boxOf(page, PARTS)];
  expect(part).toEqual({ x: bar.x + 10, y: bar.y + 12, width: bar.width - 22, height: 32 });
});

test('in Solid the cards are solid, and only Bare has no shape', async ({ claude }) => {
  const { page } = claude;
  const { side } = themes.paper.colors;
  await openPanels(claude, 'paper', { material: 'solid', floating: true });
  expect(await pixel(page, 200, 600)).toBe(css(side));
  const title = await boxOf(page, `${PARTS}:first-child`);
  expect(await pixel(page, title.x + 4, title.y + 16)).toBe(css(side));
  await openPanels(claude, 'paper', { material: 'bare', floating: true });
  expect((await boxOf(page, '.dframe-sidebar')).x).toBe(0);
  expect((await boxOf(page, TITLE)).height).toBe(45);
});

test('with the sidebar closed, over the page or missing, the title keeps its shape', async ({ claude }) => {
  const { page } = claude;
  for (const options of [{ closed: true }, { privateChat: true }]) {
    await openPanels(claude, 'paper', { material: 'tint', floating: true, options });
    const bar = await boxOf(page, TITLE);
    expect(await boxOf(page, `${PARTS}:first-child`), JSON.stringify(options)).toMatchObject({ x: bar.x + 8, y: bar.y + 12, height: 32 });
  }
  await openPanels(claude, 'paper', { material: 'tint', floating: true, options: { closed: true } });
  await page.locator('[data-app-frame]').evaluate((el) => el.toggleAttribute('data-hovering', true));
  expect(await pixel(page, 2, 600), 'a sidebar over the page reaches the edge').toBe(css(themes.paper.colors.side));
});

test('the window never scrolls sideways', async ({ claude }) => {
  const { page } = claude;
  for (const theme of LAYOUT_THEMES) {
    await openPanels(claude, theme, { material: 'tint', floating: true });
    for (const part of ['html', 'body', '[data-frame-hosted]']) expect(await page.locator(part).evaluate((el) => el.scrollWidth - el.clientWidth), `${part} in ${theme}`).toBe(0);
  }
});
