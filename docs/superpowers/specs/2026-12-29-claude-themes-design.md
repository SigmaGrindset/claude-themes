# Claude themes: design

A Chrome extension that gives claude.ai four complete looks, switchable live from a small panel on the page.

Items marked **(my call)** were decided by Claude, not by Antonio, and are open to change.

## Why

The default claude.ai looks too basic: black text on a plain page. Antonio wants the background to lead, with the whole look and feel changing along with it, plus some custom options. The defaults have to be good enough that nobody needs to touch the options.

An earlier mockup round was rejected as "low quality". Those versions had blurry, reduced-resolution backgrounds and text on see-through surfaces. Minimal, which is crisp and restrained, was liked right away. That is the quality bar for everything here.

## Goals

- Four finished themes: Minimal, Aurora, Paper, Dunes.
- Switching is live, with no page reload.
- Theme and tweaks survive a refresh, with no flash of the default look on load.
- Chat text always sits on a solid or nearly solid surface.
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
| Aurora | dark | Northern lights, stars, mountains, pines | Hanken Grotesk | Your messages in solid navy bubbles on the right, replies plain on the sheet |
| Paper | light | Layers of cut paper, still | Figtree | Your messages on lifted white cards, the chat is the top sheet |
| Dunes | dark | Engraved dunes under a moon, slow drift | Instrument Sans, Newsreader for display | Your message is a large heading above each reply, no bubble |

All four use IBM Plex Mono for code.

In Aurora, Paper and Dunes, the chat column is a solid sheet with the scene visible on both sides. On the new chat page the sheet is gone and the scene fills everything behind the greeting and the message box. In Minimal, the scene shows faintly through the chat pane.

In Dunes, a message over 200 characters or with more than one paragraph uses normal text size in the accent color, so a pasted log doesn't become a page-high heading. **(my call)**

## The panel

