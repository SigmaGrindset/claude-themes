import type { Guard } from '../guard';
import type { Look } from '../settings';
import { createMode } from './mode';
import { styleSheet } from './styles';

export function createPage(guard: Guard) {
  const sheet = new CSSStyleSheet();
  const mode = createMode(guard);
  let text = '';
  let disposed = false;

  const detach = () => {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet);
    document.documentElement.removeAttribute('data-ct');
    mode.set(null);
  };

  return {
    show(look: Look | null) {
      if (disposed) return;
      if (!look) return detach();
      const next = styleSheet(look);
      if (next !== text) {
        sheet.replaceSync(next);
        text = next;
      }
      if (!document.adoptedStyleSheets.includes(sheet)) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
      document.documentElement.setAttribute('data-ct', look.theme.id);
      mode.set(look.theme.mode);
    },
    dispose() {
      detach();
      disposed = true;
    },
  };
}
