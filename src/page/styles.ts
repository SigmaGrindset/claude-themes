import type { Look } from '../settings';
import { CONTRAST_MORE, h, ROOTS } from './hooks';
import { MUTED_VARIABLES, variables } from './variables';

const declarations = (vars: Record<string, string>) => Object.entries(vars).map(([name, value]) => `${name}:${value} !important`).join(';');

export function styleSheet(look: Look): string {
  const { root, frame, codePage } = variables(look);
  const { colors, mode } = look.theme;
  const moreContrast = MUTED_VARIABLES.map((name) => `${name}:${colors.text} !important`).join(';');
  return [
    `${ROOTS}{${declarations(root)};color-scheme:${mode} !important}`,
    `:root${CONTRAST_MORE},.cds-root${CONTRAST_MORE},${CONTRAST_MORE} .cds-root{${moreContrast}}`,
    `${h.frame},${h.frameParts}{${declarations(frame)}}`,
    `${h.codePage}{${declarations(codePage)}}`,
    `${h.wrappers}{background-color:${colors.bg} !important}`,
    `${h.sidebar}{background-color:${colors.side} !important}`,
  ].join('\n');
}
