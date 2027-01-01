import { describe, expect, it } from 'vitest';
import { contrast, mix, parseHex, toHex, type Hex, type Rgb } from '../../src/color';
import { shades } from '../../src/page/variables';
import { PICTURE_IDS } from '../../src/pictures';
import { behind } from '../../src/scenes';
import type { Look } from '../../src/settings';
import { defaultLook, themes } from '../../src/themes';
import { SCENE_IDS, THEME_IDS } from '../../src/themes/types';

const HARD_ACCENTS = ['#000000', '#ffffff', '#ff0000'] as const;
const DIMS = [0, 0.5, 0.9];
const isPicture = (id: string) => (PICTURE_IDS as readonly string[]).includes(id);

const expectReadable = (color: Hex, surface: Rgb, min: number, what: string) => expect(contrast(parseHex(color), surface), what).toBeGreaterThanOrEqual(min);

/** Every accent and dimming of a theme over one scene. */
const looks = (theme: (typeof THEME_IDS)[number], scene: Look['scene']) =>
  [...themes[theme].defaults.accents, ...HARD_ACCENTS].flatMap((accent) => DIMS.map((dim): Look => ({ ...defaultLook(theme), scene, accent, dim })));

/** The browser rounds the scene to whole numbers, and once more with the surface over it. */
const over = (scene: Rgb, surface: Hex, solid: number) => parseHex(toHex(mix(parseHex(toHex(scene)), parseHex(surface), solid)));

function expectReadableOverScene(look: Look) {
  const { colors } = look.theme;
  const { muted, accentText, paneSolid, greetingSolid } = shades(look);
  for (const color of behind(look)) {
    const what = `accent ${look.accent}, dim ${look.dim}, over ${color.join(' ')}`;
    expectReadable(colors.text, over(color, colors.bg, greetingSolid), 3, `greeting, ${what}`);
    // How solid the shade in a theme with a sheet is, is up to the user.
    if (colors.sheet) continue;
    const under = over(color, colors.bg, paneSolid);
    expectReadable(colors.text, under, 7, `text, ${what}`);
    expectReadable(muted, under, 4.5, `muted text, ${what}`);
    expectReadable(accentText, under, 4.5, `accent text, ${what}`);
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

  it("show as much of Minimal's own scene as approved, and no shadow around the greeting", () => {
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
      expect(shades({ ...defaultLook(id), scene: 'none' })).toMatchObject({ paneSolid: 0.55, greetingSolid: 0 });
    }
  });
});

describe('the shade behind the text', () => {
  const onShade = (look: Look, color: Hex) => Math.min(...behind(look).map((scene) => contrast(parseHex(color), over(scene, look.theme.colors.sheet!, 1 - look.through))));

  it.each(THEME_IDS.filter((id) => themes[id].colors.sheet && !isPicture(id)))('keeps the text of %s at 4:1 or more over the worst spot of its background, and close to that over any other, as it comes', (id) => {
    for (const scene of SCENE_IDS) {
      // Pictures can have pure white, which no drawn scene has.
      const min = scene === defaultLook(id).scene ? 4 : isPicture(scene) ? 3.2 : 3.4;
      for (const accent of themes[id].defaults.accents) expect(onShade({ ...defaultLook(id), scene, accent }, themes[id].colors.text), `${scene} with ${accent}`).toBeGreaterThanOrEqual(min);
    }
  });

  // How much of its own picture such a theme lets through is measured by hand, because these tests don't read the pictures.
  it.each(PICTURE_IDS)('keeps the text of %s at 2.8:1 or more over the worst spot of any drawn background, as it comes', (id) => {
    for (const scene of SCENE_IDS.filter((other) => !isPicture(other))) {
      for (const accent of themes[id].defaults.accents) expect(onShade({ ...defaultLook(id), scene, accent }, themes[id].colors.text), `${scene} with ${accent}`).toBeGreaterThanOrEqual(2.8);
    }
  });

  it.each((['aurora', 'paper', 'dunes'] as const).flatMap((id) => [[id, 'muted text', 'chatMuted', 'muted'], [id, 'inline code', 'chatInlineCode', 'inlineCode']] as const))('gets, in %s, %s that is easier to read the more of the scene shows, but never the same as normal text', (id, _, inChat, elsewhere) => {
    const look = defaultLook(id);
    const { text, sheet } = themes[id].colors;
    const steps = [0, 0.1, 0.34, 0.5, 0.8, 1].map((through) => shades({ ...look, through })[inChat]);
    expect(steps[0]).toBe(shades(look)[elsewhere]);
    const strength = steps.map((color) => contrast(parseHex(color), parseHex(sheet!)));
    expect(strength).toEqual([...strength].sort((a, b) => a - b));
    expect(strength[2]!).toBeGreaterThan(strength[0]! + 0.5);
    expect(strength.at(-1)!).toBeLessThan(contrast(parseHex(text), parseHex(sheet!)) - 0.5);
  });

  it('leaves these alone where they can be read anyway', () => {
    for (const change of [{ scene: 'none' }, { dim: 0.9 }] as const) {
      const { muted, chatMuted, inlineCode, chatInlineCode } = shades({ ...defaultLook('dunes'), ...change });
      expect([chatMuted, chatInlineCode]).toEqual([muted, inlineCode]);
    }
    const { muted, chatMuted, inlineCode, chatInlineCode } = shades(defaultLook('minimal'));
    expect([chatMuted, chatInlineCode]).toEqual([muted, inlineCode]);
  });
});
