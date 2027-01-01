# Claude themes

A Chrome extension that gives claude.ai a different look: colors, fonts and a drawn background behind your chats. The themes are Minimal, Aurora, Paper, Dunes, Clouds, Mountains and Planet, and any background goes with any of them. There are 13 more for pictures you add yourself.

It runs only on claude.ai, and never saves or sends anything from your conversations.

## Use

A **Theme** button sits at the bottom right of claude.ai. It opens a panel with the themes and their settings, and so does the extension's icon in Chrome's toolbar. The button hides where it would cover messages, and the icon always works.

## Install

You need [Node.js](https://nodejs.org) 22.12 or newer.

1. Run `npm ci`, then `npm run build`.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the `.output/chrome-mv3` folder. Then refresh the claude.ai tabs that are open.

After a change, build again and press the reload button on the extension's card, then refresh claude.ai.

## Pictures

Thirteen themes are made around a picture that fills the window and moves a little. The pictures aren't in this repository, because they belong to other people. To get such a theme, put a WebP picture in a folder called `pictures` before you build, with the name from this list:

Black hole (`hole.webp`), Nebula (`nebula.webp`), Sunset sea (`sea.webp`), Earth (`earth.webp`), Hurricane (`storm.webp`), High clouds (`orbit.webp`), Dusk clouds (`dusk.webp`), Red clouds (`ember.webp`), Folds (`folds.webp`), Red liquid (`marble.webp`), Black waves (`waves.webp`), Monochrome (`mono.webp`), Dark sand (`sand.webp`).

About 2000 pixels wide is enough. A build leaves out the themes whose picture is missing.

## Problems

If something goes wrong on a page, the themes turn themselves off there. The toolbar icon then saves a report of how the page is built, to help fix it. It holds no text from the page.

## Development

`npm run check` runs the linter, the type check and all tests. The browser tests use a made-up page, never the real site. Install their browser once with `npx playwright install chromium`. `npm run test:browser -- panel` runs only the browser test files with that name.

`npm run speed` shows how long each background takes to draw, on each graphics chip of your computer.

The bundled fonts are under the SIL Open Font License. Each license is next to its font in `public/fonts`.
