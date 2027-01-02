# See-through panels implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The background can show through the sidebar, the title bar, your messages and the message box in five looks and two shapes, chosen in a panel with two tabs, and nothing shows between the sidebar and the title anymore.

**Architecture:** Two settings for all themes (`material`, `floating`) and one per theme (`behind`) go through `resolve` into the `Look`. `src/page/material.ts` turns them into CSS that `layouts.ts` and `styles.ts` use. One layer under the sidebar and the title bar carries both of their surfaces. A scroll-driven mask ends the messages where they would show under a see-through part, and a small script only tells it how high that area is.

**Tech stack:** TypeScript 6.0, WXT 0.21, plain DOM and CSS, Vitest 5, Playwright 1.66 with its bundled Chromium. No new packages.

**Spec:** `docs/superpowers/specs/2026-12-29-claude-themes-design.md`, sections "Panels" and "The panel". Page structure: `docs/reference/claude-page.md`. The approved mock with every value: `.output/see-through/src/looks.ts` and `panel.ts`, on this computer only and not in git. Where this plan names no value, the mock has it.

## Global constraints

- Everything under "Global constraints" in `docs/superpowers/plans/2026-12-29-claude-themes.md` still holds, except that blur over the canvas is allowed in Frosted and Glass.
- claude.ai selectors only in `src/page/hooks.ts`. No generated class names.
- Conversation text is never read, stored or sent.
- Words in the panel: Themes, Adjust, On, Off, Panels, "same in all themes", Solid, Tint, Frosted, Glass, Bare, Edge to edge, Floating, "only this theme", Background, Motion, Dim, Behind text, Behind panels, Text and color, Accent, Font, Chat width, "Reset <theme name>". The note while off: "Themes are off, so claude.ai looks as usual. Pick a theme to turn them back on."
- Tests on this computer: `npm run lint`, `npm run types`, `npm test`, and only the browser files named in the task. Never `npm run check` or all browser tests. GitHub runs all of them on the PR.
- Each task is its own branch and PR, reviewed by a fresh agent and merged with green checks before the next one starts. Commit messages are one line, without a credit line.
- Builds for Antonio come from `D:\Antonio\claude-themes\.output\chrome-mv3`.

## Decisions this plan adds to the design

- **The name in code is `material`**, because "surface" and "panel" already mean other things there.
- **The saved background is dropped** in real builds. Test builds still accept `scene`, because about 50 tests need a plain or a known one.
- **Tests start in Solid.** `claude.save` adds `material: 'solid'` to settings that don't name one, so the tests from before keep checking what they check. The tests that save nothing run in Tint on purpose, as a first visit does.
- **A see-through part never carries the blur itself where claude.ai could have something fixed inside it.** The sidebar's surface is `aside::before`, the title bar's is its own `::before`. The message box can, because its form has `contain: layout` already.
- **Every see-through surface is a variable with a solid fallback** (`--ct-side`, `--ct-box`, `--ct-blur`). They are set only on pages with the scene, and not while the message list or the holder of the message box is lost, because then messages can't end early.
- **Solid keeps its messages under the title bar and the box**, with no mask, as it is today.
- **How the title bar is built inside is unknown.** In the floating shape its first part with content becomes one pill at the left, all others one joined pill at the right. With a single part, the whole bar is one card. The page report gets the children of the title bar and the sidebar, so a wrong guess can be fixed from Antonio's page.

## Review Focus

1. **A notice above the page** moves the title bar down. Its surface has to come along, and no bar may stay where it was. (Task 1)
2. **A sidebar over the page**: closed with the pointer at the edge, or in a phone-sized window. It stays solid, or chat text shows through it. (Tasks 1 and 2)
3. **A message box that grows, arrives after the messages or is replaced, and another chat.** Messages end above the box within one frame, and never under it. (Task 2)
4. **Settings saved by the version before**, with a background of another theme. The theme gets its own background, the other changes stay, and the look is Tint. (Task 2)
5. **Someone whose system asks for less motion sets Motion to 1.** That is the theme's own value, but not theirs, so it has to be saved. (Task 4)

