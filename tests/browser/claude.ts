import { test as base, chromium, expect, type BrowserContext, type Page, type Worker } from '@playwright/test';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import type { Rgb } from '../../src/color';
import type { HookName } from '../../src/page/hooks';
import type { ThemeId } from '../../src/themes/types';
import { newProfile } from './profile';

/** One theme for each layout. The others differ from these only in colors, fonts, corners and scenes, so most tests that need a page for each theme leave them out. */
export const LAYOUT_THEMES = ['minimal', 'aurora', 'paper', 'dunes'] as const satisfies ThemeId[];

/** `code` is claude.ai/code, which has a frame of its own, and `login` has none. The others share one. */
export type Kind = 'chat' | 'new' | 'other' | 'code' | 'login';

export interface Message {
  from: 'you' | 'claude';
  html: string;
  /** Where a reply has claude.ai's line that says what Claude did. It is above the text if this is left out. */
  status?: 'above' | 'below' | 'none';
  /** Open for editing. Only for your own messages, and the editor holds `html` as it is. */
  editing?: boolean;
  /** The name of an attached file. Only for your own messages. With an empty `html` there is no bubble. */
  attachment?: string;
}

export interface PageOptions {
  mode?: 'dark' | 'light';
  messages?: Message[];
  /** Attributes or classes that claude.ai calls something else now, such as "data-testid=sidebar" or ".cds-message-bubble". Its own styles and scripts know the new names. */
  without?: string[];
  /** The chat's title, in the title bar and the sidebar. */
  title?: string;
  /** The sidebar closed by the user. In a window of 700px and narrower it always is. */
  closed?: boolean;
  /** An artifact pane, as wide as the chat page. */
  sidePane?: boolean;
  /** The activity panel. It is a column of 280px that the scrolling area makes room for, or a small card over the page if there is little room. */
  activity?: boolean;
  /** A notice above the page, and one at the message box. */
  notice?: boolean;
  /** New chat as a private one: no sidebar, a dashed line around the card of the message box, and a note below the box. */
  privateChat?: boolean;
  /** An open menu in a nested dark `.cds-root`, as claude.ai renders them. */
  menu?: boolean;
  /** Runs as the page's own script, so after the content script. */
  script?: string;
}

export interface ClaudePage {
  page: Page;
  open(kind: Kind, options?: PageOptions): Promise<void>;
  /** In-page navigation, no reload. A reload afterwards serves the page that was opened, not the one navigated to. Another page of the same kind needs a path of its own. */
  goTo(kind: Exclude<Kind, 'code' | 'login'>, path?: string): Promise<void>;
  /** Changes the size of the window, and waits until the page has opened or closed its sidebar for it. */
  resize(width: number, height?: number): Promise<void>;
  /** A second tab in the same browser, serving the page that was opened last. Like a second `open`, it doesn't wait for the saved settings. */
  openTab(kind: Kind): Promise<Page>;
  /** A page built the same way in a browser without the extension, to compare with. */
  withoutExtension(kind: Kind, options?: PageOptions): Promise<Page>;
  /** Writes chrome.storage.local `settings`. Without a `material` the panels are solid, as most tests expect. A page that nothing was saved for has see-through ones. */
  save(settings: unknown): Promise<void>;
  clickToolbarIcon(): Promise<void>;
  /** Asks the content script for the page report, which it saves as a download. */
  saveReport(): Promise<void>;
  /** The browser's own zoom. Chrome remembers it for the site, but only in this test's own profile. */
  zoomTo(zoom: number): Promise<void>;
  /** Runs `fn` in the content script's own world, whose globals the page can't see. */
  inExtension<T>(fn: () => T): Promise<T>;
  /** Computed style. */
  style(selector: string, property: string): Promise<string>;
}

export const PATHS: Record<Kind, string> = { chat: '/chat/3f2a9c1e', new: '/new', other: '/projects', code: '/code', login: '/login' };

/** What claude.ai has to rename until we don't find a part of the page anymore. The parts that nobody would be told about are left out. */
export const RENAMED = {
  sidebar: ['data-testid=sidebar', 'data-app-frame-sidebar'],
  chatPage: ['data-testid=chat-column', 'data-holds-transcript'],
  scroller: ['data-claude-chat-column', 'data-autoscroll-container'],
  titleBar: ['data-testid=chat-header'],
  messageList: ['data-testid=transcript-list'],
  messageArticle: ['data-perf-row'],
  messageRow: ['data-testid=transcript-row'],
  userMessage: ['data-cds=UserMessage'],
  userBubble: ['.cds-message-bubble'],
  userText: ['data-testid=user-message'],
  assistantMessage: ['data-testid=assistant-message', 'data-cds=AssistantMessage'],
  newPage: ['data-new-page-scroll-column'],
  greeting: ['data-testid=greeting'],
  composer: ['data-cds=ChatComposer'],
  composerCard: ['data-cds-part=composer-card'],
  composerHolder: ['data-chat-input-container'],
  composerChin: ['data-cds=ChatComposerChin'],
} satisfies Partial<Record<HookName, string[]>>;

const CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'";

export const BLOCKED = 'blocked by the test page';

