import { runAll, type Guard } from '../guard';
import { ANY_MESSAGE, ARTICLES, h, hooks, LOST, PAGE_EDITOR, SIDEBAR_PLACE, YOURS_WITH_TEXT, type Hook, type HookName } from './hooks';

/** Narrower, claude.ai may leave the sidebar out. */
const SIDEBAR_FROM = 1024;

interface Page {
  has(selector: string): boolean;
  path: string;
  width: number;
}
type Expected = (page: Page) => boolean;

const onChat: Expected = ({ has }) => has(h.chatPage);
const withMessages: Expected = ({ has }) => has(`${h.chatPage} ${ANY_MESSAGE}`);
const withYourText: Expected = ({ has }) => has(YOURS_WITH_TEXT);
const withEditor: Expected = ({ has }) => has(PAGE_EDITOR);

/** Where each hook has to match something, in the order the panel names them. Null is for parts that are often absent for good reasons. */
const EXPECTED: Record<HookName, Expected | null> = {
  sidebar: ({ has, width }) => width >= SIDEBAR_FROM && has(SIDEBAR_PLACE),
  chatPage: ({ path }) => path.startsWith('/chat/'),
  scroller: onChat,
  titleBar: onChat,
  messageList: withMessages,
  messageArticle: withMessages,
  messageRow: ({ has }) => has(`${h.messageList} ${ANY_MESSAGE}`),
  userMessage: ({ has }) => has(ARTICLES.yours),
  userBubble: withYourText,
  userText: withYourText,
  assistantMessage: ({ has }) => has(ARTICLES.reply),
  newPage: ({ path }) => path === '/new',
  greeting: ({ has }) => has(h.newPage),
  composer: withEditor,
  composerCard: withEditor,
  composerHolder: withEditor,
  composerChin: withEditor,
  replyText: null,
  codeCard: null,
  codeBlock: null,
  sidePanes: null,
  belowBox: null,
  notices: null,
  wrappers: null,
  frame: null,
  frameParts: null,
  codePage: null,
};
const HOOK_NAMES = Object.keys(EXPECTED) as HookName[];
/** What a part is on. While that is missing, no part of it is expected. */
const PAGES: Record<Hook['on'], HookName[]> = { chat: ['chatPage'], new: ['newPage'], any: ['chatPage', 'newPage'] };

/** The hooks that match nothing where they should. It only asks whether elements are there, never what is in them. */
export function missingHooks(doc: ParentNode, path: string, width: number): HookName[] {
  /** Several hooks ask the same, and a long chat has 50,000 elements to look through. */
  const answers = new Map<string, boolean>();
  const has = (selector: string) => {
    const answer = answers.get(selector) ?? doc.querySelector(selector) !== null;
    answers.set(selector, answer);
    return answer;
  };
  return HOOK_NAMES.filter((name) => {
    const expected = EXPECTED[name];
    // In this order, because looking for a part is quicker than finding out whether it should be there.
    return expected && !has(h[name]) && expected({ has, path, width });
  });
}

/** Counted from a load or a page change: the first check, and the one from which on a missing part is reported. */
const FIRST_MS = 1500;
const REPORT_MS = 4000;
/** While something is reported, it may still come. */
const AGAIN_MS = 5000;

/** How often to look whether the page still has our styles. */
const KEEP_MS = 1000;
/** A page that throws them out this many times in this time doesn't get them again until the next page change. */
const MAX_RETURNS = 5;
const RETURNS_MS = 10_000;

/**
 * Looks for the parts of the page that our styles need, and says on the root element and with `report` which ones are lost.
 * It also keeps our styles on the page. `keepSheet` puts them back if they are gone, and says whether they were.
 */
export function createCheck(guard: Guard, { keepSheet, report }: { keepSheet(): boolean; report(labels: string[]): void }) {
  const root = document.documentElement;
  const listening = new AbortController();
  let watching = false;
  let since = 0;
  let timer: number | undefined;
  let keeper: number | undefined;
  let returns: number[] = [];
  let lost: HookName[] = [];

  const setLost = (next: HookName[]) => {
    if (next.join() === lost.join()) return;
    lost = next;
    if (lost.length) root.setAttribute(LOST, lost.join(' '));
    else root.removeAttribute(LOST);
    report([...new Set(lost.map((name) => hooks[name].label))]);
  };

  const canRun = () => watching && !document.hidden && document.readyState !== 'loading';

  const run = () => {
    clearTimeout(timer);
    if (!canRun()) return;
    const missing = missingHooks(document, location.pathname, innerWidth);
    // Rounded, because a timer can end a part of a millisecond early.
    const age = Math.round(performance.now() - since);
    // The next chat may still be loading, and its parts are lost too.
    const stays = (name: HookName) => [name, ...PAGES[hooks[name].on]].some((part) => missing.includes(part));
    setLost(age < REPORT_MS ? lost.filter(stays) : missing);
    if (age < FIRST_MS) timer = window.setTimeout(guard(run), FIRST_MS - age);
    else if (missing.length) timer = window.setTimeout(guard(run), age < REPORT_MS ? REPORT_MS - age : AGAIN_MS);
  };

  const keep = () => {
    if (!keepSheet()) return;
    const now = performance.now();
    returns = [...returns.filter((at) => now - at < RETURNS_MS), now];
    if (returns.length === MAX_RETURNS) clearInterval(keeper);
  };

  const restart = () => {
    clearTimeout(timer);
    clearInterval(keeper);
    if (!canRun()) return;
    since = performance.now();
    timer = window.setTimeout(guard(run), FIRST_MS);
    returns = [];
    keeper = window.setInterval(guard(keep), KEEP_MS);
  };

  const watch = (next: boolean) => {
    if (next === watching) return;
    watching = next;
    if (!watching) setLost([]);
    restart();
  };

  const { signal } = listening;
  document.addEventListener('DOMContentLoaded', guard(restart), { signal });
  document.addEventListener('visibilitychange', guard(restart), { signal });

  return {
    /** On while themes are. */
    watch,
    /** For a page change. What is reported stays until the next check. */
    restart,
    /** Doesn't wait for the next check. */
    now: run,
    dispose: () => runAll(() => listening.abort(), () => watch(false)),
  };
}
