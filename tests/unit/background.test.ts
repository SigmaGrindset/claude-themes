import { fakeBrowser } from 'wxt/testing/fake-browser';
import { beforeEach, expect, it, vi } from 'vitest';
import background from '../../src/entrypoints/background';

const error = vi.spyOn(console, 'error').mockImplementation(() => {});
const sendMessage = vi.spyOn(fakeBrowser.tabs, 'sendMessage');

beforeEach(() => {
  fakeBrowser.reset();
  vi.clearAllMocks();
  background.main();
});

/** What the icon says in a tab after a click on it, and its badge. */
async function clickOn(url: string | undefined) {
  await fakeBrowser.action.onClicked.trigger({ id: 7, url } as never);
  await vi.waitFor(() => expect(sendMessage).toHaveBeenCalledWith(7, 'toggle-panel'));
  await new Promise((resolve) => setTimeout(resolve));
  return [await fakeBrowser.action.getTitle({ tabId: 7 }), await fakeBrowser.action.getBadgeText({ tabId: 7 })];
}

const NOBODY = new Error('Could not establish connection. Receiving end does not exist.');
const REFRESH = 'Refresh this page to use Claude themes';

it('only passes the click on to a tab with our script', async () => {
  sendMessage.mockResolvedValue(undefined);
  expect(await clickOn('https://claude.ai/new')).toEqual(['', '']);
  expect(error).not.toHaveBeenCalled();
});

it('asks for a refresh on a claude.ai tab without our script, and only in that tab', async () => {
  sendMessage.mockRejectedValue(NOBODY);
  expect(await clickOn('https://claude.ai/chat/3f2a')).toEqual([REFRESH, '!']);
  expect(await fakeBrowser.action.getTitle({})).toBe('');
  expect(await fakeBrowser.action.getBadgeText({})).toBe('');
  expect(error).not.toHaveBeenCalled();
});

// Chrome only gives the address of a page that the extension may read.
it.each(['https://example.com/', 'https://claude.ai.example.com/', undefined])('does nothing on another page: %s', async (url) => {
  sendMessage.mockRejectedValue(NOBODY);
  expect(await clickOn(url)).toEqual(['', '']);
  expect(error).not.toHaveBeenCalled();
});

it('writes any other error to the console', async () => {
  const other = new Error('made up');
  sendMessage.mockRejectedValue(other);
  expect(await clickOn('https://claude.ai/new')).toEqual(['', '']);
  expect(error).toHaveBeenCalledExactlyOnceWith(expect.stringMatching(/^Claude themes/), other);
});
