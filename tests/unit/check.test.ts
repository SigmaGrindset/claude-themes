import { parseHTML } from 'linkedom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGuard } from '../../src/guard';
import { createCheck, missingHooks } from '../../src/page/check';
import type { HookName } from '../../src/page/hooks';
import { buildPage, codeCard, PATHS, RENAMED, type Kind, type Message, type PageOptions } from '../browser/claude';

const FILE_ONLY: Message = { from: 'you', html: '', attachment: 'notes.txt' };
const YOURS: Message = { from: 'you', html: '<p>A question</p>' };
const REPLY: Message = { from: 'claude', html: '<p>An answer.</p>' };
const EDITING: Message = { from: 'you', html: 'A question', editing: true };

const documentOf = (kind: Kind, options: PageOptions = {}): Document => parseHTML(buildPage(kind, options)).document;
const missing = (kind: Kind, options: PageOptions = {}, width = 1280, path = PATHS[kind]) => missingHooks(documentOf(kind, options), path, width);

describe('a page that has everything', () => {
  it.each(['chat', 'new', 'other', 'code', 'login'] as const)('misses nothing on %s', (kind) => {
    expect(missing(kind)).toEqual([]);
  });

  it.each<[string, Kind, PageOptions]>([
    ['an empty chat', 'chat', { messages: [] }],
    ['a chat with nothing but a file', 'chat', { messages: [FILE_ONLY] }],
    ['a chat with a question without an answer', 'chat', { messages: [YOURS] }],
    ['a chat with a message open for editing', 'chat', { messages: [EDITING, REPLY] }],
    ['a reply with only code', 'chat', { messages: [YOURS, { from: 'claude', html: codeCard }] }],
    ['a private chat', 'new', { privateChat: true }],
    ['a closed sidebar', 'chat', { closed: true }],
    ['open panes and notices', 'chat', { sidePane: true, activity: true, notice: true }],
  ])('misses nothing in %s', (_, kind, options) => {
    expect(missing(kind, options)).toEqual([]);
  });

  it('misses nothing on a page that has not been built yet', () => {
    const { document } = parseHTML('<!doctype html><html><body><div id="root"></div></body></html>');
    expect(missingHooks(document, '/', 1280)).toEqual([]);
    expect(missingHooks(document, '/projects', 1280)).toEqual([]);
  });
});

describe('a part that claude.ai has renamed', () => {
  const ON_NEW: HookName[] = ['newPage', 'greeting'];
  it.each(Object.keys(RENAMED) as (keyof typeof RENAMED)[])('misses %s, and nothing else', (name) => {
    expect(missing(ON_NEW.includes(name) ? 'new' : 'chat', { without: RENAMED[name] })).toEqual([name]);
  });

  it.each(['composer', 'composerCard', 'composerHolder', 'composerChin'] as const)('misses %s on New chat too', (name) => {
    expect(missing('new', { without: RENAMED[name] })).toEqual([name]);
  });

  it('names all of them in the order of the table', () => {
    expect(missing('chat', { without: [...RENAMED.composer, ...RENAMED.messageRow, ...RENAMED.messageList, ...RENAMED.sidebar] })).toEqual(['sidebar', 'messageList', 'composer']);
  });

  it('still finds a part that has one of its names left', () => {
    for (const name of ['sidebar', 'chatPage', 'scroller', 'assistantMessage'] as const) {
      for (const one of RENAMED[name]) expect(missing('chat', { without: [one] }), one).toEqual([]);
    }
  });

  it('does not count when only some of them are gone', () => {
    const document = documentOf('chat', { messages: [YOURS, REPLY, YOURS, REPLY] });
    for (const selector of ['.cds-message-bubble', '[data-testid=transcript-row]', '[data-cds=UserMessage]', '[data-cds=AssistantMessage]']) {
      const part = document.querySelector(selector)!;
      for (const attribute of [...part.attributes]) part.removeAttribute(attribute.name);
    }
    expect(missingHooks(document, PATHS.chat, 1280)).toEqual([]);
  });

  it('never reports parts that are often absent for good reasons', () => {
    const without = [
      'data-cds=Prose', '.standard-markdown', 'data-not-prose', '.code-block__code', 'data-testid=chat-side-pane', 'data-testid=activity-panel',
      'data-below-box', 'data-shows=banners', '.dframe-root', '.dframe-sidebar', '.epitaxy-root', 'data-stage', 'data-column',
    ];
    for (const kind of ['chat', 'new', 'other', 'code'] as const) expect(missing(kind, { without, sidePane: true, activity: true, notice: true }), kind).toEqual([]);
  });
});