/** A part of highlighted code, with its color on the part itself as claude.ai has it. */
const token = (color: string, text: string) => `<span style="color: rgb(${color});">${text}</span>`;
const codeLines = [
  token('129, 136, 152', '// Adds up a list'),
  `${token('204, 123, 244', 'function')} ${token('112, 184, 255', 'total')}(${token('247, 171, 95', 'list')}: ${token('251, 173, 96', 'Row')}[]) {`,
  `  ${token('204, 123, 244', 'const')} name = ${token('155, 233, 99', "'sum'")};`,
  `  ${token('204, 123, 244', 'return')} list.${token('244, 123, 133', 'length')} * ${token('94, 237, 237', '30')} + ${token('1, 132, 188', 'extra')};`,
  '}',
];
export const codeCard = `<div data-not-prose="true"><div role="group"><div class="code-head"><span>typescript</span><button>Copy</button></div><div><pre class="code-block__code"><code style="color: rgb(234, 236, 240); background: none; font-family: var(--font-mono); white-space: pre;">${codeLines.map((line) => `<span class="line">${line}</span>`).join('\n')}</code></pre></div></div></div>`;

export const defaultMessages: Message[] = [
  { from: 'you', html: '<p>Show me a small example, and spell č ć ž š đ for me.</p>' },
  {
    from: 'claude',
    html: `<p>Here is a short answer with the letters č ć ž š đ.</p>
<ul><li>First point</li><li>Second point</li></ul>
${codeCard}
<div class="md-table-scroll"><table><thead><tr><th>Name</th><th>Size</th></tr></thead><tbody><tr><td>Small</td><td>1</td></tr><tr><td>Large</td><td>3</td></tr></tbody></table></div>`,
  },
];

/** Enough messages to scroll at any window height the tests use. */
export const longChat: Message[] = Array.from({ length: 12 }, () => defaultMessages).flat();

// Dark values come from docs/reference/claude-page.md. Light values are invented and only need to differ.
const VARIABLES = {
  dark: {
    '--cds-page-bg': '#191919',
    '--cds-surface-0': '#0b0b0b',
    '--cds-surface-1': '#191919',
    '--cds-surface-2': '#1f1f1f',
    '--cds-surface-panel': '#1f1f1f',
    '--cds-surface-popover': '#303030',
    '--cds-surface-sidebar': '#1f1f1f',
    '--cds-text-primary': '#ffffffed',
    '--cds-text-secondary': '#ffffff91',
    '--cds-text-placeholder': '#ffffff74',
    '--cds-bg-user-message': 'hsl(from #fff h s l / 5%)',
    '--cds-border': '#ffffff0a',
    '--cds-fill-brand': '#ba5b3c',
    '--cds-on-brand': '#fff',
    '--cds-fill-primary': '#efefef',
    '--cds-composer-ring': 'color-mix(in srgb, #fff 8%, transparent)',
    '--cds-font-sans': '"anthropic-sans", "anthropic-sans-roman-fallback", system-ui',
    '--cds-font-mono': '"anthropic-mono", ui-monospace, monospace',
    '--font-mono': '"anthropic-mono", ui-monospace, monospace',
    '--font-voice': '"anthropic-serif", Georgia, serif',
    '--cds-font-size-prose': '.9375rem',
    '--cds-leading-prose': '1.3125rem',
    '--cds-font-wght-semibold': '"wght" 540',
  },
  light: {
    '--cds-page-bg': '#faf9f5',
    '--cds-surface-0': '#ffffff',
    '--cds-surface-1': '#faf9f5',
    '--cds-surface-2': '#f5f4ee',
    '--cds-surface-panel': '#f5f4ee',
    '--cds-surface-popover': '#ffffff',
    '--cds-surface-sidebar': '#f5f4ee',
    '--cds-text-primary': '#141413',
    '--cds-text-secondary': '#141413a0',
    '--cds-text-placeholder': '#14141380',
    '--cds-bg-user-message': 'hsl(from #000 h s l / 5%)',
    '--cds-border': '#0000000f',
    '--cds-fill-brand': '#c6613f',
    '--cds-on-brand': '#fff',
    '--cds-fill-primary': '#141413',
    '--cds-composer-ring': 'color-mix(in srgb, #000 8%, transparent)',
    '--cds-font-sans': '"anthropic-sans", "anthropic-sans-roman-fallback", system-ui',
    '--cds-font-mono': '"anthropic-mono", ui-monospace, monospace',
    '--font-mono': '"anthropic-mono", ui-monospace, monospace',
    '--font-voice': '"anthropic-serif", Georgia, serif',
    '--cds-font-size-prose': '.9375rem',
    '--cds-leading-prose': '1.3125rem',
    '--cds-font-wght-semibold': '"wght" 540',
  },
} as const;

function block(mode: 'dark' | 'light'): string {
  const body = Object.entries(VARIABLES[mode]).map(([k, v]) => `${k}:${v}`).join(';');
  return `.cds-root[data-mode=${mode}]{${body}}`;
}

