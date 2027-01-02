import { describe, expect, it } from 'vitest';
import { MATERIALS } from '../../src/material';
import { layout } from '../../src/page/layouts';
import { defaultLook } from '../../src/themes';
import { THEME_IDS, type Theme, type ThemeId } from '../../src/themes/types';

const solid = (id: ThemeId) => ({ ...defaultLook(id), material: 'solid' as const });
const paper = solid('paper');
const withTheme = (theme: Partial<Theme>) => layout({ ...paper, theme: { ...paper.theme, ...theme } });

describe('layout', () => {
  it('puts a shade behind the messages that lets as much of the scene through as the look says', () => {
    const strongest = (through: number) => /linear-gradient\(90deg, .*?(color-mix\(in srgb, #fafbfb [\d.]+%, transparent\)) calc\(50% - 310px\), \1 calc\(50% \+ 310px\)/.exec(layout({ ...paper, width: 600, through }))?.[1];
    expect(strongest(0)).toBe('color-mix(in srgb, #fafbfb 100%, transparent)');
    expect(strongest(0.38)).toBe('color-mix(in srgb, #fafbfb 62%, transparent)');
    expect(strongest(1)).toBe('color-mix(in srgb, #fafbfb 0%, transparent)');
  });

  it('fades the shade out over 260px on both sides', () => {
    const css = layout({ ...paper, width: 600 });
    for (const side of ['-', '+']) expect(css).toContain(`color-mix(in srgb, #fafbfb 0%, transparent) calc(50% ${side} 570px)`);
  });

  it("removes claude.ai's title bar layer and its limit on the width of messages in every layout", () => {
    for (const css of [layout(paper), withTheme({ layout: 'log', colors: { ...paper.theme.colors, sheet: null } })]) {
      expect(css).toContain('[data-testid=chat-header]::before{display:none !important}');
      expect(css).toContain('article[data-perf-row]{max-width:none !important;padding-inline:0 !important}');
      expect(css).toContain('--transcript-width:720px !important');
    }
  });

  it('gives a theme without a sheet no shade, but still solid panes', () => {
    const css = withTheme({ layout: 'log', colors: { ...paper.theme.colors, sheet: null, side: '#123456' } });
    expect(css).not.toContain('linear-gradient(90deg');
    expect(css).toContain('background-color:#123456 !important');
  });

  it('gives every theme a solid title bar in the color of its sidebar, and one on a sheet a line below', () => {
    for (const id of THEME_IDS) {
      const { side, sheet, line } = defaultLook(id).theme.colors;
      const bar = layout(solid(id)).split('\n').filter((rule) => rule.includes('[data-testid=chat-header]{')).join();
      expect(bar, id).toContain(`{background-color:${side} !important;`);
      if (sheet) expect(bar, id).toContain(`border-bottom:1px solid ${line} !important`);
    }
  });

  it('ends the messages early only where they would show behind something', () => {
    for (const material of MATERIALS) {
      const ends = (floating: boolean) => layout({ ...paper, material, floating }).includes('animation-timeline');
      expect(ends(false), material).toBe(material !== 'solid');
      expect(ends(true), `${material}, floating`).toBe(true);
    }
  });

  it('has no shape without panels', () => {
    for (const id of THEME_IDS) {
      const styles = (material: 'bare' | 'tint', floating: boolean) => layout({ ...defaultLook(id), material, floating });
      expect(styles('bare', true), id).toBe(styles('bare', false));
      expect(styles('tint', true), id).not.toBe(styles('tint', false));
    }
  });
});
