import { luminance, mix, parseHex, readable, solidity, textOn, toHex, type Hex, type Rgb } from '../color';
import { stacksFor } from '../fonts';
import { shownBehind } from '../material';
import { behind } from '../scenes';
import type { Look } from '../settings';
import type { CODE_TOKENS } from './hooks';

export interface Shades {
  muted: Hex; accentText: Hex; onAccent: Hex; code: Record<CodeToken, Hex>;
  /** For code in the text of a reply. */
  inlineCode: Hex;
  /** The solid ones. */
  surfaces: Hex[];
  /** Muted text and inline code on the shade behind a chat. */
  chatMuted: Hex; chatInlineCode: Hex;
  /** Muted text on the sidebar, the title bar and the message box. */
  panelMuted: Hex;
  // How solid the see-through surfaces are, from 0 to 1.
  /** The chat pane of a theme without a sheet, in the page color. */
  paneSolid: number;
  /** How solid the page color would have to be behind the greeting. */
  greetingSolid: number;
  /** The same for the boxes of a new chat in Bare. */
  boxSolid: number;
}
type CodeToken = keyof typeof CODE_TOKENS;
/** How much of the text color claude.ai puts behind code in the text. */
const CODE_TINT = 0.075;
/** For muted text and code on the shade: how fast they come closer to normal text as more of the scene shows, and how close at most. Both by eye. */
const CHAT_BOOST = { speed: 1.7, most: 0.75 };
/** Muted text on the shade behind a chat. The variable follows claude.ai's setting for higher contrast. */
export const CHAT_MUTED = '--ct-chat-muted';
/** The same on the parts that are made of a material. They have edges that hold them together, so their text comes closer to normal text sooner. Both by eye. */
export const PANEL_MUTED = '--ct-panel-muted';
const PANEL_BOOST = { speed: 1.15, most: 0.8 };
type Vars = Record<string, string>;

export function shades(look: Look): Shades {
  const { colors, brightest } = look.theme;
  const surfaces = [colors.bg, colors.sheet, colors.side, colors.field, colors.code, colors.menu, colors.user].filter((s): s is Hex => s !== null);
  const onCode = (color: Hex) => readable(color, [colors.code]);
  const muted = readable(colors.muted, surfaces);
  const accentText = readable(look.accent, surfaces);
  // 1% more than the text needs, because the browser rounds the colors of the scene and of the surface over it.
  const needs = (color: Hex, min: number) => ({ color, min: min * 1.01 });
  const chat = [needs(colors.text, 7), needs(muted, 4.5), needs(accentText, 4.5)];
  const scene = behind(look);
  /** With more of the scene than this, plain muted text is hard to read where the scene is at its brightest. */
  const mutedUpTo = colors.sheet ? 1 - solidity([needs(muted, 4.5)], colors.sheet, scene, 0) : 1;
  const boost = Math.min(CHAT_BOOST.most, Math.max(0, look.through - mutedUpTo) * CHAT_BOOST.speed);
  const inlineCode = readable(colors.keyword, [colors.bg, colors.sheet ?? colors.bg].map((surface) => blend(surface, colors.text, CODE_TINT)));
  return {
    muted,
    chatMuted: blend(muted, colors.text, boost),
    panelMuted: blend(muted, colors.text, Math.min(PANEL_BOOST.most, shownBehind(look) * PANEL_BOOST.speed)),
    accentText,
    onAccent: textOn(look.accent, colors.onAccent),
    code: { keyword: onCode(colors.keyword), string: onCode(colors.string), number: onCode(colors.number), comment: onCode(colors.comment) },
    inlineCode,
    chatInlineCode: blend(inlineCode, colors.text, boost),
    surfaces,
    paneSolid: solidity(chat, colors.bg, scene, 0.55),
    greetingSolid: solidity([needs(colors.text, 3)], colors.bg, scene, 0),
    // The soft edge of the letters makes up for the rest, which was measured.
    boxSolid: solidity([needs(colors.text, 3)], colors.sheet ?? colors.bg, brightest ? [mix(parseHex(brightest), parseHex(colors.bg), look.dim)] : scene, 0),
  };
}