// Sizes come from "Computed layout" in the reference, as far as our styles depend on them.
const CSS = `${block('dark')}
${block('light')}
html,body,[data-app-frame],[data-stage],[data-column],[data-shows=banners],main,[data-log]{background:var(--cds-surface-1)}
*{box-sizing:border-box}
fieldset{border:0;margin:0;padding:0;min-width:0}
body{margin:0;overflow:hidden;color:var(--cds-text-primary);font-family:var(--cds-font-sans);--ground:var(--cds-surface-1)}
[data-frame-hosted],[data-frame-hosted]>*{height:100vh}
[data-app-frame]{display:flow-root;position:relative}
[data-app-frame]:not(:has(>aside)){height:calc(100vh - 58px);margin:50px 8px 8px;border-radius:16px}
[data-app-frame]>aside{float:left;position:relative;width:288px;height:100%}
.dframe-sidebar{position:absolute;inset:0;z-index:20;width:288px;background:var(--cds-surface-sidebar)}
.dframe-sidebar,.dframe-sidebar-body,.df-nav-scroll-box{display:flex;flex-direction:column}
.dframe-sidebar-body,.df-nav-scroll-box,.dframe-nav-scroll{flex:1;min-height:0}
.dframe-nav-scroll{overflow:hidden auto}
.dframe-root[data-variant=web] .dframe-sidebar{--df-web-sidebar-bg:var(--cds-surface-sidebar)}
@media (resolution<=1.99x){[data-own-scroll-layers] .dframe-root[data-variant=web] .dframe-sidebar .dframe-nav-scroll{background:var(--df-web-sidebar-bg) local}}
[data-shut]>aside{z-index:12;width:0}
[data-shut]:not([data-hovering]) .dframe-sidebar{visibility:hidden;translate:-4px}
[data-phone-sheet] .dframe-sidebar{position:fixed;width:100vw;translate:-100vw}
.sb-row{display:block;margin:0 8px;padding:6px 12px;border-radius:8px}
.sb-row:is(:focus-visible,:has(:focus-visible)){box-shadow:inset 0 0 0 1px #257de0,inset 0 0 24px -2px rgb(37 125 224/.2)}
.sb-row,.sb-row a{outline:0}
[data-nav-list] ul{margin:0;padding:0;list-style:none}
[data-stage]{display:flex;position:relative;height:100%;contain:size layout}
[data-column]{flex:1;display:flex;flex-direction:column;min-width:0}
[data-shows=banners]:has(>.dframe-root){flex:1;min-height:0}
.dframe-root.cds-root{position:relative;height:100%}
.dframe-content{height:100%;overflow:auto}
[data-frame-hosted]>:not([data-app-frame]) .dframe-sidebar{border-right:1px solid var(--cds-border)}
.sidebar-switch{height:41px}
.dframe-content[role=main]{position:absolute;inset:0}
.dframe-content-inner{padding:0 0 0 288px}
[data-page]{flex:1;display:flex;flex-direction:column;min-height:0}
[data-page]>header{display:flex;flex:none;align-items:center;justify-content:space-between;position:relative;z-index:6;height:45px;padding:8px 18px 9px 8px}
[data-testid=chat-header]::before{content:"";position:absolute;inset:0;z-index:-1;height:44px;border-bottom:1px solid var(--cds-border);background:color-mix(in srgb, var(--ground) 85%, transparent);backdrop-filter:blur(12px)}
[data-log],[data-new-page-scroll-column]{overflow:hidden auto;scrollbar-gutter:stable both-edges;scrollbar-width:thin;scrollbar-color:rgb(128 128 128/.5) transparent}
[data-log]{flex:1;display:flex;flex-direction:column;margin-top:-45px;padding-top:45px}
[data-testid=transcript-list]{display:flex;flex-direction:column;flex:none;width:100%;padding:12px 12px 0}
[data-rocksteady-sizer]{position:relative;width:100%}
[data-testid=transcript-row],article{display:flow-root;max-width:var(--transcript-width, 48rem)}
[data-testid=transcript-row]{margin:0 auto}
article[data-perf-row=human]{padding:24px 16px 0}
article[data-perf-row=assistant]{padding:8px 16px 0}
.sr-only{position:absolute;width:1px;height:1px;margin:0 0 -1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
[data-cds=UserMessage]{display:flex;flex-direction:column;align-items:flex-end;gap:8px}
.cds-message-bubble{display:flex;flex-direction:column;gap:8px;position:relative;max-width:85%;padding:12px 16px;border-radius:6px;background:var(--cds-bg-user-message);color:var(--cds-text-primary);font-size:var(--cds-font-size-prose);line-height:var(--cds-leading-prose);font-weight:400;overflow-wrap:break-word}
[data-testid=user-message]{display:grid;gap:8px}
[data-testid=user-message] p{margin:0;white-space:pre-wrap}
[data-cds=UserMessage]>:has(>[data-cds=MessageAttachments]){width:100%}
[data-cds=MessageAttachments]{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px}
.attachment{box-sizing:border-box;width:148px;height:64px;padding:8px 12px;border-radius:8px;background:var(--cds-surface-panel);font-size:13px}
[data-testid=message-edit-box] .cds-message-bubble{width:85%;background:var(--cds-surface-1);box-shadow:0 0 0 1px var(--cds-fill-brand)}
[data-cds=TextArea]{display:block;width:calc(100% + 32px);height:80px;margin:0 -16px;padding:0 16px;border:0;outline:0;resize:none;background:transparent;color:inherit;font:inherit;font-family:var(--cds-font-sans)}
[data-testid=user-message-actions],[data-testid=message-actions],.edit-actions{display:flex;align-items:center;gap:8px;height:24px;color:var(--cds-text-secondary);font-size:12px}
article:not(:hover) :is([data-testid=user-message-actions],[data-testid=message-actions]){opacity:0}
article button{padding:0;border:0;background:none;color:inherit;font:inherit}
[data-testid=assistant-message]{display:flex;flex-direction:column;gap:8px}
[data-testid=assistant-message]>:first-child{display:flex;flex-direction:column;gap:20px}
[data-cds=TurnStatus]{display:flex;align-items:center;height:28px;margin:-6px 0;padding:0 4px;color:var(--cds-text-secondary);font-size:14px;line-height:20px}
[data-cds=Prose]{font-size:var(--cds-font-size-prose);line-height:var(--cds-leading-prose)}
.standard-markdown{display:grid}
.standard-markdown>*{margin:12px 0 0}
.standard-markdown :is(p,h1,h2,h3){padding:0 55px 0 4px;contain:layout paint}
.standard-markdown :is(h1,h2,h3){margin-top:24px;font-size:var(--cds-font-size-prose);line-height:var(--cds-leading-prose);font-weight:600;font-variation-settings:var(--cds-font-wght-semibold)}
.standard-markdown :is(ul,ol){padding:0 55px 0 32px}
.standard-markdown li+li{margin-top:4px}
.standard-markdown :is(p,li) code{padding:.1em .35em;border-radius:5px;background:color-mix(in srgb, var(--cds-text-primary) 7.5%, transparent);color:var(--cds-prose-code-color);font-size:.87em}
.standard-markdown blockquote{margin:12px 0 0 8px;padding:0 0 0 16px;border-left:2px solid var(--cds-border);color:var(--cds-text-secondary)}
.standard-markdown blockquote p{margin:0}
.md-table-scroll{overflow:auto;contain:layout paint}
table{width:100%;border-collapse:collapse;text-align:left}
:is(th,td){padding:8px 16px 8px 4px;border-bottom:1px solid var(--cds-border)}
.standard-markdown>[data-not-prose]{margin-top:24px;contain:layout paint}
.standard-markdown>:first-child{margin-top:0}
[data-not-prose]>[role=group]{position:relative;overflow:hidden;border:1px solid var(--cds-border);border-radius:8px;background:color-mix(in srgb, var(--cds-surface-1) 50%, transparent)}
[data-not-prose]>[role=group]>div{overflow:auto}
.code-head{display:flex;justify-content:space-between;padding:7px 14px;color:var(--cds-text-secondary);font-size:12px}
.code-head button{padding:0;border:0;background:none;color:inherit;font:inherit}
[data-chat-input-container]{width:100%;position:sticky;bottom:0;z-index:5;margin-top:auto;padding:24px max(12px, (100% - var(--transcript-width, 48rem)) / 2) 0;background:linear-gradient(transparent 23px, var(--cds-surface-1) 0)}
[data-cds-part=composer-card]{position:relative;padding:8px;border-radius:16px;background:var(--cds-surface-popover);box-shadow:0 4px 20px rgb(0 0 0/.08),0 0 0 1px var(--cds-composer-ring)}
[data-app-frame]:not(:has(>aside)) [data-cds-part=composer-card]{border:1px dashed color-mix(in srgb, var(--cds-text-primary) 30%, transparent)}
.composer-row{display:flex;align-items:center;gap:8px;height:28px}
.composer-row button{width:28px;height:28px;padding:0;border:0;border-radius:8px;background:none;color:inherit;font:inherit}
.composer-row button:last-child{background:var(--cds-fill-brand);color:var(--cds-on-brand)}
[role=textbox]{flex:1;min-width:0;outline:0;font-size:var(--cds-font-size-prose)}
[role=textbox]:empty::before{content:"Reply";color:var(--cds-text-placeholder)}
[data-cds=ChatComposerChin]{display:flex;align-items:center;justify-content:space-between;height:40px;padding:0 8px;color:var(--cds-text-secondary);font-size:12px}
[data-cds=ChatComposerChin]>*{padding:0 8px}
[data-form=new] .composer-row{flex-wrap:wrap;align-content:space-between;justify-content:space-between;height:87px}
[data-form=new] [role=textbox]{order:-1;flex:none;width:100%;padding:0 8px}
[data-form=new] [data-cds=ChatComposerChin]{height:44px;padding:0 6px}
[data-form=new] [data-cds=ChatComposerChin]>*{padding:0 10px}
[data-cds=ChatComposerNotices]{padding:8px 12px;color:var(--cds-text-secondary)}
[data-new-page-scroll-column]{position:relative}
[data-new-page-scroll-column]>header{position:sticky;top:0;justify-content:flex-end;margin:0 -8px 0 -10px;padding:8px 8px 9px;background:var(--cds-surface-1)}
[data-cds=Button]{display:inline-flex;flex:none;align-items:center;justify-content:center;min-width:28px;height:28px;border-radius:8px;color:var(--cds-text-secondary);font-size:13px;text-decoration:none}
[data-new-page-scroll-column] [data-log]{display:contents}
[data-greets]{display:flex;flex:none;justify-content:center;overflow:hidden;margin:0 0 21px;padding:0 0 3px}
[data-greets]>div{position:relative;max-width:672px;margin:34vh 64px 0}
[data-testid=greeting]{position:relative}
[data-testid=greeting]>div{display:flex;align-items:flex-end;justify-content:center}
.greeting-line{padding:0 .56em 0 0;font-family:var(--font-voice);font-size:32px;line-height:1.18;text-align:center;text-wrap:balance}
.greeting-line>div{display:inline-block;width:.72em;height:.72em;margin-right:.3em;border-radius:50%;background:var(--cds-fill-brand)}
[data-new-page-scroll-column] [data-chat-input-container]{display:grid;flex:1 0 auto;align-content:start;justify-content:center;grid-template-columns:minmax(0, 41rem);position:static;margin:-32vh 0 0;padding:32vh 64px 0;background:none}
[data-incognito-note]{justify-self:center;box-sizing:border-box;width:100%;max-width:592px;margin:40px 0 0;padding:0 8px;color:var(--cds-text-secondary);font-size:13px;line-height:20px;text-align:center;text-wrap:balance}
[data-incognito-note] a{color:var(--cds-text-accent)}
[data-below-box]{height:0;font-size:13px}
[data-below-box]>div{display:flow-root;margin-top:16px}
[data-below-box]>div>div{margin:32px 0 0;padding:0 4px}
[data-below-box]>div>div:empty{display:none}
.section-head{display:flex;align-items:center;justify-content:space-between;height:28px;padding:0 12px 0 0}
.section-head h3{margin:0;font-size:13px;font-weight:500}
.section-head button{padding:0 12px;border:0;background:none;color:var(--cds-text-secondary);font:inherit}
[data-home-artifacts] ul{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:0;padding:8px 4px 0;list-style:none}
[data-cds=Card]{display:flex;align-items:flex-end;height:143px;padding:12px;border-radius:4px;background:var(--cds-surface-panel);box-shadow:0 0 0 1px var(--cds-border)}
[data-notice]{padding:8px 16px}
pre,code{font-family:var(--cds-font-mono)}
pre{margin:0;padding:14px}
[role=menu]{background:var(--cds-surface-popover);color:var(--cds-text-primary);padding:8px;width:160px}
span[data-control=Panel]{display:contents}
[data-testid=activity-panel]{position:absolute;top:45px;right:0;bottom:0;background:var(--cds-surface-1)}
[data-testid=activity-panel][inert]{visibility:hidden;opacity:0}
[data-testid=activity-panel][style*="19.25rem"]{top:53px;right:8px;bottom:auto;height:160px;border:1px solid var(--cds-border);border-radius:12px}
[data-stage]:has([data-testid=activity-panel][style*="17.5rem"]:not([inert])) [data-claude-chat-column]{margin-right:280px}
[data-testid=chat-side-pane]{flex:1 1 0%;position:relative;overflow:hidden;border-left:1px solid var(--cds-border);background:var(--cds-surface-1)}
[data-testid=chat-side-pane]>header{height:45px;border-bottom:1px solid var(--cds-border)}
@media(max-width:800px){
[data-greets]>div{margin:118px 20px 0}
[data-new-page-scroll-column] [data-chat-input-container]{margin:-98px 0 0;padding:98px 28px 0}
[data-below-box]{margin:0 -8px}
[data-below-box]>div{display:contents}
[data-below-box]>div>div{padding:0 12px}
}
@media(max-width:640px){
.greeting-line{padding-right:.96em}
[data-greets]>div{margin:118px 0 0}
[data-new-page-scroll-column] [data-chat-input-container]{padding:98px 16px 0}
[data-below-box]{display:flex;flex-direction:column;overflow:hidden auto;height:470px}
}
`;

