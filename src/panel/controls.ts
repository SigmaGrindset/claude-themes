import type { Guard } from '../guard';
import type { Look, Store } from '../settings';
import type { ThemeId } from '../themes/types';
import { createAdjustTab } from './adjust';
import { buttonsWith, el, grayOut, isGray } from './dom';
import { createThemesTab } from './themes';

const OLD_TAB = 'Claude themes was updated. Refresh this page to save your changes.';
/** How long a screen reader needs to know a part that has just appeared. */
const ANNOUNCE_MS = 100;

/** Everything in the panel. `show` brings it in line with the settings. */
export function createControls(guard: Guard, store: Store, { close, saveReport }: { close(): void; saveReport(): void }) {
  const button = buttonsWith(guard);
  const themesTab = createThemesTab(guard, store);
  const adjustTab = createAdjustTab(guard, store);

  const tab = (name: string, view: HTMLElement) => {
    const element = button('', () => go(all.indexOf(own)), name);
    const own = { element, view };
    Object.assign(element, { id: `tab-${name}`, role: 'tab' });
    Object.assign(view, { id: `view-${name}`, role: 'tabpanel' });
    element.setAttribute('aria-controls', view.id);
    view.setAttribute('aria-labelledby', element.id);
    return own;
  };
  const [themes, adjust] = [tab('Themes', themesTab.element), tab('Adjust', adjustTab.element)];
  const all = [themes, adjust];
  /** The open one. */
  let at = themes;

  const showTab = () => {
    for (const own of all) {
      own.element.ariaSelected = `${own === at}`;
      // Only the open one is a stop for the Tab key. The arrow keys go to the other.
      own.element.tabIndex = own === at ? 0 : -1;
      own.view.hidden = own !== at;
    }
  };
  const go = (index: number) => {
    const next = all[index]!;
    if (isGray(next.element)) return;
    at = next;
    showTab();
    at.element.focus();
    if (at === themes) themesTab.reveal();
  };

  const state = el('span');
  const onOff = button('switch', () => store.update((settings) => ({ ...settings, on: !settings.on })), state, el('i'));
  Object.assign(onOff, { role: 'switch', ariaLabel: 'Themes' });
  const closer = button('close', close, '✕');
  closer.ariaLabel = 'Close';

  /** What isn't themed on this page. */
  let problems: string[] = [];
  /** What the line about it says. */
  let said = '';
  const problem = el('span');
  const report = button('report', saveReport, 'Save page report');
  report.hidden = true;

  /** One line at most. In a tab that can't save anymore it says only that, because a refresh comes first. */
  const showProblem = () => {
    const { connected } = store;
    const text = !connected ? OLD_TAB : problems.length ? `Not themed on this page: ${problems.join(', ')}.` : '';
    // Screen readers say it each time it is written.
    if (text !== said) problem.textContent = said = text;
    report.hidden = !connected || !problems.length;
  };

  return {
    element: el(
      'aside',
      { className: 'panel', ariaLabel: 'Theme settings' },
      el('div', { className: 'head' }, el('div', { className: 'tabs', role: 'tablist', ariaLabel: 'Settings' }, themes.element, adjust.element), onOff, closer),
      themes.view,
      adjust.view,
      // Always there, because screen readers only say what changes in a part they know.
      el('div', { className: 'problem' }, el('span', { role: 'status' }, problem), ' ', report),
    ),
    show(look: Look, on: boolean) {
      onOff.ariaChecked = `${on}`;
      state.textContent = on ? 'On' : 'Off';
      // While themes are off, there is nothing to adjust.
      grayOut(adjust.element, !on);
      if (!on) at = themes;
      showTab();
      themesTab.show(look, on);
      adjustTab.show(look);
      showProblem();
    },
    /** A key pressed in the panel. True if it has moved to another tab. */
    press({ key, altKey, ctrlKey, metaKey, shiftKey }: KeyboardEvent, focused: Element | null): boolean {
      const from = all.findIndex(({ element }) => element === focused);
      const to = { ArrowLeft: 1 - from, ArrowRight: 1 - from, Home: 0, End: 1 }[key];
      if (from < 0 || to === undefined || altKey || ctrlKey || metaKey || shiftKey) return false;
      go(to);
      return true;
    },
    /** The parts of the page that aren't themed, or none. */
    setProblems(labels: string[]) {
      problems = labels;
      showProblem();
    },
    /** For a panel that opens with that line: to screen readers it only appears a moment later, so they say it. */
    announceProblem() {
      problem.ariaHidden = 'true';
      setTimeout(guard(() => void (problem.ariaHidden = null)), ANNOUNCE_MS);
    },
    /** On this theme, or on the tab while the themes aren't shown. */
    focus(id: ThemeId) {
      if (at === themes) themesTab.focus(id);
      else at.element.focus();
    },
    dispose: themesTab.dispose,
  };
}
