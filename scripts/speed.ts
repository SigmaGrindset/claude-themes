import { chromium } from '@playwright/test';
import { readdir, readFile, rm } from 'node:fs/promises';
import { build, type Rolldown } from 'vite';
import { newProfile } from '../tests/browser/profile.ts';
import type { SceneId } from '../src/themes/types.ts';
import type * as SpeedPage from './speed-page.ts';

// Shows how long each scene takes to draw, on each graphics chip of this computer.

const SIZE = { width: 1904, height: 985 };
const CHIPS = ['--force_low_power_gpu', '--force_high_performance_gpu'];
/** Puts the window left of the screens, where it is in nobody's way. The numbers are the same as in one you can see. */
const OUT_OF_SIGHT = ['--window-position=-3000,0', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-features=CalculateNativeWinOcclusion'];
/** In ms, on the AMD chip: what the mockup took plus 10%. */
const LIMITS: Partial<Record<Exclude<SceneId, 'none'>, number>> = { aurora: 5.4, dunes: 2.5, paper: 7.5, contour: 1.9 };

async function bundle(): Promise<string> {
  const result = await build({
    configFile: false,
    publicDir: false,
    logLevel: 'error',
    build: { write: false, lib: { entry: 'scripts/speed-page.ts', formats: ['iife'], name: 'speed' } },
  });
  return (result as Rolldown.RolldownOutput[])[0]!.output[0].code;
}

/** The files that scenes load, by their path in the extension. */
async function pictures(): Promise<Record<string, string>> {
  const inFolder = async (folder: string, url: string) => {
    // Not everyone has the folder `pictures`.
    const names = await readdir(folder).catch(() => []);
    return Promise.all(names.map(async (name) => [`${url}/${name}`, `data:image/webp;base64,${await readFile(`${folder}/${name}`, 'base64')}`]));
  };
  return Object.fromEntries([...(await inFolder('public/textures', '/textures')), ...(await inFolder('pictures', '/pictures'))]);
}

async function measureOn(chip: string, script: string) {
  // Full Chromium needs this profile, or it tries to sign in to Windows. See newProfile.
  const profile = await newProfile();
  try {
    const context = await chromium.launchPersistentContext(profile, { headless: false, viewport: SIZE, args: [chip, ...OUT_OF_SIGHT] });
    try {
      const page = context.pages()[0] ?? (await context.newPage());
      // There is no extension here to ask for its files.
      await page.evaluate((files) => Object.assign(globalThis, { chrome: { runtime: { getURL: (path: string) => files[path] } } }), await pictures());
      await page.addScriptTag({ content: script });
      return await page.evaluate(({ width, height }) => (globalThis as unknown as { speed: typeof SpeedPage }).speed.measure(width, height), SIZE);
    } finally {
      await context.close();
    }
  } finally {
    await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
}

/** Chrome's name for it has the driver's details around it. */
const shortName = (chip: string) => /^ANGLE \([^,]+, (.+?) (?:\(0x|Direct3D)/.exec(chip)?.[1] ?? chip;

const printRow = (cells: string[]) => console.log(cells.map((cell, i) => cell.padEnd([38, 10, 11, 9][i] ?? 0)).join('').trimEnd());

async function run() {
  const script = await bundle();
  printRow(['Chip', 'Scene', 'Median ms', 'Limit', 'Result']);
  let last = '';
  for (const flag of CHIPS) {
    const { chip, times } = await measureOn(flag, script);
    const name = shortName(chip);
    if (name === last) return console.log(`\nBoth runs used ${name}, so the second one is left out.`);
    last = name;
    for (const [scene, time] of times) {
      const limit = (name.includes('AMD') && LIMITS[scene]) || null;
      const shown = time.toFixed(1);
      printRow([name, scene, shown, limit?.toFixed(1) ?? '-', limit === null ? '-' : Number(shown) <= limit ? 'ok' : 'too slow']);
    }
  }
}

// A tool for looking, so it never fails.
await run().catch((error: unknown) => console.error(error));
