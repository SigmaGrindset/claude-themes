# Claude themes: design

A Chrome extension that gives claude.ai four complete looks, switchable live from a small panel on the page.

Approved by Antonio on 2026-12-29, and changed on 2026-12-31 after trying it out: the background now also shows behind the text of a chat. Items marked **(my call)** were proposed by Claude and approved as part of the whole; they are open to change.

## Why

The default claude.ai looks too basic: black text on a plain page. Antonio wants the background to lead, with the whole look and feel changing along with it, plus some custom options. The defaults have to be good enough that nobody needs to touch the options.

An earlier mockup round was rejected as "low quality". Those versions had blurry, reduced-resolution backgrounds and text on see-through surfaces. Minimal, which is crisp and restrained, was liked right away. That is the quality bar for everything here.

## Goals

- Four finished themes: Minimal, Aurora, Paper, Dunes.
- Switching is live, with no page reload.
- Theme and tweaks survive a refresh, with no flash of the default look on load.
- Chat text always sits on a surface or a shade that keeps it readable. How much of the background the shade lets through is up to the user.
- Backgrounds don't noticeably load the laptop, including on its integrated AMD graphics.
- When claude.ai changes its page, the extension loses detail but stays readable and usable.

## Not in this version

- Keyboard shortcuts, a jump list of messages, saved prompts. These are the next version of this extension.
- A matching theme for the desktop app's Code tab. This is a separate piece, after the extension.
- Theming the regular chat in the desktop app. No official way was found.
- A full theme editor, custom images, sharing or exporting themes.
- Firefox, and publishing to the Chrome Web Store. It is loaded unpacked in Chrome.

## What would make it a failure

- It looks cheap: blurry scenes, banding, glassy panels over busy backgrounds.
- Text is hard to read in any theme, page or control combination.
- It breaks sending, scrolling, copying, or any other normal use of claude.ai.
- It reads, stores or sends conversation content. It must not.

## Approaches considered

1. **Plain extension, no build step.** Quickest start, but four themes, four shaders and a panel get messy, and later features make it worse.
2. **TypeScript with WXT (picked).** One typed file per theme, reload while working. The cost is a build step. Recommended by Claude; Antonio answered that he mostly uses Chrome, which was taken as a yes, Chrome only.
3. **Userscript in Tampermonkey.** Easy to share, but needs Tampermonkey, and bundled fonts and animated backgrounds are shakier under claude.ai's security rules.

## Visual reference

`docs/mockups/four-themes.html` is the approved look. Open it in a browser; it is interactive. It holds the exact colors, fonts, sizes, spacing, shaders and default control values, and those carry over. It is a reference, not a base: its fake chat markup and script structure are throwaway.

| Theme | Mode | Background | Fonts | Messages |
|---|---|---|---|---|
| Minimal | dark | Contour lines, still | IBM Plex Sans, Plex Mono labels | A log: "you" and "claude" labels in a left gutter, no bubbles, square tiled panes with 5px gaps |
| Aurora | dark | Northern lights, stars, mountains, pines | Hanken Grotesk | Your messages in solid navy bubbles on the right, replies plain on the shade |
| Paper | light | Layers of cut paper, still | Figtree | Your messages on lifted white cards, replies plain on the shade |
| Dunes | dark | Engraved dunes under a moon, slow drift | Instrument Sans, Newsreader for display | Your message is a large heading above each reply, no bubble |

All four use IBM Plex Mono for code.

In Aurora, Paper and Dunes, the scene is behind the whole chat, with a soft shade behind the text. The mockup still has a solid sheet there, which Antonio found hid too much of the background. On the new chat page the shade is gone and the scene fills everything behind the greeting and the message box. In Minimal, the scene shows faintly through the chat pane.

In Dunes, a message over 200 characters or with more than one paragraph uses normal text size in the accent color, so a pasted log doesn't become a page-high heading. **(my call)**

## The panel

A small "Theme" button sits on the page at the bottom right. The mockup's top right spot is taken on the real page by Share, Activity and the side panel button. Where it can't sit beside the message box and the cards below it, it goes right above the box, and where it would cover messages there, it is hidden and the toolbar icon is the way in. It is also hidden while a side pane is open. **(my call)** The button and the extension's toolbar icon both open and close the panel. Escape closes it.

