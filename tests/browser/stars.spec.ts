import type { Page } from '@playwright/test';
import { luminance, type Rgb } from '../../src/color';
import { starField } from '../../src/scenes/stars';
import { test, expect, pixels, type ClaudePage } from './claude';

test.describe.configure({ timeout: 90_000 });
const SLOW = { timeout: 15_000 };
const settings = (theme: string, tweaks: object = {}) => ({ on: true, theme, tweaks: { [theme]: tweaks } });

const BOTH = ['ct-scene', 'ct-stars'];
/** Our canvases in the page, bottom first. */
const canvases = (page: Page) => page.evaluate(() => [...document.querySelectorAll('html > canvas')].map((el) => el.id));

async function expectBothHidden(page: Page) {
  for (const id of BOTH) await expect(page.locator(`#${id}`)).toBeHidden(SLOW);
}

/** Both canvases show, the stars on top, as large as the scene and drawn for the window as it is now. */
async function expectStars(page: Page) {
  for (const id of BOTH) await expect(page.locator(`#${id}`)).toBeVisible(SLOW);
  await expect(async () => {
    expect(await canvases(page)).toEqual(BOTH);
    const { width, height, ratio } = await page.evaluate(() => ({ width: innerWidth, height: innerHeight, ratio: Math.min(devicePixelRatio, 1.5) }));
    const largest = starField(width, height).sort((a, b) => b.radius - a.radius).slice(0, 5);
    const drawn = await page.evaluate(
      ({ stars, ratio }) => {
        const [scene, canvas] = [...document.querySelectorAll<HTMLCanvasElement>('html > canvas')] as [HTMLCanvasElement, HTMLCanvasElement];
        const context = canvas.getContext('2d')!;
        return {
          sameSize: canvas.width === scene.width && canvas.height === scene.height,
          size: [canvas.width, canvas.height],
          strengths: stars.map(({ x, y }) => context.getImageData(Math.floor(x * ratio), Math.floor(y * ratio), 1, 1).data[3]! / 255),
        };
      },
      { stars: largest, ratio },
    );
    expect(drawn).toMatchObject({ sameSize: true, size: [Math.round(width * ratio), Math.round(height * ratio)] });
    for (const strength of drawn.strengths) expect(strength).toBeGreaterThan(0.4);
  }).toPass(SLOW);
}

const open = async (claude: ClaudePage, kind: Parameters<ClaudePage['open']>[0], saved = settings('aurora')) => {
  await claude.save(saved);
  await claude.open(kind);
};

test('stars lie over the Aurora scene in dark themes, and over nothing else', async ({ claude }) => {
  const { page } = claude;
  await open(claude, 'new');
  await expectStars(page);
  await page.addStyleTag({ content: 'canvas{opacity:.1 !important;clip-path:none !important;z-index:5 !important}' });
  const style = { opacity: '1', 'clip-path': 'inset(0px 0px 26%)', 'z-index': '-1', 'pointer-events': 'none', position: 'fixed' };
  for (const [name, value] of Object.entries(style)) await expect(page.locator('#ct-stars')).toHaveCSS(name, value);
  await expect(page.locator('#ct-stars')).toHaveAttribute('aria-hidden', 'true');

  // Above the greeting, where the sky is the only thing behind them.
  const [star] = starField(1280, 720).filter(({ x, y }) => x > 280 && x < 1260 && y > 60 && y < 220).sort((a, b) => b.radius - a.radius);
  const [[color]] = (await pixels(page, { x: Math.floor(star!.x), y: Math.floor(star!.y), width: 1, height: 1 })) as [[string]];
  expect(luminance(color.match(/\d+/g)!.map(Number) as unknown as Rgb)).toBeGreaterThan(0.2);

  await claude.save(settings('minimal', { scene: 'aurora', dim: 0.5 }));
  await expect(page.locator('#ct-stars')).toHaveCSS('opacity', '0.65');
  await expectStars(page);
  for (const other of [settings('aurora', { scene: 'dunes' }), settings('paper', { scene: 'aurora' })]) {
    await claude.save(other);
    await expect.poll(() => canvases(page)).toEqual(['ct-scene']);
    await claude.save(settings('aurora'));
    await expectStars(page);
  }
});

test('stars show on the pages with a scene, and are gone after Off', async ({ claude }) => {
  const { page } = claude;
  await open(claude, 'chat');
  await expectStars(page);
  await claude.goTo('other');
  await expectBothHidden(page);
  await claude.goTo('new');
  await expectStars(page);
  await claude.save({ ...settings('aurora'), on: false });
  await expect.poll(() => canvases(page)).toEqual([]);
  await claude.save(settings('aurora'));
  await expectStars(page);
});

test('stars are back on top whichever canvas the page removes', async ({ claude }) => {
  const { page } = claude;
  await open(claude, 'chat');
  await expectStars(page);
  for (const ids of [['ct-scene'], ['ct-stars'], BOTH]) {
    await page.evaluate((gone) => gone.forEach((id) => document.getElementById(id)!.remove()), ids);
    await expect.poll(() => canvases(page), ids.join()).toEqual(BOTH);
    await expectStars(page);
  }
});

