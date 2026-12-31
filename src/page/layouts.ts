import { stacksFor } from '../fonts';
import type { Look } from '../settings';
import type { Theme } from '../themes/types';
import {
  ACTIVITY_COLUMN, ARTICLES, ATTACHMENTS, BELOW_BOX_CARDS, BELOW_BOX_CONTENT, BELOW_BOX_FILLED, BOX_BUTTONS, BOX_NOTICES, CURRENT_ROW, EDITOR_BOX, FRAMES, GREETING_AREA, GREETING_BLOCK,
  GREETING_LINE, h, MESSAGE_WIDTH, NEW_PAGE_BAR, OPEN_SIDEBAR, PRIVATE_NOTE, REPLY_HEADINGS, REPLY_LIST_MARKS, SENT_BUBBLE, SIDE_PANE, SIDEBAR_BOX, SIDEBAR_ROWS, TEXT_GRIDS, TITLE_BAR_LAYER, UNWRAPPED,
} from './hooks';
import { LONG } from './messages';
import { boxRadius, shades } from './variables';

/** The sheet is this much wider than the messages, in px. */
export const SHEET_EXTRA = 112;
/** With less scene than this on each side, the sheet lets it show through a little. */
const SCENE_BESIDE = 80;
/** What stays free on each side of the messages in a narrow window. Where scrollbars take no room it is 14px, without the gutter below. */
const MARGIN = 24;
/** claude.ai keeps this much of it free itself, for a scrollbar. */
const GUTTER = 10;
/** Between the tiles of a theme without a sheet, and around them. */
const GAP = 5;
/** The width claude.ai gives the activity panel, and leaves free for it next to the messages. */
const ACTIVITY_WIDTH = 280;
/** The room for the labels next to the messages, and how wide the messages have to be for it. */
const LABELS = { width: 72, from: 560 };
/** Where the text of a reply starts in its article. */
const TEXT_START = 4;
/** Messages fade out over this much of the area that holds the message box, right above the box. */
const FADE = 24;
/** Between the message box and the end of the chat, in a theme without a sheet. */
const BELOW_BOX = 10;
/** claude.ai's room between the greeting and the message box. */
const BELOW_GREETING = 24;
/** The patch behind the greeting fades out over this much, so it ends above the message box. */
const PATCH_REACH = 20;

/**
 * Gives `size` where `100%` is at least `from` px, and 0 where it is less. The 0.01px makes `from` itself count.
 * In the size of a background `100%` is the width of the element itself, and in a padding that of the element around it.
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
const seeThrough = (color: string, solid: number) => `color-mix(in srgb, ${color} ${Math.round(solid * 100)}%, transparent)`;

/**
 * For the area of the message box, so the messages that scroll under it don't show. It reaches this far out on both sides.
 * A border image can stick out like a shadow, without making the page wider, and can fade like a background.
 */
const fadesInto = (color: string, reach: number) => `background:none !important;border-image:linear-gradient(transparent, ${color} ${FADE}px) 0 fill / 0 / 0 ${reach}px !important`;

/**
 * The edge of the message box: a line, or in Paper a shadow and no line. It is drawn inside, so it takes no room.
 * Text right on the page color is too hard to read in that shadow, so next to such text it is a line in Paper too.
 */
function boxEdge(theme: Theme, { textBeside = false } = {}) {
  const { layout, colors } = theme;
  const cards = layout === 'cards';
  const shadows = cards && !textBeside;
  const shadow = shadows ? `,0 1px 2px ${ink(0.24)},0 12px 26px -10px ${ink(0.4)}` : '';
  const line = (color: string) => important({ 'box-shadow': `inset 0 0 0 1px ${color}${shadow}` });
  return { plain: `${line(shadows ? 'transparent' : colors.line)};${corners(cards ? 6 : boxRadius(theme))}`, focused: line };
}

