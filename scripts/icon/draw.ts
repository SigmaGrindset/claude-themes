import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';

// Turns the drawings next to this file into the extension's icon. After changing one, run this in the main folder:
// node --experimental-strip-types scripts/icon/draw.ts

/** The small sizes have fewer and thicker lines than the large ones made smaller would. */
const DRAWINGS = { 16: '16.svg', 32: '32.svg', 48: '128.svg', 128: '128.svg' };

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, drawing] of Object.entries(DRAWINGS)) {
  const size = Number(name);
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw}</style>${await readFile(`scripts/icon/${drawing}`, 'utf8')}`);
  await page.screenshot({ path: `public/icon/${name}.png`, omitBackground: true });
}
await browser.close();
