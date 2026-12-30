import { describe, expect, it } from 'vitest';
import { paper } from '../../src/scenes/paper';
import type { SceneColors } from '../../src/scenes/types';

const colors = (over: Partial<SceneColors>): SceneColors => ({ bg: [100, 40, 10], text: [0, 0, 0], accent: [0, 0, 0], light: false, ...over });

describe('Paper bounds', () => {
  it('are fixed for a light theme', () => {
    expect(paper.bounds(colors({ light: true }))).toEqual([[70, 98, 111], [255, 255, 255]]);
  });

  it('follow the page color for a dark theme, and stay within 0 to 255', () => {
    const [darkest, brightest] = paper.bounds(colors({ bg: [240, 40, 10] }));
    [72, 12, 3].forEach((value, i) => expect(darkest![i]).toBeCloseTo(value));
    expect(brightest).toEqual([255, 65, 35]);
  });
});
