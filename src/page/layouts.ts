import { stacksFor } from '../fonts';
import type { Look } from '../settings';
import type { Theme } from '../themes/types';
import {
  ARTICLES, ATTACHMENTS, BELOW_BOX_CONTENT, BELOW_BOX_FILLED, BOX_BUTTONS, BOX_NOTICES, EDITOR_BOX, GREETING_AREA, GREETING_BLOCK, GREETING_LINE, h, MESSAGE_WIDTH, NEW_PAGE_BAR,
  PRIVATE_NOTE, REPLY_HEADINGS, REPLY_LIST_MARKS, SENT, TEXT_GRIDS, TITLE_BAR_LAYER,
} from './hooks';
import { LONG } from './messages';
import { shades } from './variables';

/** The sheet is this much wider than the messages, in px. */
export const SHEET_EXTRA = 112;
/** With less scene than this on each side, the sheet lets it show through a little. */
const SCENE_BESIDE = 80;
/** What stays free on each side of the messages in a narrow window. Where scrollbars take no room it is 14px, without the gutter below. */
const MARGIN = 24;
/** claude.ai keeps this much of it free itself, for a scrollbar. */
const GUTTER = 10;
/** Messages fade out over this much of the area that holds the message box, right above the box. */
const FADE = 24;
/** claude.ai's room between the greeting and the message box. */
const BELOW_GREETING = 24;
/** The patch behind the greeting fades out over this much, so it ends above the message box. */
const PATCH_REACH = 20;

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

type Layout = Theme['layout'];

/** The mockup's greeting in each layout: how heavy and how large. */
const GREETING: Record<Layout, [weight: number, size: string]> = {
  log: [400, 'clamp(26px, 3vw, 36px)'],
  bubbles: [500, 'clamp(30px, 4vw, 46px)'],
  cards: [600, 'clamp(30px, 4vw, 46px)'],
  headings: [400, 'clamp(38px, 4.6vw, 58px)'],
};

const important = (declarations: Record<string, string>) => Object.entries(declarations).map(([name, value]) => `${name}:${value} !important`).join(';');
const inChat = (...parts: string[]) => parts.map((part) => `${h.chatPage} ${part}`).join();
const onNewChat = (...parts: string[]) => parts.map((part) => `${h.newPage} ${part}`).join();

/** Parts inside that use the page color as their own take this one instead. */
const pageColor = (color: string) => important({ '--cds-surface-1': color, '--cds-page-bg': color });
const solid = (color: string) => `${important({ 'background-color': color })};${pageColor(color)}`;
/** The color of what lies on the page by itself, such as a pane. */
const raised = ({ colors }: Theme) => colors.sheet ?? colors.side;

/** claude.ai sets the weight of its variable fonts a second time, in a way that wins over `font-weight`. */
const weight = (value: number) => important({ 'font-weight': `${value}`, 'font-variation-settings': `"wght" ${value}` });
const px = (value: number) => `${+value.toFixed(2)}px`;
const corners = (radius: number) => important({ 'border-radius': px(radius) });

/** The edge of the message box: a line, or in Paper a shadow and no line. It is drawn inside, so it takes no room. */
function boxEdge({ layout, radius, colors }: Theme) {
  const cards = layout === 'cards';
  const shadow = cards ? `,0 1px 2px ${ink(0.24)},0 12px 26px -10px ${ink(0.4)}` : '';
  const line = (color: string) => important({ 'box-shadow': `inset 0 0 0 1px ${color}${shadow}` });
  return { plain: `${line(cards ? 'transparent' : colors.line)};${corners(cards ? 6 : radius + 4)}`, focused: line };
}

