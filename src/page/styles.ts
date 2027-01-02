import type { Look } from '../settings';
import { JOINED_TITLE, TITLE_HEIGHT } from './frame';
import { CODE_TOKENS, h, ROOT, ROOT_WITH_SCENE, ROOT_WITH_TITLE, ROOT_WITHOUT_ENDS, ROOT_WITHOUT_TOP_END, ROOTS, ROOTS_MORE_CONTRAST } from './hooks';
import { layout } from './layouts';
import { NOT_ON_SCENE, onScene } from './material';
import { inChat } from './rules';
import { CHAT_MUTED, MUTED_VARIABLES, PANEL_MUTED, shades, variables } from './variables';

const declarations = (vars: Record<string, string>) => Object.entries(vars).map(([name, value]) => `${name}:${value} !important`).join(';');

/** claude.ai writes a color made for its own background on each part of the code, so what isn't known here gets the text color. */
function code(look: Look): string {
  const { colors } = look.theme;
  const tokens = shades(look).code;
  return [
    `${h.codeCard},${h.codeBlock}{background-color:${colors.code} !important}`,
    `${h.codeBlock}{color:${colors.text} !important}`,
    `${h.codeBlock} *{color:inherit !important}`,
    ...(Object.keys(CODE_TOKENS) as (keyof typeof CODE_TOKENS)[]).map((name) => `${h.codeBlock} ${CODE_TOKENS[name]}{color:${tokens[name]} !important}`),
  ].join('\n');
}

export function styleSheet(look: Look): string {
  const { root, frame, codePage } = variables(look);
  const { colors, mode } = look.theme;
  const moreContrast = [...MUTED_VARIABLES, CHAT_MUTED, PANEL_MUTED].map((name) => `${name}:${colors.text} !important`).join(';');
  return [
    `${ROOTS}{${declarations(root)};color-scheme:${mode} !important}`,
    `${ROOTS_MORE_CONTRAST}{${moreContrast}}`,
    `${h.frame},${h.frameParts}{${declarations(frame)}}`,
    `${h.codePage}{${declarations(codePage)}}`,
    `${ROOT}{background-color:${colors.bg} !important}`,
    // Not with `ROOT_WITH_SCENE` in front, because then Chrome looks for the wrappers in the whole chat for each part that a reply gets.
    `${h.wrappers}{background-color:var(--ct-wrappers, ${colors.bg}) !important}`,
    `${ROOT_WITH_SCENE}{--ct-scene:block;--ct-wrappers:transparent${look.material === 'solid' ? '' : `;${onScene(look)}`}}`,
    `${ROOT_WITHOUT_ENDS}{${NOT_ON_SCENE}}`,
    `${ROOT_WITH_TITLE}{${JOINED_TITLE}:${TITLE_HEIGHT}px}`,
    `${h.sidebar}{background-color:${colors.side} !important}`,
    code(look),
    layout(look),
    // Messages go on behind it then, and the joined surface is behind the messages.
    `${ROOT_WITHOUT_TOP_END} ${inChat(h.titleBar)}{background:${colors.side} !important}`,
  ].join('\n');
}
