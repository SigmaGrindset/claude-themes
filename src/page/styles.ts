import type { Look } from '../settings';
import { h } from './hooks';
import { MUTED_VARIABLES, variables } from './variables';

const declarations = (vars: Record<string, string>) => Object.entries(vars).map(([name, value]) => `${name}:${value} !important`).join(';');

export function styleSheet(look: Look): string {
  const { root, frame, codePage } = variables(look);
  const { colors, mode } = look.theme;
  const moreContrast = MUTED_VARIABLES.map((name) => `${name}:${colors.text} !important`).join(';');
  return [
    `:root,.cds-root{${declarations(root)};color-scheme:${mode} !important}`,
    `:root[data-cds-contrast=more],.cds-root[data-cds-contrast=more],[data-cds-contrast=more] .cds-root{${moreContrast}}`,
    `${h.frame},${h.frameParts}{${declarations(frame)}}`,
    `${h.codePage}{${declarations(codePage)}}`,
    `${h.wrappers}{background-color:${colors.bg} !important}`,
    `${h.sidebar}{background-color:${colors.side} !important}`,
  ].join('\n');
}
