import type { Look } from './settings';

/** What the sidebar, the title bar, your messages and the message box are made of. The user knows them as "Panels". */
export const MATERIALS = ['solid', 'tint', 'frost', 'glass', 'bare'] as const;
export type Material = (typeof MATERIALS)[number];

/** How much more of the scene shows through these parts than behind the text of a chat, which was measured for each theme. */
const MORE = { tint: 0.04, frost: 0.05, glass: 0.22 };
/** For a theme that has nothing behind the text of a chat to go by. */
const USUAL = 0.42;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** How much of the scene shows through these parts, from 0 to 1. In Bare that is all that is left of the calmer scene. */
export function shownBehind({ theme, material, behind }: Look): number {
  if (material === 'solid') return 0;
  if (material === 'bare') return 1 - theme.defaults.calm;
  return clamp((theme.defaults.through || USUAL) + MORE[material] + behind);
}

/** Whether the sidebar and the parts of the title bar are cards of their own. Without panels there is nothing to be a card. */
export const floats = ({ material, floating }: Look) => floating && material !== 'bare';

/** How much of the scene can show behind the text of a chat. In Bare that is all that is left of the calmer scene. */
export const mostThrough = ({ material, theme }: Look) => (material === 'bare' ? Math.round((1 - theme.defaults.calm) * 100) / 100 : 1);

/** The look as it is drawn. Bare has nothing behind its text, so the scene gets darker, or lighter in a light theme. The shade behind a chat gets thinner by as much, so a chat reads as before. */
export function calmed(look: Look): Look {
  if (look.material !== 'bare') return look;
  const left = 1 - look.theme.defaults.calm;
  return { ...look, dim: 1 - (1 - look.dim) * left, through: clamp(look.through / left) };
}