describe('where a part is expected', () => {
  it('the sidebar only in a window of 1024px and wider, and only where the frame has a place for one', () => {
    const without = RENAMED.sidebar;
    expect(missing('chat', { without }, 1024)).toEqual(['sidebar']);
    expect(missing('chat', { without }, 1023)).toEqual([]);
    expect(missing('new', { without, privateChat: true })).toEqual([]);
    expect(missing('code', { without })).toEqual([]);
  });

  it('the chat page only at an address of a chat, and New chat only at its own', () => {
    for (const path of ['/chat', '/chats', '/recents', '/new', '/project/1']) expect(missing('chat', { without: RENAMED.chatPage }, 1280, path).includes('chatPage'), path).toBe(false);
    for (const path of ['/new/', '/news', '/chat/1', '/']) expect(missing('new', { without: RENAMED.newPage }, 1280, path).includes('newPage'), path).toBe(false);
  });

  it('nothing inside the chat page or New chat while that page is not found', () => {
    expect(missing('chat', { without: [...RENAMED.chatPage, ...RENAMED.scroller, ...RENAMED.titleBar, ...RENAMED.messageList, ...RENAMED.composer] })).toEqual(['chatPage']);
    expect(missing('new', { without: [...RENAMED.newPage, ...RENAMED.greeting, ...RENAMED.composer] })).toEqual(['newPage']);
  });

  it('the messages only when there are any', () => {
    const without = [...RENAMED.messageList, ...RENAMED.messageRow, ...RENAMED.messageArticle, ...RENAMED.userBubble, ...RENAMED.assistantMessage];
    expect(missing('chat', { without, messages: [] })).toEqual([]);
    expect(missing('chat', { without: RENAMED.assistantMessage, messages: [YOURS] })).toEqual([]);
    expect(missing('chat', { without: RENAMED.userMessage, messages: [REPLY] })).toEqual([]);
  });

  it('a bubble and its text only for a message with text that is not open for editing', () => {
    const without = [...RENAMED.userBubble, ...RENAMED.userText];
    expect(missing('chat', { without, messages: [FILE_ONLY, EDITING] })).toEqual([]);
    expect(missing('chat', { without, messages: [FILE_ONLY, EDITING, YOURS] })).toEqual(['userBubble', 'userText']);
  });

  it('the message box only where there is something to type in, other than in a message', () => {
    const without = [...RENAMED.composer, ...RENAMED.composerCard, ...RENAMED.composerHolder, ...RENAMED.composerChin];
    expect(missing('chat', { without })).toEqual(['composer', 'composerCard', 'composerHolder', 'composerChin']);
    for (const messageList of [[], RENAMED.messageList]) {
      const document = documentOf('chat', { without: [...without, ...messageList], messages: [EDITING, REPLY] });
      document.querySelector('form')!.remove();
      expect(missingHooks(document, PATHS.chat, 1280)).toEqual(messageList.length ? ['messageList'] : []);
    }
  });
});

describe('our stylesheet in the list of the page', () => {
  /** What the page does to the list since the last look. */
  let thrownOut: boolean;
  /** When it was put back, in seconds. */
  let back: number[];
  let check: ReturnType<typeof createCheck>;
  const pass = (seconds: number) => vi.advanceTimersByTime(seconds * 1000);
  const setHidden = (hidden: boolean) => {
    Object.assign(document, { hidden });
    document.dispatchEvent(new document.defaultView!.Event('visibilitychange'));
  };

  beforeEach(() => {
    vi.useFakeTimers({ now: 0 });
    const document = documentOf('chat');
    vi.stubGlobal('document', Object.defineProperties(document, { hidden: { value: false, writable: true }, readyState: { value: 'complete' } }));
    vi.stubGlobal('window', globalThis);
    vi.stubGlobal('location', { pathname: PATHS.chat });
    vi.stubGlobal('innerWidth', 1280);
    thrownOut = false;
    back = [];
    const keepSheet = () => {
      if (thrownOut) back.push(Date.now() / 1000);
      return thrownOut;
    };
    check = createCheck(createGuard((error) => { throw error; }), { keepSheet, report: () => {} });
    check.watch(true);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('is looked for once a second, also long after the page was checked', () => {
    pass(60);
    thrownOut = true;
    pass(1);
    thrownOut = false;
    pass(60);
    thrownOut = true;
    pass(1);
    expect(back).toEqual([61, 122]);
  });

  it('is left out until the next page change by a page that throws it out every time', () => {
    thrownOut = true;
    pass(7);
    // Also when the panel opens.
    check.now();
    expect(back).toEqual([1, 2, 3, 4, 5]);
    check.restart();
    pass(60);
    expect(back.slice(5)).toEqual([8, 9, 10, 11, 12]);
  });

  it('comes back every time on a page that only throws it out now and then', () => {
    for (let i = 0; i < 20; i++) {
      thrownOut = true;
      pass(1);
      thrownOut = false;
      pass(4);
    }
    expect(back).toHaveLength(20);
  });

  it('is not looked for while the tab is hidden or themes are off', () => {
    thrownOut = true;
    setHidden(true);
    pass(10);
    expect(back).toEqual([]);
    setHidden(false);
    pass(1);
    expect(back).toEqual([11]);
    check.watch(false);
    pass(10);
    expect(back).toEqual([11]);
  });
});
