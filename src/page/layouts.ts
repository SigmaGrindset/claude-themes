import { stacksFor } from '../fonts';
import { floats } from '../material';
import type { Look } from '../settings';
import type { Theme } from '../themes/types';
import { endsEarly, endsStyle } from './ends';
import { FLOATING_TITLE_HEIGHT, frame, TITLE_HEIGHT } from './frame';
import {
  ACTIVITY_COLUMN, ARTICLES, ATTACHMENTS, BELOW_BOX_CARDS, BELOW_BOX_CONTENT, BELOW_BOX_FILLED, BOX_BUTTONS, BOX_NOTICES, CURRENT_ROW, EDITOR_BOX, FRAMES, GREETING_AREA,
  GREETING_LINE, h, MESSAGE_WIDTH, NEW_PAGE_BAR, OPEN_SIDEBAR, PRIVATE_NOTE, REPLY_HEADINGS, REPLY_LIST_MARKS, ROOT_WITH_SCENE, SENT_BUBBLE, SIDE_PANE, SIDEBAR_BOX, SIDEBAR_ROWS, TEXT_GRIDS, UNWRAPPED,
} from './hooks';
import { BLUR, BOX, boxOnNewChat, edges, glowing, mutedOnPanels, seeThrough, STRIP, surface } from './material';
import { LONG } from './messages';
import { corners, important, inChat, onNewChat, pageColor, px, solid, weight } from './rules';
import { boxRadius, CHAT_MUTED, MUTED_VARIABLES, shades } from './variables';

/** The shade behind the messages starts to fade out this far beside them, in px. */
const SHADE_EXTRA = 10;
/** It fades out over this much, slowly at both ends, so it has no edge. */
const SHADE_FADE = 260;
/** Parts of that way, and how much of the shade is left there. */
const SHADE_STEPS = [[0, 1], [0.12, 0.97], [0.25, 0.86], [0.38, 0.69], [0.5, 0.5], [0.62, 0.31], [0.75, 0.14], [0.88, 0.03], [1, 0]] as const;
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
/** Between the message box and the end of the chat. */
const BELOW_BOX = { tiles: 10, sheet: 12 };
/** claude.ai's room between the greeting and the message box. */
const BELOW_GREETING = 24;
/** The shadow around the letters of the greeting, over the brightest scene: how far each layer reaches, in px, and how strong it is. claude.ai cuts it off after the room below the greeting, where hardly any of it is left. */
const GREETING_SHADOW = [[3, 0.85], [6, 0.7], [12, 0.65], [20, 0.55], [28, 0.45]] as const;

/**
 * Gives `size` where `100%` is at least `from` px, and 0 where it is less. The 0.01px makes `from` itself count.
 * In the size of a background `100%` is the width of the element itself, and in a padding that of the element around it.
 */
const fromWidth = (from: number, size: string) => `clamp(0px, (100% - ${from - 0.01}px) * 999999, ${size})`;

const ink = (strength: number) => `rgb(20 45 62/${strength})`;

type Layout = Theme['layout'];

/** The mockup's greeting in each layout: how heavy and how large. */
const GREETING: Record<Layout, [weight: number, size: string]> = {
  log: [400, 'clamp(26px, 3vw, 36px)'],
  bubbles: [500, 'clamp(30px, 4vw, 46px)'],
  cards: [600, 'clamp(30px, 4vw, 46px)'],
  headings: [400, 'clamp(38px, 4.6vw, 58px)'],
};

/** The color of what lies on the page by itself, such as a pane. */
const raised = ({ colors }: Theme) => colors.sheet ?? colors.side;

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

/** A part in the color of a field, which shows the scene where there is one and is solid elsewhere. */
function panel(look: Look, parts: string[], { marksFocus = false } = {}): string[] {
  const { theme, accent, material } = look;
  const { field } = theme.colors;
  const styles = { background: `var(${BOX}, ${field})`, 'backdrop-filter': `var(${BLUR}, none)`, 'box-shadow': edges(look, { line: true, raised: true }) };
  return [
    `${parts.join()}{${important(styles)};${pageColor(field)};${mutedOnPanels()};${corners(boxRadius(theme))}}`,
    ...(marksFocus ? [`${parts.map((part) => `${part}:focus-within`).join()}{${important({ 'box-shadow': edges(look, { line: accent, raised: true }) })}}`] : []),
    ...(material === 'bare' ? glowing(look, ...parts) : []),
  ];
}