/** claude.ai has two empty elements in front of a message, which are not shown. */
const UNSEEN = '<i hidden></i><span hidden></span>';

function messageHtml({ from, html, status = 'above', editing, attachment }: Message, mode: 'dark' | 'light'): string {
  if (from === 'claude') {
    const turnStatus = (place: Message['status']) => (status === place ? '<div data-cds="TurnStatus" data-testid="TurnStatus">Thought for a moment</div>' : '');
    return `<article data-perf-row="assistant">${UNSEEN}<div data-cds="AssistantMessage" data-testid="assistant-message" data-is-streaming="false"><div>${turnStatus('above')}<div data-reply-words="true"><div><div data-cds="Prose"><div class="standard-markdown">${html}</div></div></div></div>${turnStatus('below')}</div><div><div data-testid="message-actions" role="toolbar"><button>Copy</button><button>Retry</button></div></div></div></article>`;
  }
  const start = `${UNSEEN}<h3 class="sr-only">You said</h3>`;
  if (editing) {
    return `<article data-perf-row="human">${start}<span style="display:contents"><div class="cds-root" data-mode="${mode}" style="display:contents"><div data-cds="UserMessage" data-testid="message-edit-box"><div class="cds-message-bubble bg-surface-1"><div class="cds-user-message-body"><textarea data-cds="TextArea">${html}</textarea></div></div><div class="edit-actions"><button>Cancel</button><button>Save</button></div></div></div></span></article>`;
  }
  const file = attachment ? `<div><div data-cds="MessageAttachments"><div class="attachment">${attachment}</div></div></div>` : '';
  const bubble = html || !attachment ? `<div class="cds-message-bubble"><div class="cds-message-foldable"><div class="cds-user-message-body"><div data-testid="user-message">${html}</div></div></div></div>` : '';
  return `<article data-perf-row="human">${start}<div data-cds="UserMessage">${file}${bubble}<div data-testid="user-message-actions" role="toolbar"><span>10:24</span><button>Edit</button><button>Copy</button></div></div></article>`;
}