---

### Task 1: One surface for the sidebar and the title, and a softer greeting

**Files:**
- Modify: `src/page/hooks.ts`, `src/page/layouts.ts`, `src/page/styles.ts`
- Test: `tests/unit/layouts.test.ts`, `tests/browser/sheet.spec.ts`, `tests/browser/layouts.spec.ts`

**Interfaces:**
- Produces in `hooks.ts`:
  - `SIDEBAR_BESIDE = '[data-app-frame]:not([data-shut], [data-phone-sheet]) > aside'`, what holds the sidebar while it has room of its own, `SIDEBAR_SURFACE`, its `::before`, and `FRAME_WITH_SIDEBAR`, the frame around it. A private chat matches none of them.
  - `FRAME_WITH_NOTICE`, the app frame with a notice above the page, written with child combinators only, so it stays cheap while a reply streams.
  - `ROOT_WITH_TITLE`, the chat part of `ROOT_WITH_SCENE` while the title bar isn't lost. `ROOT_WITH_SCENE` itself stays one selector with the chat first. The review measured that a rule for New chat alone makes each streamed part of a reply 40% slower, because Chrome looks for it in the whole chat.
- Produces: the CSS variable `--ct-title`, `45px` where the title bar lies next to the top of the sidebar, else unset or `0px`. `TITLE_HEIGHT = 45` in `layouts.ts`.

- [ ] **Step 1: Write the failing tests.**
  - Unit, "gives every theme a title bar in the color of its sidebar": for every theme in `THEME_IDS` the title bar's rule has `background-color: <colors.side>`.
  - Browser (`sheet.spec.ts`), for paper with `scene: 'none'`:
    - "nothing shows between the sidebar and the title, even where the page leaves room": with `[data-column]{margin-left:3px}` added to the page, rows 2 and 41 from x = 0 to 1400 have only `rgb(243, 246, 246)`.
    - "a notice above the page moves the surface down with the title": with `notice: true`, the row above the title bar has the notice's color over its whole width, and below the title bar's lower edge nothing has the sidebar's color right of x = 300.
    - "with the sidebar closed, or without one, the title bar is solid by itself": `closed: true`, and at 680px.
    - "New chat has no bar at the top": the pixel at (700, 2) has the page color.
    - "the window never scrolls sideways": `scrollWidth` is `clientWidth` for `html`, `body` and the frame, and `scrollIntoView({ inline: 'center' })` on Share moves nothing.
  - Change the title bar test there from the sheet's color to the sidebar's, with its line worked out over that, and `--cds-surface-1` in the title bar likewise, and the number of shadow layers of the greeting in `layouts.spec.ts` from 6 to 5.
- [ ] **Step 2: Run them, and see them fail.** `npm test -- layouts` and `npm run test:browser -- sheet layouts -g "title|greeting|notice|New chat has"`.
- [ ] **Step 3: Implement.**
  - In themes with a sheet: `SIDEBAR_SURFACE` is absolute, `inset: 0 -100vw 0 0`, without pointer events, in `colors.side`, with `clip-path: polygon(0 0, 100% 0, 100% T, calc(100% - 100vw) T, calc(100% - 100vw) 100%, 0 100%)` where `T` is `var(--ct-title, 0px)`. It needs no width of the sidebar, and where there is no title it is a plain rectangle under the sidebar.
  - `FRAME_WITH_SIDEBAR` gets `overflow: clip`, because a clip path doesn't keep the layer from making the page wider. `SIDEBAR_BESIDE` gets `z-index: auto`, which claude.ai has there now. With a number the layer would cover the title.
  - `FRAME_WITH_NOTICE` sets `--ct-title: 0px`.
  - The title bar takes `colors.side` in every theme, and stays solid itself, because messages pass under it.
  - `GREETING_SHADOW = [[3, 0.85], [6, 0.7], [12, 0.65], [20, 0.55], [28, 0.45]]`, at full strength from a `greetingSolid` of 0.35. The mock's was a bit weaker, and left the greeting of Planet under 3:1.