/** One box around the card of the message box and the row below it. */
function oneBox(look: Look, on: (...parts: string[]) => string): string[] {
  const { theme, accent, material } = look;
  const edge = boxEdge(theme);
  // In a private chat claude.ai has a dashed border around the card. Only its bottom is not on the line of the box, so that one stays, as a straight line.
  const card = {
    background: 'none', 'box-shadow': 'none', 'border-top-color': 'transparent', 'border-inline-color': 'transparent', 'border-bottom-left-radius': '0', 'border-bottom-right-radius': '0',
  };
  return [
    ...(material === 'solid'
      ? [`${on(h.composer)}{${solid(theme.colors.field)};${edge.plain}}`, `${on(h.composer)}:focus-within{${edge.focused(accent)}}`]
      : panel(look, [on(h.composer)], { marksFocus: true })),
    `${on(`${h.composer} ${h.composerCard}`)}{${important(card)}}`,
  ];
}

/** Panes, the message box, small corners, and the width and text of a chat. */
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

    `${inChat(EDITOR_BOX)}{${solid(field)};${important({ width: '100%', 'max-width': 'none', 'border-radius': px(theme.radius) })}}`,
    `${inChat(...TEXT_GRIDS)}{${important({ 'grid-template-columns': 'minmax(0, 1fr)', 'overflow-wrap': 'break-word' })}}`,
    `${inChat(REPLY_HEADINGS.large)}{${headings(large)}}`,
    `${inChat(REPLY_HEADINGS.small)}{${headings(small)}}`,
    `${inChat(REPLY_LIST_MARKS)}{${important({ color: shades(look).accentText })}}`,
  ];
}

/** The scene is behind the whole chat. Between it and the text is a shade in the color of the sheet, which lets as much of it through as the user wants. */
function onSheet(look: Look, sheet: string): string[] {
  const { theme, width, through, material } = look;
  const start = width / 2 + SHADE_EXTRA;
  // In Bare the sidebar has no edge that could end the shade, so it fades out before it gets there.
  const at = (way: number) => (material === 'bare' ? `(${start}px + ${way} * clamp(40px, 50% - ${start}px, ${SHADE_FADE}px))` : `${start + way * SHADE_FADE}px`);
  const side = (sign: '-' | '+') => SHADE_STEPS.map(([way, left]) => `${seeThrough(sheet, (1 - through) * left)} calc(50% ${sign} ${at(way)})`);
  // The title bar shows what is behind it, and that would be the shade too. Behind cards it has to go on, or a strip at the top would be without it.
  const below = material === 'solid' || material === 'bare' || floats(look) ? '' : ` 0 ${TITLE_HEIGHT}px/100% calc(100% - ${TITLE_HEIGHT}px) no-repeat border-box`;
  const shade = `linear-gradient(90deg, ${[...side('-').reverse(), ...side('+')].join(', ')})${below}`;
  return [
    // claude.ai pulls the chat up under the title bar, as far as its own one is high.
    ...(floats(look) ? [`${inChat(h.scroller)}{${important({ 'margin-top': `-${FLOATING_TITLE_HEIGHT}px`, 'padding-top': `${FLOATING_TITLE_HEIGHT}px` })}}`] : []),
    // A background of the scrolling area stays in place while the messages scroll. It goes on behind the border, where the messages end, so nothing shows below the message box.
    `${inChat(h.scroller)}{${important({ 'box-sizing': 'border-box', 'border-bottom': `${BELOW_BOX.sheet}px solid transparent`, background: shade })};${pageColor(sheet)};${important({ ...Object.fromEntries(MUTED_VARIABLES.map((name) => [name, `var(${CHAT_MUTED})`])), '--cds-prose-code-color': shades(look).chatInlineCode })}}`,
    `${inChat(`${h.scroller} ${h.composerHolder}`)}{padding-bottom:0 !important;${fadesInto(sheet, SHADE_EXTRA)}}`,
    `${inChat(`${h.scroller} ${h.composerHolder}:has(${h.composer})`)}{border-image:none !important}`,
    `${inChat(BOX_NOTICES)}{${solid(raised(theme))};${corners(theme.radiusSmall)}}`,
    ...oneBox(look, inChat),
  ];
}

