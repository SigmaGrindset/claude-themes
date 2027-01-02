import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('a build has only the themes and backgrounds whose picture it has, and forgets saved ones without', async () => {
  vi.stubGlobal('CT_PICTURES', ['sea']);
  vi.resetModules();
  const { SCENE_IDS, THEME_IDS } = await import('../../src/themes/types');
  expect(THEME_IDS).toEqual(['minimal', 'aurora', 'paper', 'dunes', 'clouds', 'peaks', 'ink', 'sea']);
  expect(SCENE_IDS).toEqual(['contour', 'aurora', 'paper', 'dunes', 'clouds', 'peaks', 'ink', 'sea', 'none']);
  const { clean } = await import('../../src/settings');
  expect(clean({ on: true, theme: 'hole', tweaks: { hole: { dim: 0.5 }, paper: { scene: 'hole', dim: 0.5 }, sea: { scene: 'sea' } } })).toEqual({
    on: true, theme: 'minimal', material: 'tint', floating: false, tweaks: { paper: { dim: 0.5 }, sea: { scene: 'sea' } },
  });
});
