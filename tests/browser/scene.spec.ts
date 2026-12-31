import type { Page } from '@playwright/test';
import { test, expect, fontsAreLoaded, LAYOUT_THEMES, pixels, type ClaudePage } from './claude';

const BG = 'rgb(207, 220, 226)';
const CLEAR = 'rgba(0, 0, 0, 0)';
// Without the shade behind the text of a chat, which would lie over the scene.
const paper = (tweaks: object = {}) => ({ on: true, theme: 'paper', tweaks: { paper: { through: 1, ...tweaks } } });
const aurora = (tweaks: object = {}) => ({ on: true, theme: 'aurora', tweaks: { aurora: { through: 1, ...tweaks } } });
const OFF = { on: false, theme: 'paper', tweaks: {} };

/** A part of the window with only background in it, on every kind of page: right of the sidebar, clear of the messages, and with paper edges crossing it. */
const AREA = { x: 292, y: 440, width: 36, height: 260 };
/** On New chat, above the greeting: the part of the window where the northern lights are. */
const SKY = { x: 292, y: 60, width: 972, height: 180 };
const WHOLE_WINDOW = { x: 0, y: 0, width: 1280, height: 720 };
const SLOW = { timeout: 15_000 };
test.describe.configure({ timeout: 90_000 });

const canvasOf = (page: Page) => page.locator('#ct-scene');
const pictureOf = (page: Page, area = AREA) => page.screenshot({ clip: area });

/** The number of different colors in the area, and its darkest and brightest channel value. */
async function colorsOf(page: Page) {
  const seen = [...new Set((await pixels(page, AREA)).flat())];
  const values = seen.flatMap((color) => color.match(/\d+/g)!.map(Number));
  return { count: seen.length, darkest: Math.min(...values), brightest: Math.max(...values), first: seen[0] };
}

async function expectPaper(page: Page) {
  await expect(canvasOf(page)).toBeVisible(SLOW);
  const colors = await colorsOf(page);
  expect(colors.count).toBeGreaterThan(100);
  expect(colors.darkest).toBeGreaterThan(50);
}

async function expectFlat(page: Page) {
  await expect(canvasOf(page)).toBeHidden();
  expect(await colorsOf(page)).toMatchObject({ count: 1, first: BG });
}

const expectMoving = async (page: Page, area = AREA) => {
  const before = await pictureOf(page, area);
  await expect.poll(async () => before.equals(await pictureOf(page, area)), SLOW).toBe(false);
};

/** Waits until the picture stands still, then checks that it stays that way. */
const expectStill = async (page: Page, area = AREA, ms = 1200) => {
  let last = await pictureOf(page, area);
  await expect
    .poll(async () => {
      const previous = last;
      last = await pictureOf(page, area);
      return previous.equals(last);
    }, SLOW)
    .toBe(true);
  await page.waitForTimeout(ms);
  expect(last.equals(await pictureOf(page, area))).toBe(true);
};

interface Ran { draws: number[]; frames: number; timers: number; contexts: number }

/** From here on, counts what the extension draws and schedules. Calling it again starts over. */
const count = (claude: ClaudePage) =>
  claude.inExtension(() => {
    const world = globalThis as unknown as { ran?: Ran };
    const first = !world.ran;
    world.ran = { draws: [], frames: 0, timers: 0, contexts: 0 };
    if (!first) return;
    const { requestAnimationFrame, setTimeout } = window;
    const { getContext } = HTMLCanvasElement.prototype;
    const { drawArrays } = WebGL2RenderingContext.prototype;
    window.requestAnimationFrame = (cb) => (world.ran!.frames++, requestAnimationFrame(cb));
    window.setTimeout = ((cb: () => void, ms: number) => (world.ran!.timers++, setTimeout(cb, ms))) as typeof window.setTimeout;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      world.ran!.contexts++;
      return (getContext as (...a: unknown[]) => unknown).apply(this, args);
    } as typeof getContext;
    WebGL2RenderingContext.prototype.drawArrays = function (...args) {
      world.ran!.draws.push(Date.now());
      return drawArrays.apply(this, args);
    };
  });
