import { mix, parseHex, readable, toHex } from '../color';
import { stacksFor } from '../fonts';
import { MATERIALS } from '../material';
import { BLUR, BOX, edges, fill, glowing, NEW_BOX, seeThrough } from '../page/material';
import { shades } from '../page/variables';
import type { Look } from '../settings';
import { EDGE } from './button';

/** The button lies above the page, but under claude.ai's menus and under a sidebar that shows over the page. */
const BUTTON_LEVEL = 1;
/** The panel lies above everything. */
const PANEL_LEVEL = 2147483647;
/** How large the handle of a slider is, in px. */
const HANDLE = 14;
/** The room around everything in the panel, in px. */
const PAD = 14;

/** The small pictures of the looks: the sidebar, the title bar and the message box on the background of the theme. */
function previews(look: Look): string {
  const { colors } = look.theme;
  const words = seeThrough(colors.text, 0.6);
  return `
.mini{position:relative;display:block;height:38px;overflow:hidden;border-radius:5px;background:${colors.bg};box-shadow:0 0 0 1px ${colors.line}}
.mini canvas{display:block;width:100%;height:100%}
.mini i{position:absolute}
.mini .side{inset:0 66% 0 0}
.mini .bar{inset:0 0 77% 34%}
.mini .box{inset:66% 9% 10% 43%;border-radius:3px}
.mini .side::after{content:"";position:absolute;left:4px;top:5px;width:9px;height:2px;border-radius:1px;background:${colors.text};box-shadow:0 5px ${words},0 10px ${words},0 15px ${words}}
${MATERIALS.map((material) => {
    const own = { ...look, material, behind: 0 };
    return `.${material} :is(.side,.bar){background:${fill(own, colors.side)}}.${material} .box{background:${fill(own, colors.field)}}`;
  }).join('\n')}
.frost i{backdrop-filter:blur(4px)}
.glass i{backdrop-filter:blur(1px);box-shadow:${edges({ ...look, material: 'glass' }, { line: true })}}
.bare .box{box-shadow:inset 0 0 0 1px ${words}}`;
}

