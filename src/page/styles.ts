import type { Look } from '../settings';
import { h, ROOT, ROOT_WITH_SCENE, ROOTS, ROOTS_MORE_CONTRAST } from './hooks';
import { layout } from './layouts';
import { MUTED_VARIABLES, variables } from './variables';

const declarations = (vars: Record<string, string>) => Object.entries(vars).map(([name, value]) => `${name}:${value} !important`).join(';');

export function styleSheet(look: Look): string {
  const { root, frame, codePage } = variables(look);
  const { colors, mode } = look.theme;
  const moreContrast = MUTED_VARIABLES.map((name) => `${name}:${colors.text} !important`).join(';');
  return [
    `${ROOTS}{${declarations(root)};color-scheme:${mode} !important}`,
    `${ROOTS_MORE_CONTRAST}{${moreContrast}}`,
    `${h.frame},${h.frameParts}{${declarations(frame)}}`,
    `${h.codePage}{${declarations(codePage)}}`,
    `${ROOT},${h.wrappers}{background-color:${colors.bg} !important}`,
    `${ROOT_WITH_SCENE} ${h.wrappers}{background-color:transparent !important}`,
    `${ROOT_WITH_SCENE}{--ct-scene:block}`,
    `${h.sidebar}{background-color:${colors.side} !important}`,
    layout(look),
  ].join('\n');
}
