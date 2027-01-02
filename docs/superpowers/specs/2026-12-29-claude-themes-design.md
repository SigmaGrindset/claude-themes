# Claude themes: design

A Chrome extension that gives claude.ai four complete looks, switchable live from a small panel on the page.

Approved by Antonio on 2026-12-29, and changed twice after trying it out. Since 2026-12-31 the background also shows behind the text of a chat. Since 2027-01-02 it can also show through the sidebar, the title bar, your messages and the message box, and the panel has two tabs. Items marked **(my call)** were proposed by Claude and approved as part of the whole; they are open to change.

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

- It looks cheap: blurry scenes, banding, see-through parts that are hard to read or have a different tint from the background around them.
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

The sidebar, the title bar, your messages and the message box are solid in the mockup. What they look like now is under "Panels".

In Aurora, Paper and Dunes, the scene is behind the whole chat, with a soft shade behind the text. The mockup still has a solid sheet there, which Antonio found hid too much of the background. On the new chat page the shade is gone and the scene fills everything behind the greeting and the message box. In Minimal, the scene shows faintly through the chat pane.

In Dunes, a message over 200 characters or with more than one paragraph uses normal text size in the accent color, so a pasted log doesn't become a page-high heading. **(my call)**

## Panels

"Panels" is the user's word for the sidebar, the title bar, your messages and the message box, with the section below it on new chat. The user picks one of five looks for them and one of two shapes. Both are the same in all themes. Antonio tried them in a mock and approved them on 2027-01-02.

| Look | What it does |
|---|---|
| Solid | Nothing shows through |
| Tint (the start look) | The background shows through, sharp |
| Frosted | The background shows through, blurred by 22px. No extra color: with more, the title bar on Red clouds looked orange next to the chat |
| Glass | The clearest: 8px of blur, a bright line at the edges and a light sheen |
| Bare | No panels at all. The letters get a soft edge in the page color, and the background gets as much calmer as each theme needs (`calm`, 0 to 54%). On a new chat, the message box and the section below it lie on the middle of the picture, so they get as much of the page color behind them as their text needs over a white spot in it (0 to about half, and nothing in Red liquid, which is dark all over) |

- **How much shows through** starts from what Behind text has in that theme, or 42% in Minimal: 4% more in Tint, 5% more in Frosted, 22% more in Glass. The slider "Behind panels" changes it, and is saved as the difference, so it makes sense in another look too. In Black hole, 16% less shows through the boxes of a new chat, because they lie right on the bright ring.
- **Code blocks, menus, panes and notices stay solid.** So does a sidebar that lies over the page, and everything on pages without a scene.
- **Your messages** are never blurred, only tinted. They lie on the shade already, and the browser can't blur the scene from in there.
- **The sidebar and the title bar are one surface** in the color of the sidebar, in Solid too, so nothing shows between them. In Minimal they stay separate tiles.
- **Messages end** below the title bar and above the message box where these can be seen through, with a short fade. At the start and the end of a chat nothing is faded. On a screen with a scale of 150% and more, or on a Mac, Chrome would scroll ahead of that, and messages would show behind both for a moment. So the chat scrolls in step with the page there, as it does on other screens anyway.
- **Muted text** on a see-through panel comes closer to normal text as more of the background shows, up to 80% of the way.
- **Shape:** edge to edge, or floating: 10px around the sidebar, round corners as far as the theme has any, a soft shadow, and the title and the buttons of the title bar as separate pills. Bare has no shape, and neither does the Code page, whose sidebar is built differently.

Fade, a sixth look without edges, was dropped.

## The panel

A small button with a palette icon, called "Theme" for screen readers, sits on the page at the bottom right. The mockup's top right spot is taken on the real page by Share, Activity and the side panel button. Where it can't sit beside the message box and the cards below it, it goes right above the box, and where it would cover messages there, it is hidden and the toolbar icon is the way in. It is also hidden while a side pane is open. **(my call)** The button and the extension's toolbar icon both open and close the panel. Escape closes it.

The top row has the two tabs, a switch that turns everything off and gives back normal claude.ai, and a close button.

