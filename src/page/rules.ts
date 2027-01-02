import { h } from './hooks';

export const important = (declarations: Record<string, string>) => Object.entries(declarations).map(([name, value]) => `${name}:${value} !important`).join(';');
export const inChat = (...parts: string[]) => parts.map((part) => `${h.chatPage} ${part}`).join();
export const onNewChat = (...parts: string[]) => parts.map((part) => `${h.newPage} ${part}`).join();

/** Parts inside that use the page color as their own take this one instead. */
export const pageColor = (color: string) => important({ '--cds-surface-1': color, '--cds-page-bg': color });
export const solid = (color: string) => `${important({ 'background-color': color })};${pageColor(color)}`;

/** claude.ai sets the weight of its variable fonts a second time, in a way that wins over `font-weight`. */
export const weight = (value: number) => important({ 'font-weight': `${value}`, 'font-variation-settings': `"wght" ${value}` });
export const px = (value: number) => `${+value.toFixed(2)}px`;
export const corners = (radius: number) => important({ 'border-radius': px(radius) });