| Control | Behavior |
|---|---|
| Theme | Four thumbnails, rendered from the real scenes |
| Off | Turns everything off and gives back normal claude.ai **(my call)** |
| Background | Contours, Aurora, Cut paper, Dunes, None. Any background works with any theme |
| Accent | Four picks per theme, plus a custom color |
| Font | Theme default, System, Figtree, Literata, Plex Mono |
| Chat width | 560 to 1100px |
| Dim scene | 0 to 90%, fades the scene toward the theme's background color |
| Behind text | 0 to 100%, how much of the background shows behind the text of a chat. Not in Minimal. It starts at 42% in Aurora, 38% in Paper and 34% in Dunes, which Antonio chose |
| Motion | 0 to 2x. 0 is a still image |
| Reset to theme | Clears this theme's tweaks only |

Changes apply immediately. Tweaks are saved per theme, so changing Aurora never affects Paper. On first install the theme is Minimal, the one Antonio liked first. **(my call)**

Dark scenes behind Paper, and Paper's scene behind dark themes, use a matching light or dark version of the scene, as in the mockup.

A custom accent can be any color. The text on accent-filled buttons switches between dark and light by contrast. Where the accent colors text, it is lightened or darkened until it reaches 4.5:1. **(my call)**

## How it is put together

Each part can be understood and changed alone.

- **Themes** (`themes/*.ts`): plain data. Colors by role, fonts, corner radii, default control values, and which message layout to use. No code. Kept this way so the Code tab theme and a possible editor can reuse it.
- **Variable map**: turns a theme's color roles into claude.ai's own `--cds-*` variables: surfaces, text, borders, fills, the gray and neutral ramps, the user message color, the message box ring, and fonts. The app no longer defines the older `--bg-000` and `--text-000` style variables that the Catppuccin userstyle also covers, so those are left out. The sidebar and Code page sets (`--df-*`, `--z0` to `--z6`, `--t0` to `--t9`) are set where they are declared, not on the root; the reference file says what is known about where. Color ramps for charts, tags and git states are left alone.
- **Page hooks**: the only file that contains claude.ai selectors, listed under "What the real page looks like". Each hook has a name, the selectors to try, and what is lost if none match. Theme CSS refers to hooks by name and the build fills in the selectors. No per-message work happens in script, and new and streaming messages are styled the moment they appear.
- **Scenes** (`scenes/*.ts`): four shaders with one shared set of inputs (size, time, dim, light or dark, background, text and accent colors) and one player that owns the canvas and the frame loop.
- **Panel**: the button and settings, in a shadow root so claude.ai's styles and ours can't affect each other. Built with plain TypeScript, no UI framework. **(my call)**
- **Settings**: loads, validates and saves the choice in `chrome.storage.local`. Unknown or broken values fall back to theme defaults. A small copy in the page's local storage is read synchronously at the start of page load, which is what prevents the flash. Other open claude.ai tabs update when it changes.

### Behavior that needs care