const ran = (claude: ClaudePage) => claude.inExtension(() => (globalThis as unknown as { ran: Ran }).ran);
const NOTHING: Ran = { draws: [], frames: 0, timers: 0, contexts: 0 };

const errorsOf = (page: Page) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && message.text().startsWith('Claude themes')) errors.push(message.text());
  });
  return errors;
};

test('Paper is drawn behind chat and new chat, and hidden on other pages', async ({ claude }) => {
  const errors = errorsOf(claude.page);
  await claude.save(paper());
  await claude.open('chat');
  await expectPaper(claude.page);
  await claude.goTo('other');
  await expectFlat(claude.page);
  await claude.goTo('new');
  await expectPaper(claude.page);
  await claude.open('other');
  await expectFlat(claude.page);
  await claude.goTo('chat');
  await expectPaper(claude.page);
  await claude.open('new');
  await expectPaper(claude.page);
  expect(errors).toEqual([]);
});

// It has a part with one of the names of the chat page.
test('nothing is drawn on the Code page', async ({ claude }) => {
  await claude.save(paper({ motion: 2 }));
  await claude.open('code');
  await expect(canvasOf(claude.page)).toBeHidden();
  await count(claude);
  await claude.page.waitForTimeout(1500);
  expect(await ran(claude)).toEqual(NOTHING);
});

test('the page wrappers are see-through on chat and new chat only', async ({ claude }) => {
  await claude.save(paper());
  const expectWrappers = async (color: string, selectors: string[]) => {
    for (const selector of selectors) await expect.poll(() => claude.style(selector, 'background-color'), selector).toBe(color);
    expect(await claude.style('html', 'background-color')).toBe(BG);
  };
  const shared = ['body', '[data-app-frame]', '[data-stage]', '[data-column]', '[data-shows=banners]'];
  await claude.open('chat');
  await expectWrappers(CLEAR, [...shared, 'main']);
  await claude.goTo('other');
  await expectWrappers(BG, shared);
  await claude.goTo('new');
  await expectWrappers(CLEAR, [...shared, 'main']);
});

test('the scene moves with motion 2', async ({ claude }) => {
  await claude.save(paper({ motion: 2 }));
  await claude.open('chat');
  await expectPaper(claude.page);
  const before = await pictureOf(claude.page);
  await claude.page.waitForTimeout(1000);
  expect(before.equals(await pictureOf(claude.page))).toBe(false);
});

test('the scene stands still with motion 0', async ({ claude }) => {
  await claude.save(paper({ motion: 0 }));
  await claude.open('chat');
  await expectPaper(claude.page);
  const before = await pictureOf(claude.page);
  await claude.page.waitForTimeout(1000);
  expect(before.equals(await pictureOf(claude.page))).toBe(true);
});

for (const theme of ['minimal', 'paper']) {
  test(`nothing on the page changes for 5 seconds with ${theme} as it comes`, async ({ claude }) => {
    const { page } = claude;
    await claude.save({ on: true, theme, tweaks: {} });
    await claude.open('new');
    await expect(canvasOf(page)).toBeVisible(SLOW);
    await fontsAreLoaded(page);
    await expectStill(page, WHOLE_WINDOW, 5000);
  });
}

for (const theme of [...LAYOUT_THEMES, 'clouds']) {
  test(`nothing on the page changes for 5 seconds with ${theme} at full motion while unfocused`, async ({ claude }) => {
    const { page } = claude;
    await claude.save({ on: true, theme, tweaks: { [theme]: { motion: 2 } } });
    await claude.open('new');
    await expect(canvasOf(page)).toBeVisible(SLOW);
    await fontsAreLoaded(page);
    await expectMoving(page, WHOLE_WINDOW);
    await page.evaluate(() => document.documentElement.setAttribute('data-ct-test-unfocused', ''));
    await expectStill(page, WHOLE_WINDOW, 5000);
  });
}

