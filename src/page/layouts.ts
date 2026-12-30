import type { Look } from '../settings';
import type { Theme } from '../themes/types';
import { h, MESSAGE_WIDTH, TITLE_BAR_LAYER } from './hooks';

/** The sheet is this much wider than the messages, in px. */
export const SHEET_EXTRA = 112;
/** With less scene than this on each side, the sheet lets it show through a little. */
const SCENE_BESIDE = 80;
const NARROW_SOLID = 88;
/** What stays free on each side of the messages in a narrow window. */
const MARGIN = 24;
/** claude.ai keeps this much of it free itself, for a scrollbar. */
const GUTTER = 10;

const SHADOW_REACH = 40;
/** The mockup's shadows added up: px from the sheet, then the strength on the left and on the right. */
const SHADOW = [[0, 0.223, 0.282], [2, 0.157, 0.222], [4, 0.112, 0.181], [8, 0.069, 0.137], [16, 0.024, 0.078], [24, 0.006, 0.038], [SHADOW_REACH, 0, 0]] as const;
const ink = (strength: number) => `rgb(20 45 62/${strength})`;
const SHADOWS = [
  ...SHADOW.toReversed().map(([at, left]) => `${ink(left)} ${SHADOW_REACH - at}px`),
  `transparent ${SHADOW_REACH}px calc(100% - ${SHADOW_REACH}px)`,
  ...SHADOW.map(([at, , right]) => `${ink(right)} calc(100% - ${SHADOW_REACH - at}px)`),
].join(', ');

/** What the sheet has along its left and right edge: the color stops from one side to the other, and how far they stick out. */
const edges = ({ layout, colors }: Theme) =>
  layout === 'cards'
    ? { stops: SHADOWS, reach: SHADOW_REACH }
    : { stops: `${colors.line} 1px, transparent 1px calc(100% - 1px), ${colors.line} calc(100% - 1px)`, reach: 1 };

export function layout(look: Look): string {
  const { theme, width } = look;
  const { sheet, side, line } = theme.colors;
  const inChat = (...parts: string[]) => parts.map((part) => `${h.chatPage} ${part}`).join();
  /** Parts inside that use the page color as their own take this one instead. */
  const pageColor = (color: string) => `--cds-surface-1:${color} !important;--cds-page-bg:${color} !important`;
  const solid = (color: string) => `background-color:${color} !important;${pageColor(color)}`;

  const rules = [
    `${h.sidePanes},${h.notices}{${solid(sheet ?? side)}}`,
    // The name stays the page's own, or its rules for that name would stop working.
    `${h.chatPage}{container-type:inline-size !important;${MESSAGE_WIDTH}:${width}px !important}`,
    // The scrolling area can be narrower than the chat page, so the width comes from there.
    `${inChat(h.messageList, h.composerHolder)}{box-sizing:border-box !important;width:min(${width}px, 100% - ${2 * (MARGIN - GUTTER)}px) !important;max-width:none !important;margin-inline:auto !important;padding-inline:0 !important}`,
    `${inChat(h.messageRow, h.messageArticle)}{max-width:none !important;padding-inline:0 !important}`,
    `${inChat(TITLE_BAR_LAYER)}{display:none !important}`,
  ];
  if (!sheet) return rules.join('\n');

  const { stops, reach } = edges(theme);
  const sheetWidth = `min(100%, ${width + SHEET_EXTRA}px)`;
  // A background of the scrolling area stays in place while the messages scroll.
  const strip = (color: string) =>
    `background:linear-gradient(${color}, ${color}) center / ${sheetWidth} 100% no-repeat, linear-gradient(90deg, ${stops}) center / calc(${sheetWidth} + ${2 * reach}px) 100% no-repeat !important`;
  const toSheetEdge = SHEET_EXTRA / 2;
  return [
    ...rules,
    `${inChat(h.titleBar)}{${solid(sheet)};border-bottom:1px solid ${line} !important}`,
    `${inChat(h.scroller)}{${strip(sheet)};${pageColor(sheet)}}`,
    `@container (width < ${width + SHEET_EXTRA + 2 * SCENE_BESIDE}px){${inChat(h.scroller)}{${strip(`color-mix(in srgb, ${sheet} ${NARROW_SOLID}%, transparent)`)}}}`,
    // Messages scroll under the message box, so it is solid as far as the sheet reaches, also where the sheet is not.
    `${inChat(h.composerHolder)}{background:${sheet} !important;box-shadow:-${toSheetEdge}px 0 ${sheet},${toSheetEdge}px 0 ${sheet} !important}`,
    `${inChat(h.composerChin)}{background:transparent !important}`,
  ].join('\n');
}