- **Light and dark:** claude.ai keeps its mode in `data-mode` (`light`, `dark` or `system`), on the root element and again on several nested `.cds-root` elements. Antonio's account is on dark, so Paper has to work on a dark page. Our variables are therefore set on every `.cds-root` in every mode, and never depend on the site's mode being right. The root's mode is also switched to match the theme, for the few parts that check it directly, and put back when themes are turned off. The account's setting is never changed.
- **Navigation:** claude.ai changes pages without reloading. Page type comes from the page itself (`data-holds-transcript` on `main` for a chat, `data-new-page-scroll-column` for new chat), so CSS handles the change with no script. A check that all hooks still match runs shortly after each page load or page change, and when the panel opens. It decides the fallbacks in the hook table. Beyond that, script watches only for new messages from the user, for the Dunes length rule.
- **Page types:** the scene shows on chat and new chat. Every other page (chat list, projects, artifacts, settings, claude.ai/code) gets the theme's colors and fonts on a solid page in the theme's background color, with no scene and no layout changes, and the scene stops drawing there. Antonio chose this over showing the scene on every page. Minimal's gaps around the sidebar stay on every page, so the sidebar doesn't jump. Artifact contents are never touched.
- **The shade:** in Aurora, Paper and Dunes the theme's sheet color is painted behind the scrolling area, as see-through as the Behind text control says, and it doesn't scroll with the messages. It is equally strong behind the whole chat width and 10px more on each side, and then fades out over 260px, so it has no edge. Chat width moves it along. In a wide window the moon of Dunes stands further right than in the mockup, clear of the text.
- **The message box:** it is one solid box, with the row below the card inside it, as on new chat. It floats 12px above the end of the chat, and messages scroll behind it and end there. If the box isn't found, the messages fade into a solid strip around it instead.
- **The title bar:** on the real page it runs across the whole main area and also holds Share, Activity and the side panel button. It becomes a slim solid bar in the sheet's color with a thin line under it, and the shade and scene start below it. This differs from the mockup, where the title sat inside the sheet. **(my call)**
- **Contrast:** the contrast minimums apply everywhere, for every theme with every background at zero dimming, except to text right on the shade, where the user decides. As the themes come, with any of their own accents, normal text there keeps at least 4:1 over the brightest or darkest spot any background can have. Muted text and inline code there come closer to the normal text color as more of the background shows, up to 75% of the way. Notices at the message box are solid. On new chat, notices and the section below the message box get the theme's solid surface. The greeting is large text, so it needs 3:1, and gets a soft shadow in the background color around its letters where a scene is too close in brightness. Minimal's chat pane is 55% solid over its own contours, as approved, and more solid over a brighter background, as much as the minimums need.
- **Side panes open:** the artifact and activity panes narrow the chat page. The shade is centered in the scrolling area, so it follows.
- **Narrow windows:** Antonio tiles his windows. In a half-width window the shade covers the whole chat at full strength, and the scene shows through it like in a wide one.
- **Higher contrast:** when claude.ai's own higher-contrast setting is on (`data-cds-contrast="more"`), muted text uses the theme's main text color. **(my call)**
- **Long chats:** claude.ai only keeps nearby messages on the page and measures their height. Message spacing uses padding inside a row, never margins or anything that shifts rows, or scrolling will jump.
- **Fonts:** bundled as files with Latin and Latin Extended characters, so č, ć, ž, š and đ work. claude.ai's security rules only allow fonts from its own servers, so ours are read from the extension and added from script as data. The site also sets very light variable font weights (360 for body text), so each theme sets those weight variables too. Nothing is loaded from the network. All chosen fonts have open licenses, and the license files are included.
- **Code colors:** highlighted code takes the theme's keyword, string, number and comment colors where the page allows it. Otherwise it keeps claude.ai's colors, on our code background.

### Performance rules

- Scenes draw at screen resolution, with the pixel ratio capped at 1.5, at no more than 30 frames per second.
- Drawing stops when the tab is hidden, the window loses focus **(my call: with tiled windows, an unfocused Chrome window stays visible, and the scene freezes in place until you return)**, motion is 0, or the background is None.
- If the system asks for reduced motion, motion defaults to 0.
- The low-power graphics chip is requested.
- No blur effects over the moving canvas.
- Measured in the mockup at 1904×985, per frame: Aurora 4.9 ms on the AMD chip and 1.7 ms on the RTX 3060, Dunes 2.3 and 0.8 ms. Paper (6.8 and 2.2 ms) and Minimal (1.7 and 0.9 ms) draw once and stop at default settings. The finished version should not be slower.

### When something goes wrong

- **A hook stops matching:** only that part falls back, as listed in the hook table, still in the theme's colors. The panel shows one line naming what isn't working on this page.
- **No WebGL, or the graphics context is lost:** a flat background in the theme's color. Drawing resumes if the context comes back.
- **Any error in the extension:** it is caught, themes turn off for that page, and claude.ai keeps working.

### Permissions and privacy

Access to `https://claude.ai/*` and storage only. No network requests, no analytics. Message elements are read only for their length and paragraph count, for the Dunes rule above, and nothing about them is stored.

## Checking that it works

