import type { Guard } from '../guard';

type Child = Node | string;

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, properties: Partial<HTMLElementTagNameMap[K]> = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = Object.assign(document.createElement(tag), properties);
  element.append(...children);
  return element;
}

/** Makes buttons, and keeps an error in one of them away from the page. */
export const buttonsWith = (guard: Guard) => (className: string, onClick: () => void, ...children: Child[]): HTMLButtonElement => {
  const element = el('button', { className }, ...children);
  element.addEventListener('click', guard(onClick));
  return element;
};

/** Shows a button as one that does nothing now. Not with `disabled`, because then it would lose the focus, and the next key press would go to the page. */
export const grayOut = (button: HTMLButtonElement, gray: boolean) => void (button.ariaDisabled = `${gray}`);
export const isGray = (button: HTMLButtonElement) => button.ariaDisabled === 'true';
