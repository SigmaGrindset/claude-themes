import { floats } from '../material';
import type { Look } from '../settings';
import { ACTIVITY_COLUMN, CURRENT_ROW, FRAME_WITH_NOTICE, FRAME_WITH_SIDEBAR, h, JOINED_TITLE_LAYER, SIDEBAR_BESIDE, SIDEBAR_BOX, SIDEBAR_LIST, SIDEBAR_SURFACE, TITLE_BAR_BESIDE, TITLE_BAR_LAYER, TITLE_LAYER_BELOW_NOTICE, TITLE_PARTS } from './hooks';
import { BLUR, edges, glowing, lineColor, mutedOnPanels, seeThrough, SIDE } from './material';
import { important, inChat, pageColor, px, solid, weight } from './rules';

/** How high claude.ai's title bar is. */
export const TITLE_HEIGHT = 45;
/** The same with its parts as cards, with room around them, and how high those are. */
export const FLOATING_TITLE_HEIGHT = 52;
const CARD_HEIGHT = 32;
/** How much of the title bar lies on the same surface as the sidebar. */
export const JOINED_TITLE = '--ct-title';

/** In the color of the sidebar. It is solid where there is no scene. */
const sideSurface = (look: Look) => ({ background: `var(${SIDE}, ${look.theme.colors.side})`, 'backdrop-filter': `var(${BLUR}, none)` });
/** A layer without anything in it. */
const layer = (look: Look, place: Record<string, string>) => important({ content: '""', position: 'absolute', 'pointer-events': 'none', ...sideSurface(look), ...place });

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

const sidebar = `${SIDEBAR_BESIDE} ${SIDEBAR_BOX}`;
/** The surface is under the sidebar, so nothing in there may hide it. */
const clearList = `${sidebar} ${SIDEBAR_LIST}{background:none !important}`;
// With a number of its own, the sidebar would lift the layer over the title bar.
const below = `${SIDEBAR_BESIDE}{z-index:auto !important}`;

/** As round as the theme is, within these limits. A theme without round corners has none here either. */
const roundness = ({ theme }: Look, more: number, min: number, max: number) => px(theme.radius === 0 ? 0 : Math.min(max, Math.max(min, theme.radius + more)));

/** The sidebar as a card with room around it, and the title and the buttons next to it as smaller ones, with the scene between them. */
function cards(look: Look): string[] {
  const { side, sheet, hover } = look.theme.colors;
  const title = inChat(h.titleBar);
  // The tiles of a theme without a sheet have some room around them already.
  const place = sheet ? '10px 0 10px 10px' : '5px';
  return [
    below,
    clearList,
    // The sidebar itself is in the same place, but it isn't cut off at the corners, because parts of it reach out.
    `${SIDEBAR_SURFACE}{${layer(look, { inset: place, 'border-radius': roundness(look, 4, 8, 18), 'box-shadow': edges(look, { line: true, raised: true }) })}}`,
    `${sidebar}{${important({ background: 'none', inset: place, width: 'auto', height: 'auto', border: '0' })}}`,
    `${title}{${important({ background: 'none', 'box-sizing': 'border-box', height: `${FLOATING_TITLE_HEIGHT}px`, 'padding-block': '12px 0', 'padding-right': '12px', gap: '0', border: '0', 'align-items': 'flex-start' })};${pageColor(side)}}`,
    // With the sidebar closed, claude.ai has a button of its own at the left, so the room there stays.
    `${TITLE_BAR_BESIDE}{padding-left:10px !important}`,
    `${sidebar},${title}{${mutedOnPanels()}}`,
    `${inChat(TITLE_BAR_LAYER)}{display:none !important}`,

    `${inChat(TITLE_PARTS.all)}{${important({
      ...sideSurface(look), 'box-sizing': 'border-box', width: 'auto', 'min-width': `${CARD_HEIGHT}px`, height: `${CARD_HEIGHT}px`, margin: '0', padding: '0 8px', border: '0', 'border-radius': roundness(look, 0, 6, 14), 'align-items': 'center', 'align-content': 'center',
    })}}`,
    // claude.ai shows the keyboard focus with a shadow.
    `${inChat(TITLE_PARTS.all)}:not(:focus-visible){box-shadow:${edges(look, { line: true })} !important}`,
    `${inChat(TITLE_PARTS.buttons)}:hover{background:linear-gradient(${hover}, ${hover}), var(${SIDE}, ${side}) !important}`,
    `${inChat(TITLE_PARTS.boxless)}{display:flex !important}`,
    `${inChat(TITLE_PARTS.title)}{${important({ flex: '0 1 auto', 'min-width': '0', 'margin-right': 'auto' })}}`,
    `${inChat(TITLE_PARTS.rest)}{${important({ flex: 'none', 'margin-left': '6px', 'justify-content': 'center' })}}`,
    `${inChat(TITLE_PARTS.alone)}{flex:1 1 auto !important}`,
    `${ACTIVITY_COLUMN}{top:${FLOATING_TITLE_HEIGHT}px !important}`,
  ];
}

/** The sidebar and the title bar. */
export function frame(look: Look): string[] {
  if (floats(look)) return cards(look);
  const { theme, material } = look;
  const { side, text, sheet } = theme.colors;
  const title = inChat(h.titleBar);
  const lineBelow = `${title}{border-bottom:1px solid ${lineColor(look)} !important}`;
  // Messages scroll under the title bar, so it is solid by itself.
  if (material === 'solid') return [...(sheet ? [below, ...joined(look), lineBelow] : []), `${title}{${solid(side)}}`, `${inChat(TITLE_BAR_LAYER)}{display:none !important}`];

  return [
    below,
    clearList,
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