- **Automatic:** every theme's text, muted text and code comments reach 4.5:1 on their surfaces, and main text reaches 7:1. See-through surfaces are checked against the brightest and darkest parts of every background, not just the theme's own, and the shade as the themes come with it at 4:1. Every theme defines every role. Settings survive a save and load, and broken settings fall back.
- **Test page:** a made-up page built from the attributes in the hook table below, with invented chat text. Browser tests check that hooks match, each theme applies, switching leaves nothing behind, Off restores the page, and missing hooks fall back.
- **By eye, on the real site, in every theme:** new chat, a long chat with code, tables and lists, a reply while it streams, attachments, the artifact pane, menus and dialogs, settings, a narrow window, and a hard refresh.

## What the real page looks like

Read on 2026-12-29 from two structure files Antonio saved from his own Chrome, one on a chat and one on new chat. They hold tag names, attributes and variables, no conversation text. The parts that matter, with the page nesting and the full variable list, are in `docs/reference/claude-page.md`.

The page has steady, named attributes on nearly everything the themes need. Class names like `_lvj0g` are generated and will change, so they are never used.

| Hook | Selector | If it stops matching |
|---|---|---|
| Sidebar | `[data-testid=sidebar]`, `[data-app-frame-sidebar]` | Sidebar keeps its layout, theme colors only |
| Chat page (the whole main area, title bar included) | `[data-testid=chat-column]`, `main[data-holds-transcript]` | Treated as an other page: solid, no scene |
| Scrolling area (messages and message box) | `[data-claude-chat-column]`, `[data-autoscroll-container]` | The chat page itself turns solid |
| Message list, row | `[data-testid=transcript-list]`, `[data-testid=transcript-row]` | Default chat width |
| Your message | `[data-cds=UserMessage]`, `[data-testid=user-message]`, bubble `.cds-message-bubble` | Default bubble in theme colors |
| Claude's message | `[data-testid=assistant-message]`, `[data-cds=AssistantMessage]` | Default layout |
| Reply text | `[data-cds=Prose]`, `.standard-markdown` | Theme colors only |
| Code block | `pre.code-block__code` | Default code block |
| Message box | `[data-cds=ChatComposer]`, card `[data-cds-part=composer-card]`, holder `[data-chat-input-container]` | Default box in theme colors |
| Title bar | `[data-testid=chat-header]` | Default title bar |
| New chat page, greeting, section below the box | `[data-new-page-scroll-column]`, `[data-testid=greeting]`, `[data-below-box]` | Treated as an other page: solid, no scene |
| Side panes | `[data-testid=chat-side-pane]`, `[data-testid=activity-panel]` | Theme colors only |

Where a cell lists several selectors for one thing, any of them counts as a match.

## First build step: prove the risky parts

Before any theme is built, a bare extension with only Paper's colors, scene and sheet and one font, loaded in Antonio's Chrome, settles four things:

1. Paper is readable and complete while the account is on dark, including menus and dialogs.
2. A bundled font shows up on the real site.
3. The background can sit behind the page, which means claude.ai's own page surfaces can be made see-through without breaking anything.

4. The sheet: a centered strip behind the messages, the scene visible on both sides, the solid title bar, and scrolling that still feels normal. (The shade has replaced it since.)

These need a signed-in page, so Antonio loads the extension and sends screenshots or says what he sees. If a mockup detail turns out not to be possible, the closest readable version is used and Antonio is told what changed.

## Themes added later

- **Clouds, Mountains, Planet:** Antonio asked for clouds in pink and for the look of pixel art. Mountains and Planet are drawn with large pixels in a few colors. The planet's clouds come from an image made for this scene.
- **Thirteen pictures:** Antonio sent wallpapers and asked for a theme from each, as close as possible. Each scene is the picture itself, and a shader moves it: waves come closer, the storm turns, gas stirs. The pictures belong to other people. They were first kept out of the public repository, until Antonio decided to add them, so that every build has all the themes. A build leaves out a theme whose picture is missing.
- **Contrast in these:** how much of a picture shows behind the text was set by measuring the picture, so normal text has about 4:1 or more everywhere but on tiny bright spots. Under another background it can drop to 2.8:1 at the brightest spot, and to less over a picture with pure white. The slider "Behind text" helps there.
- **The panel:** themes are in three columns and scroll on their own.

## Left to the builder

The extension's icon, file names beyond those above, the exact shape of the theme data, how the CSS is split, test tools, and the order of the work after the first step.