| Tab | Control | Behavior |
|---|---|---|
| Themes | Theme | A picture of each, rendered from the real scene. Picking one also turns themes on |
| | Panels, "same in all themes" | The five looks as small previews on the chosen theme |
| | Shape | Edge to edge or Floating. Greyed out in Bare |
| Adjust, "only this theme" | Motion | 0 to 2x. 0 is a still image |
| | Dim | 0 to 90%, fades the scene toward the theme's background color |
| | Behind text | 0 to 100%, how much of the background shows behind the text of a chat. In Bare it ends where nothing but the calmer background is left. Not in Minimal. It starts at 42% in Aurora, 38% in Paper and 34% in Dunes, which Antonio chose |
| | Behind panels | 0 to 100%. Not in Solid and Bare |
| | Accent | Four picks per theme, plus a custom color |
| | Font | Theme default, System, Figtree, Literata, Plex Mono |
| | Chat width | 560 to 1100px |
| | Reset | "Reset Paper": clears this theme's changes only |

Each row in Adjust shows its value, and once it is changed, a button that puts that one back. While themes are off, Adjust can't be opened.

There is no choice of background: each theme has its own. There was one until 2027-01-02, and Antonio saw no point in it. A background that was saved back then is ignored.

**What is saved:** changes apply and are saved at once, and other open tabs follow. On or off, the theme, the look and the shape are saved once for all themes. Everything in Adjust is saved per theme, and only what differs from the theme, so changing Aurora never affects Paper. Whether the panel is open and on which tab is not saved. On first install the theme is Minimal, the one Antonio liked first. **(my call)**

A custom accent can be any color. The text on accent-filled buttons switches between dark and light by contrast. Where the accent colors text, it is lightened or darkened until it reaches 4.5:1. **(my call)**

## How it is put together

Each part can be understood and changed alone.

- **Themes** (`themes/*.ts`): plain data. Colors by role, fonts, corner radii, default control values, how much calmer the background gets in Bare, and which message layout to use. No code. Kept this way so the Code tab theme and a possible editor can reuse it.
- **Variable map**: turns a theme's color roles into claude.ai's own `--cds-*` variables: surfaces, text, borders, fills, the gray and neutral ramps, the user message color, the message box ring, and fonts. The app no longer defines the older `--bg-000` and `--text-000` style variables that the Catppuccin userstyle also covers, so those are left out. The sidebar and Code page sets (`--df-*`, `--z0` to `--z6`, `--t0` to `--t9`) are set where they are declared, not on the root; the reference file says what is known about where. Color ramps for charts, tags and git states are left alone.
- **Page hooks**: the only file that contains claude.ai selectors, listed under "What the real page looks like". Each hook has a name, the selectors to try, and what is lost if none match. Theme CSS refers to hooks by name and the build fills in the selectors. No per-message work happens in script, and new and streaming messages are styled the moment they appear.
- **Scenes** (`scenes/*.ts`): four shaders with one shared set of inputs (size, time, dim, light or dark, background, text and accent colors) and one player that owns the canvas and the frame loop.
- **Panel**: the button and settings, in a shadow root so claude.ai's styles and ours can't affect each other. Built with plain TypeScript, no UI framework. **(my call)**
- **Settings**: loads, validates and saves the choice in `chrome.storage.local`. Unknown or broken values fall back to theme defaults. A small copy in the page's local storage is read synchronously at the start of page load, which is what prevents the flash. Other open claude.ai tabs update when it changes.

### Behavior that needs care