- [ ] **Step 4: Run lint, types, `npm test` and `npm run test:browser -- sheet layouts minimal fallback colors`.** All pass. The test that puts the worst color of a scene behind all of the greeting asks for the old, strong shadow. It makes way for one that measures the greeting over the real scene in windows of four shapes.
- [ ] **Step 5: Commit** "Join the sidebar and the title bar, and soften the greeting's shadow". The design and this plan go in the same PR.

### Task 2: The five looks on the page

**Files:**
- Create: `src/material.ts`, `src/page/material.ts`, `src/page/ends.ts`
- Modify: `src/settings.ts`, `src/panel/controls.ts` (only so its sliders leave `behind` out until Task 4), `src/themes/types.ts`, `src/themes/index.ts`, every file in `src/themes/` with `defaults`, `src/page/layouts.ts`, `styles.ts`, `variables.ts`, `page.ts`, `hooks.ts`, `tests/browser/claude.ts`, `CLAUDE.md` (test table)
- Test: create `tests/unit/material.test.ts` and `tests/browser/material.spec.ts`; extend `tests/unit/settings.test.ts`, `page.test.ts`; correct `tests/unit/layouts.test.ts` (starts in Tint now) and the saved objects in `tests/browser/panel.spec.ts`

**Interfaces:**
- `src/material.ts`:
  - `MATERIALS = ['solid', 'tint', 'frost', 'glass', 'bare'] as const`, `type Material`.
  - `shownBehind(look: Look): number`: how much of the scene shows through the panels, 0 to 1. Solid 0, Bare `1 - theme.defaults.calm`, else `clamp((theme.defaults.through || 0.42) + { tint: 0.04, frost: 0.05, glass: 0.22 }[material] + look.behind, 0, 1)`.
  - `calmed(look: Look): Look`: what is drawn. In Bare, with `left = 1 - theme.defaults.calm`: `dim = 1 - (1 - dim) * left` and `through = min(1, through / left)`, so a chat reads as before. Otherwise the look itself. Only `page.show` calls it, once, for the stylesheet and the player. `shownBehind` doesn't depend on `dim` and `through`, so it is the same before and after.
- `src/settings.ts`: `Settings` is `{ on, theme, material, floating, tweaks }` in this order, `FIRST_RUN` has `material: 'tint', floating: false`, `Tweaks` and `Look` get `behind?: number` and `behind: number` with `LIMITS.behind = [-1, 1]`, and `Look` gets `material` and `floating`. `defaultLook` has `material: 'tint', floating: false, behind: 0`.
- `Theme['defaults']` gets `calm: number`: aurora 0.1, paper 0.25, dunes 0.15, clouds 0.34, peaks 0.52, nebula 0.24, sea 0.48, earth 0.24, storm 0.5, orbit 0.52, folds 0.4, waves 0.5, sand 0.54, all others 0.
- `src/page/material.ts`: `surface(look: Look, color: Hex, options?: { line?: boolean; raised?: boolean; blur?: boolean }): Record<string, string>`, the `background`, `backdrop-filter` and `box-shadow` of a panel in that color, for the page and for the Theme button later. `line` and `raised` are off and `blur` is on if left out. Values as `panel()` in the mock.
- `src/page/ends.ts`: `createEnds(guard: Guard, apply: (height: number) => void)` with `watch(on: boolean)` and `dispose()`. It calls `apply` with the height between the title bar and the message box whenever that changes.
- `Shades` gets `panelMuted: Hex` and the variable `PANEL_MUTED = '--ct-panel-muted'`, next to `chatMuted` and `CHAT_MUTED`.