test('the scene follows a change to reduced motion while the tab is open, but not once the user has set the motion', async ({ claude }) => {
  const { page } = claude;
  await claude.save(aurora());
  await claude.open('new');
  await expect(canvasOf(page)).toBeVisible(SLOW);
  await expectMoving(page, SKY);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expectStill(page, SKY);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expectMoving(page, SKY);

  await claude.save(aurora({ motion: 2 }));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(() => claude.inExtension(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
  await count(claude);
  // Stopping would still draw once or twice.
  await expect.poll(async () => (await ran(claude)).draws.length, SLOW).toBeGreaterThan(4);
});

test('None shows the plain color', async ({ claude }) => {
  await claude.save(paper());
  await claude.open('chat');
  await expectPaper(claude.page);
  await claude.save(paper({ scene: 'none' }));
  await expectFlat(claude.page);
  await claude.save(paper());
  await expectPaper(claude.page);
});

test('every background is drawn in a theme it was not made for', async ({ claude }) => {
  const { page } = claude;
  const errors = errorsOf(page);
  await claude.save(paper());
  await claude.open('new');
  await expectPaper(page);
  let last = await pictureOf(page);
  for (const [scene, colors] of [['contour', 15], ['aurora', 15], ['dunes', 15], ['clouds', 15], ['peaks', 2], ['ink', 1], ['sea', 15]] as const) {
    await claude.save(paper({ scene }));
    await expect(async () => {
      const picture = await pictureOf(page);
      expect(picture.equals(last)).toBe(false);
      expect((await colorsOf(page)).count).toBeGreaterThan(colors);
      last = picture;
    }, scene).toPass(SLOW);
  }
  expect(errors).toEqual([]);
});

test('comes back when the page removes the canvas', async ({ claude }) => {
  await claude.save(paper());
  await claude.open('chat');
  await expectPaper(claude.page);
  await claude.page.evaluate(() => document.getElementById('ct-scene')!.remove());
  await expectPaper(claude.page);
});

test('gives up when the page keeps removing the canvas, until the settings change', async ({ claude }) => {
  await claude.save(paper());
  await claude.open('chat');
  await expectPaper(claude.page);
  const removed = () => claude.page.evaluate(() => (window as unknown as { removed: number }).removed);
  await claude.page.evaluate(() => {
    const world = window as unknown as { removed: number; fight: MutationObserver };
    const remove = () => {
      const canvas = document.getElementById('ct-scene');
      if (!canvas) return;
      world.removed++;
      canvas.remove();
    };
    world.removed = 0;
    world.fight = new MutationObserver(remove);
    world.fight.observe(document.documentElement, { childList: true });
    remove();
  });
  // The first removal, then one for each of the 5 times it was put back.
  await expect.poll(removed).toBe(6);
  await claude.page.waitForTimeout(500);
  expect(await removed()).toBe(6);
  await expect(canvasOf(claude.page)).toHaveCount(0);
  await claude.page.evaluate(() => (window as unknown as { fight: MutationObserver }).fight.disconnect());
  await claude.save(paper({ dim: 0.1 }));
  await expectPaper(claude.page);
  await claude.page.evaluate(() => document.getElementById('ct-scene')!.remove());
  await expectPaper(claude.page);
});

test('keeps moving while the focus is inside a frame', async ({ claude }) => {
  // A window wide enough, and a sheet narrow enough, to keep some scene beside it.
  await claude.save(paper({ motion: 2, width: 560 }));
  await claude.page.setViewportSize({ width: 2000, height: 720 });
  await claude.open('chat', { sidePane: true });
  await expectPaper(claude.page);
  await claude.page.frameLocator('iframe').locator('input').click();
  expect(await claude.page.evaluate(() => document.activeElement?.tagName)).toBe('IFRAME');
  await expectMoving(claude.page);
});

test('stands still while unfocused, redraws on resize, and moves again when the focus is back', async ({ claude }) => {
  const { page } = claude;
  await claude.save(paper({ motion: 2 }));
  await claude.open('chat');
  await expectPaper(page);
  await expectMoving(page);
  await page.evaluate(() => document.documentElement.setAttribute('data-ct-test-unfocused', ''));
  await expectStill(page);

  await page.setViewportSize({ width: 1300, height: 760 });
  await expect(canvasOf(page)).toHaveJSProperty('width', 1300);
  await expectPaper(page);
  await expectStill(page);

  // No event tells the extension that the focus is back.
  await count(claude);
  const returned = await page.evaluate(() => {
    document.documentElement.removeAttribute('data-ct-test-unfocused');
    return Date.now();
  });
  await expect.poll(async () => (await ran(claude)).draws.length, SLOW).toBeGreaterThan(1);
  expect((await ran(claude)).draws[0]! - returned).toBeLessThan(2000);
  await expectMoving(page);
});

test('hides when the graphics context is lost, and draws again when it is back', async ({ claude }) => {
  const { page } = claude;
  await claude.save(paper());
  await claude.open('chat');
  await expectPaper(page);
  await page.evaluate(() => {
    const canvas = document.getElementById('ct-scene') as HTMLCanvasElement;
    const lose = canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    (window as unknown as { lose: WEBGL_lose_context }).lose = lose;
    lose.loseContext();
  });
  await expectFlat(page);
  await page.setViewportSize({ width: 1300, height: 760 });
  await expectFlat(page);
  await page.evaluate(() => (window as unknown as { lose: WEBGL_lose_context }).lose.restoreContext());
  await expectPaper(page);
});

test('nothing runs where the scene is hidden', async ({ claude }) => {
  await claude.save(paper({ motion: 2 }));
  await claude.open('other');
  await count(claude);
  await claude.page.setViewportSize({ width: 1300, height: 760 });
  await claude.page.evaluate(() => dispatchEvent(new Event('focus')));
  await claude.page.waitForTimeout(1500);
  expect(await ran(claude)).toEqual(NOTHING);

  for (const focused of [true, false]) {
    await claude.page.evaluate((on) => document.documentElement.toggleAttribute('data-ct-test-unfocused', !on), focused);
    await claude.goTo('chat');
    await expectPaper(claude.page);
    await claude.goTo('other');
    await expectFlat(claude.page);
    await count(claude);
    await claude.page.waitForTimeout(1500);
    expect(await ran(claude)).toEqual(NOTHING);
  }
});

test('Off leaves nothing running, and turning it on again draws again', async ({ claude }) => {
  const { page } = claude;
  await claude.save(paper({ motion: 2 }));
  await claude.open('chat');
  await expectPaper(page);
  await claude.save(OFF);
  await expect(canvasOf(page)).toHaveCount(0);
  await count(claude);
  await page.setViewportSize({ width: 1300, height: 760 });
  await page.evaluate(() => {
    dispatchEvent(new Event('focus'));
    document.dispatchEvent(new Event('visibilitychange'));
    document.documentElement.append(document.createElement('i'));
  });
  await page.waitForTimeout(1500);
  expect(await ran(claude)).toEqual(NOTHING);
  await expect(canvasOf(page)).toHaveCount(0);
  await claude.save(paper({ motion: 2 }));
  await expectPaper(page);
  await expectMoving(page);
});

test('stops while the tab is hidden, and moves again when it is shown', async ({ claude }) => {
  const { page } = claude;
  await claude.save(paper({ motion: 2 }));
  await claude.open('chat');
  await expectPaper(page);
  await claude.inExtension(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await count(claude);
  await page.setViewportSize({ width: 1300, height: 760 });
  await page.waitForTimeout(1500);
  expect(await ran(claude)).toEqual(NOTHING);
  await claude.inExtension(() => {
    delete (document as { hidden?: boolean }).hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(canvasOf(page)).toHaveJSProperty('width', 1300);
  await expectPaper(page);
  await expectMoving(page);
});

test('an error while drawing turns themes off for good, and leaves nothing running', async ({ claude }) => {
  const { page } = claude;
  const errors = errorsOf(page);
  await claude.save(paper({ motion: 2 }));
  await claude.open('chat');
  await expectPaper(page);
  await claude.inExtension(() => {
    WebGL2RenderingContext.prototype.drawArrays = () => {
      throw new Error('made up');
    };
  });
  await expect(canvasOf(page)).toHaveCount(0, SLOW);
  await expect(page.locator('html')).not.toHaveAttribute('data-ct');
  expect(errors).toHaveLength(1);
  await count(claude);
  await claude.save(paper({ motion: 1 }));
  await page.setViewportSize({ width: 1300, height: 760 });
  await page.evaluate(() => dispatchEvent(new Event('focus')));
  await page.waitForTimeout(1500);
  expect(await ran(claude)).toEqual(NOTHING);
  await expect(canvasOf(page)).toHaveCount(0);
});

const BREAK = {
  'WebGL is missing': () => {
    HTMLCanvasElement.prototype.getContext = () => null;
  },
  'a shader does not compile': () => {
    const { shaderSource } = WebGL2RenderingContext.prototype;
    WebGL2RenderingContext.prototype.shaderSource = function (shader, source) {
      shaderSource.call(this, shader, `${source} broken`);
    };
  },
};
for (const [what, breakIt] of Object.entries(BREAK)) {
  test(`shows the plain color and says so once when ${what}, and the theme stays`, async ({ claude }) => {
    const errors = errorsOf(claude.page);
    await claude.save(paper());
    await claude.open('other');
    await claude.inExtension(breakIt);
    await claude.goTo('chat');
    await expect.poll(() => errors.length, SLOW).toBe(1);
    await expectFlat(claude.page);
    await claude.page.setViewportSize({ width: 1300, height: 760 });
    await claude.save(paper({ dim: 0.1, accent: '#a8482c' }));
    await expect.poll(() => claude.style('html', '--cds-fill-brand')).toBe('#a8482c');
    await expectFlat(claude.page);
    await expect(claude.page.locator('html')).toHaveAttribute('data-ct', 'paper');
    expect(errors).toHaveLength(1);
  });
}

test('draws again without a reload when WebGL is back, and says only once that it was missing', async ({ claude }) => {
  const errors = errorsOf(claude.page);
  await claude.save(paper());
  await claude.open('other');
  await claude.inExtension(() => {
    const world = globalThis as unknown as { back: boolean };
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      return world.back ? (getContext as (...a: unknown[]) => unknown).apply(this, args) : null;
    } as typeof getContext;
  });
  await claude.goTo('chat');
  await expect.poll(() => errors.length, SLOW).toBe(1);
  await claude.save(paper({ dim: 0.1 }));
  await claude.page.waitForTimeout(500);
  await expectFlat(claude.page);
  await claude.inExtension(() => void ((globalThis as unknown as { back: boolean }).back = true));
  await claude.save(paper({ dim: 0 }));
  await expectPaper(claude.page);
  expect(errors).toHaveLength(1);
});

test('shows the plain color while a shader compiles, then the newest settings', async ({ claude }) => {
  const { page } = claude;
  await claude.save(paper());
  await claude.open('other');
  // Software rendering lacks this WebGL extension, so the test brings its own.
  await claude.inExtension(() => {
    const COMPLETION_STATUS_KHR = 0x91b1;
    const webgl: { getExtension(name: string): unknown; getProgramParameter(program: WebGLProgram, name: number): unknown } = WebGL2RenderingContext.prototype;
    const { getExtension, getProgramParameter } = webgl;
    const world = globalThis as unknown as { compiled: boolean; asked: number };
    world.compiled = false;
    world.asked = 0;
    webgl.getExtension = function (name) {
      return name === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR } : getExtension.call(this, name);
    };
    webgl.getProgramParameter = function (program, name) {
      if (name !== COMPLETION_STATUS_KHR) return getProgramParameter.call(this, program, name);
      world.asked++;
      return world.compiled;
    };
  });
  const asked = () => claude.inExtension(() => (globalThis as unknown as { asked: number }).asked);
  await claude.goTo('chat');
  await expect.poll(asked, SLOW).toBeGreaterThan(2);
  await expect(canvasOf(page)).toHaveCSS('visibility', 'hidden');
  await expect(canvasOf(page)).toHaveCSS('width', '1280px');
  await expectFlat(page);
  await claude.save(paper({ dim: 0.9, accent: '#a8482c' }));
  await expect.poll(() => claude.style('html', '--cds-fill-brand')).toBe('#a8482c');
  await claude.inExtension(() => void ((globalThis as unknown as { compiled: boolean }).compiled = true));
  await expect(canvasOf(page)).toBeVisible(SLOW);
  // Almost faded into the page color, so this is the second view.
  const colors = await colorsOf(page);
  expect(colors.count).toBeGreaterThan(1);
  expect(colors.brightest - colors.darkest).toBeLessThan(45);
});

test('sends a shader to the compiler at once, without waiting for more to do', async ({ claude }) => {
  await claude.save(paper());
  await claude.open('other');
  // A browser may keep what it is told until there is more of it, and a page that only waits never tells it more.
  await claude.inExtension(() => {
    const COMPLETION_STATUS_KHR = 0x91b1;
    const webgl: {
      getExtension(name: string): unknown;
      getProgramParameter(program: WebGLProgram, name: number): unknown;
      linkProgram(program: WebGLProgram): void;
      flush(): void;
    } = WebGL2RenderingContext.prototype;
    const { getExtension, getProgramParameter, linkProgram, flush } = webgl;
    let sent = false;
    webgl.getExtension = function (name) {
      return name === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR } : getExtension.call(this, name);
    };
    webgl.getProgramParameter = function (program, name) {
      return name === COMPLETION_STATUS_KHR ? sent : getProgramParameter.call(this, program, name);
    };
    webgl.linkProgram = function (program) {
      sent = false;
      linkProgram.call(this, program);
    };
    webgl.flush = function () {
      sent = true;
      flush.call(this);
    };
  });
  await claude.goTo('chat');
  await expectPaper(claude.page);
});

test('draws the scene where shaders can not compile in the background', async ({ claude }) => {
  const errors = errorsOf(claude.page);
  await claude.save(paper());
  await claude.open('other');
  await claude.inExtension(() => {
    const webgl: { getExtension(name: string): unknown } = WebGL2RenderingContext.prototype;
    const { getExtension } = webgl;
    webgl.getExtension = function (name) {
      return name === 'KHR_parallel_shader_compile' ? null : getExtension.call(this, name);
    };
  });
  await claude.goTo('chat');
  await expectPaper(claude.page);
  expect(errors).toEqual([]);
});

test('page styles do not reach the canvas, and it takes no clicks', async ({ claude }) => {
  await claude.save(paper());
  await claude.open('chat');
  await claude.page.addStyleTag({
    content: 'canvas{display:none !important;position:static !important;width:50px !important;height:auto !important;pointer-events:auto !important;z-index:5 !important;visibility:hidden !important;opacity:.1 !important;max-width:10px !important;filter:blur(4px) !important;margin:20px !important}',
  });
  await expectPaper(claude.page);
  const style = { position: 'fixed', top: '0px', left: '0px', width: '1280px', height: '720px', 'z-index': '-1', 'pointer-events': 'none', opacity: '1', filter: 'none', 'max-width': 'none', margin: '0px' };
  for (const [name, value] of Object.entries(style)) await expect(canvasOf(claude.page)).toHaveCSS(name, value);
  await expect(canvasOf(claude.page)).toHaveAttribute('aria-hidden', 'true');
});

test('draws at the screen resolution, but at no more than 1.5 pixels per pixel', async ({ claude }) => {
  await claude.save(paper());
  await claude.open('chat');
  const cdp = await claude.page.context().newCDPSession(claude.page);
  for (const [cssWidth, ratio, width, height] of [[800, 1.25, 1000, 750], [900, 2, 1350, 900]] as const) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: cssWidth, height: 600, deviceScaleFactor: ratio, mobile: false });
    await expect(canvasOf(claude.page)).toHaveJSProperty('width', width);
    await expect(canvasOf(claude.page)).toHaveJSProperty('height', height);
  }
});

