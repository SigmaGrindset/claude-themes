import { test as base, chromium, type BrowserContext, type Page, type Worker } from '@playwright/test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

type Kind = 'chat' | 'new' | 'other';

export interface Message {
  from: 'you' | 'claude';
  html: string;
}

export interface PageOptions {
  mode?: 'dark' | 'light';
  messages?: Message[];
  /** Single attributes or classes to leave out, such as "data-testid=sidebar" or ".cds-message-bubble". */
  without?: string[];
  /** The chat's title, in the title bar and the sidebar. */
  title?: string;
  /** An artifact pane, 400px wide. */
  sidePane?: boolean;
  /** The activity pane, 280px wide. */
  activity?: boolean;
  /** A notice above the page. */
  notice?: boolean;
  /** An open menu in a nested dark `.cds-root`, as claude.ai renders them. */
  menu?: boolean;
  /** Runs as the page's own script, so after the content script. */
  script?: string;
}

export interface ClaudePage {
  page: Page;
  open(kind: Kind, options?: PageOptions): Promise<void>;
  /** In-page navigation, no reload. A reload afterwards serves the page that was opened, not the one navigated to. */
  goTo(kind: Kind): Promise<void>;
  /** A second tab in the same browser, serving the page that was opened last. Like a second `open`, it doesn't wait for the saved settings. */
  openTab(kind: Kind): Promise<Page>;
  /** A page built the same way in a browser without the extension, to compare with. */
  withoutExtension(kind: Kind, options?: PageOptions): Promise<Page>;
  /** Writes chrome.storage.local `settings`. */
  save(settings: unknown): Promise<void>;
  clickToolbarIcon(): Promise<void>;
  /** Runs `fn` in the content script's own world, whose globals the page can't see. */
  inExtension<T>(fn: () => T): Promise<T>;
  /** Computed style. */
  style(selector: string, property: string): Promise<string>;
}

const PATHS: Record<Kind, string> = { chat: '/chat/3f2a9c1e', new: '/new', other: '/projects' };

const CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'";

export const BLOCKED = 'blocked by the test page';

export const defaultMessages: Message[] = [
  { from: 'you', html: '<p>Show me a small example, and spell č ć ž š đ for me.</p>' },
  {
    from: 'claude',
    html: `<p>Here is a short answer with the letters č ć ž š đ.</p>
<ul><li>First point</li><li>Second point</li></ul>
<div data-not-prose="true"><div role="group"><pre class="code-block__code"><code>const total = [1, 2, 3].reduce((a, b) => a + b, 0);</code></pre></div></div>
<table><thead><tr><th>Name</th><th>Size</th></tr></thead><tbody><tr><td>Small</td><td>1</td></tr><tr><td>Large</td><td>3</td></tr></tbody></table>`,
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
    '--cds-bg-user-message': 'hsl(from #fff h s l / 5%)',
    '--cds-border': '#ffffff0a',
    '--cds-fill-brand': '#ba5b3c',
    '--cds-fill-primary': '#efefef',
    '--cds-composer-ring': 'color-mix(in srgb, #fff 8%, transparent)',
    '--cds-font-sans': '"anthropic-sans", "anthropic-sans-roman-fallback", system-ui',
    '--cds-font-mono': '"anthropic-mono", ui-monospace, monospace',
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
    '--cds-bg-user-message': 'hsl(from #000 h s l / 5%)',
    '--cds-border': '#0000000f',
    '--cds-fill-brand': '#c6613f',
    '--cds-fill-primary': '#141413',
    '--cds-composer-ring': 'color-mix(in srgb, #000 8%, transparent)',
    '--cds-font-sans': '"anthropic-sans", "anthropic-sans-roman-fallback", system-ui',
    '--cds-font-mono': '"anthropic-mono", ui-monospace, monospace',
  },
} as const;

function block(mode: 'dark' | 'light'): string {
  const body = Object.entries(VARIABLES[mode]).map(([k, v]) => `${k}:${v}`).join(';');
  return `.cds-root[data-mode=${mode}]{${body}}`;
}

