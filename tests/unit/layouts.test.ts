import { describe, expect, it } from 'vitest';
import { contrast, mix, parseHex } from '../../src/color';
import { layout, SHEET_EXTRA } from '../../src/page/layouts';
import { shades } from '../../src/page/variables';
import { paper as scene } from '../../src/scenes/paper';
import { defaultLook } from '../../src/themes';
import type { Theme } from '../../src/themes/types';

const paper = defaultLook('paper');
const withTheme = (theme: Partial<Theme>) => layout({ ...paper, theme: { ...paper.theme, ...theme } });

describe('layout', () => {
  it('makes the sheet 112px wider than the chat, and see-through with less than 80px beside it', () => {
    expect(SHEET_EXTRA).toBe(112);
    const css = layout({ ...paper, width: 600 });
    expect(css).toContain('min(100%, 712px)');
    expect(css).toContain('@container (width < 872px)');
  });

  it("leaves the chat page's own container name alone", () => {
    expect(layout(paper)).toContain('container-type:inline-size !important');
    expect(layout(paper)).not.toMatch(/container(-name)?:/);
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
    expect(css).not.toContain('gradient');
    expect(css).not.toContain('@container');
    expect(css).toContain('background-color:#123456 !important');
  });

  it('keeps text readable where the scene shows through the sheet', () => {
    const { muted, accentText } = shades(paper);
    const { colors } = paper.theme;
    const behind = scene.bounds({ bg: parseHex(colors.bg), text: parseHex(colors.text), accent: parseHex(paper.accent), light: true });
    for (const color of behind) {
      const surface = mix(parseHex(colors.sheet!), color, 0.12);
      expect(contrast(parseHex(colors.text), surface)).toBeGreaterThanOrEqual(7);
      for (const text of [muted, accentText]) expect(contrast(parseHex(text), surface)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