- [ ] **Step 1: Write the failing unit tests.**
  - `shownBehind`: ember in tint 0.38, frost 0.39, glass 0.56, solid 0, bare 1; sea in bare 0.52; minimal in tint 0.46; `behind: 0.9` gives 1 and `behind: -0.9` gives 0.
  - `calmed`: sea in bare has `dim` 0.48 and `through` 0.38 / 0.52; with the user's `dim: 0.5`, 0.74. In tint it returns the same look.
  - `clean`: `{}` gives material tint and floating false; an unknown material falls back to tint, `floating: 'yes'` to false; `behind: 2` is dropped, `behind: -0.3` stays. With `vi.stubEnv('MODE', 'production')`, `{ tweaks: { aurora: { scene: 'dunes', dim: 0.2 } } }` keeps only `dim`, and without it both.
  - `panelMuted`: equal to `muted` in Solid, and closer to the text the more shows, by `min(0.8, 1.15 * shown)`.
  - Page: in bare the player gets the calmed `dim`.
- [ ] **Step 2: Write the failing browser tests** in `material.spec.ts`. Each with `scene: 'none'` unless it says otherwise, and with colors worked out from `shownBehind`.
  - In tint, for aurora, paper, dunes and minimal: the sidebar, the title bar, the message box and the section below it on New chat have their color mixed with the page color. The bubble has too where there is one.
  - "the sidebar and the title are one color with no edge between them": one row across both, in tint and glass, steps at most 1 per channel.
  - "messages never show through": a red message 3000px high, scrolled to the middle. No red in the title bar, in the message box and below it, in all four looks that are see-through, and in minimal.
  - "nothing is faded at the start and the end of a chat": the first and the last row of that red message are full red.
  - "the messages still end above the box when it grows, in the same frame, and in the next chat": `<p>` lines typed into the box; then `goTo('chat', '/chat/2')`; then the holder of the box taken out, and put back 10 frames later.
  - "a short chat has no mask".
  - "a sidebar over the page is solid": `closed` with `data-hovering`, and with `data-phone-sheet`, its background is `colors.side` with no scene in it.
  - "pages without a scene have solid panels": `other`, in tint and glass.
  - "the title bar has its own surface with the sidebar closed, in a private chat and below a notice", in tint.
  - "bare has no panels, and a calmer background": every panel's background is see-through with no blur, the letters have a shadow, and the shade is gone before the sidebar's edge.
  - "Frosted and Glass blur, the others don't": the computed `backdrop-filter` of the sidebar's surface, the title's and the box's, and none on or around the bubble.
  - "code blocks, side panes and notices stay solid in every look".
  - "higher contrast turns muted text in the panels into normal text".
  - "without the message list or the holder of the box, the panels are solid": `RENAMED.messageList` and `RENAMED.composerHolder`, once the check has run.
  - "the window never scrolls sideways", as in Task 1, in tint for all four layouts.
  - "Off leaves nothing": no mask, no variable and no listener effect after `on: false`.
- [ ] **Step 3: Run both, and see them fail.**
- [ ] **Step 4: Implement the settings, the theme data and `src/material.ts`.** `cleanTweaks` takes `scene` only if `import.meta.env.MODE === 'test'`. `claude.save` adds `material: 'solid'` to an object that has none.
- [ ] **Step 5: Implement the surfaces.**
  - `--ct-side`, `--ct-box` and `--ct-blur` are set under `ROOT_WITH_SCENE`, with `none` for the first two in Bare. Elsewhere they are unset and the rules fall back to solid `colors.side`, solid `colors.field` and no blur. A lost `messageList` or `composerHolder` sets them to `initial`, which does the same.
  - See-through: the sidebar box is see-through in `SIDEBAR_BESIDE`, and its surface is on `SIDEBAR_SURFACE`, in minimal too. The title bar has none of its own. Its `::before` has one, but for the case where it lies on the joined surface.
  - The message box, the section below it, the private note and the buttons of New chat's bar take `surface(look, colors.field, { line: true, raised: true })`, and the line of the focused message box stays the accent. Cards in the section get 6% of the text color. The bubble takes `surface(look, colors.user, { line: true, blur: false })`.
  - The shade starts below the title bar, so the bar doesn't get both. In minimal the strip below the message box goes.
  - Bare as in the mock: no surfaces, glow on letters and icons, weight 500 in the sidebar and the title, outlines around the bubble and the boxes, 13% of the text color on the current row, and a shade that has ended before the sidebar.