A small "Theme" button sits on the page at the bottom right **(my call: the mockup's top right spot is where claude.ai puts its own buttons)**. The button and the extension's toolbar icon both open and close the panel. Escape closes it.

| Control | Behavior |
|---|---|
| Theme | Four thumbnails, rendered from the real scenes |
| Off | Turns everything off and gives back normal claude.ai **(my call)** |
| Background | Contours, Aurora, Cut paper, Dunes, None. Any background works with any theme |
| Accent | Four picks per theme, plus a custom color |
| Font | Theme default, System, Figtree, Literata, Plex Mono |
| Chat width | 560 to 1100px |
| Dim scene | 0 to 90%, fades the scene toward the theme's background color |
| Motion | 0 to 2x. 0 is a still image |
| Reset to theme | Clears this theme's tweaks only |

Changes apply immediately. Tweaks are saved per theme, so changing Aurora never affects Paper. On first install the theme is Minimal, the one Antonio liked first. **(my call)**

Dark scenes behind Paper, and Paper's scene behind dark themes, use a matching light or dark version of the scene, as in the mockup.

A custom accent can be any color. The text on accent-filled buttons switches between dark and light by contrast. Where the accent colors text, it is lightened or darkened until it reaches 4.5:1. **(my call)**

## How it is put together

Each part can be understood and changed alone.

- **Themes** (`themes/*.ts`): plain data. Colors by role, fonts, corner radii, default control values, and which message layout to use. No code. Kept this way so the Code tab theme and a possible editor can reuse it.
- **Variable map**: turns a theme's color roles into claude.ai's own CSS variables: `--bg-*`, `--text-*`, `--accent-*`, `--border-*`, `--cds-*`, and the sidebar and Code page sets (`--df-*`, `--z0` to `--z6`, `--t0` to `--t9`). The Catppuccin userstyle (MIT) is the reference for which exist. Older variables take bare `H S% L%` values and `--cds-*` take full colors, so the map handles both.
- **Page hooks**: the only file that contains claude.ai selectors. Each hook has a name (sidebar, chat scroll area, message column, your message, Claude's message, code block, message box, title bar, greeting), an ordered list of selectors to try, and what is lost if none match. It prefers `data-*` attributes and roles over class names. At runtime it marks matched elements with our own attributes, and all theme CSS targets only those.
- **Scenes** (`scenes/*.ts`): four shaders with one shared set of inputs (size, time, dim, light or dark, background, text and accent colors) and one player that owns the canvas and the frame loop.
- **Panel**: the button and settings, in a shadow root so claude.ai's styles and ours can't affect each other. Built with plain TypeScript, no UI framework. **(my call)**
- **Settings**: loads, validates and saves the choice in `chrome.storage.local`. Unknown or broken values fall back to theme defaults. A small copy in the page's local storage is read synchronously at the start of page load, which is what prevents the flash. Other open claude.ai tabs update when it changes.

### Behavior that needs care

- **Light and dark:** claude.ai keeps its mode in `data-mode` on the root element, with three values: `light`, `dark` and `system`. A theme sets the mode it needs there and puts it back if the site changes it. Turning themes off restores the mode the site had. It does not change the account's setting.
- **Navigation:** claude.ai changes pages without reloading. The extension re-checks hooks when the page content or address changes, batched to at most once per frame, and does no work per streamed token beyond marking new messages.
- **Page types:** chat and new chat get the full treatment. Every other page (lists, projects, settings, claude.ai/code) gets colors, fonts and the background behind solid surfaces, with no layout changes. **(my call)** Artifact contents are never touched.
- **Artifact pane open:** the sheet follows the real chat column, not a computed width, so it narrows with it.
- **Fonts:** bundled as files with Latin and Latin Extended characters, so č, ć, ž, š and đ work. Nothing is loaded from the network. All chosen fonts have open licenses, and the license files are included.
- **Code colors:** highlighted code takes the theme's keyword, string, number and comment colors where the page allows it. Otherwise it keeps claude.ai's colors, on our code background.

### Performance rules

- Scenes draw at screen resolution, with the pixel ratio capped at 1.5, at no more than 30 frames per second.
- Drawing stops when the tab is hidden, the window loses focus **(my call: with tiled windows, an unfocused Chrome window stays visible, and the scene freezes in place until you return)**, motion is 0, or the background is None.
- If the system asks for reduced motion, motion defaults to 0.
- The low-power graphics chip is requested.
- No blur effects over the moving canvas.
- Measured in the mockup at 1904×985, per frame: Aurora 4.9 ms on the AMD chip and 1.7 ms on the RTX 3060, Dunes 2.3 and 0.8 ms. Paper (6.8 and 2.2 ms) and Minimal (1.7 and 0.9 ms) draw once and stop at default settings. The finished version should not be slower.

### When something goes wrong

- **A hook stops matching:** only that part falls back to claude.ai's own layout, in the theme's colors. The panel shows one line naming what isn't working on this page. Turning a sheet off because its hook is missing must also turn the scene down to a level where text is readable.
- **No WebGL, or the graphics context is lost:** a flat background in the theme's color. Drawing resumes if the context comes back.
- **Any error in the extension:** it is caught, themes turn off for that page, and claude.ai keeps working.

### Permissions and privacy

Access to `https://claude.ai/*` and storage only. No network requests, no analytics. Message elements are read only for their length and paragraph count, for the Dunes rule above, and nothing about them is stored.

## Checking that it works

- **Automatic:** every theme's text, muted text and code comments reach 4.5:1 on their surfaces, and main text reaches 7:1. Every theme defines every role. Settings survive a save and load, and broken settings fall back.
- **Test page:** a saved, cleaned copy of claude.ai's page structure with all personal content replaced. Browser tests check that hooks match, each theme applies, switching leaves nothing behind, Off restores the page, and missing hooks fall back.
- **By eye, on the real site, in every theme:** new chat, a long chat with code, tables and lists, a reply while it streams, attachments, the artifact pane, menus and dialogs, settings, a narrow window, and a hard refresh.

## First step: check the real page

**Checked on 2026-12-29, on the public login page:**

- The root element is itself a `.cds-root` and carries `data-mode` (`light`, `dark` or `system`), `data-theme="claude"` and `data-color-version="v2"`.
- The page defines 178 `--cds-*` variables, set on `.cds-root` separately for each mode. Overrides have to win over those mode-specific rules.
- There is a higher-contrast setting, `data-cds-contrast="more"`. When it is on, themes use their full-strength text color for muted text too. **(my call)**
- The older `--bg-000`, `--text-000` and `--accent-*` variables are not defined there. Whether the signed-in app still uses them is open.

**Still to check, on the signed-in page.** Antonio allowed read-only access: look at structure only, no writing and no actions. Read tag names, attributes and variable names, and leave out all conversation text.

1. Which selectors each hook uses, and which variables the app defines.
2. Whether bundled fonts load under claude.ai's security rules directly, or have to be added from script.
3. Whether setting the light or dark mode ourselves holds up. This one needs the extension running, so it is tested during the build.

If a mockup detail turns out not to be possible, the closest readable version is used and Antonio is told what changed.

## Left to the builder

The extension's icon, file names beyond those above, the exact shape of the theme data, how the CSS is split, test tools, and the order of the work after the first step.
