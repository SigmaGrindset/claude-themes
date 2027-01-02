# Claude themes

A Chrome extension that gives claude.ai a different look: colors, fonts and a drawn background behind your chats. The themes are Minimal, Aurora, Paper, Dunes, Clouds, Mountains and Planet, and 13 more that are made around a picture. The sidebar, the chat title and the message box can let the background through.

It runs only on claude.ai, and never saves or sends anything from your conversations.

## Use

A small button with a palette sits at the bottom right of claude.ai. It opens a panel with the themes and their settings, and so does the extension's icon in Chrome's toolbar. What you pick under **Panels** is the same in all themes, and what you change under **Adjust** is saved for that theme only. The button hides where it would cover messages, and the icon always works.

## Install

You need [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 22.12 or newer. The steps are the same on Windows and Mac.

1. Run `git clone https://github.com/SigmaGrindset/claude-themes.git`, then `cd claude-themes`.
2. Run `npm ci`, then `npm run build`.
3. Open `chrome://extensions` and turn on **Developer mode**.
4. Click **Load unpacked** and pick the `.output/chrome-mv3` folder. Then refresh the claude.ai tabs that are open.

To update, run `git pull`, `npm ci` and `npm run build`. Then press the reload button on the extension's card and refresh claude.ai.

## Pictures

Thirteen themes are made around a picture that fills the window and moves a little. The pictures are in the folder `pictures`. They belong to other people. To use another one, replace the file with a WebP picture of the same name and build again:

Black hole (`hole.webp`), Nebula (`nebula.webp`), Sunset sea (`sea.webp`), Earth (`earth.webp`), Hurricane (`storm.webp`), High clouds (`orbit.webp`), Dusk clouds (`dusk.webp`), Red clouds (`ember.webp`), Folds (`folds.webp`), Red liquid (`marble.webp`), Black waves (`waves.webp`), Monochrome (`mono.webp`), Dark sand (`sand.webp`).

About 2000 pixels wide is enough. A build leaves out a theme whose picture you delete.

## Problems

If something goes wrong on a page, the themes turn themselves off there. The toolbar icon then saves a report of how the page is built, to help fix it. It holds no text from the page.

## Development

`npm run check` runs the linter, the type check and all tests. The browser tests use a made-up page, never the real site. Install their browser once with `npx playwright install chromium`. `npm run test:browser -- panel` runs only the browser test files with that name.

`npm run speed` shows how long each background takes to draw, on each graphics chip of your computer.

The bundled fonts are under the SIL Open Font License. Each license is next to its font in `public/fonts`. The palette on the button comes from [Lucide](https://lucide.dev), with its license in `public/licenses`.
