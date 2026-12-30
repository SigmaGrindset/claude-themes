import { test, expect } from './claude';

test.beforeEach(({ claude }) => claude.save({ on: true, theme: 'paper', tweaks: {} }));

const PAPER = {
  bg: 'rgb(207, 220, 226)',
  text: 'rgb(29, 52, 72)',
  side: 'rgb(243, 246, 246)',
  menu: 'rgb(251, 252, 252)',
};

test('Paper colors the page while the account is on dark', async ({ claude }) => {
  await claude.open('chat', { mode: 'dark', menu: true });
  const { page } = claude;
  expect(await claude.style('body', 'color')).toBe(PAPER.text);
  expect(await claude.style('html', 'background-color')).toBe(PAPER.bg);
  expect(await claude.style('[data-testid=sidebar]', 'background-color')).toBe(PAPER.side);
  expect(await claude.style('[role=menu]', 'background-color')).toBe(PAPER.menu);
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
  await expect(page.locator('html')).toHaveAttribute('data-ct', 'paper');
  expect(await claude.style('html', 'color-scheme')).toBe('light');
});

for (const [theme, bg, side, menu, text] of [
  ['minimal', 'rgb(26, 32, 33)', 'rgb(31, 38, 39)', 'rgb(35, 43, 44)', 'rgb(214, 220, 216)'],
  ['aurora', 'rgb(10, 16, 32)', 'rgb(11, 17, 34)', 'rgb(18, 26, 46)', 'rgb(223, 230, 242)'],
  ['dunes', 'rgb(33, 20, 26)', 'rgb(28, 16, 22)', 'rgb(41, 25, 32)', 'rgb(240, 223, 211)'],
] as const) {
  test(`${theme} colors the page while the account is on light`, async ({ claude }) => {
    await claude.save({ on: true, theme, tweaks: {} });
    await claude.open('chat', { mode: 'light', menu: true });
    await expect(claude.page.locator('html')).toHaveAttribute('data-ct', theme);
    await expect(claude.page.locator('html')).toHaveAttribute('data-mode', 'dark');
    expect(await claude.style('html', 'color-scheme')).toBe('dark');
    expect(await claude.style('html', 'background-color')).toBe(bg);
    expect(await claude.style('[data-testid=sidebar]', 'background-color')).toBe(side);
    expect(await claude.style('[role=menu]', 'background-color')).toBe(menu);
    expect(await claude.style('body', 'color')).toBe(text);
  });
}

test('nested dark and light roots get the same Paper values', async ({ claude }) => {
  await claude.open('other', { mode: 'dark' });
  expect(await claude.style('.dframe-root.cds-root', '--cds-text-primary')).toBe('#1d3448');
  expect(await claude.style('.dframe-root.cds-root', '--cds-surface-0')).toBe('#f1f5f6');
});

test('sets the sidebar frame variables where the page declares them', async ({ claude }) => {
  await claude.open('chat');
  expect(await claude.style('.dframe-sidebar', '--df-sidebar-bg')).toBe('#f3f6f6');
  expect(await claude.style('.dframe-root', '--df-hover')).toBe('rgb(29 52 72/.065)');
});

test('higher contrast turns muted text into main text, on the root or a nested root', async ({ claude }) => {
  await claude.open('chat');
  expect(await claude.style('html', '--cds-text-secondary')).toBe('#4b6272');
  await claude.page.evaluate(() => document.documentElement.setAttribute('data-cds-contrast', 'more'));
  expect(await claude.style('html', '--cds-text-secondary')).toBe('#1d3448');
  await claude.page.evaluate(() => {
    document.documentElement.removeAttribute('data-cds-contrast');
    document.querySelector('[data-testid=chat-column]')!.setAttribute('data-cds-contrast', 'more');
  });
  expect(await claude.style('html', '--cds-text-secondary')).toBe('#4b6272');
  await claude.open('other');
  await claude.page.evaluate(() => document.querySelector('.dframe-root.cds-root')!.setAttribute('data-cds-contrast', 'more'));
  expect(await claude.style('.dframe-root.cds-root', '--cds-text-muted')).toBe('#1d3448');
  expect(await claude.style('html', '--cds-text-muted')).toBe('#4b6272');
});

test('goes back to light when the page sets its mode to system', async ({ claude }) => {
  await claude.open('chat', { mode: 'dark' });
  await claude.page.evaluate(() => document.documentElement.setAttribute('data-mode', 'system'));
  await expect(claude.page.locator('html')).toHaveAttribute('data-mode', 'light');
  expect(await claude.style('body', 'color')).toBe(PAPER.text);
});

test('gives up after 5 tries when the page keeps putting dark back, and the colors stay Paper', async ({ claude }) => {
  // The first visit has no copy of the settings yet, so the second one shows Paper before the page script runs.
  await claude.open('chat', { mode: 'dark' });
  await claude.open('chat', {
    mode: 'dark',
    script: `window.fights = 0;
      const root = document.documentElement;
      new MutationObserver(() => { if (root.getAttribute('data-mode') !== 'dark') { window.fights++; root.setAttribute('data-mode', 'dark'); } })
        .observe(root, { attributes: true, attributeFilter: ['data-mode'] });
      root.setAttribute('data-mode', 'dark');`,
  });
  const fights = () => claude.page.evaluate(() => (window as unknown as { fights: number }).fights);
  await expect.poll(fights).toBe(5);
  await claude.page.waitForTimeout(600);
  expect(await fights()).toBe(5);
  await expect(claude.page.locator('html')).toHaveAttribute('data-mode', 'dark');
  expect(await claude.style('body', 'color')).toBe(PAPER.text);
  expect(await claude.style('[data-testid=sidebar]', 'background-color')).toBe(PAPER.side);
});
