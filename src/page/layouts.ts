import type { Look } from '../settings';
import type { Theme } from '../themes/types';
import { EDITOR_BOX, h, MESSAGE_WIDTH, TITLE_BAR_LAYER } from './hooks';
import { shades } from './variables';

/** The sheet is this much wider than the messages, in px. */
export const SHEET_EXTRA = 112;
/** With less scene than this on each side, the sheet lets it show through a little. */
const SCENE_BESIDE = 80;
/** What stays free on each side of the messages in a narrow window. Where scrollbars take no room it is 14px, without the gutter below. */
const MARGIN = 24;
/** claude.ai keeps this much of it free itself, for a scrollbar. */
const GUTTER = 10;

/**
 * For the size of the scrolling area's background, where `100%` is the area's own width.
 * Gives `size` where the area is at least `from` px wide, and 0 where it is narrower. The 0.01px makes `from` itself count.
 */
const fromWidth = (from: number, size: string) => `clamp(0px, (100% - ${from - 0.01}px) * 999999, ${size})`;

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
  const { sheet, side, field, line } = theme.colors;
  const inChat = (...parts: string[]) => parts.map((part) => `${h.chatPage} ${part}`).join();
  /** Parts inside that use the page color as their own take this one instead. */
  const pageColor = (color: string) => `--cds-surface-1:${color} !important;--cds-page-bg:${color} !important`;
  const solid = (color: string) => `background-color:${color} !important;${pageColor(color)}`;

  const rules = [
    `${h.sidePanes},${h.notices}{${solid(sheet ?? side)}}`,
    `${h.chatPage}{${MESSAGE_WIDTH}:${width}px !important}`,
    // The scrolling area can be narrower than the chat page, so the width comes from there.
    `${inChat(h.messageList, h.composerHolder)}{box-sizing:border-box !important;width:min(${width}px, 100% - ${2 * (MARGIN - GUTTER)}px) !important;max-width:none !important;margin-inline:auto !important;padding-inline:0 !important}`,
    `${inChat(h.messageRow, h.messageArticle)}{max-width:none !important;padding-inline:0 !important}`,
    // Messages scroll under the title bar, so it is solid in every theme.
    `${inChat(h.titleBar)}{${solid(sheet ?? side)};border-bottom:1px solid ${line} !important}`,
    `${inChat(TITLE_BAR_LAYER)}{display:none !important}`,
    `${inChat(EDITOR_BOX)}{${solid(field)}}`,
  ];
  // Without a sheet the scene shows behind the whole chat. claude.ai gives this area the page color.
  if (!sheet) return [...rules, `${inChat(h.scroller)}{background:transparent !important}`].join('\n');

  const { narrowSheetSolid } = shades(look);
  const { stops, reach } = edges(theme);
  const sheetWidth = `min(100%, ${width + SHEET_EXTRA}px)`;
  const strip = (color: string, size: string) => `linear-gradient(${color}, ${color}) center / ${size} 100% no-repeat`;
  const solidWidth = fromWidth(width + SHEET_EXTRA + 2 * SCENE_BESIDE, sheetWidth);
  // At any width, one of the first two is 0 wide. A background of the scrolling area stays in place while the messages scroll.
  const background = [
    strip(sheet, solidWidth),
    strip(`color-mix(in srgb, ${sheet} ${Math.round(narrowSheetSolid * 100)}%, transparent)`, `calc(${sheetWidth} - ${solidWidth})`),
    `linear-gradient(90deg, ${stops}) center / calc(${sheetWidth} + ${2 * reach}px) 100% no-repeat`,
  ].join(', ');
  const toSheetEdge = SHEET_EXTRA / 2;
  return [
    ...rules,
    `${inChat(h.scroller)}{background:${background} !important;${pageColor(sheet)}}`,
    // Messages scroll under the message box, so it is solid as far as the sheet reaches, also where the sheet is not.
    `${inChat(h.composerHolder)}{background:${sheet} !important;box-shadow:-${toSheetEdge}px 0 ${sheet},${toSheetEdge}px 0 ${sheet} !important}`,
    `${inChat(h.composerChin)}{background:transparent !important}`,
  ].join('\n');
}
