import { fontStates } from '../fonts';
import { CANVAS_ID } from '../scenes/player';
import { h, hooks, MAIN_AREA, MESSAGE_EDITORS, REPORTED_VALUES } from './hooks';

const FILE_NAME = 'claude-themes-report.txt';
const STYLES = ['background-color', 'background-image', 'position', 'overflow', 'width', 'max-width', 'padding', 'margin', 'gap', 'z-index', 'isolation', 'contain', 'backdrop-filter'];
const HIDDEN = '(hidden)';

// The report never reads text. What it does read can still carry a title, a file name or an address, so everything
// goes through one of these, and what doesn't look like claude.ai's own code is left out.

/** A name with a dash, or one the browser doesn't know, comes from another extension or from a message. */
const tagName = (el: Element) => (/^[a-z][a-z0-9]*$/i.test(el.localName) && !(el instanceof HTMLUnknownElement) ? el.localName : '(custom element)');

/** A code block's language is whatever a message put after the backticks, and brackets can hold any text. */
const className = (name: string) => {
  const short = name.replace(/\[.*\]/g, '[]').replace(/\(.*\)/g, '()').replace(/^((?:.*:)?lang(?:uage)?-).*/i, '$1*');
  return /^@?[\w:/.%!*()[\]-]{1,60}$/.test(short) && !/[0-9a-f]{8}-|\d{6}/i.test(short) ? short : HIDDEN;
};

const attributeName = (name: string) => (/^data-[a-z0-9-]{1,40}$/.test(name) ? name : HIDDEN);

/** claude.ai's own values are plain words. A file name or an id has a dot, a space or a digit. */
const attributeValue = (value: string) => (/^[a-z_-]{1,40}$/i.test(value) ? value : HIDDEN);

/** Text and addresses in a computed style always come in quotes. */
const styleValue = (value: string) => (/["']/.test(value) ? HIDDEN : value);

/** The browser only keeps a real color, but accepts any words inside a function such as `var()`. */
const PLAIN_COLOR = /^([a-z]*|(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([\w\s.,%/+-]+\)|var\(--[\w-]{1,40}\))$/i;
const inlineColor = (value: string) => (PLAIN_COLOR.test(value) ? value : HIDDEN);

function describe(el: Element): string {
  const classes = [...el.classList].map((name) => `.${className(name)}`).join('');
  const attributes = el
    .getAttributeNames()
    .filter((name) => name.startsWith('data-') || REPORTED_VALUES.includes(name))
    .sort()
    .map((name) => (REPORTED_VALUES.includes(name) ? `${name}=${attributeValue(el.getAttribute(name)!)}` : attributeName(name)));
  return `${tagName(el)}${classes}${attributes.length ? ` [${attributes.join(' ')}]` : ''}`;
}

const styles = (el: Element) => {
  const computed = getComputedStyle(el);
  return STYLES.map((name) => `${name}: ${styleValue(computed.getPropertyValue(name))}`).join('; ');
};

/** Describes an element and everything it is inside of, up to `<html>`. What was described before is only named by its number. */
function createDescriber() {
  const numbers = new Map<Element, number>();
  return (el: Element): string[] => {
    const lines: string[] = [];
    for (let at: Element | null = el; at; at = at.parentElement) {
      const known = numbers.get(at);
      if (known) return [...lines, `  ${known}. ${tagName(at)}, above`];
      numbers.set(at, numbers.size + 1);
      lines.push(`  ${numbers.size}. ${describe(at)}`, `     ${styles(at)}`);
    }
    return lines;
  };
}

const isOpaque = (color: string) => !/^rgba\(|\/ /.test(color);

/** Elements with a solid color over more than a quarter of the main area. On a page with a scene, they would hide it. */
function covers(): Element[] {
  const main = MAIN_AREA.map((selector) => document.querySelector(selector)).find((el) => el !== null);
  const area = main?.getBoundingClientRect() ?? new DOMRect(0, 0, innerWidth, innerHeight);
  return [...document.querySelectorAll('body, body *')].filter((el) => {
    const box = el.getBoundingClientRect();
    const width = Math.min(box.right, area.right) - Math.max(box.left, area.left);
    const height = Math.min(box.bottom, area.bottom) - Math.max(box.top, area.top);
    if (width <= 0 || height <= 0 || width * height <= (area.width * area.height) / 4) return false;
    return isOpaque(getComputedStyle(el).backgroundColor) && el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  });
}

function codeTokens(): string[] {
  const tokens = [...(document.querySelector(h.codeBlock)?.querySelectorAll<HTMLElement>('span') ?? [])];
  const classes = new Set(tokens.flatMap((token) => [...token.classList].map(className)));
  const colors = new Set(tokens.map((token) => inlineColor(token.style.color)).filter(Boolean));
  return [`  classes: ${[...classes].join(', ') || 'none'}`, `  colors: ${[...colors].join(', ') || 'none'}`];
}

/** The page's structure and layout as text, so claude.ai's changes can be followed. It holds no page text, names or addresses. */
export function pageReport(): string {
  const root = document.documentElement;
  const describeOnce = createDescriber();
  const editors = [...document.querySelectorAll(MESSAGE_EDITORS)];
  const matches = (count: number) => `${count} ${count === 1 ? 'match' : 'matches'}`;

  const found = Object.entries(hooks).map(([name, { selector }]) => {
    const elements = document.querySelectorAll(selector);
    return [`${name}: ${matches(elements.length)}`, ...(elements[0] ? describeOnce(elements[0]) : []), ''];
  });
  const covering = covers();
  return [
    'Claude themes page report',
    'The structure and layout of the page, without its text.',
    '',
    `Themes: ${root.hasAttribute('data-ct') ? 'on' : 'off'}`,
    `Window: ${innerWidth} x ${innerHeight}, pixel ratio ${devicePixelRatio}`,
    `Inside html: ${[...root.children].map((el) => tagName(el) + (el.id === CANVAS_ID ? `#${CANVAS_ID}` : '')).join(', ')}`,
    '',
    'Fonts',
    ...fontStates().map(([name, state]) => `  ${name}: ${state}`),
    '',
    ...found.flat(),
    `Text editors in messages: ${editors.length}`,
    ...editors.flatMap(describeOnce),
    '',
    `Opaque over more than a quarter of the main area: ${covering.length}`,
    ...covering.flatMap(describeOnce),
    '',
    'Code tokens in the first code block',
    ...codeTokens(),
    '',
  ].join('\n');
}

export function saveReport() {
  const url = URL.createObjectURL(new Blob([pageReport()], { type: 'text/plain' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = FILE_NAME;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