test('pixel art has pixels of the same size on every screen, and the next scene is sharp again', async ({ claude }) => {
  const { page } = claude;
  await claude.save(paper({ scene: 'peaks' }));
  await claude.open('chat');
  const cdp = await page.context().newCDPSession(page);
  // They are 3 CSS pixels large, or as close to that as whole pixels of the screen get.
  for (const [cssWidth, ratio, width, height] of [[900, 1, 300, 200], [800, 1.5, 240, 180], [900, 2, 300, 200]] as const) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: cssWidth, height: 600, deviceScaleFactor: ratio, mobile: false });
    await expect(canvasOf(page)).toHaveJSProperty('width', width);
    await expect(canvasOf(page)).toHaveJSProperty('height', height);
  }
  await expect(canvasOf(page)).toHaveCSS('image-rendering', 'pixelated');
  await claude.save(paper());
  await expect(canvasOf(page)).toHaveJSProperty('width', 1350);
  await expect(canvasOf(page)).toHaveCSS('image-rendering', 'auto');
});

test('a scene whose picture does not load shows the plain color and says so once, and is tried again after another scene', async ({ claude }) => {
  const { page } = claude;
  const errors = errorsOf(page);
  await claude.save(paper());
  await claude.open('chat');
  await expectPaper(page);
  await claude.inExtension(() => {
    const world = globalThis as unknown as { realFetch: typeof fetch };
    world.realFetch = fetch;
    globalThis.fetch = () => Promise.reject(new Error('made up'));
  });
  await claude.save(paper({ scene: 'ink' }));
  await expect.poll(() => errors.length, SLOW).toBe(1);
  expect(errors[0]).toContain('planet.webp');
  await expectFlat(page);
  await claude.inExtension(() => void (globalThis.fetch = (globalThis as unknown as { realFetch: typeof fetch }).realFetch));
  await claude.save(paper());
  await expectPaper(page);
  await claude.save(paper({ scene: 'ink' }));
  await expect.poll(async () => (await canvasOf(page).isVisible()) && (await colorsOf(page)).count > 1, SLOW).toBe(true);
  await expect(page.locator('html')).toHaveAttribute('data-ct', 'paper');
  expect(errors).toHaveLength(1);
});