/** One row of the chat, as a page adds it for a new message. */
export const rowHtml = (message: Message, index: number, mode: 'dark' | 'light' = 'dark') =>
  `<div class="shell-turn" data-testid="transcript-row" data-index="${index}">${messageHtml(message, mode)}</div>`;

function composer(form: 'reply' | 'new', { notice, below = '' }: { notice?: boolean; below?: string }): string {
  const notices = `<div data-testid="notice-region-slot-shift">${notice ? '<div data-cds="ChatComposerNotices"><div role="status">Sample notice at the box</div></div>' : ''}</div>`;
  const card = '<div data-cds-part="composer-card" role="presentation"><div class="composer-row"><button aria-label="Attach">+</button><div contenteditable="true" role="textbox" aria-label="Message"></div><button aria-label="Send">&uarr;</button></div></div>';
  const chin = `<div data-cds="ChatComposerChin"><span>${form === 'new' ? 'Project' : 'Claude can make mistakes.'}</span><span>Sample model</span></div>`;
  return `<div data-chat-input-container="true">${notices}<form data-composer-card-holder="true"><fieldset data-cds="ChatComposer" data-form="${form}">${card}${chin}</fieldset></form>${below}</div>`;
}

const cards = ['First card', 'Second card', 'Third card'].map((name) => `<li><div data-cds="Card">${name}</div></li>`).join('');
const belowBox = `<span style="display:contents"><div data-below-box="true"><div><div></div><div><div></div><section data-cds="Collapsible" data-home-artifacts="true"><div class="section-head"><h3><button>Recent things</button></h3><a data-cds="Button" href="/artifacts">View all</a></div><div><ul role="list">${cards}</ul></div></section></div><div></div></div></div></span>`;
const privateNote = '<p data-incognito-note="true">A private chat is not kept, and a line or two of text here says so on every private chat. <a href="/private">Learn more</a></p>';
const greeting = '<div data-greets="true"><div><div data-testid="greeting"><div><div class="greeting-line text-balance font-voice"><div></div><span>Good evening, Sample</span></div></div></div></div></div>';

