import { describe, expect, it } from 'vitest';
import { contrast, lighten, luminance, mix, parseHex, readable, solidity, textOn, toHex, type Rgb } from '../../src/color';
import { paper } from '../../src/themes/paper';

describe('color', () => {
  it('parses and writes hex', () => {
    expect(parseHex('#1d3448')).toEqual([29, 52, 72]);
    expect(parseHex('#fff')).toEqual([255, 255, 255]);
    expect(toHex([29, 52, 72])).toBe('#1d3448');
    expect(toHex([300, -4, 0.4])).toBe('#ff0000');
  });

  it('mixes per channel', () => {
    expect(toHex(mix(parseHex('#000000'), parseHex('#ffffff'), 0.5))).toBe('#808080');
    expect(mix([10, 20, 30], [110, 120, 130], 0)).toEqual([10, 20, 30]);
  });

  it('measures WCAG contrast', () => {
    expect(contrast(parseHex('#000000'), parseHex('#ffffff'))).toBeCloseTo(21, 5);
    expect(contrast(parseHex('#526a7c'), parseHex('#cfdce2'))).toBeCloseTo(4.04, 1);
  });

  it('readable moves a color the fewest 1% steps, and leaves a passing one alone', () => {
    expect(readable('#526a7c', ['#cfdce2'])).toBe('#4b6272');
    expect(readable('#0f6283', ['#cfdce2'])).toBe('#0f6283');
  });

  it('readable satisfies every surface, lightening on dark ones', () => {
    const result = readable('#555555', ['#101010', '#202020']);
    for (const s of ['#101010', '#202020'] as const) expect(contrast(parseHex(result), parseHex(s))).toBeGreaterThanOrEqual(4.5);
    expect(parseHex(result)[0]).toBeGreaterThan(0x55);
  });

  it('textOn keeps the preferred color when it reaches 4.5', () => {
    expect(textOn('#0f6283', '#ffffff')).toBe('#ffffff');
    expect(textOn('#eba676', '#2a1208')).toBe('#2a1208');
  });

  it('lighten adds luminance, or takes it away, and stays a color', () => {
    const c: Rgb = [120, 60, 200];
    expect(luminance(lighten(c, 0.01)) - luminance(c)).toBeCloseTo(0.01, 6);
    expect(luminance(lighten(c, -0.01)) - luminance(c)).toBeCloseTo(-0.01, 6);
    expect(lighten([0, 0, 0], -0.01)).toEqual([0, 0, 0]);
    expect(lighten([255, 255, 255], 0.01).map(Math.round)).toEqual([255, 255, 255]);
  });

  it('solidity is the smallest 1% step from the floor up that is readable over every color behind', () => {
    const texts = [{ color: '#ffffff', min: 7 }, { color: '#aaaaaa', min: 4.5 }] as const;
    const behind: Rgb[] = [[0, 0, 0], [200, 200, 200]];
    const passes = (solid: number) => texts.every(({ color, min }) => behind.every((b) => contrast(parseHex(color), mix(b, [0, 0, 0], solid)) >= min));
    const solid = solidity([...texts], '#000000', behind, 0);
    expect(solid).toBeGreaterThan(0.5);
    expect(passes(solid)).toBe(true);
    expect(passes(solid - 0.01)).toBe(false);
    expect(solidity([...texts], '#000000', behind, 0.95)).toBe(0.95);
    expect(solidity([...texts], '#000000', [[0, 0, 0]], 0.55)).toBe(0.55);
  });

  it('solidity is fully solid when nothing less will do', () => {
    expect(solidity([{ color: '#999999', min: 4.5 }], '#ffffff', [[250, 250, 250]], 0)).toBe(1);
  });

  it('Paper text reaches 7:1 and the other text colors 4.5:1 on every Paper surface', () => {
    const c = paper.colors;
    for (const surface of [c.bg, c.sheet, c.side, c.field, c.code, c.menu, c.user]) {
      if (!surface) continue;
      expect(contrast(parseHex(c.text), parseHex(surface))).toBeGreaterThanOrEqual(7);
    }
    for (const surface of [c.sheet, c.side, c.field, c.code, c.menu, c.user]) {
      if (!surface) continue;
      expect(contrast(parseHex(c.comment), parseHex(surface))).toBeGreaterThanOrEqual(4.5);
    }
  });
});
