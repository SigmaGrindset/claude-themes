export type HookName =
  | 'sidebar' | 'chatPage' | 'scroller' | 'messageList' | 'messageRow' | 'messageArticle'
  | 'userMessage' | 'userBubble' | 'userText' | 'assistantMessage' | 'replyText' | 'codeCard' | 'codeBlock'
  | 'composer' | 'composerCard' | 'composerHolder' | 'composerChin'
  | 'titleBar' | 'newPage' | 'greeting' | 'belowBox' | 'sidePanes' | 'notices'
  | 'wrappers' | 'frame' | 'frameParts' | 'codePage';

export interface Hook {
  selector: string;
  /** What a user would call this, for "Not themed on this page: ...". */
  label: string;
  on: 'chat' | 'new' | 'any';
}

/** Several selectors become one `:is()`, so a hook is safe inside a longer selector. */
const any = (...selectors: string[]) => (selectors.length > 1 ? `:is(${selectors.join(', ')})` : selectors[0]!);

const SIDEBAR = '[data-testid=sidebar]';
const CHAT_SCROLLER = '[data-claude-chat-column]';
const MESSAGE_LIST = '[data-testid=transcript-list]';
/** An open artifact or file, next to the chat page. */
export const SIDE_PANE = '[data-testid=chat-side-pane]';
const ACTIVITY_PANEL = '[data-testid=activity-panel]';
const CODE_BLOCK = 'pre.code-block__code';

/** Where the page keeps its mode: dark, light or system. */
export const MODE_ATTRIBUTE = 'data-mode';
/** The root element alone, which holds the page color behind the scene. */
export const ROOT = 'html';
/** The root element and every nested root, as a selector list for a rule's start. */
export const ROOTS = ':root,.cds-root';
const CONTRAST_MORE = '[data-cds-contrast=more]';
/** Roots with claude.ai's higher-contrast setting on, set on the root itself or on a root above. */
export const ROOTS_MORE_CONTRAST = `:root${CONTRAST_MORE},.cds-root${CONTRAST_MORE},${CONTRAST_MORE} .cds-root`;

export const hooks: Record<HookName, Hook> = {
  sidebar: { selector: any(SIDEBAR, `[data-app-frame-sidebar]:not(:has(${SIDEBAR}))`), label: 'sidebar', on: 'any' },
  // The Code page has data-holds-transcript too, but not on a main.
  chatPage: { selector: any('[data-testid=chat-column]', 'main[data-holds-transcript]'), label: 'chat page', on: 'chat' },
  scroller: { selector: any(CHAT_SCROLLER, `[data-autoscroll-container]:not(${CHAT_SCROLLER} *)`), label: 'chat scrolling area', on: 'chat' },
  messageList: { selector: MESSAGE_LIST, label: 'chat width', on: 'chat' },
  messageRow: { selector: '[data-testid=transcript-row]', label: 'chat width', on: 'chat' },
  messageArticle: { selector: 'article[data-perf-row]', label: 'chat width', on: 'chat' },
  userMessage: { selector: '[data-cds=UserMessage]', label: 'your messages', on: 'chat' },
  userBubble: { selector: '.cds-message-bubble', label: 'your message bubbles', on: 'chat' },
  userText: { selector: '[data-testid=user-message]', label: 'your message text', on: 'chat' },
  assistantMessage: { selector: any('[data-testid=assistant-message]', '[data-cds=AssistantMessage]'), label: "Claude's messages", on: 'chat' },
  replyText: { selector: any('[data-cds=Prose]', '.standard-markdown:not([data-cds=Prose] *)'), label: 'reply text', on: 'chat' },
  codeCard: { selector: `[data-not-prose] > [role=group]:has(${CODE_BLOCK})`, label: 'code blocks', on: 'chat' },
  codeBlock: { selector: CODE_BLOCK, label: 'code blocks', on: 'chat' },
  composer: { selector: '[data-cds=ChatComposer]', label: 'message box', on: 'any' },
  composerCard: { selector: '[data-cds-part=composer-card]', label: 'message box', on: 'any' },
  composerHolder: { selector: `[data-chat-input-container]:not(${MESSAGE_LIST} *)`, label: 'message box', on: 'any' },
  composerChin: { selector: '[data-cds=ChatComposerChin]', label: 'message box footer', on: 'any' },
  titleBar: { selector: '[data-testid=chat-header]', label: 'title bar', on: 'chat' },
  newPage: { selector: '[data-new-page-scroll-column]', label: 'new chat page', on: 'new' },
  greeting: { selector: '[data-testid=greeting]', label: 'greeting', on: 'new' },
  belowBox: { selector: '[data-below-box]', label: 'section below the message box', on: 'new' },
  sidePanes: { selector: any(SIDE_PANE, ACTIVITY_PANEL), label: 'side panes', on: 'any' },
  notices: { selector: '[data-shows=banners] > :not(.dframe-root)', label: 'notices', on: 'any' },
  wrappers: { selector: any('body', '[data-app-frame]', '[data-stage]', '[data-column]', '[data-shows=banners]', 'main[data-page]'), label: 'page background', on: 'any' },
  frame: { selector: '.dframe-root', label: 'sidebar frame', on: 'any' },
  frameParts: { selector: any('.dframe-sidebar', '.dframe-card'), label: 'sidebar frame', on: 'any' },
  codePage: { selector: '.epitaxy-root', label: 'Code page', on: 'any' },
};