- **Light and dark:** claude.ai keeps its mode in `data-mode` (`light`, `dark` or `system`), on the root element and again on several nested `.cds-root` elements. Antonio's account is on dark, so Paper has to work on a dark page. Our variables are therefore set on every `.cds-root` in every mode, and never depend on the site's mode being right. The root's mode is also switched to match the theme, for the few parts that check it directly, and put back when themes are turned off. The account's setting is never changed.
- **Navigation:** claude.ai changes pages without reloading. Page type comes from the page itself (`data-holds-transcript` on `main` for a chat, `data-new-page-scroll-column` for new chat), so CSS handles the change with no script. A check that all hooks still match runs shortly after each page load or page change, and when the panel opens. It decides the fallbacks in the hook table. Beyond that, script watches only for new messages from the user, for the Dunes length rule, and for the height between the title bar and the message box, where messages end.
- **Page types:** the scene shows on chat and new chat. Every other page (chat list, projects, artifacts, settings, claude.ai/code) gets the theme's colors and fonts on a solid page in the theme's background color, with no scene and no layout changes, and the scene stops drawing there. Antonio chose this over showing the scene on every page. Minimal's gaps around the sidebar stay on every page, so the sidebar doesn't jump. Artifact contents are never touched.
- **The shade:** in Aurora, Paper and Dunes the theme's sheet color is painted behind the scrolling area, as see-through as the Behind text control says, and it doesn't scroll with the messages. It is equally strong behind the whole chat width and 10px more on each side, and then fades out over 260px, so it has no edge. Chat width moves it along. In a wide window the moon of Dunes stands further right than in the mockup, clear of the text.
- **The message box:** it is one box, with the row below the card inside it, as on new chat. It floats 12px above the end of the chat. In Solid, messages scroll behind it and end there. In the other looks they end above it. If the box isn't found, the messages fade into a solid strip around it instead.
- **The title bar:** on the real page it runs across the whole main area and also holds Share, Activity and the side panel button. It becomes a slim bar in the sidebar's color with a thin line under it, and the shade starts below it. This differs from the mockup, where the title sat inside the sheet. **(my call)**
- **Contrast:** the contrast minimums apply everywhere, for every theme at zero dimming, except to text right on the shade or on a see-through panel, where the user decides. As the themes come, with any of their own accents, normal text there keeps at least 4:1 over the brightest or darkest spot of their background. Muted text and inline code there come closer to the normal text color as more of the background shows, up to 75% of the way. On the panels, as the themes come, text in Tint, Frosted and Glass has about 4:1 or more right next to its letters, even on the brightest line of each panel, measured with the real pictures at 1428×800. The exceptions are a few small bright spots: 3:1 in the sidebar of Black waves, and 3.7:1 in Black hole and High clouds in Glass. Bare has about 3.5:1 or more. Muted text has about three quarters of that. Notices at the message box are solid. On new chat, notices get the theme's solid surface. The greeting is large text, so it needs 3:1, and gets a soft shadow in the background color around its letters where a scene is too close in brightness. Over the whitest pictures, Black hole and Hurricane, that gives 2.7:1, because Antonio wanted the shadow softer. Minimal's chat pane is 55% solid over its own contours, as approved, and more solid over a brighter background, as much as the minimums need.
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
- Blur over the moving canvas only in Frosted and Glass, and only on the panels. On the AMD chip, Tint costs about as much as Solid (19% and 18% of the chip), Frosted 27% and Glass 29%.
- Measured in the mockup at 1904×985, per frame: Aurora 4.9 ms on the AMD chip and 1.7 ms on the RTX 3060, Dunes 2.3 and 0.8 ms. Paper (6.8 and 2.2 ms) and Minimal (1.7 and 0.9 ms) draw once and stop at default settings. The finished version should not be slower.

### When something goes wrong

- **A hook stops matching:** only that part falls back, as listed in the hook table, still in the theme's colors. The panel shows one line naming what isn't working on this page.
- **No WebGL, or the graphics context is lost:** a flat background in the theme's color. Drawing resumes if the context comes back.
- **Any error in the extension:** it is caught, themes turn off for that page, and claude.ai keeps working.

### Permissions and privacy

Access to `https://claude.ai/*` and storage only. No network requests, no analytics. Message elements are read only for their length and paragraph count, for the Dunes rule above, and nothing about them is stored.

## Checking that it works

- **Automatic:** every theme's text, muted text and code comments reach 4.5:1 on their surfaces, and main text reaches 7:1. Minimal's chat pane is checked against the brightest and darkest parts of every background, and the shade as the themes come with it at 4:1. Text on see-through panels is measured by hand in screenshots of every theme, because the worst spot of a background is rarely under it. Every theme defines every role. Settings survive a save and load, and broken settings fall back.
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
| Message list, row | `[data-testid=transcript-list]`, `[data-testid=transcript-row]` | Default chat width. Without the list, messages can't end early, so the panels turn solid |
| Your message | `[data-cds=UserMessage]`, `[data-testid=user-message]`, bubble `.cds-message-bubble` | Default bubble in theme colors |
| Claude's message | `[data-testid=assistant-message]`, `[data-cds=AssistantMessage]` | Default layout |
| Reply text | `[data-cds=Prose]`, `.standard-markdown` | Theme colors only |
| Code block | `pre.code-block__code` | Default code block |
| Message box | `[data-cds=ChatComposer]`, card `[data-cds-part=composer-card]`, holder `[data-chat-input-container]` | Default box in theme colors. Without the holder, the panels turn solid too |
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
- **Contrast in these:** how much of a picture shows behind the text was set by measuring the picture, so normal text has about 4:1 or more everywhere but on tiny bright spots.
- **The panel:** themes are in three columns and scroll on their own.

## Left to the builder

The extension's icon, file names beyond those above, the exact shape of the theme data, how the CSS is split, test tools, and the order of the work after the first step.
