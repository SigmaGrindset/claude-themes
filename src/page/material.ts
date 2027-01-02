import type { Hex } from '../color';
import { shownBehind } from '../material';
import type { Look } from '../settings';
import { important } from './rules';
import { MUTED_VARIABLES, PANEL_MUTED, shades } from './variables';

/** On the root element while the page shows the scene and messages can end early: the background of the sidebar and the title bar, that of the message box, and what both do to the scene. Without them, these parts are solid. */
export const SIDE = '--ct-side';
export const BOX = '--ct-box';
/** The background of the boxes of a new chat, where it isn't that of the other parts. */
export const NEW_BOX = '--ct-new-box';
export const BLUR = '--ct-blur';
/** What hides the messages that scroll below the message box. Nothing where they end above it. */
export const STRIP = '--ct-strip';

/** `color` with this much of it left. */
export const seeThrough = (color: string, solid: number) => `color-mix(in srgb, ${color} ${+(solid * 100).toFixed(1)}%, transparent)`;
const white = (strength: number) => `rgb(255 255 255/${strength})`;

const FROST = 'blur(22px)';
/** A sheen from top to bottom, a bright line at the top, and a fainter one all around. */
const GLASS = {
  light: { sheen: [0.34, 0.12], top: 0.9, edge: 0.55, filter: 'blur(8px) saturate(1.1) brightness(1.04)' },
  dark: { sheen: [0.1, 0.03], top: 0.3, edge: 0.13, filter: 'blur(8px) saturate(1.5) brightness(0.8)' },
} as const;
const LIFT = { light: '0 10px 30px -12px rgb(20 45 62/.35)', dark: '0 12px 34px -14px rgb(0 0 0/.55)' };
/** Around the letters in Bare: how far each layer reaches, in px, and how strong it is. So close that it reads as an edge, not as a smudge. */
const GLOW = [[1.5, 0.75], [4, 0.6], [10, 0.45]] as const;
const ICON_GLOW = [[1.5, 0.7], [5, 0.5]] as const;

/** What lies behind a chat. */
const pageColor = ({ theme }: Look) => theme.colors.sheet ?? theme.colors.bg;

/** The background of a part in this color. */
export function fill(look: Look, color: Hex): string {
  const { material, theme } = look;
  if (material === 'solid') return color;
  if (material === 'bare') return 'none';
  const shown = seeThrough(color, 1 - shownBehind(look));
  if (material !== 'glass') return shown;
  const [top, bottom] = GLASS[theme.mode].sheen;
  return `linear-gradient(${white(top)}, ${white(bottom)}), ${shown}`;
}

/** These boxes lie on the middle of the scene, which can be a lot brighter than what is behind the parts of a chat. */
export function boxOnNewChat(look: Look): string | null {
  const { material, theme } = look;
  if (material === 'bare') {
    const { boxSolid } = shades(look);
    return boxSolid > 0 ? seeThrough(pageColor(look), boxSolid) : null;
  }
  const { lessOnNewChat: less } = theme;
  return less && material !== 'solid' ? fill({ ...look, behind: look.behind - less }, theme.colors.field) : null;
}

/** What such a part does to the scene behind it. */
export const filter = ({ material, theme }: Look) => (material === 'frost' ? FROST : material === 'glass' ? GLASS[theme.mode].filter : 'none');

/** The line around a part, or its own line at the edge of the window. */
export const lineColor = ({ material, theme }: Look) => (material === 'glass' ? white(GLASS[theme.mode].edge) : theme.colors.line);

interface Edges {
  /** A line around it, in this color if it isn't the usual one. */
  line?: boolean | string;
  /** A shadow on what is behind it. */
  raised?: boolean;
}

/** The box shadow of a part. */
export function edges(look: Look, { line = false, raised = false }: Edges): string {
  const { material, theme } = look;
  const own = typeof line === 'string' ? line : null;
  const around = (color: string) => `inset 0 0 0 1px ${color}`;
  // A light line and a dark one, so it can be seen on any scene.
  if (material === 'bare') return line ? `${around(own ?? seeThrough(theme.colors.text, 0.3))},0 0 0 1px ${seeThrough(pageColor(look), 0.35)}` : 'none';
  const shadows = [
    ...(line && !own && material === 'glass' ? [`inset 0 1px 0 ${white(GLASS[theme.mode].top)}`] : []),
    ...(line ? [around(own ?? lineColor(look))] : []),
    ...(raised ? [LIFT[theme.mode]] : []),
  ];
  return shadows.join() || 'none';
}

/** All of it, for a part on a page that shows the scene for sure. Without `blur` for what lies in a masked part of the page, where the browser can't blur the scene. */
export const surface = (look: Look, color: Hex, { blur = true, ...rest }: Edges & { blur?: boolean } = {}): Record<string, string> => ({
  background: fill(look, color),
  'backdrop-filter': blur ? filter(look) : 'none',
  'box-shadow': edges(look, rest),
});

/** Muted text on such a part. */
export const mutedOnPanels = () => important(Object.fromEntries(MUTED_VARIABLES.map((name) => [name, `var(${PANEL_MUTED})`])));

/** The letters and the icons of these parts in Bare. */
export const glowing = (look: Look, ...parts: string[]) => [
  `${parts.join()}{text-shadow:${GLOW.map(([reach, solid]) => `0 0 ${reach}px ${seeThrough(pageColor(look), solid)}`).join()} !important}`,
  `${parts.map((part) => `${part} svg`).join()}{filter:${ICON_GLOW.map(([reach, solid]) => `drop-shadow(0 0 ${reach}px ${seeThrough(pageColor(look), solid)})`).join(' ')} !important}`,
];

/** The variables above. */
export function onScene(look: Look): string {
  const newBox = boxOnNewChat(look);
  return `${SIDE}:${fill(look, look.theme.colors.side)};${BOX}:${fill(look, look.theme.colors.field)};${newBox ? `${NEW_BOX}:${newBox};` : ''}${BLUR}:${filter(look)};${STRIP}:transparent`;
}
export const NOT_ON_SCENE = important({ [SIDE]: 'initial', [BOX]: 'initial', [NEW_BOX]: 'initial', [BLUR]: 'initial', [STRIP]: 'initial' });
