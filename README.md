# Claude themes

A Chrome extension that gives claude.ai a different look: colors, fonts and a drawn background behind your chats. One theme, Paper, is ready so far. Three more are on the way.

It runs only on claude.ai, and never saves or sends anything from your conversations.

## Install

You need [Node.js](https://nodejs.org) 22 or newer.

1. Run `npm ci`, then `npm run build`.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and pick the `.output/chrome-mv3` folder.

After a change, build again and press the reload button on the extension's card, then refresh claude.ai.

The extension's toolbar icon saves a report of how the page is built, to help fix the themes when claude.ai changes. It holds no text from the page.

## Development

`npm run check` runs the linter, the type check and all tests. The browser tests use a made-up page, never the real site. Install their browser once with `npx playwright install chromium`.

The bundled fonts are under the SIL Open Font License. Each license is next to its font in `public/fonts`.
