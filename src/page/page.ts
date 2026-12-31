import { familiesFor, loadFonts } from '../fonts';
import { runAll, type Guard } from '../guard';
import { sceneColors } from '../scenes';
import { createPlayer } from '../scenes/player';
import type { SceneView } from '../scenes/types';
import type { Look } from '../settings';
import { createMessages } from './messages';
import { createMode } from './mode';
import { styleSheet } from './styles';

const sceneView = (look: Look): SceneView => ({ scene: look.scene, colors: sceneColors(look), dim: look.dim, motion: look.motion });

/** The id only makes the rule stronger than the page's own `!important`. */
const NO_TRANSITIONS = [':is(*,#ct#ct)', ':is(*,#ct#ct)::before', ':is(*,#ct#ct)::after'].join() + '{transition:none !important}';

export function createPage(guard: Guard) {
  const sheet = new CSSStyleSheet();
  const mode = createMode(guard);
  const messages = createMessages(guard);
  const player = createPlayer(guard);
  let text = '';
  let disposed = false;

  const detach = () =>
    runAll(
      () => (document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet)),
      // Also when it could not be taken out of the list.
      () => {
        sheet.replaceSync('');
        text = '';
      },
      () => document.documentElement.removeAttribute('data-ct'),
      () => mode.set(null),
      () => messages.watch(false),
      () => player.show(null),
    );

  /** Puts our styles on the page if they aren't there, also after the page has replaced the list they are in. Says whether it had to. */
  const keepSheet = () => {
    if (document.adoptedStyleSheets.includes(sheet)) return false;
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    return true;
  };

  return {
    keepSheet,
    show(look: Look | null) {
      if (disposed) return;
      if (!look) return detach();
      void loadFonts(familiesFor(look));
      const next = styleSheet(look);
      if (next !== text) {
        sheet.replaceSync(next);
        text = next;
      }
      keepSheet();
      document.documentElement.setAttribute('data-ct', look.theme.id);
      mode.set(look.theme.mode);
      messages.watch(look.theme.layout === 'headings');
      player.show(sceneView(look));
    },
    /** Runs `read` while the page has its own styles, and puts everything back before the browser can paint. Returns null if the theme isn't on the page. */
    withoutTheme<T>(read: () => T): T | null {
      const sheets = [...document.adoptedStyleSheets];
      if (!sheets.includes(sheet)) return null;
      // Without the theme some parts are shorter, and the browser moves what is scrolled too far.
      const scrolled = [...document.querySelectorAll('*')]
        .map((el) => ({ el, top: el.scrollTop, left: el.scrollLeft }))
        .filter(({ top, left }) => top !== 0 || left !== 0);
      const noTransitions = new CSSStyleSheet();
      noTransitions.replaceSync(NO_TRANSITIONS);
      try {
        document.adoptedStyleSheets = [...sheets.filter((s) => s !== sheet), noTransitions];
        return read();
      } finally {
        document.adoptedStyleSheets = [...sheets, noTransitions];
        // Applies the theme now, so nothing is left to change when transitions are back.
        document.documentElement.getBoundingClientRect();
        for (const { el, top, left } of scrolled) el.scrollTo({ top, left, behavior: 'instant' });
        document.adoptedStyleSheets = sheets;
      }
    },
    dispose() {
      disposed = true;
      runAll(detach, player.dispose);
    },
  };
}