/** Panes, the message box, and the width and text of a chat. */
function shared(look: Look): string[] {
  const { theme, width, accent } = look;
  const { field, line } = theme.colors;
  const edge = boxEdge(theme);
  const headings = (size: number) => `${important({ 'font-family': stacksFor(look).display, 'font-size': px(theme.textSize * size), 'line-height': '1.3' })};${weight(theme.headingWeight)}`;
  const [large, small] = theme.layout === 'headings' ? [1.5, 1.36] : [1.36, 1.22];
  return [
    `${h.sidePanes},${h.notices}{${solid(raised(theme))}}`,
    `${h.composerCard}{${important({ 'background-color': field })};${edge.plain}}`,
    `${h.composerCard}:focus-within{${edge.focused(accent)}}`,
    `${BOX_BUTTONS},${inChat(h.codeCard)}{${corners(theme.radiusSmall)}}`,

    `${h.chatPage}{${MESSAGE_WIDTH}:${width}px !important}`,
    // The scrolling area can be narrower than the chat page, so the width comes from there.
    `${inChat(h.messageList, h.composerHolder)}{box-sizing:border-box !important;width:min(${width}px, 100% - ${2 * (MARGIN - GUTTER)}px) !important;max-width:none !important;margin-inline:auto !important;padding-inline:0 !important}`,
    `${inChat(h.messageRow, h.messageArticle)}{max-width:none !important;padding-inline:0 !important}`,
    // Messages scroll under the title bar, so it is solid in every theme.
    `${inChat(h.titleBar)}{${solid(raised(theme))};border-bottom:1px solid ${line} !important}`,
    `${inChat(TITLE_BAR_LAYER)}{display:none !important}`,

    `${inChat(EDITOR_BOX)}{${solid(field)};${important({ width: '100%', 'max-width': 'none', 'border-radius': px(theme.radius) })}}`,
    `${inChat(...TEXT_GRIDS)}{${important({ 'grid-template-columns': 'minmax(0, 1fr)', 'overflow-wrap': 'break-word' })}}`,
    `${inChat(REPLY_HEADINGS.large)}{${headings(large)}}`,
    `${inChat(REPLY_HEADINGS.small)}{${headings(small)}}`,
    `${inChat(REPLY_LIST_MARKS)}{${important({ color: shades(look).accentText })}}`,
  ];
}

/** The strip behind the messages, and the solid area around the message box in it. */
function onSheet(look: Look, sheet: string): string[] {
  const { theme, width } = look;
  const { stops, reach } = edges(theme);
  const sheetWidth = `min(100%, ${width + SHEET_EXTRA}px)`;
  const strip = (color: string, size: string) => `linear-gradient(${color}, ${color}) center / ${size} 100% no-repeat`;
  const solidWidth = fromWidth(width + SHEET_EXTRA + 2 * SCENE_BESIDE, sheetWidth);
  // At any width, one of the first two is 0 wide. A background of the scrolling area stays in place while the messages scroll.
  const background = [
    strip(sheet, solidWidth),
    strip(`color-mix(in srgb, ${sheet} ${Math.round(shades(look).narrowSheetSolid * 100)}%, transparent)`, `calc(${sheetWidth} - ${solidWidth})`),
    `linear-gradient(90deg, ${stops}) center / calc(${sheetWidth} + ${2 * reach}px) 100% no-repeat`,
  ].join(', ');
  return [
    `${inChat(h.scroller)}{background:${background} !important;${pageColor(sheet)}}`,
    // Messages scroll under the message box, so it is solid as far as the sheet reaches, also where the sheet is not.
    // A border image can stick out like a shadow, without making the page wider, and can fade like a background.
    `${inChat(h.composerHolder)}{background:none !important;border-image:linear-gradient(transparent, ${sheet} ${FADE}px) 0 fill / 0 / 0 ${SHEET_EXTRA / 2}px !important}`,
    `${inChat(h.composerChin)}{background:transparent !important}`,
  ];
}

