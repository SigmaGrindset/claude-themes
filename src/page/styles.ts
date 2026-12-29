import type { Look } from '../settings';
import { h, ROOTS, ROOTS_MORE_CONTRAST } from './hooks';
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
    `${h.wrappers}{background-color:${colors.bg} !important}`,
    `${h.sidebar}{background-color:${colors.side} !important}`,
  ].join('\n');
}