/** Some rows are links, others have one in them. On a screen without many pixels, the list that scrolls has a background of its own. */
const rows = (title = 'Sample chat') =>
  `<nav class="dframe-sidebar-body" data-nav-list="true"><div class="df-nav-scroll-box"><div class="dframe-nav-scroll"><a class="sb-row" data-row="true" href="/new">New chat</a><ul><li class="sb-row" data-row="true" data-selected="true"><a href="/chat/3f2a9c1e">${title}</a></li><li class="sb-row" data-row="true"><a href="/chat/7b1d">Another chat</a></li></ul></div></div></nav>`;

function column(kind: Kind, { messages = defaultMessages, mode = 'dark', title = 'Sample chat', notice, privateChat }: PageOptions): string {
  const banners = `<div data-shows="banners">${notice ? '<div data-notice="true" role="status">Sample notice</div>' : ''}</div>`;
  if (kind === 'chat') {
    const turns = messages.map((message, i) => rowHtml(message, i, mode)).join('');
    return `${banners}<main data-page="true" data-holds-transcript="true" data-testid="chat-column"><header role="toolbar" data-testid="chat-header"><span>${title}</span><button>Share</button></header><div data-log="true" data-autoscroll-container="true" data-claude-chat-column="true"><div data-testid="transcript-list" data-turns="true"><div data-rocksteady-sizer="true">${turns}</div></div>${composer('reply', { notice })}</div></main>`;
  }
  if (kind === 'new') {
    return `${banners}<main data-page="true" data-new-page-scroll-column="true"><header role="toolbar"><a data-cds="Button" role="button" href="/new?private" aria-label="Private chat">P</a></header>${greeting}<div data-log="true">${composer('new', { notice, below: privateChat ? privateNote : belowBox })}</div></main>`;
  }
  if (kind === 'code') {
    const page = `<div data-testid="primary-pane"><div data-route-outlet="true" data-holds-transcript="true"><div class="epitaxy-root"><h1>Code</h1><p>Sample session.</p><ul><li>First session</li><li>Second session</li></ul>${composer('new', {})}</div></div></div>`;
    return `<div data-shows="banners"><div class="dframe-root cds-root" data-mode="${mode}"><div class="epitaxy-root" style="display:contents"><aside class="dframe-sidebar"><div class="sidebar-switch"></div><div data-testid="sidebar">${rows(title)}</div></aside><main class="dframe-content" role="main"><div class="dframe-content-inner">${page}</div></main></div></div></div>`;
  }
  return `<div data-shows="banners"><div class="dframe-root cds-root" data-mode="${mode}"><main class="dframe-content"><h1>Projects</h1><p>Sample page.</p><ul><li>First project</li><li>Second project</li></ul>${composer('new', {})}</main></div></div>`;
}

const sidebar = (title?: string) =>
  `<aside class="dframe-root" data-app-frame-sidebar="true" data-variant="web"><div class="dframe-sidebar" data-testid="sidebar"><header data-sidebar-top-bar="true">Claude</header>${rows(title)}<footer data-sidebar-account="true">Account</footer></div></aside>`;

function menu(): string {
  return `<div class="cds-root" data-mode="dark" data-testid="menu-host"><div role="menu"><div role="menuitem">Rename</div><div role="menuitem">Delete</div></div></div>`;
}

function panes({ activity, sidePane }: PageOptions): string {
  if (!activity && !sidePane) return '';
  const side = '<div class="bg-surface-1" data-testid="chat-side-pane" data-cds="Panel"><header>Side pane</header><iframe title="Artifact" srcdoc="<input>"></iframe></div>';
  return `<span data-control="Panel">${activity ? '<aside data-testid="activity-panel">Activity</aside>' : ''}${sidePane ? side : ''}</span>`;
}

/** What claude.ai's own script does when the window gets another size, as far as it matters here. */
const sizeScript = (closed = false) => `{
  const frame = document.querySelector('[data-app-frame]:has(> aside)');
  const panel = document.querySelector('[data-testid=activity-panel]');
  const fit = () => {
    const shut = ${closed} || innerWidth <= 700;
    for (const name of ['data-shut', 'data-shut-bare', 'data-collapsed']) frame?.toggleAttribute(name, shut);
    frame?.toggleAttribute('data-phone-sheet', innerWidth <= 620);
    frame?.querySelector('.dframe-sidebar')?.toggleAttribute('inert', shut);
    const isColumn = document.querySelector('[data-stage]')?.clientWidth >= 780;
    panel?.setAttribute('style', isColumn ? 'width: 17.5rem; z-index: 30; max-width: calc(100% - 0px - 1rem);' : 'width: 19.25rem; z-index: 30; max-width: calc(100% - 0px - 1rem);');
  };
  fit();
  addEventListener('resize', fit);
}`;

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Gives each `attr`, `attr=value` or `.class` a name we don't know, everywhere on the page. */
function applyWithout(html: string, without: string[]): string {
  return without.reduce((out, item, i) => {
    if (item.startsWith('.')) {
      const name = item.slice(1);
      return out
        .replace(/\sclass="([^"]*)"/g, (_, list: string) => ` class="${list.split(/\s+/).map((c) => (c === name ? `renamed-${i}` : c)).join(' ')}"`)
        .replace(new RegExp(`\\.${escapeRegExp(name)}(?![\\w-])`, 'g'), `.renamed-${i}`);
    }
    const [name, value] = item.split('=').map(escapeRegExp);
    const inMarkup = value === undefined ? '(?=[=\\s>])' : `(?=="${value}")`;
    const inSelectors = value === undefined ? '(?=[\\]=~^*])' : `(?==${value}\\])`;
    return out.replace(new RegExp(`(?<=\\s)${name}${inMarkup}|(?<=\\[)${name}${inSelectors}`, 'g'), `data-renamed-${i}`);
  }, html);
}

