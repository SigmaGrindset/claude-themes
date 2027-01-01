import type { Look } from '../settings';
import { CODE_TOKENS, h, ROOT, ROOT_WITH_SCENE, ROOT_WITHOUT_TITLE, ROOTS, ROOTS_MORE_CONTRAST } from './hooks';
import { JOINED_TITLE, layout, TITLE_HEIGHT } from './layouts';
import { CHAT_MUTED, MUTED_VARIABLES, shades, variables } from './variables';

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
  const moreContrast = [...MUTED_VARIABLES, CHAT_MUTED].map((name) => `${name}:${colors.text} !important`).join(';');
  const withScene = '--ct-scene:block;--ct-wrappers:transparent';
  return [
    `${ROOTS}{${declarations(root)};color-scheme:${mode} !important}`,
    `${ROOTS_MORE_CONTRAST}{${moreContrast}}`,
    `${h.frame},${h.frameParts}{${declarations(frame)}}`,
    `${h.codePage}{${declarations(codePage)}}`,
    `${ROOT}{background-color:${colors.bg} !important}`,
    // Not with `ROOT_WITH_SCENE` in front, because then Chrome looks for the wrappers in the whole chat for each part that a reply gets.
    `${h.wrappers}{background-color:var(--ct-wrappers, ${colors.bg}) !important}`,
    `${ROOT_WITH_SCENE.chat}{${withScene};${JOINED_TITLE}:${TITLE_HEIGHT}px}`,
    `${ROOT_WITHOUT_TITLE}{${JOINED_TITLE}:0px !important}`,
    `${ROOT_WITH_SCENE.new}{${withScene}}`,
    `${h.sidebar}{background-color:${colors.side} !important}`,
    code(look),
    layout(look),
  ].join('\n');
}
