import { parseHex } from '../color';
import { familiesFor, loadFonts } from '../fonts';
import type { Guard } from '../guard';
import { createPlayer } from '../scenes/player';
import type { SceneView } from '../scenes/types';
import type { Look } from '../settings';
import { createMode } from './mode';
import { styleSheet } from './styles';

const sceneView = ({ theme, scene, accent, dim, motion }: Look): SceneView => ({
  scene,
  colors: { bg: parseHex(theme.colors.bg), text: parseHex(theme.colors.text), accent: parseHex(accent), light: theme.mode === 'light' },
  dim,
  motion,
});

export function createPage(guard: Guard) {
  const sheet = new CSSStyleSheet();
  const mode = createMode(guard);
  const player = createPlayer(guard);
  let text = '';
  let disposed = false;

  const detach = () => {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== sheet);
    document.documentElement.removeAttribute('data-ct');
    mode.set(null);
    player.show(null);
  };

  return {
    show(look: Look | null) {
      if (disposed) return;
      if (!look) return detach();
      void loadFonts(familiesFor(look));
      const next = styleSheet(look);
      if (next !== text) {
        sheet.replaceSync(next);
        text = next;
      }
      if (!document.adoptedStyleSheets.includes(sheet)) document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
      document.documentElement.setAttribute('data-ct', look.theme.id);
      mode.set(look.theme.mode);
      player.show(sceneView(look));
    },
    dispose() {
      detach();
      player.dispose();
      disposed = true;
    },
  };
}