/** Without a sheet, the sidebar, the title bar, the chat and what is open next to it are tiles, with the scene between them. */
function tiles(look: Look): string[] {
  const { theme, accent } = look;
  const { bg, line } = theme.colors;
  const tile = (edge: string) => important({ 'box-sizing': 'border-box', border: `1px solid ${edge}` });
  const hides = `var(${STRIP}, ${bg})`;
  const strip = `linear-gradient(${hides}, ${hides}) right bottom / calc(100% - ${fromWidth(LABELS.from, `${LABELS.width}px`)}) ${BELOW_BOX.tiles}px no-repeat`;
  return [
    `${FRAMES.join()}{${important({ 'box-sizing': 'border-box', padding: `${GAP}px` })}}`,
    `${OPEN_SIDEBAR}{margin-right:${GAP}px !important}`,
    `${SIDEBAR_BOX},${inChat(h.scroller)},${SIDE_PANE},${ACTIVITY_COLUMN}{${tile(line)}}`,
    ...(floats(look) ? [] : [`${inChat(h.titleBar)}{${tile(look.material === 'bare' ? 'transparent' : line)}}`]),
    `${CURRENT_ROW}{box-shadow:inset 2px 0 ${accent} !important}`,

    // claude.ai pulls the chat up under the title bar. The margin at its right is for the activity panel, so that one stays.
    `${inChat(h.scroller)}{${important({ 'margin-top': `${GAP}px`, 'padding-top': '0', background: seeThrough(bg, shades(look).paneSolid) })}}`,
    // The message box starts where the text does, next to the room for the labels. Here `100%` is the scrolling area.
    `${inChat(h.composerHolder)}{${important({ 'padding-left': fromWidth(LABELS.from + 2 * (MARGIN - GUTTER), `${LABELS.width}px`), 'padding-bottom': `${BELOW_BOX.tiles}px` })};${fadesInto(bg, 0)}}`,
    // Messages that go on behind the box are hidden by the box itself, and below it by a strip in the page color.
    `${inChat(`${h.composerHolder}:has(${h.composer})`)}{border-image:none !important;background:${strip} !important}`,
    `${inChat(BOX_NOTICES)}{${solid(raised(theme))}}`,
    ...oneBox(look, inChat),

    `${SIDE_PANE}{margin-left:${GAP}px !important}`,
    `${ACTIVITY_COLUMN}{${important({ width: `${ACTIVITY_WIDTH - GAP}px`, 'margin-top': `${GAP}px` })}}`,
  ];
}