- [ ] **Step 6: Implement where messages end.**
  - On the message list, while the look is see-through, as `@keyframes ct-ends` with `animation-timeline: scroll(nearest block)`, `linear`, `both`, and a duration of `auto`, all `!important`. The keyframes hold the mask itself, so a chat too short to scroll has none.
  - `@property --ct-ends{syntax:"<length>";inherits:false;initial-value:99999px}` in the same stylesheet. Without it the mask never appears, because its animation starts before the height is known, and each new height would cost about 130ms on a long chat, because every message inherits it.
  - With `W = var(--ct-ends)`, fades of 16px at the top (0 in minimal) and 22px at the bottom: from position `0` and height `W`, to position `100% + 22px` and height `W + 22px`. An offset at the start would let text into the title bar during the first half of a chat, and isn't needed: the first 16px of the list are empty. 100px wider than the list on both sides, `no-repeat`, `no-clip`.
  - `createEnds` learns that a list has come from its own `animationstart` event, which it stops at the window, so the page hears nothing. Then a `ResizeObserver` on the scrolling area and the holder of the message box. `W` is the scrolling area's `clientHeight` less its padding on top and the holder's height. A `MutationObserver` on the scrolling area, for its direct children only, finds a holder that comes later or is replaced. Without a holder its height counts as 0.
  - `page.ts` keeps the last `W` and writes it as the last rule of its own stylesheet, on the message list, so Off removes it.
- [ ] **Step 7: Run lint, types, `npm test` and `npm run test:browser -- material sheet layouts minimal colors code settings start old-tab fallback panel`.** All pass.
- [ ] **Step 8: Look at it.** Screenshots of a chat and New chat in all five looks in paper, minimal, ember and sea, next to the mock. They match.
- [ ] **Step 9: Commit** "Let the background show through the panels".

### Task 3: The floating shape

**Files:**
- Modify: `src/page/material.ts`, `src/page/layouts.ts`, `src/page/hooks.ts`, `src/page/report.ts`
- Test: create `tests/browser/floating.spec.ts`; extend `tests/browser/report.spec.ts`

**Interfaces:**
- Consumes: `surface`, `SIDEBAR_SURFACE`, `SIDEBAR_BESIDE`, the mask from Task 2.
- Produces in `hooks.ts`: `TITLE_PARTS = { all, title, rest, alone, boxless, buttons }`, selectors for what is in the title bar. Each part is a card of its own, so nothing depends on what is next to it. Empty parts don't count.

- [ ] **Step 1: Write the failing tests** in `floating.spec.ts`, with `floating: true`:
  - The sidebar's surface is at 10px from the left, the top and the bottom and ends at the aside's right edge, with a radius of `clamp(radius + 4, 8, 18)`, or 0 in a theme with none. In minimal it is 5px inside the tile's place on all sides. The sidebar itself has the same place, so nothing in it sticks out of the card.
  - The title and the button are 32px high, in the color of the sidebar, 12px from the top, the first at the left and the second at the right, with the background between them. With a third part, each is a card, 6px apart. With one part, the bar is a single card.
  - "no strip at the top": with `scene: 'none'`, in the column of the messages, row 0 has the same color as row 50, in tint, frost, glass and solid.
  - Messages end below the title and above the box in solid too, with the red message from Task 2.
  - Sidebar over the page, private chat and other pages: the shape of the sidebar is the same on `other`; the closed one is as in the other shape.
  - In bare, `floating` changes nothing: the stylesheet is the same.
  - The report lists the children of the title bar and of the sidebar with their tags, attributes and styles, and none of their text.