/** One box around the card of the message box and the row below it. */
function oneBox({ theme, accent }: Look, on: (...parts: string[]) => string): string[] {
  const edge = boxEdge(theme);
  // In a private chat claude.ai has a dashed border around the card. Only its bottom is not on the line of the box, so that one stays, as a straight line.
  const card = {
    background: 'none', 'box-shadow': 'none', 'border-top-color': 'transparent', 'border-inline-color': 'transparent', 'border-bottom-left-radius': '0', 'border-bottom-right-radius': '0',
  };
  return [
    `${on(h.composer)}{${solid(theme.colors.field)};${edge.plain}}`,
    `${on(h.composer)}:focus-within{${edge.focused(accent)}}`,
    `${on(`${h.composer} ${h.composerCard}`)}{${important(card)}}`,
  ];
}

/** Panes, the message box, small corners, the title bar, and the width and text of a chat. */
function shared(look: Look): string[] {
  const { theme, width, accent } = look;
  const { field } = theme.colors;
  const edge = boxEdge(theme, { textBeside: true });
  const headings = (size: number) => `${important({ 'font-family': stacksFor(look).display, 'font-size': px(theme.textSize * size), 'line-height': '1.3' })};${weight(theme.headingWeight)}`;
  const [large, small] = theme.layout === 'headings' ? [1.5, 1.36] : [1.36, 1.22];
  return [
    `${h.sidePanes},${h.notices}{${solid(raised(theme))}}`,
    `${h.composerCard}{${important({ 'background-color': field })};${edge.plain}}`,
    `${h.composerCard}:focus-within{${edge.focused(accent)}}`,
    `${BOX_BUTTONS},${SIDEBAR_ROWS},${BELOW_BOX_CARDS},${inChat(h.codeCard)}{${corners(theme.radiusSmall)}}`,

    `${h.chatPage}{${MESSAGE_WIDTH}:${width}px !important}`,
    // The scrolling area can be narrower than the chat page, so the width comes from there.
    `${inChat(h.messageList, h.composerHolder)}{box-sizing:border-box !important;width:min(${width}px, 100% - ${2 * (MARGIN - GUTTER)}px) !important;max-width:none !important;margin-inline:auto !important;padding-inline:0 !important}`,
    // The list has the width then. Without it, claude.ai's own limit stays. The `:where` keeps this weaker than the rules for the messages below.
    `${inChat(...[h.messageRow, h.messageArticle].map((part) => `:where(${h.messageList}) ${part}`))}{max-width:none !important;padding-inline:0 !important}`,
    // Messages scroll under the title bar, so it is solid in every theme.
    `${inChat(h.titleBar)}{${solid(raised(theme))}}`,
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
  const { theme, width, accent } = look;
  const { stops, reach } = edges(theme);
  const edge = boxEdge(theme);
  const box = `${h.scroller} ${h.composerCard}`;
  const sheetWidth = `min(100%, ${width + SHEET_EXTRA}px)`;
  const strip = (color: string, size: string) => `linear-gradient(${color}, ${color}) center / ${size} 100% no-repeat`;
  const solidWidth = fromWidth(width + SHEET_EXTRA + 2 * SCENE_BESIDE, sheetWidth);
  // At any width, one of the first two is 0 wide. A background of the scrolling area stays in place while the messages scroll.
  const background = [
    strip(sheet, solidWidth),
    strip(seeThrough(sheet, shades(look).narrowSheetSolid), `calc(${sheetWidth} - ${solidWidth})`),
    `linear-gradient(90deg, ${stops}) center / calc(${sheetWidth} + ${2 * reach}px) 100% no-repeat`,
  ].join(', ');
  return [
    `${inChat(h.scroller)}{background:${background} !important;${pageColor(sheet)}}`,
    `${inChat(h.titleBar)}{border-bottom:1px solid ${theme.colors.line} !important}`,
    // Solid as far as the sheet reaches, also where the sheet is not. Without the scrolling area there is no sheet at all.
    `${inChat(`${h.scroller} ${h.composerHolder}`)}{${fadesInto(sheet, SHEET_EXTRA / 2)}}`,
    `${inChat(h.composerChin)}{background:transparent !important}`,
    `${inChat(box)}{${edge.plain}}`,
    `${inChat(box)}:focus-within{${edge.focused(accent)}}`,
  ];
}

/** Without a sheet, the sidebar, the title bar, the chat and what is open next to it are tiles, with the scene between them. */
function tiles(look: Look): string[] {
  const { theme, accent } = look;
  const { bg, line } = theme.colors;
  return [
    `${FRAMES.join()}{${important({ 'box-sizing': 'border-box', padding: `${GAP}px` })}}`,
    `${OPEN_SIDEBAR}{margin-right:${GAP}px !important}`,
    `${SIDEBAR_BOX},${inChat(h.titleBar, h.scroller)},${SIDE_PANE},${ACTIVITY_COLUMN}{${important({ 'box-sizing': 'border-box', border: `1px solid ${line}` })}}`,
    `${CURRENT_ROW}{box-shadow:inset 2px 0 ${accent} !important}`,

    // claude.ai pulls the chat up under the title bar. The margin at its right is for the activity panel, so that one stays.
    `${inChat(h.scroller)}{${important({ 'margin-top': `${GAP}px`, 'padding-top': '0', background: seeThrough(bg, shades(look).paneSolid) })}}`,
    // The message box starts where the text does, next to the room for the labels. Here `100%` is the scrolling area.
    `${inChat(h.composerHolder)}{${important({ 'padding-left': fromWidth(LABELS.from + 2 * (MARGIN - GUTTER), `${LABELS.width}px`), 'padding-bottom': `${BELOW_BOX}px` })};${fadesInto(bg, 0)}}`,
    // The box is solid itself. Below it, a strip in the page color hides what scrolls there.
    `${inChat(`${h.composerHolder}:has(${h.composer})`)}{border-image:none !important;background:linear-gradient(${bg}, ${bg}) right bottom / calc(100% - ${fromWidth(LABELS.from, `${LABELS.width}px`)}) ${BELOW_BOX}px no-repeat !important}`,
    `${inChat(BOX_NOTICES)}{${solid(raised(theme))}}`,
    ...oneBox(look, inChat),

    `${SIDE_PANE}{margin-left:${GAP}px !important}`,
    `${ACTIVITY_COLUMN}{${important({ width: `${ACTIVITY_WIDTH - GAP}px`, 'margin-top': `${GAP}px` })}}`,
  ];
}

/** No sheet here: the scene is behind everything, and what has text gets a solid surface of its own. */
function newChat(look: Look): string[] {
  const { theme, width } = look;
  const { bg, text } = theme.colors;
  const surface = raised(theme);
  const [greetingWeight, greetingSize] = GREETING[theme.layout];
  const { greetingSolid } = shades(look);
  const patch = seeThrough(bg, greetingSolid);
  return [
    `${NEW_PAGE_BAR.bar}{background:none !important}`,
    `${NEW_PAGE_BAR.layer}{display:none !important}`,
    `${NEW_PAGE_BAR.buttons}{${important({ 'background-color': surface })};${corners(theme.radiusSmall)}}`,
    `${NEW_PAGE_BAR.buttons}:hover{${important({ 'background-color': `color-mix(in srgb, ${text} 8%, ${surface})` })}}`,

    `${onNewChat(h.composerHolder)}{${important({ 'grid-template-columns': `minmax(0, ${width}px)` })}}`,
    `${onNewChat(BOX_NOTICES)}{${solid(surface)};${corners(theme.radiusSmall)}}`,
    // So the row below the card isn't on the scene.
    ...oneBox(look, onNewChat),
    `${BELOW_BOX_CONTENT},${onNewChat(PRIVATE_NOTE)}{${solid(surface)};${boxEdge(theme).plain}}`,
    // As wide as the message box. In a narrow window claude.ai makes it 8px wider on each side.
    `${h.belowBox}{margin-inline:0 !important}`,
    `${BELOW_BOX_CONTENT}{padding-inline:4px !important}`,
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

/** Your message as plain text at the left, where the text of a reply starts too, with its files and buttons. The files follow the message with a variable. */
const noBubble = ({ message, bubble }: { message: string; bubble: string }) => [
  `${inChat(message)}{${important({ 'align-items': 'flex-start', 'padding-left': `${TEXT_START}px` })};--ct-files:flex-start}`,
  `${inChat(ATTACHMENTS)}{justify-content:var(--ct-files, flex-end) !important}`,
  `${inChat(bubble)}{${important({ width: '100%', 'max-width': 'none', padding: '0', background: 'none', 'box-shadow': 'none', 'border-radius': '0' })}}`,
];

/** What a message looks like in each layout. */
const messageStyles: Record<Layout, (look: Look) => string[]> = {
  // A label next to each message says who wrote it, or above it where there is little room.
  log: (look) => {
    const line = look.theme.textSize * look.theme.lineHeight;
    const above = `(${px(line)} - ${fromWidth(LABELS.from, px(line))})`;
    const label = (article: string, styles: Record<string, string>) => `${inChat(`${article}::before`)}{${important(styles)}}`;
    /** `top` is claude.ai's own padding above the first line. The empty text after the slash is for screen readers, which hear who wrote it from claude.ai. */
    const signed = (article: string, name: string, top: number, color: string) => [
      `${inChat(article)}{padding-top:calc(${top}px + ${above}) !important}`,
      label(article, { content: `"${name}" / ""`, top: `${top}px`, color }),
    ];
    return [
      ...noBubble(UNWRAPPED.labeled),
      `${inChat(h.messageArticle)}{${important({ position: 'relative', 'padding-left': fromWidth(LABELS.from, `${LABELS.width}px`) })}}`,
      label(h.messageArticle, { position: 'absolute', left: `${TEXT_START}px`, font: `400 13px/${px(line)} ${stacksFor(look).code}` }),
      ...signed(ARTICLES.yours, 'you', 24, shades(look).accentText),
      // The variable follows claude.ai's setting for higher contrast.
      ...signed(ARTICLES.reply, 'claude', 8, 'var(--cds-text-secondary)'),
      // The status line is a bit higher than the text of a reply would be.
      label(ARTICLES.replyWithStatus, { top: '4px' }),
    ];
  },

  bubbles: ({ theme }) => [`${inChat(SENT_BUBBLE)}{${important({ 'max-width': '82%', padding: '11px 17px', 'border-radius': px(theme.radius) })}}`],

  cards: () => [
    `${inChat(SENT_BUBBLE)}{${important({ 'max-width': '82%', padding: '11px 17px', 'border-radius': '4px' })}}`,
    // Only on the sheet, where the time below the bubble can still be read in it.
    `${inChat(`${h.scroller} ${SENT_BUBBLE}`)}{box-shadow:0 1px 2px ${ink(0.22)},0 8px 18px -8px ${ink(0.34)} !important}`,
  ],

  // Your message is the heading, the reply is the text. Long ones keep the normal size.
  headings: (look) => {
    const size = look.theme.textSize * 1.62;
    return [
      `${inChat(ARTICLES.yours)}{padding-top:46px !important}`,
      // The buttons below your message keep enough room, also while they are hidden.
      `${inChat(ARTICLES.reply)}{padding-top:0 !important}`,
      ...noBubble(UNWRAPPED.heading),
      `${inChat(UNWRAPPED.heading.text)}{${important({ color: shades(look).accentText })}}`,
      `${inChat(`${UNWRAPPED.heading.text}:not([${LONG}])`)}{${important({ 'font-family': stacksFor(look).display, 'font-size': px(size), 'line-height': '1.32', 'letter-spacing': '-.01em', 'text-wrap': 'pretty' })};${weight(400)}}`,
    ];
  },
};

export function layout(look: Look): string {
  const { sheet } = look.theme.colors;
  return [
    ...shared(look),
    ...(sheet ? onSheet(look, sheet) : tiles(look)),
    ...newChat(look),
    ...messageStyles[look.theme.layout](look),
  ].join('\n');
}
