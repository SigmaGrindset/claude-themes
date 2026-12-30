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
  userText: {
    selector: any('[data-testid=user-message]', '[data-cds=UserMessage]:not(:has([data-testid=user-message]))'),
    label: 'your message text',
    on: 'chat',
  },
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

/** The root element while the page is one that shows the scene. */
export const ROOT_WITH_SCENE = `${ROOT}:has(${h.chatPage},${h.newPage})`;

/** The area right of the sidebar, best match first. */
export const MAIN_AREA = [h.chatPage, h.newPage, '[data-stage]'];
/** What holds the sidebar and the page next to it: the app frame, and on the Code page the stage. */
export const FRAMES = ['[data-app-frame]', '[data-stage]:not([data-app-frame] *)'];
/** The room the sidebar takes in the app frame while it is open. Closed, it takes none, also while it shows over the page. */
export const OPEN_SIDEBAR = '[data-app-frame]:not([data-shut]) > aside';
/** The whole sidebar. On the Code page `h.sidebar` is only a part of it. */
export const SIDEBAR_BOX = '.dframe-sidebar';
/** What can be clicked in the sidebar: pages and chats. */
export const SIDEBAR_ROWS = '.sb-row';
/** The row of the current page. Not while it or the link in it has the keyboard focus, which claude.ai shows with a shadow on the row. */
export const CURRENT_ROW = `${SIDEBAR_ROWS}[data-selected]:not(:focus-visible, :has(:focus-visible))`;
/** The activity panel as a column next to the messages. With any other width it is a card over them, or on its way out. */
export const ACTIVITY_COLUMN = `${ACTIVITY_PANEL}[style*="width: 17.5rem"]`;
/** A see-through, blurred layer that claude.ai puts over the title bar's own background. */
export const TITLE_BAR_LAYER = `${h.titleBar}::before`;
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
/** The editor that opens in place of a sent message. */
export const MESSAGE_EDITORS = `${h.messageList} :is(textarea, [contenteditable]:not([contenteditable=false]))`;
const EDITED = '[data-testid=message-edit-box]';
/** The box around that editor. */
export const EDITOR_BOX = `${EDITED} ${h.userBubble}`;
/** A sent message while it isn't open for editing: all of it with its buttons, its bubble, and the text in there. */
export const SENT = { message: `${h.userMessage}:not(${EDITED})`, bubble: `${h.userBubble}:not(${EDITED} *)`, text: `${h.userBubble} ${h.userText}` };
/** The columns that hold the parts of a message. Without a limit, a long word makes them wider than the chat. */
export const TEXT_GRIDS = [h.userText, '.standard-markdown'];
const REPLY = 'article[data-perf-row=assistant]';
/** Your message and a reply in the list, each with the space around it. Most replies start with a line that says what Claude did. It can also come after some text. */
export const ARTICLES = { yours: 'article[data-perf-row=human]', reply: REPLY, replyWithStatus: `${REPLY}:has([data-testid=TurnStatus]:first-child)` };
const inReply = (tags: string) => `${h.replyText} :is(${tags}):not([data-not-prose] *)`;
/** Headings that belong to the text of a reply, not to a card or a widget in it. */
export const REPLY_HEADINGS = { large: inReply('h1, h2'), small: inReply('h3, h4, h5, h6') };
export const REPLY_LIST_MARKS = `${inReply('li')}::marker`;
/** The bar at the top of New chat, with claude.ai's layer over it if it has one, and what can be clicked in it. */
export const NEW_PAGE_BAR = { bar: `${h.newPage} > header`, layer: `${h.newPage} > header::before`, buttons: `${h.newPage} > header :is(a, button, [role=button])` };
/** Around the greeting. What reaches out of it is cut off. */
export const GREETING_AREA = '[data-greets]';
/** In the greeting: what holds its line, and the line, which has the font size. The icon in there is sized by it. */
export const GREETING_BLOCK = `${h.greeting} > *`;
export const GREETING_LINE = `${GREETING_BLOCK} > *`;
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
/** The files of a sent message, above its bubble. */
export const ATTACHMENTS = '[data-cds=MessageAttachments]';
/** A message or a part of it, whichever of these the page still has. */
export const MESSAGE = [h.messageRow, h.userMessage, h.assistantMessage, h.userText, h.replyText].join();
/** claude.ai's own class names on a code block and on what it is inside of. */
export const CODE_CLASS = /^(shell-turn|standard-markdown|code-block__[a-z-]+)$/;
/** The only attributes whose values the page report may show. Others can hold a chat title. */
export const REPORTED_VALUES = ['role', 'data-testid', 'data-cds', 'data-cds-part', 'data-form', MODE_ATTRIBUTE, 'data-theme', 'data-perf-row', 'data-perf-region', 'data-control', 'data-cds-contrast'];
