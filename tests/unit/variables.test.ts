import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrast, parseHex, textOn } from '../../src/color';
import { LEFT_ALONE, shades, variables } from '../../src/page/variables';
import { defaultLook } from '../../src/themes';
import { THEME_IDS } from '../../src/themes/types';

const paperLook = defaultLook('paper');
const reference = readFileSync('docs/reference/claude-page.md', 'utf8');
const referenceNames = [...reference.matchAll(/^(--cds-[\w-]+):/gm)].map((m) => m[1]!);

describe('variables', () => {
  it('reads the whole reference file', () => {
    expect(referenceNames.length).toBeGreaterThan(280);
    expect(referenceNames).toContain('--cds-page-bg');
    expect(referenceNames).toContain('--cds-text-wrap-style');
  });

  it('covers every --cds variable in docs/reference/claude-page.md', () => {
    const root = variables(paperLook).root;
    const missing = referenceNames.filter((n) => !(n in root) && !LEFT_ALONE.some((r) => r.test(n)));
    expect(missing).toEqual([]);
  });

  it('leaves alone only what it does not set, and every pattern matches something', () => {
    const root = variables(paperLook).root;
    expect(Object.keys(root).filter((n) => LEFT_ALONE.some((r) => r.test(n)))).toEqual([]);
    for (const r of LEFT_ALONE) expect(referenceNames.some((n) => r.test(n)), String(r)).toBe(true);
  });

  it('sets Paper colors', () => {
    const { root, frame, codePage } = variables(paperLook);
    expect(root['--cds-page-bg']).toBe('#cfdce2');
    expect(root['--cds-surface-0']).toBe('#f1f5f6');
    expect(root['--cds-surface-2']).toBe('#fafbfb');
    expect(root['--cds-surface-popover']).toBe('#fbfcfc');
    expect(root['--cds-surface-sidebar']).toBe('#f3f6f6');
    expect(root['--cds-text-primary']).toBe('#1d3448');
    expect(root['--cds-text-secondary']).toBe('#4b6272');
    expect(root['--cds-text-accent']).toBe('#0f6283');
    expect(root['--cds-on-accent']).toBe('#ffffff');
    expect(root['--cds-bg-user-message']).toBe('#ffffff');
    expect(root['--cds-alpha-3']).toBe('color-mix(in srgb, #1d3448 20%, transparent)');
    expect(root['--cds-alpha-2--mix']).toBe('#1d3448 10%');
    expect(root['--cds-border-line']).toBe('rgb(29 52 72/.14)');
    expect(root['--cds-backdrop']).toBe('color-mix(in srgb, #1d3448 35%, transparent)');
    expect(root['--cds-focus-shadow']).toBe('0 0 0 2px #0f6283');
    expect(root['--cds-radius']).toBe('4px');
    expect(root['--cds-radius-composer']).toBe('9px');
    expect(root['--cds-message-bubble-radius']).toBe('5px');
    expect(root['--cds-leading-prose']).toBe('26.88px');
    expect(root['--cds-gray-0']).toBe('#ffffff');
    expect(root['--cds-gray-900']).toBe('#1d3448');
    expect(root['--cds-neutral-100']).toBe(root['--cds-gray-100']);
    expect(frame['--df-sidebar-bg']).toBe('#f3f6f6');
    expect(frame['--df-bg-page-hsl']).toBe('199 25% 85%');
    expect(codePage['--z1']).toBe('#cfdce2');
    expect(codePage['--t9']).toBe('#1d3448');
    expect(codePage['--accent']).toBe('#0f6283');
  });

  it('sets the font families of the theme, or the chosen font', () => {
    const FIGTREE = '"CT Figtree", system-ui, sans-serif';
    const theme = { ...paperLook.theme, body: 'instrument' as const, display: 'newsreader' as const };
    const { root } = variables({ ...paperLook, theme });
    for (const name of ['--cds-font-sans', '--font-sans', '--font-sans-serif', '--font-ui', '--font-user-message', '--font-claude-response', '--font-serif', '--font-ui-serif']) {
      expect(root[name], name).toMatch(/^"CT Instrument Sans", /);
      expect(variables({ ...paperLook, theme, font: 'figtree' }).root[name], name).toBe(FIGTREE);
    }
    for (const name of ['--cds-font-sans-display', '--cds-font-voice', '--font-voice']) {
      expect(root[name], name).toMatch(/^"CT Newsreader", .*[^-]serif$/);
      expect(variables({ ...paperLook, theme, font: 'figtree' }).root[name], name).toBe(FIGTREE);
    }
    const mono = variables({ ...paperLook, font: 'system' }).root;
    for (const name of ['--cds-font-mono', '--cds-font-mono-ui', '--font-mono']) expect(mono[name], name).toMatch(/^"CT Plex Mono", .*monospace$/);
    expect(mono['--font-ui']).toBe('system-ui, sans-serif');
    expect(variables({ ...paperLook, font: 'mono' }).root['--font-ui']).toBe(mono['--font-mono']);
  });

  it('sets every font weight in its three forms', () => {
    const { root } = variables({ ...paperLook, theme: { ...paperLook.theme, headingWeight: 500 } });
    const weights = { body: 400, regular: 400, control: 500, medium: 500, badge: 500, bold: 600, semibold: 600, header: 500 };
    for (const [name, weight] of Object.entries(weights)) {
      expect(root[`--cds-font-weight-${name}`], name).toBe(`${weight}`);
      expect(root[`--cds-font-wght-${name}`], name).toBe(`"wght" ${weight}`);
      expect(root[`--cds-font-axis-wght-${name}`], name).toBe(`"wght" ${weight},`);
    }
    expect(root['--cds-font-axis-wght']).toBe('"wght" 400,');
    expect(root['--cds-prose-weight-heading-serif']).toBe('500');
    expect(root['--cds-prose-axis-wght-heading-serif']).toBe('"wght" 500,');
  });

  it('makes status text readable on every surface', () => {
    const s = shades(paperLook);
    const root = variables(paperLook).root;
    for (const name of ['--cds-text-danger', '--cds-text-success', '--cds-text-warning', '--cds-text-tint-yellow', '--cds-text-git-modified']) {
      for (const surface of s.surfaces) expect(contrast(parseHex(root[name] as `#${string}`), parseHex(surface)), name).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('changes a color of code only if it is hard to read on the code background', () => {
    const { keyword, string, number, comment } = paperLook.theme.colors;
    expect(shades(paperLook).code).toEqual({ keyword, string, number, comment });
    const colors = { ...paperLook.theme.colors, code: '#180d12', keyword: '#eba676', string: '#b9bd8a', number: '#7a3a34', comment: '#5f4c4e' } as const;
    const { code } = shades({ ...paperLook, theme: { ...paperLook.theme, colors } });
    expect(code).toMatchObject({ keyword: '#eba676', string: '#b9bd8a' });
    for (const color of Object.values(code)) expect(contrast(parseHex(color), parseHex('#180d12'))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(THEME_IDS)('keeps the gray ramp of %s in order', (id) => {
    const root = variables(defaultLook(id)).root;
    const steps = Object.keys(root).filter((n) => /^--cds-gray-\d+$/.test(n)).map((n) => Number(n.slice(11))).sort((a, b) => a - b);
    expect(steps).toHaveLength(referenceNames.filter((n) => /^--cds-gray-\d+$/.test(n)).length);
    const lum = steps.map((n) => {
      const [r, g, b] = parseHex(root[`--cds-gray-${n}`] as `#${string}`);
      return r + g + b;
    });
    for (let i = 1; i < lum.length; i++) expect(lum[i]!).toBeLessThanOrEqual(lum[i - 1]!);
  });

  it('reverses the neutral ramp in dark themes', () => {
    for (const id of ['minimal', 'aurora', 'dunes'] as const) {
      const root = variables(defaultLook(id)).root;
      expect(root['--cds-neutral-0']).toBe(root['--cds-gray-900']);
      expect(root['--cds-neutral-150']).toBe(root['--cds-gray-750']);
    }
  });

  it('keeps accent text and on-accent text readable for any accent', () => {
    for (const accent of ['#000000', '#ffffff', '#ff0000', '#777777'] as const) {
      expect(contrast(parseHex(textOn(accent, '#ffffff')), parseHex(accent))).toBeGreaterThanOrEqual(4.5);
      const s = shades({ ...paperLook, accent });
      for (const surface of s.surfaces) expect(contrast(parseHex(s.accentText), parseHex(surface))).toBeGreaterThanOrEqual(4.5);
      expect(contrast(parseHex(s.onAccent), parseHex(accent))).toBeGreaterThanOrEqual(4.5);
    }
  });
});