- [ ] **Step 2: Run them, and see them fail.**
- [ ] **Step 3: Implement** with the mock's values: title row 52px high with 12px on top, 10px at the left and 12px at the right, pills with 8px beside the text and a radius of `clamp(radius, 6, 14)` or 0. The scrolling area reaches 52px up instead of 45px, which is what keeps the strip away. No joined surface, no line below the title.
- [ ] **Step 4: Run lint, types, `npm test` and `npm run test:browser -- floating material sheet minimal report`.** All pass.
- [ ] **Step 5: Look at it** in paper, minimal, ember and mono, next to the mock.
- [ ] **Step 6: Commit** "Add the floating shape".

### Task 4: The panel with two tabs, and the icon

**Files:**
- Create: `src/panel/dom.ts` (`el`, `button`), `src/panel/themes.ts` (the Themes tab), `src/panel/adjust.ts` (the Adjust tab)
- Modify: `src/panel/controls.ts` (the frame around both, the lines at the bottom), `style.ts`, `button.ts`, `thumbnails.ts`, `panel.ts`
- Test: `tests/browser/panel.spec.ts`

**Interfaces:**
- Consumes: `MATERIALS`, `shownBehind`, `surface`, the settings of Task 2.
- Produces: `createControls` keeps its returned members (`element`, `show`, `setProblems`, `announceProblem`, `focus`, `dispose`), so `panel.ts` changes little. `focus` moves the focus to the chosen theme on the Themes tab, and to the tab itself on Adjust. `keepingFocus` looks for `[hidden], [inert]`.

- [ ] **Step 1: Change the tests to the new panel**, and see them fail. What stays true is only reached another way (Off is the switch, Close is the "Close" button at the top, tweaks are on the Adjust tab, Reset is named after the theme). New ones:
  - The button shows the palette icon, is 36px in size, and its name is "Theme".
  - Tabs: the first is open at the start; arrow keys change them; a click on a theme stays on Themes; closing and opening keeps the tab; a reload goes back to Themes. Both tabs have the same height.
  - A look and a shape change the page at once, stay after a reload and with another theme. In bare the shape is greyed out and does nothing.
  - The previews show the chosen theme.
  - Each row: its value is next to it; the button that puts it back is only there after a change, restores the theme's own value and keeps the other changes, and the focus goes to the row's control. A value moved back to the theme's own leaves nothing in the saved settings.
  - Motion set to 1 with `reducedMotion: 'reduce'` is saved and survives a reload.
  - Behind panels is hidden in solid and bare and shows `shownBehind` otherwise. Set in tint and then seen in glass, it keeps its difference.
  - "Reset Aurora" leaves Paper, the look and the shape alone.
  - While off: the switch says Off, Adjust can't be opened, looks and shape are greyed out, and the note is there. Turning them off on the Adjust tab goes to Themes.
  - There is no control for the background.
  - A panel that opens on Adjust has the focus in it, and the page hears no key.
  - The chosen theme is in view when the panel opens.
- [ ] **Step 2: Implement** after `.output/see-through/src/panel.ts`, which has the markup, the styles and the texts. Width 352px, height `min(640px, 100% - 32px)`. The line about problems and the report link stay, below both tabs.
- [ ] **Step 3: Run lint, types, `npm test` and `npm run test:browser -- panel`.** All pass.
- [ ] **Step 4: Look at it** in paper, minimal and ember, both tabs, on and off, and in a window 600px high.
- [ ] **Step 5: Commit** "Sort the panel into two tabs, and use an icon for its button".

### Task 5: Check the finished version, and hand it over

- [ ] **Step 1:** Measure with the real build: a chat of 900 messages, scrolling and a streamed reply, Solid against Tint, Frosted and floating. No look adds more than 3 ms to a frame where the mock added 2. Measure the AMD chip's load against the table in the design, and correct the design if it differs.
- [ ] **Step 2:** Measure the contrast of the text on the panels in every theme and look on the real build as in the mock. Nothing under about 4:1.
- [ ] **Step 3:** A reviewer agent checks everything since `e3ecad5` against the design. Fix what it finds.
- [ ] **Step 4:** `npm run build` on `main`, and ask Antonio to reload the extension and look at: the line between sidebar and title, the floating title bar, a private chat, a narrow window. If the title looks off, they save a page report.
