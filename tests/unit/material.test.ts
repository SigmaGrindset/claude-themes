import { describe, expect, it } from 'vitest';
import { contrast, mix, parseHex } from '../../src/color';
import { calmed, type Material, MATERIALS, mostThrough, shownBehind } from '../../src/material';
import { boxOnNewChat } from '../../src/page/material';
import { shades } from '../../src/page/variables';
import { behind } from '../../src/scenes';
import type { Look } from '../../src/settings';
import { defaultLook } from '../../src/themes';
import { THEME_IDS, type ThemeId } from '../../src/themes/types';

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

describe('how much of the scene can show behind the text of a chat', () => {
  it('is all of it, and in bare what is left of the calmer scene, where the shade is gone', () => {
    expect(mostThrough(sea)).toBe(1);
    for (const id of THEME_IDS) {
      const look = { ...defaultLook(id), material: 'bare' as const };
      const most = mostThrough(look);
      expect(calmed({ ...look, through: most }).through, id).toBeCloseTo(1, 2);
      expect(calmed({ ...look, through: most - 0.1 }).through, id).toBeLessThan(0.95);
    }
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

describe('the boxes of a new chat', () => {
  const box = (id: ThemeId, material: Material, more: Partial<Look> = {}) => boxOnNewChat(calmed({ ...defaultLook(id), material, ...more }));
  const solid = (fill: string | null) => Number(/([\d.]+)%, transparent\)$/.exec(fill ?? '')?.[1]);

  it('have as much of the page color behind them in bare as their text needs over the brightest spot of the scene', () => {
    for (const id of THEME_IDS) {
      if (id === 'marble') continue;
      const look = calmed({ ...defaultLook(id), material: 'bare' });
      const { text, sheet, bg } = look.theme.colors;
      const fill = box(id, 'bare');
      const share = fill ? solid(fill) / 100 : 0;
      const worst = (left: number) => Math.min(...behind(look).map((color) => contrast(parseHex(text), mix(color, parseHex(sheet ?? bg), left))));
      expect(worst(share), id).toBeGreaterThanOrEqual(3);
      if (fill) expect(worst(share - 0.02), id).toBeLessThan(3.03);
    }
  });

  it('have nothing behind them in bare where the scene is calm or dark enough, or there is none', () => {
    for (const id of ['minimal', 'peaks', 'waves', 'marble'] as const) expect(box(id, 'bare'), id).toBeNull();
    expect(box('mono', 'bare', { scene: 'none' })).toBeNull();
    expect(box('mono', 'bare', { dim: 0.6 })).toBeNull();
  });

  it('let less through in a theme that is brightest right there, and are like the other parts in the rest', () => {
    for (const id of THEME_IDS) for (const material of ['solid', 'tint', 'frost', 'glass'] as const) if (id !== 'hole' || material === 'solid') expect(box(id, material), `${id} in ${material}`).toBeNull();
    expect(solid(box('hole', 'tint'))).toBe(70);
    expect(solid(box('hole', 'frost'))).toBe(69);
    expect(solid(box('hole', 'glass'))).toBe(52);
    expect(solid(box('hole', 'tint', { behind: 0.1 }))).toBe(60);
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
