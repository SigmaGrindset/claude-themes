import { describe, expect, it } from 'vitest';
import { layout } from '../../src/page/layouts';
import { defaultLook } from '../../src/themes';
import type { Theme, ThemeId } from '../../src/themes/types';

const paper = defaultLook('paper');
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

  it('gives every theme a solid title bar in the color of its sheet or else its sidebar, and one on a sheet a line below', () => {
    const bar = (id: ThemeId) => layout(defaultLook(id)).split('\n').filter((rule) => rule.includes('[data-testid=chat-header]{')).join();
    expect(bar('minimal')).toContain('{background-color:#1f2627 !important;');
    expect(bar('aurora')).toContain('{background-color:#0c1326 !important;');
    for (const id of ['aurora', 'paper', 'dunes'] as const) expect(bar(id)).toContain(`border-bottom:1px solid ${defaultLook(id).theme.colors.line} !important`);
  });
});