export const h = Object.fromEntries(Object.entries(hooks).map(([name, hook]) => [name, hook.selector])) as Record<HookName, string>;

/** On the root element: the names of the hooks that match nothing on this page, although they should. */
export const LOST = 'data-ct-lost';
const lost = (name: HookName) => `[${LOST}~=${name}]`;
/** Chrome looks for what is in a `:has` from the end of the page, and does it again for each part that a reply gets. The message box is found at once there, the chat page only after all messages. So the second `:has` is what counts, and the first one only makes it fast. */
const HAS_CHAT = `:is(:has(${h.chatPage} ${h.composerHolder}), :has(${h.chatPage}))`;
const CHAT_WITH_SCENE = `${HAS_CHAT}:not(${lost('scroller')})`;
/** The root element while the page is one that shows the scene. Without these parts, text would be on the bare scene. The chat comes first and ends the search there. By itself, the part for New chat would be looked for in the whole chat, for each part that a reply gets. */
export const ROOT_WITH_SCENE = `${ROOT}:is(${CHAT_WITH_SCENE}, :has(${h.newPage}):not(${lost('greeting')}, ${lost('composer')}))`;
/** The same while it is a chat with a title bar. */
export const ROOT_WITH_TITLE = `${ROOT}${CHAT_WITH_SCENE}:not(${lost('titleBar')})`;

/** The root element of a chat in which messages can't end above the message box, because one of these parts is lost. */
export const ROOT_WITHOUT_ENDS = `${ROOT}:is(${lost('messageList')}, ${lost('composerHolder')})`;
/** The same where messages can go on behind the title bar. */
export const ROOT_WITHOUT_TOP_END = `${ROOT}:is(${lost('messageList')}, ${lost('composerHolder')}, ${lost('scroller')})`;