const CSS = `${block('dark')}
${block('light')}
html,body,[data-app-frame],[data-stage],[data-column],[data-shows=banners],main,[data-chat-input-container],[data-cds=ChatComposerChin]{background:var(--cds-surface-1)}
*{box-sizing:border-box}
fieldset{border:0;margin:0;padding:0;min-width:0}
body{margin:0;color:var(--cds-text-primary);font-family:var(--cds-font-sans)}
[data-app-frame]{display:flex;height:100vh}
.dframe-root[data-app-frame-sidebar]{width:260px;flex:none;background:var(--cds-surface-sidebar)}
.dframe-sidebar{background:var(--cds-surface-sidebar)}
.sb-row{padding:6px 12px}
[data-stage]{flex:1;display:flex;min-width:0}
[data-column]{flex:1;display:flex;flex-direction:column;min-width:0}
[data-page]{flex:1;display:flex;flex-direction:column;min-height:0}
[data-page]>header{display:flex;flex:none;align-items:center;justify-content:space-between;height:48px;padding:0 16px}
[data-log]{flex:1;display:flex;flex-direction:column;overflow:auto}
[data-testid=transcript-list],[data-chat-input-container]{width:100%;max-width:768px;margin:0 auto;padding:0 24px}
[data-testid=transcript-row]{padding:12px 0}
[data-greets]{padding:120px 0 24px;text-align:center;font-size:32px}
[data-below-box]{width:100%;max-width:768px;margin:0 auto;padding:24px}
.cds-message-bubble{background:var(--cds-bg-user-message);padding:8px 12px;border-radius:12px;width:fit-content;margin-left:auto}
[data-chat-input-container]{position:sticky;bottom:0;z-index:1;margin-top:auto}
[data-cds-part=composer-card]{height:96px;padding:12px;border-radius:var(--cds-radius-composer);background:var(--cds-surface-2);box-shadow:0 0 0 1px var(--cds-composer-ring)}
[data-cds=ChatComposerChin]{padding:8px;color:var(--cds-text-secondary);font-size:12px;text-align:center}
[data-notice]{padding:8px 16px}
pre,code{font-family:var(--cds-font-mono)}
[role=menu]{background:var(--cds-surface-popover);color:var(--cds-text-primary);padding:8px;width:160px}
span[data-control=Panel]{display:flex}
[data-testid=activity-panel]{width:280px}
[data-testid=chat-side-pane]{width:400px;background:var(--cds-surface-1)}
`;

function messageHtml(m: Message): string {
  if (m.from === 'you') {
    return `<article data-perf-row="human"><div data-cds="UserMessage"><div class="cds-message-bubble"><div data-testid="user-message">${m.html}</div></div></div></article>`;
  }
  return `<article data-perf-row="assistant"><div data-cds="AssistantMessage" data-testid="assistant-message" data-is-streaming="false"><div data-cds="TurnStatus"></div><div data-reply-words="true"><div data-cds="Prose"><div class="standard-markdown">${m.html}</div></div></div><div data-testid="message-actions"></div></div></article>`;
}

function composer(form: 'reply' | 'new'): string {
  return `<div data-chat-input-container="true"><form data-composer-card-holder="true"><fieldset data-cds="ChatComposer" data-form="${form}"><div data-cds-part="composer-card"><div contenteditable="true" role="textbox" aria-label="Message"></div></div><div data-cds="ChatComposerChin">Claude can make mistakes.</div></fieldset></form></div>`;
}

function column(kind: Kind, { messages = defaultMessages, mode = 'dark', title = 'Sample chat', notice }: PageOptions): string {
  const banners = `<div data-shows="banners">${notice ? '<div data-notice="true" role="status">Sample notice</div>' : ''}</div>`;
  if (kind === 'chat') {
    const turns = messages
      .map((m, i) => `<div class="shell-turn" data-testid="transcript-row" data-index="${i}">${messageHtml(m)}</div>`)
      .join('');
    return `${banners}<main data-page="true" data-holds-transcript="true" data-testid="chat-column"><header role="toolbar" data-testid="chat-header"><span>${title}</span><button>Share</button></header><div data-log="true" data-autoscroll-container="true" data-claude-chat-column="true"><div data-testid="transcript-list" data-turns="true"><div data-rocksteady-sizer="true">${turns}</div></div>${composer('reply')}</div></main>`;
  }
  if (kind === 'new') {
    return `${banners}<main data-page="true" data-new-page-scroll-column="true"><header role="toolbar"></header><div data-greets="true"><div><div data-testid="greeting">Good evening</div></div></div><div data-log="true">${composer('new')}<div data-below-box="true"><section data-cds="Collapsible" data-home-artifacts="true"><h2>Recent</h2><a href="/artifacts">All</a><div data-cds="Card">Sample card</div></section></div></div></main>`;
  }
  return `<div data-shows="banners"><div class="dframe-root cds-root" data-mode="${mode}"><main class="dframe-content"><h1>Projects</h1><p>Sample page.</p></main></div></div>`;
}

function sidebar(title = 'Sample chat'): string {
  return `<aside class="dframe-root" data-app-frame-sidebar="true"><div class="dframe-sidebar" data-testid="sidebar"><header data-sidebar-top-bar="true">Claude</header><nav class="dframe-sidebar-body" data-nav-list="true"><a class="sb-row" data-row="true" data-selected="true" href="/chat/3f2a9c1e">${title}</a><a class="sb-row" data-row="true" href="/chat/7b1d">Another chat</a></nav><footer data-sidebar-account="true">Account</footer></div></aside>`;
}

function menu(): string {
  return `<div class="cds-root" data-mode="dark" data-testid="menu-host"><div role="menu"><div role="menuitem">Rename</div><div role="menuitem">Delete</div></div></div>`;
}