/** The corners of the message box. A theme without round corners has none there either. Messages pass under the box, and would show beside larger ones. */
export const boxRadius = ({ radius }: Look['theme']) => (radius === 0 ? 0 : Math.min(radius + 4, 14));

/** `x` at n% over nothing. */
const a = (x: string, n: number) => `color-mix(in srgb, ${x} ${n}%, transparent)`;
const blend = (x: Hex, y: Hex, shareOfY: number) => toHex(mix(parseHex(x), parseHex(y), shareOfY));

/** Variables that read the same as the page's own setting for higher contrast: muted text. */
export const MUTED_VARIABLES = ['text-secondary', 'text-muted', 'text-placeholder', 'solid-secondary', 'solid-muted', 'prose-struck-color'].map((n) => `--cds-${n}`);

// Percent of white that the reference gives each variable, now taken from the text color.
const TEXT_PERCENT: Record<string, number> = {
  'alpha-0': 0, 'alpha-1': 5, 'alpha-2': 10, 'alpha-3': 20, 'alpha-4': 35, 'alpha-5': 50, 'alpha-6': 60, 'alpha-7': 70, 'alpha-8': 85, 'alpha-9': 95,
  'bg-neutral': 5, 'bg-neutral-hover': 7.5,
  'fill-card': 3, 'fill-card-hover': 5, 'fill-control': 10, 'fill-control-hover': 20, 'fill-disabled': 5,
  'fill-field': 5, 'fill-field-ring': 0, 'fill-field-hover-ring': 0,
  'fill-ghost-hover': 7.5, 'fill-ghost-selected': 15, 'fill-button-ghost-hover': 7.5,
  'fill-secondary': 15, 'fill-secondary-hover': 21.6, 'fill-secondary-ring': 0, 'fill-secondary-pressed-ring': 10,
  'segmented-control-track': 5, 'segmented-control-thumb': 20,
};
const TEXT_MIX: Record<string, number> = { 'alpha-2': 10, 'bg-neutral': 5, 'fill-card': 3, 'fill-ghost-hover': 7.5, 'fill-ghost-selected': 15 };
const ACCENT_PERCENT: Record<string, number> = {
  'bg-accent': 12, 'bg-accent-layer': 6, 'bg-accent-muted': 10, 'bg-accent-halo': 60, 'border-accent': 22.2,
};

// Status colors from the reference, made readable on every surface.
const STATUS_TEXT: Record<string, Hex> = {
  'text-danger': '#f49090', 'text-success': '#53c556', 'text-warning': '#e49c06', 'text-pro': '#a89af0',
  'text-tint-aqua': '#2bc6a5', 'text-tint-blue': '#6aabf1', 'text-tint-green': '#53c556', 'text-tint-magenta': '#ee7fac',
  'text-tint-orange': '#f18a59', 'text-tint-red': '#f17778', 'text-tint-violet': '#a89af0', 'text-tint-yellow': '#e49c06',
  'text-git-added': '#32d74b', 'text-git-closed': '#ff6159', 'text-git-conflicting': '#fa832e', 'text-git-draft': '#a6a6a6',
  'text-git-merged': '#b796ff', 'text-git-modified': '#ffd014', 'text-git-removed': '#ff2c56', 'text-diff-added': '#32d74b',
};

const FONTS = {
  body: ['--cds-font-sans', '--font-sans', '--font-sans-serif', '--font-ui', '--font-user-message', '--font-claude-response', '--font-serif', '--font-ui-serif'],
  display: ['--cds-font-sans-display', '--cds-font-voice', '--font-voice'],
  code: ['--cds-font-mono', '--cds-font-mono-ui', '--font-mono'],
};
const WEIGHTS = { body: 400, regular: 400, control: 500, medium: 500, badge: 500, bold: 600, semibold: 600 };

