import { describe, expect, it } from 'vitest';
import { contrast, parseHex } from '../../src/color';
import { calmed, MATERIALS, shownBehind } from '../../src/material';
import { shades } from '../../src/page/variables';
import { defaultLook } from '../../src/themes';
import { THEME_IDS } from '../../src/themes/types';

const ember = defaultLook('ember');
const sea = defaultLook('sea');

describe('how much of the scene shows through', () => {
  it('starts from what shows behind the text in that theme, and depends on the material', () => {
    const shown = MATERIALS.map((material) => [material, +shownBehind({ ...ember, material }).toFixed(2)]);
    expect(Object.fromEntries(shown)).toEqual({ solid: 0, tint: 0.38, frost: 0.39, glass: 0.56, bare: 1 });
    expect(shownBehind(defaultLook('minimal'))).toBeCloseTo(0.46, 5);
    expect(shownBehind({ ...sea, material: 'bare' })).toBeCloseTo(0.52, 5);
  });

  it("is moved by the user's own difference, and stays between nothing and all", () => {
    expect(shownBehind({ ...ember, behind: 0.2 })).toBeCloseTo(0.58, 5);
    expect(shownBehind({ ...ember, material: 'glass', behind: 0.2 })).toBeCloseTo(0.76, 5);
    expect(shownBehind({ ...ember, behind: 0.9 })).toBe(1);
    expect(shownBehind({ ...ember, behind: -0.9 })).toBe(0);
    for (const material of ['solid', 'bare'] as const) expect(shownBehind({ ...ember, material, behind: 0.3 })).toBe(shownBehind({ ...ember, material }));
  });
});

describe('the look as it is drawn', () => {
  it('has a calmer scene and a thinner shade in bare, and the dimming of the user on top', () => {
    const look = calmed({ ...sea, material: 'bare' });
    expect(look.dim).toBeCloseTo(0.48, 5);
    expect(look.through).toBeCloseTo(0.38 / 0.52, 5);
    expect(calmed({ ...sea, material: 'bare', dim: 0.5 }).dim).toBeCloseTo(0.74, 5);
    expect(calmed({ ...sea, material: 'bare', through: 0.9 }).through).toBe(1);
  });

  it('is the look itself in every other material', () => {
    for (const material of ['solid', 'tint', 'frost', 'glass'] as const) {
      const look = { ...sea, material };
      expect(calmed(look)).toBe(look);
    }
  });
});

describe('muted text on a part that shows the scene', () => {
  it.each(THEME_IDS)('comes closer to normal text in %s the more shows, and is never the same', (id) => {
    const look = defaultLook(id);
    const { text, side } = look.theme.colors;
    const strength = (behind: number) => contrast(parseHex(shades({ ...look, behind }).panelMuted), parseHex(side));
    expect(shades({ ...look, material: 'solid' }).panelMuted).toBe(shades(look).muted);
    expect(strength(0)).toBeGreaterThan(strength(-1));
    expect(strength(1)).toBeGreaterThan(strength(0));
    expect(strength(1)).toBeLessThan(contrast(parseHex(text), parseHex(side)));
  });
});