function panes({ activity, sidePane }: PageOptions): string {
  if (!activity && !sidePane) return '';
  const side = '<div class="bg-surface-1" data-testid="chat-side-pane" data-cds="Panel">Side pane <iframe title="Artifact" srcdoc="<input>"></iframe></div>';
  return `<span data-control="Panel">${activity ? '<aside data-testid="activity-panel">Activity</aside>' : ''}${sidePane ? side : ''}</span>`;
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Removes `attr`, `attr=value` or `.class` entries from the generated markup. */
function applyWithout(html: string, without: string[]): string {
  let out = html;
  for (const item of without) {
    if (item.startsWith('.')) {
      const name = item.slice(1);
      out = out.replace(/\sclass="([^"]*)"/g, (_, list: string) => {
        const rest = list.split(/\s+/).filter((c) => c && c !== name).join(' ');
        return rest ? ` class="${rest}"` : '';
      });
      continue;
    }
    const [name = '', value] = item.split('=');
    const attr = value === undefined ? `${escapeRegExp(name)}(?:="[^"]*")?(?=[\\s>])` : `${escapeRegExp(name)}="${escapeRegExp(value)}"`;
    out = out.replace(new RegExp(`\\s${attr}`, 'g'), '');
  }
  return out;
}

export function buildColumn(kind: Kind, options: PageOptions = {}): string {
  return applyWithout(column(kind, options), options.without ?? []);
}

export function buildPage(kind: Kind, options: PageOptions = {}): string {
  const mode = options.mode ?? 'dark';
  const body = `<div data-app-frame="true">${sidebar(options.title)}<div data-stage="true" data-perf-region="main"><div data-column="true">${column(kind, options)}</div>${panes(options)}</div></div>`;
  const script = options.script ? `<script>${options.script}</script>` : '';
  const doc = `<!doctype html><html class="cds-root" data-mode="${mode}" data-theme="claude"><head><meta charset="utf-8"><title>Claude</title><style>${CSS}</style></head><body class="bg-surface-1 text-primary font-sans">${body}${options.menu ? menu() : ''}${script}</body></html>`;
  return applyWithout(doc, options.without ?? []);
}

/** What the screen shows in this part of the window, row by row, as `rgb(r, g, b)`. */
export async function pixels(page: Page, clip: { x: number; y: number; width: number; height: number }): Promise<string[][]> {
  const source = `data:image/png;base64,${(await page.screenshot({ clip })).toString('base64')}`;
  return page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    return Array.from({ length: image.height }, (_, y) =>
      Array.from({ length: image.width }, (_, x) => `rgb(${data.slice((y * image.width + x) * 4, (y * image.width + x) * 4 + 3).join(', ')})`),
    );
  }, source);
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

/**
 * A new browser profile that already says the Windows password isn't blank. Without that, full Chromium checks by signing in
 * with an empty password, and Windows locks the account after a few of those. The answer has to be newer than the last password change.
 */
async function newProfile(): Promise<string> {
  const profile = await mkdtemp(path.join(tmpdir(), 'claude-themes-profile-'));
  const microsecondsSince1601 = `${Date.now() + 11_644_473_600_000}000`;
  const state = { password_manager: { os_password_blank: false, os_password_last_changed: microsecondsSince1601 } };
  await writeFile(path.join(profile, 'Local State'), JSON.stringify(state));
  return profile;
}

export const test = base.extend<{ claude: ClaudePage }>({
  claude: async ({}, use) => {
    const extension = path.resolve('.output/chrome-mv3-test');
    const profile = await newProfile();
    const context = await chromium.launchPersistentContext(profile, {
      channel: 'chromium',
      headless: true,
      args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`, '--enable-unsafe-swiftshader'],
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
        const browser = await chromium.launch({ headless: true });
        others.push(browser);
        const plain = await browser.newContext();
        await serve(plain, () => buildPage(kind, options));
        const tab = await plain.newPage();
        await tab.goto(`https://claude.ai${PATHS[kind]}`);
        return tab;
      },
      async goTo(kind) {
        const next = buildColumn(kind, current);
        await page.evaluate(
          ([url, markup]) => {
            history.pushState({}, '', url);
            const col = document.querySelector('[data-column]');
            if (col) col.innerHTML = markup as string;
          },
          [PATHS[kind], next],
        );
      },
      async save(settings) {
        const sw = await serviceWorker(context);
        await sw.evaluate((s) => chrome.storage.local.set({ settings: s }), settings);
      },
      async clickToolbarIcon() {
        const sw = await serviceWorker(context);
        await sw.evaluate(async () => {
          const [tab] = await chrome.tabs.query({ url: 'https://claude.ai/*' });
          if (!tab) throw new Error('clickToolbarIcon: no claude.ai tab is open, call open() first');
          (chrome.action.onClicked as unknown as { dispatch(tab?: chrome.tabs.Tab): void }).dispatch(tab);
        });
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

export { expect } from '@playwright/test';