/** No sheet here: the scene is behind everything, and what has text gets a solid surface of its own. */
function newChat(look: Look): string[] {
  const { theme, width, accent } = look;
  const { bg, text, field } = theme.colors;
  const surface = raised(theme);
  const edge = boxEdge(theme);
  const [greetingWeight, greetingSize] = GREETING[theme.layout];
  const { greetingSolid } = shades(look);
  const patch = `color-mix(in srgb, ${bg} ${Math.round(greetingSolid * 100)}%, transparent)`;
  return [
    `${NEW_PAGE_BAR.bar}{background:none !important}`,
    `${NEW_PAGE_BAR.layer}{display:none !important}`,
    `${NEW_PAGE_BAR.buttons}{${important({ 'background-color': surface })};${corners(theme.radiusSmall)}}`,
    `${NEW_PAGE_BAR.buttons}:hover{${important({ 'background-color': `color-mix(in srgb, ${text} 8%, ${surface})` })}}`,

    `${onNewChat(h.composerHolder)}{${important({ 'grid-template-columns': `minmax(0, ${width}px)` })}}`,
    `${onNewChat(BOX_NOTICES)}{${solid(surface)};${corners(theme.radiusSmall)}}`,
    // One box around the card and the row below it, so the row isn't on the scene.
    `${onNewChat(h.composer)}{${solid(field)};${edge.plain}}`,
    `${onNewChat(h.composer)}:focus-within{${edge.focused(accent)}}`,
    `${onNewChat(`${h.composer} ${h.composerCard}`)}{${important({ background: 'none', 'box-shadow': 'none' })}}`,
    `${BELOW_BOX_CONTENT},${onNewChat(PRIVATE_NOTE)}{${solid(surface)};${edge.plain}}`,
    `${BELOW_BOX_FILLED}{padding-block:8px !important}`,
    `${onNewChat(PRIVATE_NOTE)}{padding:12px 16px !important}`,

    `${GREETING_AREA}{${important({ 'padding-bottom': `${BELOW_GREETING}px`, 'margin-bottom': '0' })}}`,
    // As wide as the message box, and 8px more on each side. A greeting on two lines takes all of it.
    `${GREETING_AREA} > *{max-width:min(${width + 16}px, 100% - 16px) !important}`,
    `${GREETING_LINE}{${important({ padding: '0', color: text, 'font-family': stacksFor(look).display, 'font-size': greetingSize, 'line-height': '1.15', 'letter-spacing': '-.02em', 'text-wrap': 'balance' })};${weight(greetingWeight)}}`,
    ...(greetingSolid > 0
      ? [
          `${h.greeting}{padding-inline:${PATCH_REACH}px !important}`,
          `${GREETING_BLOCK}{${important({ 'background-color': patch, 'box-shadow': `0 0 ${PATCH_REACH / 2}px ${PATCH_REACH / 2}px ${patch}`, 'border-radius': '16px' })}}`,
        ]
      : []),
  ];
}

/** What a message looks like in each layout. */
const messageStyles: Record<Layout, (look: Look) => string[]> = {
  log: () => [],

  bubbles: ({ theme }) => [`${inChat(SENT.bubble)}{${important({ 'max-width': '82%', padding: '11px 17px', 'border-radius': px(theme.radius) })}}`],

  cards: () => [
    `${inChat(SENT.bubble)}{${important({ 'max-width': '82%', padding: '11px 17px', 'border-radius': '4px', 'box-shadow': `0 1px 2px ${ink(0.22)},0 8px 18px -8px ${ink(0.34)}` })}}`,
  ],

  // Your message is the heading, the reply is the text. Long ones keep the normal size.
  headings: (look) => {
    const size = look.theme.textSize * 1.62;
    return [
      `${inChat(ARTICLES.yours)}{padding-top:46px !important}`,
      // The buttons below your message keep enough room, also while they are hidden.
      `${inChat(ARTICLES.reply)}{padding-top:0 !important}`,
      // A reply's text starts 4px in.
      `${inChat(SENT.message)}{${important({ 'align-items': 'flex-start', 'padding-left': '4px' })}}`,
      `${inChat(ATTACHMENTS)}{justify-content:flex-start !important}`,
      `${inChat(SENT.bubble)}{${important({ width: '100%', 'max-width': 'none', padding: '0', background: 'none', 'box-shadow': 'none', 'border-radius': '0' })}}`,
      `${inChat(SENT.text)}{${important({ color: shades(look).accentText })}}`,
      `${inChat(`${SENT.text}:not([${LONG}])`)}{${important({ 'font-family': stacksFor(look).display, 'font-size': px(size), 'line-height': '1.32', 'letter-spacing': '-.01em', 'text-wrap': 'pretty' })};${weight(400)}}`,
    ];
  },
};

export function layout(look: Look): string {
  const { sheet } = look.theme.colors;
  return [
    ...shared(look),
    // Without a sheet the scene shows behind the whole chat. claude.ai gives this area the page color.
    ...(sheet ? onSheet(look, sheet) : [`${inChat(h.scroller)}{background:transparent !important}`]),
    ...newChat(look),
    ...messageStyles[look.theme.layout](look),
  ].join('\n');
}
