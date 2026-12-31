import { stacksFor } from '../fonts';
import { shades } from '../page/variables';
import type { Look } from '../settings';
import { EDGE } from './button';

/** The button lies above the page, but under claude.ai's menus and under a sidebar that shows over the page. */
const BUTTON_LEVEL = 1;
/** The panel lies above everything. */
const PANEL_LEVEL = 2147483647;
/** How large the handle of a slider is, in px. */
const HANDLE = 14;
/** How far the marks around a chosen theme with the focus reach out, in px. */
const MARK_ROOM = 4;

/** The styles inside our shadow root, in the colors of `look`. Only the rules for the host have to win against the page. */
export function panelStyles(look: Look): string {
  const { colors, mode, radius, radiusSmall } = look.theme;
  // A custom accent can be any color, and this version of it shows on the panel.
  const { muted, accentText: accent } = shades(look);
  const line = `1px solid ${colors.line}`;
  /** For the parts of a control that nothing has to read. */
  const faint = `color-mix(in srgb, ${colors.text} 22%, ${colors.menu})`;
  const small = `${Math.min(radiusSmall, 8)}px`;
  return `
:host{all:initial !important;position:fixed !important;z-index:${BUTTON_LEVEL} !important;color-scheme:${mode} !important}
:host([data-open]){z-index:${PANEL_LEVEL} !important}
*{box-sizing:border-box;margin:0}
[hidden]{display:none !important}
button,select{font:inherit;color:inherit}
button{padding:0;border:0;background:none;text-align:left;cursor:pointer}
:focus-visible{outline:2px solid ${accent};outline-offset:2px}

.open,.panel{position:fixed;right:${EDGE}px;bottom:${EDGE}px;border:${line};background:${colors.menu};color:${colors.text};font:400 14.5px/21px ${stacksFor(look).body}}
.open{padding:6px 13px;border-radius:${radiusSmall}px;font-weight:500;white-space:nowrap;visibility:hidden}
.panel{display:flex;flex-direction:column;width:min(328px, 100% - ${2 * EDGE}px);max-height:calc(100% - ${2 * EDGE}px);padding:14px;border-radius:${Math.min(radius, 12)}px;box-shadow:0 22px 50px -22px rgb(0 0 0/.6);font-size:13.5px;line-height:20px}
.open:hover,.theme:hover,.off:hover,select:hover{background:linear-gradient(${colors.hover}, ${colors.hover}) ${colors.menu}}

/* The panel only scrolls as a whole where the themes would get too little room. */
.panel,.themes{overflow:hidden auto;scrollbar-width:thin;scrollbar-color:${faint} transparent}
.panel>*{flex:none}
.themes{display:grid;grid-template-columns:repeat(3, minmax(0, 1fr));grid-auto-rows:max-content;gap:8px;flex:0 1 auto;min-height:178px;max-height:400px;margin:-${MARK_ROOM}px;padding:${MARK_ROOM}px}
.theme,.off{overflow:hidden;border:${line};border-radius:${small};font-weight:500}
.theme{font-size:12px;line-height:18px}
.theme canvas{display:block;width:100%;height:50px}
.theme span{display:block;overflow:hidden;padding:4px 6px 5px;text-overflow:ellipsis;white-space:nowrap}
.off{width:100%;margin:12px 0 14px;padding:6px 9px;text-align:center}
[aria-pressed=true]{outline:2px solid ${accent};outline-offset:1px}
[aria-pressed=false]:focus-visible{outline-color:${colors.text}}
[aria-pressed=true]:focus-visible{box-shadow:0 0 0 3px ${colors.menu},0 0 0 4px ${colors.text}}

.row{display:grid;grid-template-columns:92px minmax(0, 1fr);gap:10px;align-items:center;min-height:36px}
.row>:first-child,.note{color:${muted}}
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

.note{margin-bottom:14px}
.problem{color:${muted}}
.problem:has([role=status]>:not(:empty)){margin-top:10px}
.foot{display:flex;justify-content:space-between;margin-top:10px;padding-top:11px;border-top:${line}}
.quiet{padding:3px 0;color:${muted}}
.report{padding:0;text-decoration:underline}
.quiet:hover{color:${colors.text}}
.quiet[aria-disabled=true]{opacity:.5;cursor:default;color:${muted}}

@media (prefers-reduced-motion:no-preference){.panel{animation:appear .12s ease-out}}
@keyframes appear{from{opacity:0;transform:translateY(4px)}}
`;
}
