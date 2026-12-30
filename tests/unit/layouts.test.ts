import { describe, expect, it } from 'vitest';
import { layout, SHEET_EXTRA } from '../../src/page/layouts';
import { shades } from '../../src/page/variables';
import type { Look } from '../../src/settings';
import { defaultLook } from '../../src/themes';
import type { Theme, ThemeId } from '../../src/themes/types';

const paper = defaultLook('paper');
const withTheme = (theme: Partial<Theme>) => layout({ ...paper, theme: { ...paper.theme, ...theme } });

describe('layout', () => {
  it('makes the sheet 112px wider than the chat, and see-through with less than 80px beside it', () => {
    expect(SHEET_EXTRA).toBe(112);
    const css = layout({ ...paper, width: 600 });
    const solid = 'clamp(0px, (100% - 871.99px) * 999999, min(100%, 712px))';
    for (const size of [solid, `calc(min(100%, 712px) - ${solid})`]) expect(css).toContain(`center / ${size} 100% no-repeat`);
  });

  it("removes claude.ai's title bar layer and its limit on the width of messages in every layout", () => {
    for (const css of [layout(paper), withTheme({ layout: 'log', colors: { ...paper.theme.colors, sheet: null } })]) {
      expect(css).toContain('[data-testid=chat-header]::before{display:none !important}');
      expect(css).toContain('article[data-perf-row]{max-width:none !important;padding-inline:0 !important}');
      expect(css).toContain('--transcript-width:720px !important');
    }
  });

  it('gives cards side shadows, and every other sheet a 1px line on each side', () => {
    const line = paper.theme.colors.line;
    const edge = `linear-gradient(90deg, ${line} 1px, transparent 1px calc(100% - 1px), ${line} calc(100% - 1px))`;
    expect(withTheme({ layout: 'cards' })).not.toContain(edge);
    expect(withTheme({ layout: 'cards' })).toContain('rgb(20 45 62/');
    for (const other of ['bubbles', 'headings'] as const) {
      const css = withTheme({ layout: other });
      expect(css).toContain(`${edge} center / calc(min(100%, 832px) + 2px) 100% no-repeat`);
      expect(css).not.toContain('rgb(20 45 62/');
    }
  });

  it('gives a theme without a sheet no sheet, but still solid panes', () => {
    const css = withTheme({ layout: 'log', colors: { ...paper.theme.colors, sheet: null, side: '#123456' } });
    expect(css).not.toContain('100% no-repeat');
    expect(css).toContain('background-color:#123456 !important');
  });

  it('gives every theme a solid title bar in the color of its sheet or else its sidebar, and one on a sheet a line below', () => {
    const bar = (id: ThemeId) => layout(defaultLook(id)).split('\n').filter((rule) => rule.includes('[data-testid=chat-header]{')).join();
    expect(bar('minimal')).toContain('{background-color:#1f2627 !important;');
    expect(bar('aurora')).toContain('{background-color:#0c1326 !important;');
    for (const id of ['aurora', 'paper', 'dunes'] as const) expect(bar(id)).toContain(`border-bottom:1px solid ${defaultLook(id).theme.colors.line} !important`);
  });

  it('makes the narrow sheet as solid as the text over this scene needs', () => {
    expect(layout(paper)).toContain('color-mix(in srgb, #fafbfb 88%, transparent)');
    const stars: Look = { ...defaultLook('dunes'), scene: 'aurora', accent: '#ff0000' };
    const { narrowSheetSolid } = shades(stars);
    expect(narrowSheetSolid).toBeGreaterThan(0.88);
    expect(layout(stars)).toContain(`color-mix(in srgb, #1f1218 ${Math.round(narrowSheetSolid * 100)}%, transparent)`);
  });
});