const RAMP_STEPS = [
  ...Array.from({ length: 11 }, (_, i) => i * 10),
  ...Array.from({ length: 14 }, (_, i) => 150 + i * 50),
  ...Array.from({ length: 10 }, (_, i) => 810 + i * 10),
];

function ramp(anchors: [number, Hex][]): Record<number, Hex> {
  const out: Record<number, Hex> = {};
  for (const n of RAMP_STEPS) {
    const i = Math.max(1, anchors.findIndex(([at]) => at >= n));
    const [p0, c0] = anchors[Math.min(i, anchors.length - 1) - 1]!;
    const [p1, c1] = anchors[Math.min(i, anchors.length - 1)]!;
    const t = Math.min(1, Math.max(0, (n - p0) / (p1 - p0)));
    out[n] = blend(c0, c1, t);
  }
  return out;
}

function hsl([r, g, b]: Rgb): string {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  let hue = 0;
  if (d !== 0) {
    if (max === R) hue = ((G - B) / d) % 6;
    else if (max === G) hue = (B - R) / d + 2;
    else hue = (R - G) / d + 4;
  }
  return `${Math.round((hue * 60 + 360) % 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

export function variables(look: Look): { root: Vars; frame: Vars; codePage: Vars } {
  const { theme, accent: A } = look;
  const c = theme.colors;
  const T = c.text;
  const dark = theme.mode === 'dark';
  const { muted: M, chatMuted, panelMuted, accentText: At, onAccent, inlineCode, surfaces } = shades(look);
  const accentHover = blend(A, T, 0.12);
  const raised = c.sheet ?? c.side;
  const root: Vars = {};
  const set = (names: string[], value: string) => names.forEach((n) => (root[`--cds-${n}`] = value));

  set(['page-bg', 'surface-1'], c.bg);
  set(['surface-0'], c.code);
  set(['surface-2', 'surface-3', 'surface-panel'], raised);
  set(['surface-popover', 'tooltip-bg'], c.menu);
  set(['surface-sidebar'], c.side);
  set(['text-primary', 'tooltip-fg', 'solid-primary', 'fill-primary'], T);
  set(['fill-primary-hover'], blend(T, c.bg, 0.12));
  set(['fill-primary-layer'], a(c.bg, 10));
  set(['on-primary'], c.bg);
  set(MUTED_VARIABLES.map((n) => n.slice(6)), M);
  root[CHAT_MUTED] = chatMuted;
  root[PANEL_MUTED] = panelMuted;
  set(['text-disabled', 'text-button-disabled', 'text-button-icon-disabled'], a(T, 40));
  set(['text-accent', 'text-link-color', 'chat-composer-link', 'chat-composer-link-hover', 'prose-marker-color'], At);
  for (const [name, value] of Object.entries(STATUS_TEXT)) set([name], readable(value, surfaces));

  set(['fill-accent', 'fill-brand', 'fill-brand-icon-only', 'fill-dot', 'clay'], A);
  set(['fill-accent-hover', 'fill-brand-hover', 'clay-emphasized'], accentHover);
  set(['on-accent', 'on-brand'], onAccent);
  for (const [name, n] of Object.entries(ACCENT_PERCENT)) set([name], a(A, n));
  set(['bg-accent--mix'], `${A} ${ACCENT_PERCENT['bg-accent']}%`);

  for (const [name, n] of Object.entries(TEXT_PERCENT)) set([name], a(T, n));
  for (const [name, n] of Object.entries(TEXT_MIX)) set([`${name}--mix`], `${T} ${n}%`);
  // A theme without a bubble needs its color only where the rules that take the bubble away find no message.
  set(['bg-user-message'], c.user ?? c.field);

  set(['border', 'border-line', 'border-line-muted', 'composer-ring'], c.line);
  set(['border-strong'], a(T, 20));
  set(['border-stronger'], a(T, 40));
  set(['focus-shadow', 'focus-shadow--ring', 'focus-halo', 'focus-halo-steps'], `0 0 0 2px ${A}`);
  set(['backdrop'], dark ? a(c.code, 60) : a(T, 35));

  set(['radius'], `${theme.radiusSmall}px`);
  set(['radius-composer'], `${boxRadius(theme)}px`);
  set(['message-bubble-radius'], `${theme.radius}px`);
  set(['font-size-prose'], `${theme.textSize}px`);
  set(['leading-prose'], `${+(theme.textSize * theme.lineHeight).toFixed(2)}px`);
  set(['prose-code-color'], inlineCode);

  const stacks = stacksFor(look);
  for (const [use, names] of Object.entries(FONTS)) for (const name of names) root[name] = stacks[use as keyof typeof stacks];
  for (const [name, weight] of Object.entries({ ...WEIGHTS, header: theme.headingWeight })) {
    set([`font-weight-${name}`], `${weight}`);
    set([`font-wght-${name}`], `"wght" ${weight}`);
    // The page puts more axes behind this one, so the comma belongs to the value.
    set([`font-axis-wght-${name}`], `"wght" ${weight},`);
  }
  set(['font-axis-wght'], `"wght" ${WEIGHTS.body},`);
  set(['prose-weight-heading-serif'], `${theme.headingWeight}`);
  set(['prose-axis-wght-heading-serif'], `"wght" ${theme.headingWeight},`);

  const brighter = luminance(parseHex(c.side)) >= luminance(parseHex(c.bg)) ? [c.side, c.bg] : [c.bg, c.side];
  const grays = ramp(
    dark
      ? [[0, T], [400, M], [750, c.menu], [810, brighter[0]!], [840, brighter[1]!], [900, c.code]]
      : [[0, c.field], ...(c.sheet ? [[30, c.sheet] as [number, Hex]] : []), [100, c.bg], [500, M], [900, T]],
  );
  for (const n of RAMP_STEPS) {
    root[`--cds-gray-${n}`] = grays[n]!;
    root[`--cds-neutral-${n}`] = grays[dark ? 900 - n : n]!;
  }

  const frame: Vars = {
    '--df-bg-page-hsl': hsl(parseHex(c.bg)),
    '--df-sidebar-bg': c.side,
    '--df-web-sidebar-bg': c.side,
    '--df-web-sidebar-bg-image': 'none',
    '--df-surface-primary': c.side,
    '--df-hover': c.hover,
    '--df-selected': a(T, 8),
    '--panel-hairline': c.line,
  };

  const codePage: Vars = {
    '--z0': c.code, '--z1': c.bg, '--z2': c.side, '--z3': c.field, '--z4': c.menu,
    '--z5': blend(c.menu, T, 0.08), '--z6': blend(c.menu, T, 0.16),
    '--accent': A, '--accent-brand': A,
    '--surface-primary-elevated': c.menu, '--surface-prompt-blur': c.side, '--surface-prompt-focus-hover': c.field,
  };
  [0, 4, 8, 12, 16, 25, 48, 70, 80].forEach((n, i) => (codePage[`--t${i}`] = a(T, n)));
  codePage['--t9'] = T;

  return { root, frame, codePage };
}

/** Variables the extension leaves as claude.ai sets them. */
export const LEFT_ALONE: RegExp[] = [
  /^--cds-(bg|border|fill)-(danger|success|warning|pro)(-|$)/,
  /^--cds-(border|fill)-git-/,
  /^--cds-border-editor-/,
  /^--cds-shadow-/,
  /^--cds-oncolor-/,
  /^--cds-ground/,
  /^--cds-sticky-/,
  /^--cds-dialog-/,
  /^--cds-chat-composer-incognito-/,
  /^--cds-focus-.*danger/,
  /^--cds-on-(danger|success|warning|pro)$/,
  /^--cds-message-bubble-(?!radius$)/,
  /^--cds-text-wrap-style$/,
  /^--cds-(font-size|leading)-(?!prose$)/,
  /^--cds-font-weight-os-/,
];