/** No sheet here: the scene is behind everything, and what has text gets a solid surface of its own. */
function newChat(look: Look): string[] {
  const { theme, width, material } = look;
  const { bg, text, hover } = theme.colors;
  const solidSurface = raised(theme);
  const ownBox = boxOnNewChat(look);
  /** What is made of the same as the message box. */
  const panels = [NEW_PAGE_BAR.buttons, BELOW_BOX_CONTENT, onNewChat(PRIVATE_NOTE)];
  const [greetingWeight, greetingSize] = GREETING[theme.layout];
  const { greetingSolid } = shades(look);
  // Weaker over darker scenes. With 0.35 the text next to its shadow keeps the contrast it needs, which the browser tests measure.
  const strength = Math.min(1, greetingSolid / 0.35);
  const shadow = GREETING_SHADOW.map(([reach, solid]) => `0 0 ${reach}px ${seeThrough(bg, solid * strength)}`).join();
  return [
    `${NEW_PAGE_BAR.bar}{background:none !important}`,
    `${NEW_PAGE_BAR.layer}{display:none !important}`,
    ...(ownBox ? [`${ROOT_WITH_SCENE} ${h.newPage}{${BOX}:${ownBox}}`] : []),
    ...(material === 'solid'
      ? [
          `${NEW_PAGE_BAR.buttons}{${important({ 'background-color': solidSurface })}}`,
          `${NEW_PAGE_BAR.buttons}:hover{${important({ 'background-color': `color-mix(in srgb, ${text} 8%, ${solidSurface})` })}}`,
          `${panels.slice(1).join()}{${solid(solidSurface)};${boxEdge(theme).plain}}`,
        ]
      : [
          ...panel(look, panels),
          `${NEW_PAGE_BAR.buttons}:hover{background:linear-gradient(${hover}, ${hover}), var(${BOX}, ${theme.colors.field}) !important}`,
          `${BELOW_BOX_CARDS}{background:${seeThrough(text, 0.06)} !important}`,
        ]),
    `${NEW_PAGE_BAR.buttons}{${corners(theme.radiusSmall)}}`,

    `${onNewChat(h.composerHolder)}{${important({ 'grid-template-columns': `minmax(0, ${width}px)` })}}`,
    `${onNewChat(BOX_NOTICES)}{${solid(solidSurface)};${corners(theme.radiusSmall)}}`,
    // So the row below the card isn't on the scene.
    ...oneBox(look, onNewChat),
    // As wide as the message box. In a narrow window claude.ai makes it 8px wider on each side.
    `${h.belowBox}{margin-inline:0 !important}`,
    `${BELOW_BOX_CONTENT}{padding-inline:4px !important}`,
    `${BELOW_BOX_FILLED}{padding-block:8px !important}`,
    `${onNewChat(PRIVATE_NOTE)}{padding:12px 16px !important}`,

    `${GREETING_AREA}{${important({ 'padding-bottom': `${BELOW_GREETING}px`, 'margin-bottom': '0' })}}`,
    // As wide as the message box, and 8px more on each side. A greeting on two lines takes all of it.
    `${GREETING_AREA} > *{max-width:min(${width + 16}px, 100% - 16px) !important}`,
    `${GREETING_LINE}{${important({ padding: '0', color: text, 'font-family': stacksFor(look).display, 'font-size': greetingSize, 'line-height': '1.15', 'letter-spacing': '-.02em', 'text-wrap': 'balance' })};${weight(greetingWeight)}}`,
    ...(greetingSolid > 0 ? [`${GREETING_LINE}{text-shadow:${shadow} !important}`] : []),
  ];
}

/** Your message as plain text at the left, where the text of a reply starts too, with its files and buttons. The files follow the message with a variable. */
const noBubble = ({ message, bubble }: { message: string; bubble: string }) => [
  `${inChat(message)}{${important({ 'align-items': 'flex-start', 'padding-left': `${TEXT_START}px` })};--ct-files:flex-start}`,
  `${inChat(ATTACHMENTS)}{justify-content:var(--ct-files, flex-end) !important}`,
  `${inChat(bubble)}{${important({ width: '100%', 'max-width': 'none', padding: '0', background: 'none', 'box-shadow': 'none', 'border-radius': '0' })}}`,
];

/** The bubble of a sent message. It lies on the shade, and in a masked part of the page, where the browser can't blur the scene. */
const bubble = (look: Look) => {
  const { user } = look.theme.colors;
  if (look.material === 'solid' || !user) return [];
  return [`${inChat(SENT_BUBBLE)}{${important(surface(look, user, { line: true, blur: false }))}}`, ...(look.material === 'bare' ? glowing(look, inChat(SENT_BUBBLE)) : [])];
};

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

  bubbles: (look) => [`${inChat(SENT_BUBBLE)}{${important({ 'max-width': '82%', padding: '11px 17px', 'border-radius': px(look.theme.radius) })}}`, ...bubble(look)],

  cards: (look) => [
    `${inChat(SENT_BUBBLE)}{${important({ 'max-width': '82%', padding: '11px 17px', 'border-radius': '4px' })}}`,
    // Only on the shade, where the time below the bubble can still be read in it.
    ...(look.material === 'solid' ? [`${inChat(`${h.scroller} ${SENT_BUBBLE}`)}{box-shadow:0 1px 2px ${ink(0.22)},0 8px 18px -8px ${ink(0.34)} !important}`] : bubble(look)),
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
    ...frame(look),
    ...(endsEarly(look) ? endsStyle(inChat(`${h.scroller} ${h.messageList}`), { titleAbove: sheet !== null }) : []),
    ...(sheet ? onSheet(look, sheet) : tiles(look)),
    ...newChat(look),
    ...messageStyles[look.theme.layout](look),
  ].join('\n');
}