/** The area right of the sidebar, best match first. */
export const MAIN_AREA = [h.chatPage, h.newPage, '[data-stage]'];
/** What holds the sidebar and the page next to it: the app frame, and on the Code page the stage. */
export const FRAMES = ['[data-app-frame]', '[data-stage]:not([data-app-frame] *)'];
/** The room the sidebar takes in the app frame while it is open. Closed, it takes none, also while it shows over the page. */
export const OPEN_SIDEBAR = '[data-app-frame]:not([data-shut]) > aside';
/** In a phone-sized window the sidebar lies over the page. */
const SIDE_BY_SIDE = '[data-app-frame]:not([data-shut], [data-phone-sheet])';
/** The app frame while it has a sidebar with room of its own, and what holds that sidebar. */
export const FRAME_WITH_SIDEBAR = `${SIDE_BY_SIDE}:has(> aside)`;
export const SIDEBAR_BESIDE = `${SIDE_BY_SIDE} > aside`;
/** A layer of ours under such a sidebar. The page next to it comes later, so it lies over what reaches out of the sidebar. */
export const SIDEBAR_SURFACE = `${SIDEBAR_BESIDE}::before`;
/** The app frame with a notice above the page. Only direct children, so Chrome has nothing to look for when a reply gets longer. */
export const FRAME_WITH_NOTICE = '[data-app-frame]:has(> [data-stage] > [data-column] > [data-shows=banners] > :not(.dframe-root, :empty))';
/** What holds the sidebar. A private chat has neither. */
export const SIDEBAR_PLACE = '[data-app-frame] > aside';
/** The whole sidebar. On the Code page `h.sidebar` is only a part of it. */
export const SIDEBAR_BOX = '.dframe-sidebar';
/** The part of it that scrolls. On a screen with fewer than two pixels for each CSS pixel, claude.ai gives it a solid background of its own. */
export const SIDEBAR_LIST = '.dframe-nav-scroll';
/** What can be clicked in the sidebar: pages and chats. */
export const SIDEBAR_ROWS = '.sb-row';
/** The row of the current page. Not while it or the link in it has the keyboard focus, which claude.ai shows with a shadow on the row. */
export const CURRENT_ROW = `${SIDEBAR_ROWS}[data-selected]:not(:focus-visible, :has(:focus-visible))`;
/** The activity panel as a column next to the messages. With any other width it is a card over them, or on its way out. */
export const ACTIVITY_COLUMN = `${ACTIVITY_PANEL}[style*="width: 17.5rem"]`;
/** A see-through, blurred layer that claude.ai puts over the title bar's own background. */
export const TITLE_BAR_LAYER = `${h.titleBar}::before`;
/** The same where the title bar lies next to an open sidebar, and below a notice, where it is further down than the top of the sidebar. */
export const JOINED_TITLE_LAYER = `${SIDEBAR_BESIDE} ~ [data-stage] ${TITLE_BAR_LAYER}`;
export const TITLE_BAR_BESIDE = `${SIDEBAR_BESIDE} ~ [data-stage] ${h.titleBar}`;
export const TITLE_LAYER_BELOW_NOTICE = `${FRAME_WITH_NOTICE} ${TITLE_BAR_LAYER}`;
/** What is in the title bar: the title first, and after it the buttons, one by one or several in one part. How claude.ai nests them isn't known. A field for a new title counts as empty to the browser. */
const TITLE_PART = ':not(:empty:not(input, textarea), [hidden], .sr-only)';
export const TITLE_PARTS = {
  all: `${h.titleBar} > ${TITLE_PART}`,
  title: `${h.titleBar} > :nth-child(1 of ${TITLE_PART})`,
  rest: `${h.titleBar} > ${TITLE_PART} ~ ${TITLE_PART}`,
  alone: `${h.titleBar} > ${TITLE_PART}:nth-last-child(1 of ${TITLE_PART}):nth-child(1 of ${TITLE_PART})`,
  /** Wrappers of claude.ai without a box of their own. */
  boxless: `${h.titleBar} > :is(span[data-control], .contents, [style*="display: contents"])`,
  buttons: `${h.titleBar} > :is(a, button, [role=button])`,
};
/** The variable that limits the width of the messages on claude.ai. */
export const MESSAGE_WIDTH = '--transcript-width';
const colored = (rgb: string) => `[style*="color: rgb(${rgb})"]`;
/** The parts of code by the color claude.ai gives each one itself. These are a dark account's colors, a light account's are not known. */
export const CODE_TOKENS = {
  keyword: colored('204, 123, 244'),
  string: colored('155, 233, 99'),
  number: colored('94, 237, 237'),
  comment: colored('129, 136, 152'),
};
const EDITOR = ':is(textarea, [contenteditable]:not([contenteditable=false]))';
/** The editor that opens in place of a sent message. */
export const MESSAGE_EDITORS = `${h.messageList} ${EDITOR}`;
/** Every message, whatever else claude.ai changes about it. */
export const ANY_MESSAGE = 'article';
/** What a new message is typed in. A chat that can't be continued may have none. */
export const PAGE_EDITOR = `:is(${h.chatPage}, ${h.newPage}) ${EDITOR}:not(${h.messageList} *, ${ANY_MESSAGE} *)`;
const EDITED = '[data-testid=message-edit-box]';
/** The box around that editor. */
export const EDITOR_BOX = `${EDITED} ${h.userBubble}`;
/** The files of a sent message, above its bubble. */
export const ATTACHMENTS = '[data-cds=MessageAttachments]';
/** The bubble of a sent message, while the message isn't open for editing. */
export const SENT_BUBBLE = `${h.userBubble}:not(${EDITED} *)`;
const SENT = `${h.userMessage}:not(${EDITED})`;
const YOURS = 'article[data-perf-row=human]';
const REPLY = 'article[data-perf-row=assistant]';
/** Such a message has no bubble to begin with. */
const FILES_ONLY = `:has(${ATTACHMENTS}):not(:has(${h.userBubble}, ${h.userText}))`;
/**
 * A sent message that is shown without its bubble, and the bubble. Only where the part is found that tells the message from a reply instead: the article for a label, or the text for a heading.
 * A `:has` in front of another selector would double the time for each streamed word on a long chat. At the end of one it costs nothing.
 */
