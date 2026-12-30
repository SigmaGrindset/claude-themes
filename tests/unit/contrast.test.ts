import { describe, expect, it } from 'vitest';
import { contrast, mix, parseHex, toHex, type Hex, type Rgb } from '../../src/color';
import { shades } from '../../src/page/variables';
import { behind } from '../../src/scenes';
import type { Look } from '../../src/settings';
import { defaultLook, themes } from '../../src/themes';
import { SCENE_IDS, THEME_IDS } from '../../src/themes/types';

const HARD_ACCENTS = ['#000000', '#ffffff', '#ff0000'] as const;
const DIMS = [0, 0.5, 0.9];

const expectReadable = (color: Hex, surface: Rgb, min: number, what: string) => expect(contrast(parseHex(color), surface), what).toBeGreaterThanOrEqual(min);

/** Every accent and dimming of a theme over one scene. */
const looks = (theme: (typeof THEME_IDS)[number], scene: Look['scene']) =>
  [...themes[theme].defaults.accents, ...HARD_ACCENTS].flatMap((accent) => DIMS.map((dim): Look => ({ ...defaultLook(theme), scene, accent, dim })));

/** The browser rounds the scene to whole numbers, and once more with the surface over it. */
const over = (scene: Rgb, surface: Hex, solid: number) => parseHex(toHex(mix(parseHex(toHex(scene)), parseHex(surface), solid)));

function expectReadableOverScene(look: Look) {
  const { colors } = look.theme;
  const { muted, accentText, narrowSheetSolid, paneSolid, greetingSolid } = shades(look);
  const [surface, solid] = colors.sheet ? [colors.sheet, narrowSheetSolid] : [colors.bg, paneSolid];
  for (const color of behind(look)) {
    const what = `accent ${look.accent}, dim ${look.dim}, over ${color.join(' ')}`;
    const under = over(color, surface, solid);
    expectReadable(colors.text, under, 7, `text, ${what}`);
    expectReadable(muted, under, 4.5, `muted text, ${what}`);
    expectReadable(accentText, under, 4.5, `accent text, ${what}`);
    expectReadable(colors.text, over(color, colors.bg, greetingSolid), 3, `greeting, ${what}`);
  }
}

for (const id of THEME_IDS) {
  describe(themes[id].name, () => {
    const { colors } = themes[id];

    it.each(SCENE_IDS)('is readable over %s, whatever the accent and dimming', (scene) => {
      for (const look of looks(id, scene)) expectReadableOverScene(look);
    });

    it('is readable on each of its solid surfaces, whatever the accent', () => {
      for (const accent of [...themes[id].defaults.accents, ...HARD_ACCENTS]) {
        const { surfaces, muted, accentText, onAccent } = shades({ ...defaultLook(id), accent });
        for (const surface of surfaces) {
          expectReadable(colors.text, parseHex(surface), 7, `text on ${surface}`);
          expectReadable(muted, parseHex(surface), 4.5, `muted text on ${surface}`);
          expectReadable(accentText, parseHex(surface), 4.5, `${accent} as text on ${surface}`);
        }
        expectReadable(onAccent, parseHex(accent), 4.5, `text on ${accent}`);
      }
    });

    it('has readable code', () => {
      const { code, inlineCode } = shades(defaultLook(id));
      for (const [part, color] of Object.entries({ text: colors.text, ...code })) expectReadable(color, parseHex(colors.code), 4.5, part);
      for (const surface of [colors.bg, colors.sheet ?? colors.bg]) expectReadable(inlineCode, mix(parseHex(surface), parseHex(colors.text), 0.075), 4.5, `inline code on ${surface}`);
    });
  });
}

describe('see-through surfaces', () => {
  it.each([
    ['minimal', 'dunes', '#e0b04a', 0.3],
    ['aurora', 'dunes', '#74d6b8', 0.1],
    ['aurora', 'dunes', '#74d6b8', 0.35],
    ['aurora', 'aurora', '#c00000', 0],
    ['minimal', 'paper', '#0040ff', 0.05],
  ] as const)('leave room for rounding in %s over %s with accent %s, dimmed by %d', (id, scene, accent, dim) => {
    expectReadableOverScene({ ...defaultLook(id), scene, accent, dim });
  });

  it("show as much of Minimal's own scene as approved, and no greeting patch", () => {
    expect(shades(defaultLook('minimal')).paneSolid).toBe(0.55);
    expect(shades(defaultLook('minimal')).greetingSolid).toBe(0);
  });

  it('turn more solid over a brighter scene', () => {
    expect(shades({ ...defaultLook('minimal'), scene: 'dunes', dim: 0 }).paneSolid).toBeGreaterThan(0.8);
  });

  it('take into account that stars fade less than the sky', () => {
    // At this dimming the bare sky alone would allow 0.55.
    expect(shades({ ...defaultLook('minimal'), scene: 'aurora', dim: 0.9 }).paneSolid).toBeGreaterThan(0.6);
  });

  it('are never more see-through than the design allows', () => {
    for (const id of THEME_IDS) {
      expect(shades({ ...defaultLook(id), scene: 'none' })).toMatchObject({ narrowSheetSolid: 0.88, paneSolid: 0.55, greetingSolid: 0 });
    }
  });
});