export function buildColumn(kind: Kind, options: PageOptions = {}): string {
  return applyWithout(column(kind, options), options.without ?? []);
}

export function buildPage(kind: Kind, options: PageOptions = {}): string {
  const mode = options.mode ?? 'dark';
  const stage = `<div data-stage="true" data-perf-region="main"><div data-column="true">${column(kind, options)}</div>${panes(options)}</div>`;
  const frame = kind === 'code' ? `<div>${stage}</div>` : `<div data-app-frame="true">${options.privateChat ? '' : sidebar(options.title)}${stage}</div>`;
  const login = '<main><h1>Sign in</h1><form><label>Email <input type="email"></label><button>Continue</button></form></main>';
  const body = `<div id="root">${kind === 'login' ? login : `<div data-frame-hosted="true">${frame}</div>`}</div>`;
  const script = [sizeScript(options.closed), options.script ?? ''].map((code) => `<script>${code}</script>`).join('');
  const doc = `<!doctype html><html class="cds-root" data-mode="${mode}" data-theme="claude" data-own-scroll-layers="true"><head><meta charset="utf-8"><title>Claude</title><style>${CSS}</style></head><body class="bg-surface-1 text-primary font-sans">${body}${options.menu ? menu() : ''}${script}</body></html>`;
  return applyWithout(doc, options.without ?? []);
}

interface Area { x: number; y: number; width: number; height: number }

/** What the screen shows in this part of the window, as data in the page. */
async function picture(page: Page, clip: Area) {
  const source = `data:image/png;base64,${(await page.screenshot({ clip })).toString('base64')}`;
  return page.evaluateHandle(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
    context.drawImage(image, 0, 0);
    return context.getImageData(0, 0, image.width, image.height);
  }, source);
}

/** The same row by row, as `rgb(r, g, b)`. */
export const pixels = async (page: Page, clip: Area): Promise<string[][]> =>
  (await picture(page, clip)).evaluate(({ data, width, height }) =>
    Array.from({ length: height }, (_, y) => Array.from({ length: width }, (_, x) => `rgb(${data.slice((y * width + x) * 4, (y * width + x) * 4 + 3).join(', ')})`)),
  );

/** A computed color as numbers. */
export const rgb = (color: string) => color.match(/[\d.]+/g)!.map(Number) as unknown as Rgb;

/** Blended colors may be 1 off per channel for each see-through layer, depending on what draws them. */
export const expectBlend = (colors: string[], blend: readonly number[], layers = 1) => {
  for (const color of new Set(colors)) rgb(color).forEach((value, i) => expect(Math.abs(value - blend[i]!), color).toBeLessThanOrEqual(layers));
};

/** A font that arrives later would move the text. Most themes use 8 files, some only the 4 of one family. */
export const fontsAreLoaded = (page: Page, files = 8) =>
  expect.poll(() => page.evaluate(() => [...document.fonts].filter((font) => font.family.includes('CT ')).length), { timeout: 15_000 }).toBeGreaterThanOrEqual(files);

/** Every piece of text in there, with its color, what the screen shows behind the middle of it, and every color behind all of it. The text of the page is see-through afterwards. */
export async function textIn(page: Page, selector: string) {
  await fontsAreLoaded(page);
  const box = page.locator(selector).first();
  await box.scrollIntoViewIfNeeded();
  const { x, y, width, height } = (await box.boundingBox())!;
  const parts = await box.evaluate((el) => {
    const area = el.getBoundingClientRect();
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const found = [];
    while (walker.nextNode()) {
      const range = document.createRange();
      range.selectNodeContents(walker.currentNode);
      const at = range.getBoundingClientRect();
      const text = walker.currentNode.textContent!.trim();
      if (!text || !at.width) continue;
      found.push({ text, color: getComputedStyle(walker.currentNode.parentElement!).color, x: at.x - area.x, y: at.y - area.y, width: at.width, height: at.height });
    }
    return found;
  });
  await page.addStyleTag({ content: '*{-webkit-text-fill-color:transparent !important}' });
  return (await picture(page, { x, y, width, height })).evaluate(
    (image, texts) =>
      texts.map(({ text, color, ...at }) => {
        const colorAt = (column: number, row: number) => `rgb(${image.data.slice((row * image.width + column) * 4, (row * image.width + column) * 4 + 3).join(', ')})`;
        const all = new Set<string>();
        for (let row = Math.max(0, Math.ceil(at.y)); row < Math.min(image.height, at.y + at.height); row++) {
          for (let column = Math.max(0, Math.ceil(at.x)); column < Math.min(image.width, at.x + at.width); column++) all.add(colorAt(column, row));
        }
        return { text, color, behind: colorAt(Math.floor(at.x + at.width / 2), Math.floor(at.y + at.height / 2)), behindAll: [...all] };
      }),
    parts,
  );
}