for (const [before, after] of [[1, 3], [3, 1]] as const) {
  test(`keeps the right size when a page loaded at ${before * 100}% is zoomed to ${after * 100}%`, async ({ claude }) => {
    const { page } = claude;
    const expectRightSize = () =>
      expect(async () => {
        const { drawn, wanted } = await page.evaluate(() => {
          const canvas = document.getElementById('ct-scene') as HTMLCanvasElement;
          const ratio = Math.min(devicePixelRatio, 1.5);
          const { width, height } = canvas.getBoundingClientRect();
          return { drawn: [canvas.width, canvas.height], wanted: [Math.round(width * ratio), Math.round(height * ratio)] };
        });
        expect(drawn).toEqual(wanted);
      }).toPass(SLOW);
    await claude.save(paper());
    await claude.open('chat');
    await claude.zoomTo(before);
    await claude.open('chat');
    await expect(canvasOf(page)).toBeVisible(SLOW);
    await expectRightSize();
    await claude.zoomTo(after);
    await expectRightSize();
  });
}

test('draws a still scene once when it appears', async ({ claude }) => {
  await claude.save(paper());
  await claude.open('chat');
  await expectPaper(claude.page);
  await claude.goTo('other');
  // Hidden and shown again within one frame, the canvas would still have its picture and not be drawn again.
  await expectFlat(claude.page);
  await count(claude);
  await claude.goTo('new');
  await expectPaper(claude.page);
  expect((await ran(claude)).draws).toHaveLength(1);
});