/** The styles inside our shadow root, in the colors of `look`. Only the rules for the host have to win against the page. */
export function panelStyles(look: Look): string {
  const { colors, mode, radius, radiusSmall } = look.theme;
  // A custom accent can be any color, and this version of it shows on the panel.
  const { muted, accentText: accent } = shades(look);
  const line = `1px solid ${colors.line}`;
  /** For the parts of a control that nothing has to read. */
  const faint = `color-mix(in srgb, ${colors.text} 22%, ${colors.menu})`;
  const small = `${Math.min(radiusSmall, 8)}px`;
  /** Behind the tabs and the shapes. */
  const track = toHex(mix(parseHex(colors.menu), parseHex(colors.text), 0.11));
  const button = `var(${NEW_BOX}, var(${BOX}, ${colors.menu}))`;
  return `
:host{all:initial !important;position:fixed !important;z-index:${BUTTON_LEVEL} !important;color-scheme:${mode} !important}
:host([data-open]){z-index:${PANEL_LEVEL} !important}
*{box-sizing:border-box;margin:0}
[hidden]{display:none !important}
button,select{font:inherit;color:inherit}
button{padding:0;border:0;background:none;text-align:left;cursor:pointer}
:focus-visible{outline:2px solid ${accent};outline-offset:2px}

.open,.panel{position:fixed;right:${EDGE}px;bottom:${EDGE}px;color:${colors.text}}
/* On a page with a scene it is made of the same as the message box, and always as that of a new chat, so it is easy to see on any part of the scene. */
.open{display:grid;place-items:center;width:36px;height:36px;border-radius:${radiusSmall}px;background:${button};backdrop-filter:var(${BLUR}, none);box-shadow:${edges(look, { line: true })};visibility:hidden}
.open:hover{background:linear-gradient(${colors.hover}, ${colors.hover}), ${button}}
${look.material === 'bare' ? glowing(look, '.open').join('\n') : ''}

.panel{display:flex;flex-direction:column;width:min(352px, 100% - ${2 * EDGE}px);height:min(640px, 100% - ${2 * EDGE}px);overflow:hidden;border:${line};border-radius:${Math.min(radius, 12)}px;background:${colors.menu};box-shadow:0 22px 50px -22px rgb(0 0 0/.6);font:400 13.5px/20px ${stacksFor(look).body}}
.theme:hover,select:hover{background:linear-gradient(${colors.hover}, ${colors.hover}) ${colors.menu}}
h2,h3{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;column-gap:8px;font-weight:600}
h2{font-size:15px;line-height:20px}
h3{margin:16px 0 8px;font-size:13px;line-height:18px}
small{font-size:12px;font-weight:400;color:${muted}}
[aria-pressed=true]{outline:2px solid ${accent};outline-offset:1px}
[aria-pressed=false]:focus-visible{outline-color:${colors.text}}
[aria-pressed=true]:focus-visible{box-shadow:0 0 0 3px ${colors.menu},0 0 0 4px ${colors.text}}

.head{display:flex;flex:none;flex-wrap:wrap;align-items:center;gap:10px;padding:10px 10px 10px ${PAD}px;border-bottom:${line}}
.tabs,.segments{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:2px;padding:2px;border-radius:${small};background:${track}}
.tabs{margin-right:auto}
.tabs button,.segments button{padding:4px 13px;border-radius:max(0px, ${small} - 2px);text-align:center;font-weight:500;color:${readable(muted, [track])}}
.tabs [aria-selected=true],.segments [aria-pressed=true]{outline:0;background:${colors.menu};color:${colors.text};box-shadow:0 0 0 1px ${colors.line}}
.tabs :focus-visible,.segments button:focus-visible{outline:2px solid ${accent};outline-offset:1px}
.tabs [aria-disabled=true],.segments [aria-disabled=true]{opacity:.45;cursor:default}
.switch{display:flex;align-items:center;gap:7px;color:${muted};font-weight:500}
.switch span{min-width:22px;text-align:right}
.switch i{position:relative;width:32px;height:18px;border-radius:9px;background:${faint}}
.switch i::after{content:"";position:absolute;top:3px;left:3px;width:12px;height:12px;border-radius:50%;background:${colors.text}}
.switch[aria-checked=true] i{background:${accent}}
.switch[aria-checked=true] i::after{left:17px;background:${colors.menu}}
.close{width:28px;height:28px;border-radius:${small};text-align:center;color:${muted}}
.close:hover,.undo:hover{background:${colors.hover};color:${colors.text}}

/* A tab only scrolls as a whole where the themes would get too little room. */
.view{display:flex;flex:1 1 0;flex-direction:column;min-height:0;padding:${PAD}px}
.view,.themes{overflow:hidden auto;scrollbar-width:thin;scrollbar-color:${faint} transparent}
.view>*{flex:none}
.view>.themes{flex:1 1 0;min-height:120px;margin:-${PAD}px -${PAD}px 0;padding:${PAD}px;scroll-padding:${PAD}px}
.themes{display:grid;grid-template-columns:repeat(3, minmax(0, 1fr));grid-auto-rows:max-content;gap:8px}
.theme{overflow:hidden;border:${line};border-radius:${small};font-size:12px;line-height:18px;font-weight:500}
.theme canvas{display:block;width:100%;height:50px}
.theme span{display:block;overflow:hidden;padding:4px 6px 5px;text-overflow:ellipsis;white-space:nowrap}
.note{padding:12px 0 2px;border-top:${line};margin:0 -${PAD}px;padding-inline:${PAD}px;color:${muted}}
section{margin:0 -${PAD}px;padding:0 ${PAD}px;border-top:${line}}
.note:not([hidden])+section{border-top:0}
section[inert]{opacity:.4}
section h3{margin-top:11px}
.looks{display:grid;grid-template-columns:repeat(auto-fit, minmax(52px, 1fr));gap:7px;margin-bottom:12px}
.look{border-radius:${small};font-size:12px;line-height:16px;text-align:center;color:${muted}}
.look>span:last-child{display:block;padding-top:4px}
.look[aria-pressed=true]{outline:0;color:${colors.text}}
.look[aria-pressed=true] .mini{outline:2px solid ${accent};outline-offset:1px}
.look:focus-visible{outline:2px solid ${colors.text};outline-offset:4px;box-shadow:none}
${previews(look)}

.row{display:grid;grid-template-columns:minmax(0, 108px) minmax(60px, 1fr) 38px 22px;gap:8px;align-items:center;min-height:35px}
h3+.row{margin-top:-4px}
.row>:first-child{color:${muted}}
.wide{grid-column:span 2}
.value{text-align:right;font-size:12.5px;font-variant-numeric:tabular-nums}
.undo{width:22px;height:22px;border-radius:5px;text-align:center;font-size:14px;color:${accent}}
.choice{position:relative}
.choice::after{content:"";position:absolute;top:50%;right:11px;width:6px;height:6px;margin-top:-5px;border:solid ${muted};border-width:0 1.5px 1.5px 0;transform:rotate(45deg);pointer-events:none}
select{appearance:none;display:block;width:100%;padding:4px 26px 4px 9px;border:${line};border-radius:${small};background:${colors.menu};cursor:pointer}
[type=range]{appearance:none;display:block;width:100%;height:20px;background:none;cursor:pointer}
/* Filled up to the middle of the handle, which stays inside the track at both ends. */
::-webkit-slider-runnable-track{height:4px;border-radius:2px;background:linear-gradient(${accent}, ${accent}) 0/calc(${HANDLE / 2}px + (100% - ${HANDLE}px) * var(--at)) 100% no-repeat ${faint}}
::-webkit-slider-thumb{appearance:none;width:${HANDLE}px;height:${HANDLE}px;margin-top:${(4 - HANDLE) / 2}px;border-radius:50%;background:${accent}}
[type=range]:focus-visible{outline:none}
[type=range]:focus-visible::-webkit-slider-thumb{box-shadow:0 0 0 2px ${colors.menu},0 0 0 4px ${accent}}
.accents{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.swatch{flex:none;width:22px;height:22px;border-radius:50%}
.accents input{width:26px;height:24px;padding:0;border:${line};border-radius:5px;background:none;cursor:pointer}
.accents ::-webkit-color-swatch-wrapper{padding:3px}
.accents ::-webkit-color-swatch{border:0;border-radius:2px}
.accents [aria-pressed=true]{outline-color:${colors.text};outline-offset:2px}
.accents [aria-pressed=false]:focus-visible{outline-color:${accent}}
.accents [aria-pressed=true]:focus-visible{box-shadow:0 0 0 4px ${colors.menu},0 0 0 5px ${accent}}
.end{margin-top:auto;padding-top:12px;text-align:right}
.quiet{padding:3px 0;color:${muted}}
.quiet:hover,.report:hover{color:${colors.text}}
.quiet[aria-disabled=true]{opacity:.5;cursor:default;color:${muted}}

.problem{flex:none;color:${muted}}
.problem:has([role=status]>:not(:empty)){padding:10px ${PAD}px;border-top:${line}}
.report{text-decoration:underline}

/* Windows contrast themes take away backgrounds and shadows. */
@media (forced-colors:active){
.tabs [aria-selected=true],.segments [aria-pressed=true]{forced-color-adjust:none;background:Highlight;color:HighlightText}
.switch i,.swatch,[type=range]{forced-color-adjust:none}
}
@media (prefers-reduced-motion:no-preference){.panel{animation:appear .12s ease-out}}
@keyframes appear{from{opacity:0;transform:translateY(4px)}}
`;
}