export async function serviceWorker(context: BrowserContext): Promise<Worker> {
  return context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
}

/**
 * The page has its copy of the settings. On a first visit the content script writes it after reading chrome.storage.local.
 * On later visits and in more tabs it is there from the start, so this says nothing about chrome.storage.local having been read.
 */
export const copyIsWritten = () => {
  try {
    JSON.parse(localStorage.getItem('claude-themes') ?? '');
    return true;
  } catch {
    return false;
  }
};

/** Playwright hides scrollbars, and with them the room claude.ai keeps for one on each side of the chat. */
const SHOW_SCROLLBARS = ['--hide-scrollbars'];

/** `flags` are more command line flags for the browser. */
export const test = base.extend<{ flags: string[]; claude: ClaudePage }>({
  flags: [[], { option: true }],
  claude: async ({ flags }, use) => {
    const extension = path.resolve('.output/chrome-mv3-test');
    const profile = await newProfile();
    const context = await chromium.launchPersistentContext(profile, {
      channel: 'chromium',
      headless: true,
      ignoreDefaultArgs: SHOW_SCROLLBARS,
      args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`, '--enable-unsafe-swiftshader', ...flags],
    });
    let html = '';
    let current: PageOptions = {};
    const serve = (target: BrowserContext, body: () => string) =>
      target.route('https://claude.ai/**', (route) => {
        if (route.request().resourceType() === 'document') {
          return route.fulfill({ contentType: 'text/html', headers: { 'content-security-policy': CSP }, body: body() });
        }
        return route.fulfill({ status: 404, contentType: 'text/plain', body: BLOCKED });
      });
    await serve(context, () => html);
    const others: Array<{ close(): Promise<void> }> = [];
    const page = await context.newPage();
    const claude: ClaudePage = {
      page,
      async open(kind, options = {}) {
        current = options;
        html = buildPage(kind, options);
        await page.goto(`https://claude.ai${PATHS[kind]}`);
        await page.waitForFunction(copyIsWritten);
      },
      async openTab(kind) {
        const tab = await context.newPage();
        await tab.goto(`https://claude.ai${PATHS[kind]}`);
        await tab.waitForFunction(copyIsWritten);
        return tab;
      },
      async withoutExtension(kind, options = {}) {
        // No channel, so this is the headless shell, which doesn't check the Windows password. See newProfile.
        const browser = await chromium.launch({ headless: true, ignoreDefaultArgs: SHOW_SCROLLBARS });
        others.push(browser);
        const plain = await browser.newContext();
        await serve(plain, () => buildPage(kind, options));
        const tab = await plain.newPage();
        await tab.goto(`https://claude.ai${PATHS[kind]}`);
        return tab;
      },
      async goTo(kind, path = PATHS[kind]) {
        const next = buildColumn(kind, current);
        await page.evaluate(
          ([url, markup]) => {
            history.pushState({}, '', url);
            const col = document.querySelector('[data-column]');
            if (col) col.innerHTML = markup as string;
          },
          [path, next],
        );
      },
      async resize(width, height = 900) {
        await page.setViewportSize({ width, height });
        // The page hears of it in the next frame.
        await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
      },
      async save(settings) {
        const sw = await serviceWorker(context);
        const isObject = typeof settings === 'object' && settings !== null && !Array.isArray(settings);
        await sw.evaluate((s) => chrome.storage.local.set({ settings: s }), isObject ? { material: 'solid', ...settings } : settings);
      },
      async clickToolbarIcon() {
        const sw = await serviceWorker(context);
        await sw.evaluate(async () => {
          const [tab] = await chrome.tabs.query({ url: 'https://claude.ai/*' });
          if (!tab) throw new Error('clickToolbarIcon: no claude.ai tab is open, call open() first');
          (chrome.action.onClicked as unknown as { dispatch(tab?: chrome.tabs.Tab): void }).dispatch(tab);
        });
      },
      async saveReport() {
        const sw = await serviceWorker(context);
        await sw.evaluate(async () => {
          const [tab] = await chrome.tabs.query({ url: 'https://claude.ai/*' });
          await chrome.tabs.sendMessage(tab!.id!, 'save-report');
        });
      },
      async zoomTo(zoom) {
        const sw = await serviceWorker(context);
        await sw.evaluate(async (factor) => {
          const [tab] = await chrome.tabs.query({ url: 'https://claude.ai/*' });
          await chrome.tabs.setZoom(tab!.id!, factor);
        }, zoom);
        await expect.poll(() => page.evaluate(() => devicePixelRatio)).toBe(zoom);
      },
      async inExtension<T>(fn: () => T) {
        const cdp = await context.newCDPSession(page);
        const world = new Promise<number>((resolve) => {
          cdp.on('Runtime.executionContextCreated', ({ context: c }) => {
            if (c.origin.startsWith('chrome-extension://')) resolve(c.id);
          });
        });
        await cdp.send('Runtime.enable');
        const { result, exceptionDetails } = await cdp.send('Runtime.evaluate', { expression: `(${fn})()`, contextId: await world, returnByValue: true, awaitPromise: true });
        await cdp.detach();
        if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
        return result.value as T;
      },
      async style(selector, property) {
        return page.locator(selector).first().evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);
      },
    };
    await use(claude);
    for (const other of others) await other.close();
    await context.close();
    await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  },
});

export { expect };