test('stars stand still while the sky moves', async ({ claude }) => {
  const { page } = claude;
  await open(claude, 'new', settings('aurora', { motion: 2 }));
  await expectStars(page);
  const stars = () => page.locator('#ct-stars').evaluate((el: HTMLCanvasElement) => el.toDataURL());
  const before = await stars();
  const sky = { x: 264, y: 60, width: 1000, height: 180 };
  const picture = await page.screenshot({ clip: sky });
  await expect.poll(async () => picture.equals(await page.screenshot({ clip: sky })), SLOW).toBe(false);
  expect(await stars()).toBe(before);
});

test('stars follow the window size and the page zoom', async ({ claude }) => {
  const { page } = claude;
  await open(claude, 'chat', settings('aurora', { motion: 0 }));
  await expectStars(page);
  await page.setViewportSize({ width: 1300, height: 760 });
  await expectStars(page);
  for (const zoom of [1.25, 3]) {
    await claude.zoomTo(zoom);
    await expectStars(page);
  }
});

test('stars follow the pixel ratio, also when the canvas has as many pixels as before', async ({ claude }) => {
  const { page } = claude;
  await open(claude, 'chat', settings('aurora', { motion: 0 }));
  const cdp = await page.context().newCDPSession(page);
  for (const [width, height, deviceScaleFactor] of [[1000, 600, 1.25], [1250, 750, 1], [1000, 600, 1.25]] as const) {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile: false });
    await expect.poll(() => page.evaluate(() => [innerWidth, devicePixelRatio])).toEqual([width, deviceScaleFactor]);
    await expectStars(page);
  }
});

test('stars are drawn again only when they are gone or no longer fit', async ({ claude }) => {
  const { page } = claude;
  await open(claude, 'chat', settings('aurora', { motion: 0 }));
  await expectStars(page);
  const stars = page.locator('#ct-stars');
  const wipe = () => stars.evaluate((el: HTMLCanvasElement) => el.getContext('2d')!.reset());
  const isEmpty = () => stars.evaluate((el: HTMLCanvasElement) => !el.getContext('2d')!.getImageData(0, 0, el.width, el.height).data.some(Boolean));

  // Empty stars stay empty as long as nothing draws them.
  await wipe();
  await claude.save(settings('aurora', { motion: 0, accent: '#ff0000', width: 900, dim: 0.5 }));
  await expect(stars).toHaveCSS('opacity', '0.65');
  await page.evaluate(() => dispatchEvent(new Event('focus')));
  expect(await isEmpty()).toBe(true);

  // Losing the graphics context empties the canvas of the scene, and can empty this one.
  await page.evaluate(() => {
    const canvas = document.getElementById('ct-scene') as HTMLCanvasElement;
    const lose = canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    canvas.addEventListener('webglcontextlost', () => setTimeout(() => lose.restoreContext()));
    lose.loseContext();
  });
  await expectStars(page);
  await wipe();
  await stars.dispatchEvent('contextrestored');
  await expectStars(page);

  await claude.save({ ...settings('aurora'), on: false });
  await expect.poll(() => canvases(page)).toEqual([]);
  await claude.save(settings('aurora', { motion: 0 }));
  await expectStars(page);
});

test('stars hide with the scene while it compiles and when the graphics context is lost', async ({ claude }) => {
  const { page } = claude;
  await open(claude, 'other');
  await claude.inExtension(() => {
    const COMPLETION_STATUS_KHR = 0x91b1;
    const webgl: { getExtension(name: string): unknown; getProgramParameter(program: WebGLProgram, name: number): unknown } = WebGL2RenderingContext.prototype;
    const { getExtension, getProgramParameter } = webgl;
    const world = globalThis as unknown as { compiled: boolean; asked: number };
    Object.assign(world, { compiled: false, asked: 0 });
    webgl.getExtension = function (name) {
      return name === 'KHR_parallel_shader_compile' ? { COMPLETION_STATUS_KHR } : getExtension.call(this, name);
    };
    webgl.getProgramParameter = function (program, name) {
      if (name !== COMPLETION_STATUS_KHR) return getProgramParameter.call(this, program, name);
      world.asked++;
      return world.compiled;
    };
  });
  await claude.goTo('chat');
  await expect.poll(() => claude.inExtension(() => (globalThis as unknown as { asked: number }).asked), SLOW).toBeGreaterThan(2);
  expect(await canvases(page)).toEqual(BOTH);
  await expectBothHidden(page);
  await claude.inExtension(() => void ((globalThis as unknown as { compiled: boolean }).compiled = true));
  await expectStars(page);

  await page.evaluate(() => {
    const lose = (document.getElementById('ct-scene') as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    (window as unknown as { lose: WEBGL_lose_context }).lose = lose;
    lose.loseContext();
  });
  await expectBothHidden(page);
  await page.evaluate(() => (window as unknown as { lose: WEBGL_lose_context }).lose.restoreContext());
  await expectStars(page);
});

test('stars stay hidden without WebGL', async ({ claude }) => {
  const { page } = claude;
  await open(claude, 'other');
  await claude.inExtension(() => {
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      return args[0] === 'webgl2' ? null : (getContext as (...a: unknown[]) => unknown).apply(this, args);
    } as typeof getContext;
  });
  const said = page.waitForEvent('console', (message) => message.text().startsWith('Claude themes shows a plain background'));
  await claude.goTo('chat');
  await said;
  expect(await canvases(page)).toEqual(BOTH);
  await expectBothHidden(page);
  await expect(page.locator('html')).toHaveAttribute('data-ct', 'aurora');
});
