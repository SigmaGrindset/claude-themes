# Claude themes

A Chrome extension with themes for claude.ai. The design is in `docs/superpowers/specs/`.

## Git

- Never commit straight to `main`. Each plan step or fix gets its own branch and PR, merged before the next step starts, because the steps build on each other.
- Commit messages: one short line, no body.
- PR descriptions: 1 to 3 short bullets on what changed. No headings, no wall of text.
- No Claude credit lines: no `Co-Authored-By` in commits, no "Generated with Claude Code" in PRs.
- This repo is public. Before pushing, check that the changes hold no keys, email addresses or private data. Commit with the no-reply address already set in this repo's git config.
- The 13 pictures in the folder `pictures` belong to other people. Antonio decided to have them in this public repo. Ask before you add others.
- The first PR with code adds a GitHub Actions workflow that runs lint, type checks and tests on every PR.
- Claude merges its own PRs once the review is done and the checks pass:
  `gh pr merge --squash --delete-branch --author-email 71848533+SigmaGrindset@users.noreply.github.com`
- Push only branches by name. Never use `git push --mirror` or `--all`: T3 Code keeps private snapshots of the work in this repo's local refs.

## Tests

- On this computer, run only what a change affects: `npm run lint`, `npm run types`, `npm test`, and the browser test files for the changed part, such as `npm run test:browser -- scene stars`. Add `-g "words from the title"` to run single tests.
- GitHub runs all tests on every PR. Don't run `npm run check` or all browser tests here (10 to 15 minutes), not even once before a commit. This also holds for agents, and wins over plans, skills and briefs that ask for a full run. Put it in every brief.
- If GitHub's check fails, run only the files that failed there.
- A change to `.md` files alone needs no tests here.

| Changed | Browser test files |
|---|---|
| `src/panel/` | `panel` |
| `src/scenes/`, `src/pictures.ts` | `scene`, `stars`, `bounds` |
| `src/themes/`, `src/color.ts`, `variables.ts`, `styles.ts`, `mode.ts` in `src/page/` | `colors`, `code` |
| `src/material.ts`, `material.ts`, `ends.ts`, `frame.ts`, `rules.ts` in `src/page/` | `material`, `floating`, `sheet`, `minimal` |
| `layouts.ts`, `messages.ts` in `src/page/` | `layouts`, `minimal`, `sheet`, `material`, `floating` |
| `hooks.ts`, `check.ts` in `src/page/` | `fallback` |
| `report.ts` in `src/page/` | `report` |
| `src/settings.ts`, `src/guard.ts`, `src/entrypoints/`, `page.ts` in `src/page/` | `settings`, `start`, `old-tab` |
| `src/fonts.ts` | `fonts` |