export const UNWRAPPED = {
  labeled: {
    message: `${YOURS} ${SENT}:is(:has(${h.userBubble}), ${FILES_ONLY})`,
    bubble: `${YOURS} ${SENT} ${h.userBubble}`,
  },
  heading: {
    message: `${SENT}:is(:has(${h.userBubble} ${h.userText}), ${FILES_ONLY})`,
    bubble: `${SENT} ${h.userBubble}:has(${h.userText})`,
    text: `${SENT} ${h.userBubble} ${h.userText}`,
  },
};
/** The columns that hold the parts of a message. Without a limit, a long word makes them wider than the chat. */
export const TEXT_GRIDS = [h.userText, '.standard-markdown'];
/** Your message and a reply in the list, each with the space around it. Most replies start with a line that says what Claude did. It can also come after some text. */
export const ARTICLES = { yours: YOURS, reply: REPLY, replyWithStatus: `${REPLY}:has([data-testid=TurnStatus]:first-child)` };
const inReply = (tags: string) => `${h.replyText} :is(${tags}):not([data-not-prose] *)`;
/** Headings that belong to the text of a reply, not to a card or a widget in it. */
export const REPLY_HEADINGS = { large: inReply('h1, h2'), small: inReply('h3, h4, h5, h6') };
export const REPLY_LIST_MARKS = `${inReply('li')}::marker`;
/** The bar at the top of New chat, with claude.ai's layer over it if it has one, and what can be clicked in it. */
export const NEW_PAGE_BAR = { bar: `${h.newPage} > header`, layer: `${h.newPage} > header::before`, buttons: `${h.newPage} > header :is(a, button, [role=button])` };
/** Around the greeting. What reaches out of it is cut off. */
export const GREETING_AREA = '[data-greets]';
/** The line of the greeting, which has the font size. The icon in there is sized by it. */
export const GREETING_LINE = `${h.greeting} > * > *`;
/** The message box, best match first. The holder has room around the box, and on New chat it reaches up behind the greeting. */
export const MESSAGE_BOX = [h.composer, `${h.composerHolder} form`, h.composerCard, h.composerHolder];
/** Send, + and the others in the message box. */
export const BOX_BUTTONS = `${h.composerCard} :is(button, [role=button])`;
/** Notices right above the message box. It is always there, and without a notice it is 0px high. */
export const BOX_NOTICES = '[data-testid=notice-region-slot-shift]';
/** The section below the message box, without the gap above it. Its wrapper has no box of its own in a narrow window, and empty parts next to it. */
export const BELOW_BOX_CONTENT = `${h.belowBox} > * > :not(:empty)`;
/** The same while there is something in it. Without a section, an empty part stays in there. */
export const BELOW_BOX_FILLED = `${BELOW_BOX_CONTENT}:has(> :not(:empty))`;
/** The cards in that section. */
export const BELOW_BOX_CARDS = `${h.belowBox} [data-cds=Card]`;
/** What a private chat says below the message box. */
export const PRIVATE_NOTE = '[data-incognito-note]';
/** Your message with text for sure. One with files may have nothing else, and one that is open for editing has an editor instead. */
export const YOURS_WITH_TEXT = `${YOURS}:not(:has(${ATTACHMENTS}, ${EDITOR}))`;
/** A message or a part of it, whichever of these the page still has. */
export const MESSAGE = [h.messageRow, h.userMessage, h.assistantMessage, h.userText, h.replyText].join();
/** claude.ai's own class names on a code block and on what it is inside of. */
export const CODE_CLASS = /^(shell-turn|standard-markdown|code-block__[a-z-]+)$/;
/** The only attributes whose values the page report may show. Others can hold a chat title. */
export const REPORTED_VALUES = ['role', 'data-testid', 'data-cds', 'data-cds-part', 'data-form', MODE_ATTRIBUTE, 'data-theme', 'data-perf-row', 'data-perf-region', 'data-control', 'data-cds-contrast'];
