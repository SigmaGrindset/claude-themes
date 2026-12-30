import { describe, expect, it } from 'vitest';
import { luminance, mix, type Rgb } from '../../src/color';
import { behind, sceneColors, scenes } from '../../src/scenes';
import { contour } from '../../src/scenes/contour';
import { dunes } from '../../src/scenes/dunes';
import { paper } from '../../src/scenes/paper';
import { BRIGHTEST, starField } from '../../src/scenes/stars';
import type { SceneColors } from '../../src/scenes/types';
import { defaultLook } from '../../src/themes';
import { SCENE_IDS } from '../../src/themes/types';

const colors = (over: Partial<SceneColors>): SceneColors => ({ bg: [100, 40, 10], text: [0, 0, 0], accent: [0, 0, 0], light: false, ...over });
const range = (list: Rgb[]) => {
  const values = list.map(luminance);
  return [Math.min(...values), Math.max(...values)] as const;
};

it('there is a scene for every background but None', () => {
  expect(Object.keys(scenes).sort()).toEqual(SCENE_IDS.filter((id) => id !== 'none').sort());
  for (const [id, scene] of Object.entries(scenes)) expect(scene.id).toBe(id);
});

describe('Paper bounds', () => {
  it('are fixed for a light theme', () => {
    expect(paper.bounds(colors({ light: true }))).toEqual([[65, 92, 104], [255, 255, 255]]);
  });

  it('follow the page color for a dark theme, and stay within 0 to 255', () => {
    const [darkest, brightest] = paper.bounds(colors({ bg: [240, 40, 10] }));
    [72, 12, 3].forEach((value, i) => expect(darkest![i]).toBeCloseTo(value));
    expect(brightest).toEqual([255, 70, 40]);
  });
});

describe('Contour bounds', () => {
  it('reach from the dark ground to a line on the bright ground, in light and dark themes', () => {
    const bg: Rgb = [100, 100, 100];
    const [darkest, brightest] = range(contour.bounds(colors({ bg, text: [200, 200, 200] })));
    expect(darkest).toBeCloseTo(luminance([86, 86, 86]));
    expect(brightest).toBeCloseTo(luminance([127.12, 127.12, 127.12]));
    const [line, ground] = range(contour.bounds(colors({ bg, light: true })));
    expect(line).toBeCloseTo(luminance([71.36, 71.36, 71.36]));
    expect(ground).toBeCloseTo(luminance([112, 112, 112]));
  });
});

describe('Dunes bounds', () => {
  it('leave room for grain past the moon and the lines, whichever is further from the page color', () => {
    const [darkest, brightest] = range(dunes.bounds(colors({ bg: [33, 20, 26], text: [240, 223, 211], accent: [235, 166, 118] })));
    expect(darkest).toBeLessThan(0.001);
    // The moon is 35% text over the ink, which is 25% text over the accent.
    expect(brightest).toBeCloseTo(luminance(mix(mix([235, 166, 118], [240, 223, 211], 0.25), [240, 223, 211], 0.35)) + 0.01);
  });
});

describe('what is behind a surface', () => {
  const minimal = defaultLook('minimal');
  const bg: Rgb = [26, 32, 33];

  it('is the page color without a scene', () => {
    expect(behind({ ...minimal, scene: 'none' })).toEqual([bg]);
  });

  it('is what the scene draws, faded toward the page color by the dimming', () => {
    const drawn = paper.bounds({ bg, text: [214, 220, 216], accent: [224, 176, 74], light: false });
    expect(behind({ ...minimal, scene: 'paper', dim: 0 })).toEqual(drawn);
    expect(behind({ ...minimal, scene: 'paper', dim: 0.5 })).toEqual(drawn.map((color) => mix(color, bg, 0.5)));
  });

  it('has stars over the Aurora scene in dark themes', () => {
    const { bounds } = scenes.aurora;
    const sky = bounds({ bg, text: [214, 220, 216], accent: [224, 176, 74], light: false });
    const all = behind({ ...minimal, scene: 'aurora', dim: 0 });
    expect(all.slice(0, sky.length)).toEqual(sky);
    // A bright star on the darkest sky is about as bright as this one, measured in the mockup.
    const [star, brightest] = range(all.slice(sky.length));
    expect(Math.abs(star - luminance([204, 211, 238]))).toBeLessThan(0.05);
    expect(brightest).toBeGreaterThan(range(sky)[1]);
  });

  it('fades the stars less than the sky', () => {
    // At this dimming the sky keeps a tenth of its own color, and a star more than a third.
    const all = behind({ ...minimal, scene: 'aurora', dim: 0.9 });
    const [sky, stars] = [all.slice(0, all.length / 2), all.slice(all.length / 2)];
    expect(range(sky)[1]).toBeLessThan(0.05);
    expect(range(stars)[0]).toBeGreaterThan(0.1);
  });

  it('has no stars in a light theme or over another scene', () => {
    const light = behind({ ...defaultLook('paper'), scene: 'aurora' });
    expect(light).toEqual(scenes.aurora.bounds(sceneColors(defaultLook('paper'))));
    expect(behind({ ...minimal, dim: 0 })).toEqual(contour.bounds(sceneColors(minimal)));
  });
});

describe('stars', () => {
  it('are the same every time, one for every 5200 square pixels, all inside the window', () => {
    const stars = starField(1280, 720);
    expect(stars).toHaveLength(178);
    expect(starField(1280, 720)).toEqual(stars);
    for (const { x, y } of stars) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1280);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThan(720);
    }
    expect(starField(0, 0)).toEqual([]);
  });

  it('are never brighter than what the contrast is measured against', () => {
    for (const { color, alpha } of starField(7680, 4320)) {
      for (const sky of [[2, 4, 10], [96, 236, 243]] as const) {
        expect(luminance(mix(sky, color, alpha))).toBeLessThanOrEqual(luminance(mix(sky, BRIGHTEST.color, BRIGHTEST.alpha)));
      }
    }
  });
});
