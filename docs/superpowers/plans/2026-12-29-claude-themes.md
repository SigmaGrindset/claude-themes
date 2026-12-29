# Claude themes implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Chrome extension that gives claude.ai four complete looks (Minimal, Aurora, Paper, Dunes), switchable live from a small panel on the page.

**Architecture:** One content script runs before the page is drawn. It turns saved settings into a `Look`, builds one stylesheet from it (claude.ai's own `--cds-*` variables plus layout rules), and puts a WebGL canvas behind the page. All claude.ai selectors live in one file, and the panel lives in a shadow root.

**Tech stack:** TypeScript 6.0, WXT 0.21 (Vite), plain DOM, WebGL2, Vitest 5, Playwright 1.66 with its bundled Chromium.

**Spec:** `docs/superpowers/specs/2026-12-29-claude-themes-design.md`. Exact looks: `docs/mockups/four-themes.html` ("mockup" below, with line numbers). Page structure and variables: `docs/reference/claude-page.md` ("reference" below).

## Global constraints

- Permissions: `https://claude.ai/*` and `storage` only. No network requests, no analytics.
- Conversation text is never read, stored or sent. The one exception is the length and paragraph count of the user's own messages, for the Dunes rule, and neither is stored.
- claude.ai selectors appear only in `src/page/hooks.ts`. Generated class names such as `_lvj0g` are never used.
- Contrast on every surface, for every theme, background and accent: main text 7:1, muted text, accent text and code comments 4.5:1, the greeting 3:1.
- Row spacing in chats uses padding inside a row, never margins or anything that shifts rows.
- Scenes: pixel ratio capped at 1.5, at most 30 frames a second, `powerPreference: 'low-power'`, no blur effects over the canvas.
- Chrome only, loaded unpacked from `D:\Antonio\claude-themes\.output\chrome-mv3`. Builds for Antonio always come from that folder, never from a worktree, so his installed copy keeps working.
- Node on this computer is 22.12. Pin `typescript@6.0.3` (typescript-eslint doesn't support 7 yet) and `eslint@9.39.5` (10 needs Node 22.13).
- `npm audit` reports `domutils` through WXT, with no fix available. It only parses our own files at build time. Leave it.

**Finishing a task.** Every task is its own branch off an up-to-date `main` and its own PR, merged before the next task starts:

1. `npm run check` passes locally (lint, types, unit and browser tests).
2. Commit with one short line, no body and no credit line.
3. Check the diff for keys, email addresses and private data, then push the branch by name.
4. Open a PR with 1 to 3 short bullets, no headings and no credit line.
5. After the review and green checks: `gh pr merge --squash --delete-branch --author-email 71848533+SigmaGrindset@users.noreply.github.com`

## Checked before writing this plan

Tried in a throwaway extension on a fake claude.ai page with strict security rules, in Playwright's Chromium:

- A canvas appended to `<html>` with `z-index: -1` shows behind the page once `html` has the background color and `body` is see-through.
- `document.adoptedStyleSheets` works from the content script at `document_start`, before `<body>` exists.
- A font fetched from the extension and added as `new FontFace(name, buffer)` renders although the page's `font-src` doesn't allow it.
- The sheet works as a background image on the scrolling area: `linear-gradient(c, c) center / min(100%, W) 100% no-repeat`. It doesn't scroll with the messages.
- A container query on the chat page switches the sheet to 88% in a narrow window.
- `html:has(<chat page>)` shows and hides the canvas, and a `ResizeObserver` on the canvas reports both page changes and window resizes, so the player needs no page polling.
- WXT's `wxt:locationchange` fires on in-page navigation, and a toolbar click reaches the content script by message.

## Decisions this plan adds to the design

- **Muted and accent text are adjusted once, against every solid surface of the theme.** Only Paper changes: its muted `#526a7c` reaches 4.04:1 on its page color `#cfdce2`, so it becomes about `#4b6272`. Its rust and green accents darken slightly where they color text.
- **Status and tag text** (danger, warning, git, tints) goes through the same check, because claude.ai's dark-mode values are unreadable on Paper. They stay unchanged where they already pass. Their fills and borders are left alone.
- **Several hooks in the design's table are nested elements, not alternatives** (the sidebar's two, the user message's two, the reply text's two). Styling both would draw borders and backgrounds twice, so the second selector only matches when the first is missing.
- **Minimal's sidebar and title bar are solid** `#1f2627`, not 90% see-through. The two look the same, and the solid one passes over every scene.
- **After Off, the Theme button goes away too.** The toolbar icon opens the panel, and picking a theme there turns themes back on.
- **A page report** saves the page's structure and computed layout to a text file, without any page text, because Claude can't open the signed-in page. In the finished panel its link shows only next to the line that names what isn't working.

## Review Focus

1. **Typing in the panel.** claude.ai moves stray key presses into the message box. Keys, pastes and Escape used in the panel must not reach the page. (Task 9)
2. **Editing a sent message** in Dunes or Minimal. The editor must use normal text size and full width, not the heading or label layout. (Tasks 7 and 8)
3. **Wide tables, long code lines and long links at 560px.** They must scroll or wrap inside the message, never widen the page or leave the sheet. (Task 7)
4. **Changing claude.ai's own light or dark setting while a theme is on.** The theme stays, the two don't fight over the attribute, and Off returns the newly chosen mode. (Tasks 2 and 3)
5. **Clicking inside an artifact, then switching windows and back.** The scene must start moving again when the window is active, although focus was inside a frame. (Task 4)

## Files

```
src/entrypoints/claude.content.ts   starts everything, stops everything on error
src/entrypoints/background.ts       toolbar icon click -> message to the tab
src/guard.ts                        error wrapper
src/color.ts                        color math
src/fonts.ts                        bundled fonts
src/settings.ts                     types, cleaning, Look, store
src/themes/{types,index,minimal,aurora,paper,dunes}.ts
src/scenes/{types,shared,loop,player,stars,index,contour,aurora,paper,dunes}.ts
src/page/hooks.ts                   the only claude.ai selectors
src/page/variables.ts               theme roles -> claude.ai variables
src/page/styles.ts                  the whole stylesheet as one string
src/page/layouts.ts                 per-theme message and pane rules
src/page/page.ts                    puts a Look on the page and takes it off
src/page/mode.ts                    data-mode switching
src/page/messages.ts                Dunes length rule
src/page/check.ts                   which hooks are missing
src/page/report.ts                  structure and layout as text, no page text
src/panel/{panel,style,button}.ts
public/fonts/                       woff2 files and licenses
tests/unit/*.test.ts                Vitest
tests/browser/*.spec.ts             Playwright, extension loaded
tests/browser/claude.ts             test page builder and helpers
```

---

### Task 1: Project setup and a test page

**Files:** Create `package.json`, `tsconfig.json`, `wxt.config.ts`, `eslint.config.js`, `vitest.config.ts`, `playwright.config.ts`, `.gitignore`, `.github/workflows/ci.yml`, `src/guard.ts`, `src/entrypoints/claude.content.ts`, `src/entrypoints/background.ts`, `tests/browser/claude.ts`, `tests/browser/start.spec.ts`, `tests/unit/guard.test.ts`

**Interfaces — produces:**

```ts
// src/guard.ts — wraps every event listener, observer and frame callback in the extension
export type Guard = <A extends unknown[]>(fn: (...args: A) => void | Promise<void>) => (...args: A) => void; // a rejected promise counts as an error too
export function createGuard(onError: (error: unknown) => void): Guard;

// tests/browser/claude.ts
export const test: /* Playwright test with fixture `claude: ClaudePage` */;
export interface PageOptions { mode?: 'dark' | 'light'; messages?: Message[]; without?: string[]; sidePane?: boolean; script?: string }
// without: single attributes or classes to leave out, such as "data-testid=sidebar" or ".cds-message-bubble"
// script: runs as the page's own script, so after the content script
export interface Message { from: 'you' | 'claude'; html: string }
export interface ClaudePage {
  page: Page;
  open(kind: 'chat' | 'new' | 'other', options?: PageOptions): Promise<void>;
  goTo(kind: 'chat' | 'new' | 'other'): Promise<void>;       // in-page navigation, no reload
  save(settings: unknown): Promise<void>;                     // writes chrome.storage.local `settings`
  clickToolbarIcon(): Promise<void>;
  style(selector: string, property: string): Promise<string>; // computed style
}
```

- [ ] **Step 1: Set up the project.** `npm init`, then install `wxt@0.21.5 typescript@6.0.3 vitest@5.1.2 @playwright/test@1.66.1 eslint@9.39.5 typescript-eslint@8.79.0 @types/node @types/chrome` as dev dependencies. `wxt.config.ts`: `srcDir: 'src'`, `publicDir: 'public'`, `imports: false`, manifest name "Claude themes", version 0.1.0, permission `storage`, host permission `https://claude.ai/*`, an `action` with no popup, and `fonts/*` web-accessible to claude.ai only. `tsconfig.json` extends `.wxt/tsconfig.json` with `types: ["node", "chrome"]`. Scripts: `postinstall: wxt prepare`, `build: wxt build`, `lint: eslint .`, `types: tsc --noEmit`, `test: vitest run`, `test:browser: wxt build --mode test && playwright test`, `check` (the last four in that order). Browser tests load `.output/chrome-mv3-test`, so a test run never touches the copy Antonio has loaded.

- [ ] **Step 2: Write the test page builder.** `claude.ts` returns HTML with the reference's nesting and attributes for each page kind, invented chat text, and a `<style>` with the reference's dark values on `.cds-root[data-mode=dark]`, light values on `[data-mode=light]`, and opaque `background: var(--cds-surface-1)` on `body` and the page wrappers. The messages include code, a table, a list, and `č ć ž š đ`. It is served with `context.route('https://claude.ai/**')`, so nothing reaches the real site, with this header: `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'`. Launch with `chromium.launchPersistentContext('', { channel: 'chromium', headless: true, args: ['--disable-extensions-except=…', '--load-extension=…', '--enable-unsafe-swiftshader'] })`.

- [ ] **Step 3: Write the failing tests.**

```ts
// guard.test.ts
it('reports the first error once and turns later calls into no-ops', () => {
  const onError = vi.fn(), after = vi.fn(), guard = createGuard(onError);
  guard(() => { throw new Error('x'); })();
  guard(after)();
  expect(onError).toHaveBeenCalledTimes(1);
  expect(after).not.toHaveBeenCalled();
});
it('reports a rejected promise', async () => { /* guard(async () => { throw … })() calls onError once */ });
// start.spec.ts
test('runs on claude.ai before the page is drawn', async ({ claude }) => {
  await claude.open('chat');
  await expect(claude.page.locator('html')).toHaveAttribute('data-ct', /.+/);
});
```

- [ ] **Step 4: Run `npm test` and `npm run test:browser`.** Expected: both fail.
- [ ] **Step 5: Implement** `createGuard`, a content script (`runAt: 'document_start'`) that sets `data-ct="on"` on `<html>`, and a background script that sends `'toggle-panel'` to the clicked tab and ignores tabs without the content script.
- [ ] **Step 6: Run `npm run check`.** Expected: all pass.
- [ ] **Step 7: Add CI.** On `pull_request`: Node 22, `npm ci`, `npx playwright install --with-deps chromium`, `npm run check`. The workflow has `permissions: contents: read`.
- [ ] **Step 8: Finish the task** (see Global constraints).

---

### Task 2: Paper's colors on the page

**Files:** Create `src/color.ts`, `src/themes/{types,index,paper}.ts`, `src/page/{hooks,variables,styles,page,mode}.ts`, `tests/unit/{color,variables}.test.ts`, `tests/browser/colors.spec.ts`. Modify `src/entrypoints/claude.content.ts`.

**Interfaces — produces:**

```ts
// src/color.ts
export type Hex = `#${string}`;
export type Rgb = readonly [number, number, number]; // 0-255
export function parseHex(hex: Hex): Rgb;
export function toHex(c: Rgb): Hex;
export function mix(a: Rgb, b: Rgb, shareOfB: number): Rgb; // per channel, sRGB
export function contrast(a: Rgb, b: Rgb): number;            // WCAG
export function readable(color: Hex, surfaces: Hex[], min?: number): Hex; // default 4.5; unchanged if it passes, else nearest 1% step toward black or white
export function textOn(fill: Hex, preferred: Hex): Hex;      // preferred if it reaches 4.5, else the better of #ffffff and #000000

// src/themes/types.ts
export type ThemeId = 'minimal' | 'aurora' | 'paper' | 'dunes';
export type SceneId = 'contour' | 'aurora' | 'paper' | 'dunes' | 'none';
export type Family = 'figtree' | 'hanken' | 'instrument' | 'literata' | 'newsreader' | 'plexSans' | 'plexMono';
export interface Theme {
  id: ThemeId; name: string; mode: 'dark' | 'light';
  layout: 'log' | 'bubbles' | 'cards' | 'headings';
  colors: { bg: Hex; text: Hex; muted: Hex; side: Hex; field: Hex; code: Hex; menu: Hex;
    sheet: Hex | null; user: Hex | null; onAccent: Hex;
    keyword: Hex; string: Hex; number: Hex; comment: Hex; line: string; hover: string };
  body: Family; display: Family; radius: number; radiusSmall: number; textSize: number; lineHeight: number;
  headingWeight: 500 | 600;
  defaults: { scene: SceneId; accents: [Hex, Hex, Hex, Hex]; width: number; dim: number; motion: number };
}
// src/themes/index.ts
export const themes: Partial<Record<ThemeId, Theme>>;   // complete, and no longer Partial, from Task 6
export function defaultLook(id: ThemeId): Look;

// src/settings.ts (type only for now; the rest is Task 3)
export interface Look { theme: Theme; scene: SceneId; accent: Hex; font: 'theme' | 'system' | 'figtree' | 'literata' | 'mono'; width: number; dim: number; motion: number }

// src/page/variables.ts
export interface Shades { muted: Hex; accentText: Hex; onAccent: Hex; surfaces: Hex[] }
export function shades(look: Look): Shades;
export function variables(look: Look): { root: Record<string, string>; frame: Record<string, string>; codePage: Record<string, string> };
export const LEFT_ALONE: RegExp[];
// src/page/styles.ts
export function styleSheet(look: Look): string;
// src/page/page.ts
export function createPage(guard: Guard): { show(look: Look | null): void; dispose(): void };
// src/page/mode.ts
export function createMode(guard: Guard): { set(mode: 'dark' | 'light' | null): void };
```

**Theme values:** copy them from the mockup: color blocks at lines 16 to 51, accents, width, dim and motion at lines 264 to 267. `user` is `#1c2747` in Aurora (line 117), `#ffffff` in Paper (line 141), null in Minimal and Dunes. `sheet` is null in Minimal.

**Hooks:** `hooks.ts` exports `hooks: Record<HookName, { selector: string; label: string; on: 'chat' | 'new' | 'any' }>` and `h: Record<HookName, string>` (selectors only). Selectors come from the design's hook table, except:

| Name | Selector |
|---|---|
| `sidebar` | `[data-testid=sidebar]`, or `[data-app-frame-sidebar]:not(:has([data-testid=sidebar]))` |
| `userText` | `[data-testid=user-message]`, or `[data-cds=UserMessage]:not(:has([data-testid=user-message]))` |
| `userMessage`, `userBubble` | `[data-cds=UserMessage]`, `.cds-message-bubble` |
| `replyText` | `[data-cds=Prose]`, or `.standard-markdown:not([data-cds=Prose] *)` |
| `composer`, `composerCard`, `composerHolder`, `composerChin` | `[data-cds=ChatComposer]`, `[data-cds-part=composer-card]`, `[data-chat-input-container]`, `[data-cds=ChatComposerChin]` |
| `wrappers` | `body`, `[data-app-frame]`, `[data-stage]`, `[data-column]`, `main[data-page]` |
| `frame`, `frameParts`, `codePage` | `.dframe-root`, `.dframe-sidebar, .dframe-card`, `.epitaxy-root` |

**Variable map.** `T`, `M`, `A`, `At` are text, adjusted muted, accent and accent text. `a(x, n)` is `color-mix(in srgb, x n%, transparent)`. Every variable is set with `!important` on `:root, .cds-root`.

| Variables (`--cds-` left out) | Value |
|---|---|
| `page-bg`, `surface-1` | bg |
| `surface-0` | code |
| `surface-2`, `surface-3`, `surface-panel` | sheet, or side in Minimal |
| `surface-popover`, `tooltip-bg` / `surface-sidebar` | menu / side |
| `text-primary`, `tooltip-fg`, `solid-primary`, `fill-primary` | T; `fill-primary-hover` is T with 12% bg; `fill-primary-layer` a(bg, 10); `on-primary` is bg |
| `text-secondary`, `text-muted`, `text-placeholder`, `solid-secondary`, `solid-muted`, `prose-struck-color` | M, or T under `[data-cds-contrast=more]` |
| `text-disabled`, `text-button-disabled`, `text-button-icon-disabled` | a(T, 40) |
| `text-accent`, `text-link-color`, `chat-composer-link`, `chat-composer-link-hover`, `prose-marker-color` | At |
| `text-danger`, `-success`, `-warning`, `-pro`, `-tint-*`, `-git-*`, `-diff-added` | the reference's value through `readable()` |
| `fill-accent`, `fill-brand`, `fill-brand-icon-only`, `fill-dot`, `clay` | A; `*-hover` and `clay-emphasized` are A with 12% T; `on-accent` and `on-brand` are `textOn(A)` |
| `bg-accent*`, `border-accent` | a(A, the reference's percentage) |
| `alpha-*`, `bg-neutral*`, `fill-card*`, `fill-control*`, `fill-field*`, `fill-ghost-*`, `fill-button-ghost-hover`, `fill-secondary*`, `fill-disabled`, `segmented-control-*` | a(T, the percentage the reference gives white) |
| `bg-user-message` | user, or `transparent` |
| `border`, `border-line`, `border-line-muted`, `composer-ring` | line; `border-strong` a(T, 20), `border-stronger` a(T, 40) |
| `focus-shadow*`, `focus-halo*` (not `-danger`) | `0 0 0 2px A` |
| `backdrop` | a(code, 60) in dark themes, a(T, 35) in Paper |
| `radius`, `radius-composer`, `message-bubble-radius` | radiusSmall, radius + 4, radius (px) |
| `font-size-prose`, `leading-prose`, `prose-code-color` | textSize, textSize × lineHeight, keyword |
| `gray-0` to `gray-900` | channel-wise interpolation between anchors. Dark: 0 T, 400 M, 750 menu, 810 the brighter of side and bg, 840 the darker, 900 code. Paper: 0 field, 30 sheet, 100 bg, 500 M, 900 T |
| `neutral-n` | dark: `gray-(900 - n)`; Paper: `gray-n` |

`--mix` variants carry the same color as `<color> <percent>`. `LEFT_ALONE` covers danger, success, warning and pro fills, borders and backgrounds, git fills and borders, `border-editor-*`, shadows, `oncolor-*`, `ground*`, `sticky-*`, `dialog-*`, incognito, `focus-*-danger`, `on-danger`, `-success`, `-warning` and `-pro`, the other `message-bubble-*`, `text-wrap-style`, and type sizes other than prose. Font variables are Task 5.

On `frame` and `frameParts`: `--df-bg-page-hsl` is bg as `H S% L%`, `--df-sidebar-bg`, `--df-web-sidebar-bg` and `--df-surface-primary` are side, `--df-web-sidebar-bg-image` is none, `--df-hover` is hover, `--df-selected` is a(T, 8), `--panel-hairline` is line. On `codePage`: `--z0` to `--z6` are code, bg, side, field, menu, then menu with 8% and 16% T; `--t0` to `--t9` are a(T, 0, 4, 8, 12, 16, 25, 48, 70, 80) and T; `--accent`, `--accent-brand` are A, `--surface-primary-elevated` menu, `--surface-prompt-blur` side, `--surface-prompt-focus-hover` field.

- [ ] **Step 1: Write the failing unit tests.**

```ts
const paperLook = defaultLook('paper');
expect(contrast(parseHex('#526a7c'), parseHex('#cfdce2'))).toBeCloseTo(4.04, 1);
expect(readable('#526a7c', ['#cfdce2'])).toBe('#4b6272');
expect(readable('#0f6283', ['#cfdce2'])).toBe('#0f6283');           // already passes
for (const accent of ['#000000', '#ffffff', '#ff0000', '#777777'] as const) {
  expect(contrast(parseHex(textOn(accent, '#ffffff')), parseHex(accent))).toBeGreaterThanOrEqual(4.5);
  const s = shades({ ...paperLook, accent });
  for (const surface of s.surfaces) expect(contrast(parseHex(s.accentText), parseHex(surface))).toBeGreaterThanOrEqual(4.5);
}
it('covers every --cds variable in docs/reference/claude-page.md', () => {
  const missing = referenceNames.filter(n => !(n in variables(paperLook).root) && !LEFT_ALONE.some(r => r.test(n)));
  expect(missing).toEqual([]); // font and weight variables join in Task 5; until then they are filtered out here
});
it('keeps the gray ramp in order', () => { /* luminance of gray-0..900 never increases */ });
```

- [ ] **Step 2: Write the failing browser tests.** Paper is hard-coded as the look until Task 3 replaces it. On a dark test page: `body` text computes to `rgb(29, 52, 72)`, the sidebar background to `rgb(243, 246, 246)`, a menu inside a nested `.cds-root[data-mode=dark]` uses the menu color, and `html[data-mode]` is `light` with `color-scheme: light`. Mode tests: when the page sets `data-mode="system"` while Paper is on, it returns to `light`, and the page's own choice is remembered (Task 3 tests that Off returns it). When the page re-sets `dark` on every change, the extension stops after 5 tries in 2 seconds and the colors stay Paper's.
- [ ] **Step 3: Run `npm test` and `npm run test:browser`.** Expected: the new tests fail.
- [ ] **Step 4: Implement.** `page.ts` keeps one `CSSStyleSheet` in `adoptedStyleSheets`, replaces its text only when it changed, and sets `data-ct` to the theme id. `mode.ts` remembers the page's own value and watches the attribute with a `MutationObserver`.
- [ ] **Step 5: Run `npm run check`.** Expected: all pass.
- [ ] **Step 6: Finish the task.**

---

### Task 3: Settings that last

**Files:** Modify `src/settings.ts`, the content script. Create `tests/unit/settings.test.ts`, `tests/browser/settings.spec.ts`.

**Interfaces — consumes:** `themes`, `defaultLook`, `createPage`. **Produces:**

```ts
export interface Tweaks { scene?: SceneId; accent?: Hex; font?: Look['font']; width?: number; dim?: number; motion?: number }
export interface Settings { on: boolean; theme: ThemeId; tweaks: Partial<Record<ThemeId, Tweaks>> }
export const FIRST_RUN: Settings; // { on: true, theme: 'minimal', tweaks: {} }
export const LIMITS: { width: [560, 1100]; dim: [0, 0.9]; motion: [0, 2] };
export function clean(raw: unknown): Settings;
export function resolve(settings: Settings, reducedMotion: boolean): Look | null; // null when off
export function createStore(guard: Guard): {
  readonly current: Settings;
  start(): Settings | null;            // synchronous, from the page's copy
  load(): Promise<void>;               // from chrome.storage.local, which wins
  update(change: (s: Settings) => Settings): void;
  subscribe(listener: (s: Settings) => void): void;
};
export type Store = ReturnType<typeof createStore>;
```

Storage key `settings` in `chrome.storage.local`; the page's copy is `localStorage['claude-themes']`.

- [ ] **Step 1: Write the failing unit tests** (use `WxtVitest` and `fakeBrowser`). `clean` of `undefined`, `'junk'`, `{ theme: 'neon' }` gives `FIRST_RUN`. Bad single values are dropped and good ones kept: `{ theme: 'aurora', tweaks: { aurora: { width: 9999, dim: 0.2, accent: 'red', font: 'comic' } } }` keeps only `dim`. `resolve` uses theme defaults, gives motion 0 under reduced motion unless the user set motion, and returns null when off. Aurora tweaks leave Paper's look unchanged. The first change is written at once, further ones are grouped to one write per 200 ms, and a waiting one is written on `pagehide`, so a quick refresh loses nothing. An incoming change is ignored while our own save is waiting.
- [ ] **Step 2: Write the failing browser tests.** With Paper saved, a reload shows Paper's background in the first painted frame (record `getComputedStyle(document.documentElement).backgroundColor` in the first `requestAnimationFrame`, from an init script). A corrupt copy in local storage falls back to the saved settings, and so does one that disagrees with them. A change saved in one tab shows in a second tab within a second. Off restores the page, also when the page changed `data-mode` to `system` while Paper was on: `data-mode`, `adoptedStyleSheets.length`, the computed `body` background and the children of `<html>` equal those on a page without the extension.
- [ ] **Step 3: Run `npm test` and `npm run test:browser`.** Expected: the new tests fail.
- [ ] **Step 4: Implement, and replace the hard-coded Paper look.** With no page copy yet, wait for `load()` before showing anything, so a saved Off is respected. Until Task 6 adds the other themes, `resolve` uses Paper for a theme missing from `themes`.
- [ ] **Step 5: Run `npm run check`.** Expected: all pass. Finish the task.

---

### Task 4: The background player and Paper's scene

**Files:** Create `src/scenes/{types,shared,loop,player,index,paper}.ts`, `tests/unit/loop.test.ts`, `tests/browser/scene.spec.ts`. Modify `src/page/{styles,page}.ts`.

**Interfaces — produces:**

```ts
// src/scenes/types.ts
export interface SceneColors { bg: Rgb; text: Rgb; accent: Rgb; light: boolean }
export interface Scene {
  id: Exclude<SceneId, 'none'>; fragment: string;
  bounds(c: SceneColors): Rgb[]; // colors whose luminance brackets everything the shader draws at dim 0; Task 6 has the values and uses them
}
export interface SceneView { scene: SceneId; colors: SceneColors; dim: number; motion: number }
// src/scenes/loop.ts
export function createLoop(o: {
  draw(time: number): void;
  visible(): boolean; // tab shown and canvas not empty: enough for a single draw
  focused(): boolean; // also needed to keep animating
  raf(cb: (now: number) => void): number; cancel(id: number): void;
  later(cb: () => void, ms: number): number; cancelLater(id: number): void;
}): { setMotion(motion: number): void; redraw(): void; stop(): void }; // redraw: draw once if visible, then animate if allowed
// src/scenes/player.ts
export function createPlayer(guard: Guard): { show(view: SceneView | null): void; dispose(): void };
export function drawStill(target: HTMLCanvasElement, view: SceneView): boolean; // used by the thumbnails; false without WebGL
```

Shaders move over unchanged from the mockup: the shared part from lines 302 to 313, Paper from lines 360 to 381. Uniform names stay `R T DIM LIGHT BG FG AC`. Time starts at 20.

- [ ] **Step 1: Write the failing loop tests** with a fake `raf`: at 60 and 144 frames a second, one second draws at most 30 times and at least 28. Motion 0 draws once and schedules nothing. Visible but unfocused, `redraw()` still draws exactly once (first frame, resize, changed theme), nothing animates, and focus is checked once a second. When focus returns without any event, animation resumes within a second with a time step of at most 100 ms. Not visible: nothing is drawn or scheduled. Motion 2 advances time twice as fast.
- [ ] **Step 2: Write the failing browser tests.** The canvas (`#ct-scene`) is visible on `chat` and `new` and hidden on `other`, also after `goTo`. The page wrappers are see-through on `chat` and `new` only. Two screenshots a second apart differ with motion 2 and match with motion 0. If the page removes the canvas from `<html>`, it comes back. After focus moves into an `<iframe>`, the scene still moves. Unfocused, it stands still, but a window resize redraws it (the canvas is not black or empty), and it moves again within two seconds of focus returning. After `loseContext()` the canvas hides, and after `restoreContext()` it draws again.
- [ ] **Step 3: Run `npm test` and `npm run test:browser`.** Expected: the new tests fail.
- [ ] **Step 4: Implement the player.** The canvas is a child of `<html>`, fixed, `z-index: -1`, `aria-hidden`, sized by a `ResizeObserver` at `min(devicePixelRatio, 1.5)`. `visible()` is `!document.hidden` and a non-empty canvas; `focused()` is `document.hasFocus()`, which stays true when a frame inside the page has focus. Call `redraw()` on `focus`, `visibilitychange`, canvas resize (resizing clears it), a changed view and a restored context. Returning straight into an artifact frame fires no event on the page, which is why the loop checks focus itself. Playwright always reports focus, so in test builds only (`import.meta.env.MODE === 'test'`) `focused()` is false while `<html>` has `data-ct-test-unfocused`. `drawStill` uses one shared offscreen WebGL canvas and copies the picture into the target's 2D context, because Chromium drops the scene's context when a page opens too many. Compile a shader the first time it is needed, use `KHR_parallel_shader_compile` when present so the page never waits, and show the flat background until then. Paper stands still by default, so the tests save a motion tweak with `claude.save`.
- [ ] **Step 5: Run `npm run check`.** Expected: all pass.
- [ ] **Step 6: Finish the task.**

---

### Task 5: Sheet, title bar, font and page report, then Antonio's first look

**Files:** Create `src/fonts.ts`, `src/page/{layouts,report}.ts`, `public/fonts/*`, `README.md`, `tests/browser/{sheet,fonts,report}.spec.ts`. Modify `src/page/{styles,variables,page}.ts`, the content script, `docs/reference/claude-page.md`, `tests/browser/claude.ts`.

**Interfaces — produces:**

```ts
// src/fonts.ts
export const fontStack: Record<Family, string>;           // e.g. figtree: '"CT Figtree", system-ui, sans-serif'
export function familiesFor(look: Look): Family[];          // body, display, plexMono
export function loadFonts(families: Family[]): Promise<void>; // each family once
// src/page/layouts.ts
export const SHEET_EXTRA = 112;                            // px added to the chat width
export function layout(look: Look): string;
// src/page/report.ts
export function pageReport(): string;
```

- [ ] **Step 1: Add the font files** from the `@fontsource-variable/*` 6.0 packages: `latin` and `latin-ext`, `wght-normal`, for Figtree, Hanken Grotesk, Instrument Sans, IBM Plex Sans, Literata and Newsreader (`opsz-normal` for Newsreader, so large headings get the display cut), `wght-italic` for all but Newsreader, and `@fontsource/ibm-plex-mono` 400 and 500. Copy each package's `LICENSE` next to them. Weight ranges and `unicodeRange` come from each package's CSS. The packages are not added as dependencies.
- [ ] **Step 2: Write the failing tests.**
  - Fonts: `č ć ž š đ` render in `CT Figtree` under the test page's security rules (the width differs from the fallback font), and no request leaves for another host. `--cds-font-axis-wght-body` computes to `"wght" 400,` with its comma.
  - Sheet at 1400px wide: its color `rgb(250, 251, 251)` covers 832px (720 + 112) centered in the scrolling area, sampled from a screenshot, with the scene on both sides. Scrolling to the bottom doesn't move it. In an 1800px window with a 400px side pane open, it is still 832px and centered in the narrower area.
  - At 900px it is 88% solid. The switch happens where less than 80px of scene is left on each side.
  - Title bar: solid sheet color across the whole main area, with a 1px line below.
  - The transcript and the message box are 720px wide and share the same left edge. Text scrolling under the message box doesn't show around it.
  - The activity panel, the side pane and a notice have opaque backgrounds on `chat` and `new`.
  - Report: contains every hook name with its match count, and none of the words in the test chat, its title or a made-up `data-title` attribute.
- [ ] **Step 3: Run `npm test` and `npm run test:browser`.** Expected: the new tests fail.
- [ ] **Step 4: Implement the layout.** The side pane, the activity panel and notices (`[data-shows=banners] > :not(.dframe-root)`) get a solid theme surface, since the wrappers behind them are now see-through. The sheet is the background image from "Checked before writing this plan". Paper's side shadows (mockup line 140) become horizontal gradients at the strip's edges, and Aurora's and Dunes' 1px edges become 1px gradients. The chat page is `container: ct-chat / inline-size`, and the narrow rule is `@container ct-chat (width < W + 112 + 160 px)`. Chat width goes on the transcript list and the message box holder.
- [ ] **Step 5: Implement fonts.** Fetch from `browser.runtime.getURL`, add as `FontFace` from the buffer, start before the first paint. Map: body stack to `--cds-font-sans`, `--font-sans`, `--font-sans-serif`, `--font-ui`, `--font-user-message`, `--font-claude-response`, `--font-serif`, `--font-ui-serif`; display stack to `--cds-font-sans-display`, `--cds-font-voice`, `--font-voice`; Plex Mono to `--cds-font-mono`, `--cds-font-mono-ui`, `--font-mono`. A chosen font (Figtree, Literata, Plex Mono or System) replaces both body and display. Weights: body and regular 400, control and medium and badge 500, bold and semibold 600, header and both `prose-*-heading-serif` variables `headingWeight`, in all three `weight`, `wght` and `axis-wght` forms.
- [ ] **Step 6: Implement the report.** Until the panel exists, the toolbar icon saves it as `claude-themes-report.txt` from a blob. For each hook: match count, then the first match and its ancestors up to `<html>` with tag, class names and the names of `data-*` attributes, and computed background, position, overflow, width, max-width, padding, margin, gap, z-index, isolation, contain and backdrop-filter. Attribute values are written only for `role`, `data-testid`, `data-cds`, `data-cds-part`, `data-form`, `data-mode`, `data-theme`, `data-perf-row`, `data-perf-region`, `data-control` and `data-cds-contrast`, since others could hold a chat title. Also list every element with an opaque background that covers over a quarter of the main area, because one of those would hide the scene. For the first code block: the distinct token class names and inline `color` values.
- [ ] **Step 7: Run `npm run check`.** Expected: all pass. Write the README: what it is, `npm ci`, `npm run build`, how to load it unpacked. Finish the task.
- [ ] **Step 8: CHECKPOINT with Antonio. Stop here until he answers.** Run `npm run build` in the main folder and ask him to load it, then to look at a chat and at New chat and:
  1. Say whether any menu, dialog or text is dark, missing or unreadable in Paper.
  2. Say whether the text is in the new font.
  3. Say whether the paper background shows on both sides of a centered chat, and behind New chat.
  4. Say whether scrolling, sending and copying feel normal.
  5. Click the toolbar icon on both pages, and once more in a chat after opening a sent message for editing (then cancel the edit). Send the three report files.
- [ ] **Step 9: Bring the findings home** in a second PR. The repo is public, so the report files themselves are not committed, and what goes in is checked for anything personal. Add a "Computed layout" and a "Code tokens" section to the reference, make the test page match the reports, add a failing test for each problem he saw, then fix it. If a mockup detail isn't possible, use the closest readable version and tell him what changed.

---

### Task 6: All four themes and scenes, readable in every mix

**Files:** Create `src/themes/{minimal,aurora,dunes}.ts`, `src/scenes/{contour,aurora,dunes,stars}.ts`, `tests/unit/contrast.test.ts`, `tests/browser/bounds.spec.ts`. Modify `src/color.ts`, `src/themes/index.ts`, `src/scenes/{index,player}.ts`, `src/page/{variables,layouts}.ts`.

**Interfaces — produces:**

```ts
// src/color.ts
export function solidity(texts: { color: Hex; min: number }[], surface: Hex, behind: Rgb[], floor: number): number; // smallest 0.01 step >= floor that passes over every color behind
// src/scenes/index.ts
export function behind(look: Look): Rgb[];   // the scene's bounds with dimming and stars applied; [bg] for 'none'
// src/page/variables.ts — added to Shades
narrowSheetSolid: number; // max(0.88, needed); the sheet is fully solid in wide windows
paneSolid: number;        // Minimal: max(0.55, needed)
greetingSolid: number;    // needed for 3:1, floor 0
```

Shaders come from mockup lines 315 to 359 and 382 to 407. Stars come from lines 446 to 450, on a second canvas clipped to `inset(0 0 26% 0)` with opacity `1 - dim × 0.7`, only for the Aurora scene in dark themes. `LIGHT` is 1 in Paper.

`bounds` returns colors whose luminance brackets everything the scene draws. Measured at dim 0 from the mockup, as starting points (`light` is Paper):

| Scene | Dark themes | Light |
|---|---|---|
| contour | bg × 0.86, and bg × 1.12 with 24% of (bg with 75% text) | bg × 1.12, and bg × 0.86 with 24% of (bg with 75% text) |
| aurora | `rgb(2 4 10)`, and the brightest curtain pixel; with stars, `behind` must give about `rgb(204 211 238)` | bg × 0.93, `rgb(186 255 255)` |
| paper | bg × 0.3, bg + 25 per channel | `rgb(70 98 111)`, `rgb(255 255 255)` |
| dunes | bg × 0.82, and the brighter of moon and line ink | the darker of moon and line ink, and the brighter of bg and bg with 17% accent |

Dunes' ink is accent with 25% text, its moon is ink with 35% text, and its lines are bg with 88% ink. Widen Dunes' two ends by 0.01 luminance for grain. `bounds` covers the shader only. `behind` first dims those colors toward bg, then lays the brightest star color over the dimmed sky at `1 - dim × 0.7`, since stars fade less than the sky.

- [ ] **Step 1: Write the failing contrast tests.** For every theme × scene × accent (its four picks, `#000000`, `#ffffff`, `#ff0000`) × dim (0, 0.5, 0.9): text 7:1, muted and accent text 4.5:1 on the narrow sheet or Minimal's pane composited over every color in `behind(look)`; the greeting 3:1 on its patch. Text, keyword, string, number and comment colors reach 4.5:1 on `code`. Also:

```ts
expect(shades(defaultLook('minimal')).paneSolid).toBe(0.55);       // as approved
expect(shades({ ...defaultLook('minimal'), scene: 'dunes', dim: 0 }).paneSolid).toBeGreaterThan(0.8);
expect(shades(defaultLook('minimal')).greetingSolid).toBe(0);
// stars fade less than the sky: at dim 0.9 the bare sky alone would allow 0.55
expect(shades({ ...defaultLook('minimal'), scene: 'aurora', dim: 0.9 }).paneSolid).toBeGreaterThan(0.6);
```

- [ ] **Step 2: Write the failing bounds test,** one test per scene with a 120 second limit. In Playwright, compile each fragment on a blank page at 640×360, for every theme's colors plus the three extra accents, at times 20, 140 and 900. Every pixel's luminance lies between the darkest and brightest `bounds` color, with a tolerance of 0.005.
- [ ] **Step 3: Run `npm test` and `npm run test:browser`.** Expected: the new tests fail.
- [ ] **Step 4: Implement.** If a measured pixel falls outside, widen that scene's bounds, not the tolerance.
- [ ] **Step 5: Run `npm run check`, then look at it.** Screenshot all four themes on the test page and compare them with the mockup side by side.
- [ ] **Step 6: Finish the task.**

---

### Task 7: Aurora, Paper and Dunes in chats, New chat and other pages

**Files:** Create `src/page/messages.ts`, `tests/browser/layouts.spec.ts`. Modify `src/page/layouts.ts`, the content script.

**Interfaces — produces:** `createMessages(guard: Guard): { watch(on: boolean): void }`, which marks long user messages with `data-ct-long` on `userText`.

Exact values: mockup lines 81 to 104 (messages, code, message box), 117 (Aurora), 139 to 144 (Paper), 147 to 153 (Dunes), 107 to 111 (greeting).

- [ ] **Step 1: Write the failing tests.**
  - Aurora: the user message is a `rgb(28, 39, 71)` bubble on the right, at most 82% wide, and replies have no background. Paper: a white card with the shadow from line 141.
  - Dunes: the user message has no bubble, is 1.62 times the text size in Newsreader and the accent text color. With 201 characters, or with two paragraphs, it is normal size. With exactly 200 characters it is large. The same holds for a message added later, for the first message after going from `new` to `chat` in the page, and when the text inside an existing message is replaced. One with only an attachment causes no error.
  - Editing: with a `<textarea>` in place of the message text, it uses the normal text size and full width in all three themes.
  - At chat width 560: a 20-column table, a 400-character code line and a 300-character link leave `main` without sideways scrolling, and nothing sticks out of the sheet.
  - New chat: no sheet, the greeting has a patch only where `greetingSolid > 0`, the message box with its lower row, the section below it, notices and the header's buttons are on solid surfaces.
  - Other pages: solid bg, no scene, and the block boxes inside `main` keep the left edge and width they have without the extension.
  - `data-cds-contrast="more"`: muted text computes to the main text color.
  - Row spacing: no margin on any `transcript-row` child.
  - Code: in all four themes, on a dark and a light page, every token in a code block reaches 4.5:1 on the code background, including one with the unlisted color `rgb(1, 132, 188)`.
- [ ] **Step 2: Run `npm test` and `npm run test:browser`.** Expected: the new tests fail.
- [ ] **Step 3: Implement.** Notices are `newChat [data-log=true] > :not(composerHolder)`, kept in `hooks.ts`. The greeting patch is its background plus a `box-shadow` of the same color, so the edge is soft without a blur filter. `messages.ts` runs only in Dunes, uses one `MutationObserver` on `<html>` (`childList`, `characterData`, `subtree`), so it never has to be attached again after navigation, looks only at the user message that contains or is contained in what changed, and reads `textContent.length` and the number of `p` elements.
- [ ] **Step 4: Color the code.** First set every token in a code block to the theme's text color with `!important`, because claude.ai's token colors drop to about 2:1 on Paper. Then use the "Code tokens" section from Task 5 to map claude.ai's token colors to `keyword`, `string`, `number` and `comment`. Expected are inline colors, where `rgb(198, 120, 221)` is a keyword, `rgb(152, 195, 121)` a string and `rgb(209, 154, 102)` a number. If tokens carry neither a stable class nor an inline color, code stays in the plain text color, and the PR says so.
- [ ] **Step 5: Run `npm run check`.** Expected: all pass. Finish the task.

---

### Task 8: Minimal's log and panes

**Files:** Modify `src/page/layouts.ts`, `src/page/hooks.ts`. Test `tests/browser/minimal.spec.ts`.

Exact values: mockup lines 118 to 136.

- [ ] **Step 1: Write the failing tests.**
  - `you` and `claude` sit in a 72px left gutter in Plex Mono, "you" in the accent text color. Both message texts start at the same left edge, and copying a message doesn't include its label.
  - Editing a message shows the normal editor at full width, next to the gutter.
  - The user message has no bubble. A message with only an attachment keeps its label.
  - The chat pane is bg at `paneSolid` with a 1px line, 5px from the title bar and the sidebar. The message box is square and spans the pane.
  - The 5px gaps around the sidebar are the same on `chat`, `new` and `other`, and the page itself never scrolls.
  - Below 560px of chat, the label moves above its message.
  - The current chat in the sidebar has a 2px accent line on its left.
- [ ] **Step 2: Run `npm test` and `npm run test:browser`.** Expected: the new tests fail.
- [ ] **Step 3: Implement.** Labels are `::before` with empty alternative text (`content: "you" / ""`), placed in left padding inside the message, so rows keep their position. The gaps use the app frame measured in Task 5's report.
- [ ] **Step 4: Run `npm run check`.** Expected: all pass. Finish the task.

---

### Task 9: The panel

**Files:** Create `src/panel/{panel,style,button}.ts`, `tests/browser/panel.spec.ts`. Modify the content script and the background script.

**Interfaces — consumes:** `createStore`, `resolve`, `LIMITS`, `themes`, `drawStill`, `shades`. **Produces:** `createPanel(guard: Guard, store: Store): { toggle(): void; setProblems(labels: string[]): void; dispose(): void }`.

Look and wording: mockup lines 155 to 173 and 243 to 258, moved to the bottom right. Rows in the design's order. Below the four thumbnails is one button, "Off". Picking a thumbnail always turns themes on. When off, the other rows hide and the panel reads: "Themes are off. Pick one to turn them back on. The Claude themes icon in Chrome's toolbar opens this panel."

- [ ] **Step 1: Write the failing tests.**
  - The Theme button and the toolbar icon each open and close the panel. Escape closes it from anywhere, focus returns to where it was, and the page doesn't receive that Escape.
  - Each control changes the page at once and survives a reload: theme, background, accent pick, custom color, font, width, dim, motion.
  - "Reset to theme" on Aurora leaves Paper's tweaks alone.
  - Typing, pasting and arrow keys in the panel reach no `keydown`, `keyup`, `keypress`, `beforeinput` or `paste` listener of the page, including capturing ones on `window`, and still work in the panel. Add those listeners through the test page's `script`; ones from Playwright's `addInitScript` run before the content script and would see the keys.
  - Custom accents `#000000` in Aurora and `#ffffff` in Paper: links stay at 4.5:1 and the send button's icon stays visible.
  - The Theme button hides when it would overlap the message box, or while a side pane is open, and the toolbar icon still works.
  - Page styles such as `button { display: none !important }` don't change the panel, and the panel adds nothing to the page's own styles.
  - Off, close, toolbar icon, pick Aurora: the page is themed again, with Aurora's earlier tweaks.
  - When themes are off and the panel is closed, nothing of ours is left in the page (Task 3's Off test still passes).
  - Every control has a label and works by keyboard, and the chosen theme has `aria-pressed="true"`.
- [ ] **Step 2: Run `npm test` and `npm run test:browser`.** Expected: the new tests fail.
- [ ] **Step 3: Implement.** An open shadow root on its own element under `<html>`. Key and paste events that start in the panel are stopped with `stopImmediatePropagation` in a capturing `window` listener added at `document_start`, before the page can add its own. Stopping them at the panel would be too late. The browser's own handling (typing, sliders, Enter on a button) still runs. Sliders and the color input use `input` events, applied at most once per frame. Thumbnails are small canvases drawn with `drawStill`, one per frame after the panel opens, with a plain color swatch when WebGL is missing. The button's place is checked by comparing its box with the message box on resize, page change and width change. The toolbar icon now opens the panel instead of saving the report.
- [ ] **Step 4: Run `npm run check`.** Expected: all pass. Finish the task.

---

### Task 10: When claude.ai changes or something fails

**Files:** Create `src/page/check.ts`, `tests/browser/fallback.spec.ts`. Modify `src/page/layouts.ts`, the content script, `src/panel/panel.ts`.

**Interfaces — produces:** `missingHooks(doc: ParentNode, path: string, width: number): HookName[]`.

A hook counts as missing only where it is expected:

| Hook | Expected when |
|---|---|
| sidebar | the app frame exists and the window is at least 1024px wide |
| chat page | the path starts with `/chat/` |
| scrolling area, title bar, composer parts | the chat page exists |
| message list | the chat page exists and has any `article` |
| your message, Claude's message | a row holds `article[data-perf-row=human]` or `[data-perf-row=assistant]` |
| new chat page | the path is `/new` |
| greeting, composer parts | the new chat page exists |
| reply text, code block, side panes, section below the box | never reported, since they are often absent for good reasons |

- [ ] **Step 1: Write the failing tests,** with a 10 second expect limit, since problems are reported after 4 seconds. A complete page reports nothing, also with an empty chat, a login page and an attachment-only message. For each expected hook removed with `without`: it is reported, the rest of the theme still applies, text stays at 4.5:1, and the panel shows one line, for example "Not themed on this page: chat width, message box." with a "Save page report" link that downloads the file. Without the scrolling area, the chat page is solid. Without the chat page hook, the page is solid with no scene. An error thrown inside a guarded callback leaves the page as Off does and logs one `console.error` that starts with "Claude themes".
- [ ] **Step 2: Run `npm test` and `npm run test:browser`.** Expected: the new tests fail.
- [ ] **Step 3: Implement.** Check 1.5 seconds after a load or `wxt:locationchange`, again at 4 seconds if something is missing, and when the panel opens. Report only after the second check. Each check also puts our stylesheet back if the page replaced `adoptedStyleSheets`, with a test for it. Results go in `data-ct-lost` on `<html>`, and `layouts.ts` wraps message rules in `html:not([data-ct-lost~=…])`. The guard's `onError` disposes page, player, panel, observers and mode.
- [ ] **Step 4: Run `npm run check`.** Expected: all pass. Finish the task.

---

### Task 11: Speed, icon and the final look with Antonio

**Files:** Create `scripts/speed.ts`, `public/icon/{16,32,48,128}.png`. Modify `README.md`, `package.json`.

- [ ] **Step 1: Measure speed.** `npm run speed` (`node --experimental-strip-types scripts/speed.ts`) opens a visible Chromium window at 1904×985, draws each scene 120 times and prints the median time per frame, once with `--force_low_power_gpu` and once with `--force_high_performance_gpu`, along with the graphics chip's name. Limits on the AMD chip (mockup plus 10%): Aurora 5.4 ms, Dunes 2.5, Paper 7.5, Contours 1.9. Put the numbers in the PR.
- [ ] **Step 2: Check it idles.** With Minimal and Paper at defaults, and with every theme while `data-ct-test-unfocused` is set, screenshots 5 seconds apart are identical.
- [ ] **Step 3: Draw the icon:** Minimal's contour lines in `#e0b04a` on `#1a2021`, readable at 16px.
- [ ] **Step 4: Finish the task,** then run `npm run build` in the main folder.
- [ ] **Step 5: CHECKPOINT with Antonio.** In each theme, in his Chrome: new chat, a long chat with code, tables and lists, a reply while it streams, attachments, the artifact pane, menus and dialogs, settings, claude.ai/code, editing a sent message, a half-width window, a hard refresh, and switching to another window and back, also after clicking inside an artifact. Each problem gets its own branch, a failing test first where the test page can show it, and a PR.
- [ ] **Step 6: Final review** of everything since this plan was merged, following superpowers:requesting-code-review, then fix what it finds.
