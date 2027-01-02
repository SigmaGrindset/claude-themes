import type { Look } from '../settings';
import { CURRENT_ROW, FRAME_WITH_NOTICE, FRAME_WITH_SIDEBAR, h, JOINED_TITLE_LAYER, SIDEBAR_BESIDE, SIDEBAR_BOX, SIDEBAR_SURFACE, TITLE_BAR_LAYER, TITLE_LAYER_BELOW_NOTICE } from './hooks';
import { BLUR, glowing, lineColor, mutedOnPanels, seeThrough, SIDE } from './material';
import { important, inChat, pageColor, solid, weight } from './rules';

/** How high claude.ai's title bar is. */
export const TITLE_HEIGHT = 45;
/** How much of the title bar lies on the same surface as the sidebar. */
export const JOINED_TITLE = '--ct-title';

/** A layer without anything in it, in the color of the sidebar. It is solid where there is no scene. */
const layer = (look: Look, place: Record<string, string>) =>
  important({ content: '""', position: 'absolute', 'pointer-events': 'none', background: `var(${SIDE}, ${look.theme.colors.side})`, 'backdrop-filter': `var(${BLUR}, none)`, ...place });

/**
 * The sidebar and the title bar next to it as one surface, in the shape of an L lying on its back, so nothing can show between them.
 * It is a layer as wide as the sidebar and the window together, cut to that shape. So the width of the sidebar doesn't have to be known: `100% - 100vw` is its right edge.
 */
function joined(look: Look): string[] {
  const [side, below] = ['calc(100% - 100vw)', `var(${JOINED_TITLE}, 0px)`];
  const shape = ['0 0', '100% 0', `100% ${below}`, `${side} ${below}`, `${side} 100%`, '0 100%'];
  return [
    // What is cut away would still make the page wider, and something could scroll it there.
    `${FRAME_WITH_SIDEBAR}{overflow:clip !important}`,
    `${SIDEBAR_SURFACE}{${layer(look, { inset: '0 -100vw 0 0', 'clip-path': `polygon(${shape.join(', ')})` })}}`,
    // The title bar is further down then, and has a surface of its own.
    `${FRAME_WITH_NOTICE}{${JOINED_TITLE}:0px}`,
  ];
}

/** The sidebar and the title bar. */
export function frame(look: Look): string[] {
  const { theme, material } = look;
  const { side, text, sheet } = theme.colors;
  const title = inChat(h.titleBar);
  // With a number of its own, the sidebar would lift the layer over the title bar.
  const below = `${SIDEBAR_BESIDE}{z-index:auto !important}`;
  const lineBelow = `${title}{border-bottom:1px solid ${lineColor(look)} !important}`;
  // Messages scroll under the title bar, so it is solid by itself.
  if (material === 'solid') return [...(sheet ? [below, ...joined(look), lineBelow] : []), `${title}{${solid(side)}}`, `${inChat(TITLE_BAR_LAYER)}{display:none !important}`];

  const sidebar = `${SIDEBAR_BESIDE} ${SIDEBAR_BOX}`;
  return [
    below,
    // A sidebar that lies over the page stays solid.
    `${sidebar},${title}{${important({ background: 'none' })};${mutedOnPanels()}}`,
    `${title}{${pageColor(side)}}`,
    // claude.ai has a layer of its own there. The last row is for the line below the bar.
    `${inChat(TITLE_BAR_LAYER)}{${layer(look, { display: 'block', inset: '0 0 -1px', height: 'auto', 'z-index': '-1', border: '0' })}}`,
    ...(sheet
      ? [...joined(look), `${JOINED_TITLE_LAYER}{display:none !important}`, `${TITLE_LAYER_BELOW_NOTICE}{display:block !important}`, ...(material === 'bare' ? [] : [lineBelow])]
      : [`${SIDEBAR_SURFACE}{${layer(look, { inset: '0' })}}`]),
    ...(material === 'bare'
      ? [
          `${sidebar},${title}{${weight(500)};border-color:transparent !important}`,
          ...glowing(look, sidebar, title),
          `${SIDEBAR_BESIDE} ${CURRENT_ROW}{background:${seeThrough(text, 0.13)} !important}`,
        ]
      : []),
  ];
}
