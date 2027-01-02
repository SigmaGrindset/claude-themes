import { fontStates } from '../fonts';
import { PANEL_ID } from '../panel/panel';
import { CANVAS_ID, STARS_ID } from '../scenes/player';
import { CODE_CLASS, h, hooks, MAIN_AREA, MESSAGE, MESSAGE_EDITORS, REPORTED_VALUES } from './hooks';

const FILE_NAME = 'claude-themes-report.txt';
const STYLES = [
  'background-color', 'background-image', 'display', 'position', 'overflow', 'width', 'height', 'max-width', 'padding', 'margin', 'gap', 'z-index',
  'isolation', 'contain', 'container-type', 'container-name', 'backdrop-filter', 'mask-image', 'box-shadow',
];
const HIDDEN = '(hidden)';
/** The floating shape makes cards of these, and depends on how they are nested. */
const INSIDE = [['the title bar', `${h.titleBar} > *, ${h.titleBar} > * > *`], ['the sidebar', `${h.sidebar} > *`]] as const;

/** Runs `read` on the page without our styles, or returns null if they aren't on it. */
type WithoutTheme = <T>(read: () => T) => T | null;

// The report never reads text. What it does read can still carry a title, a file name or an address, so everything
// goes through one of these, and what doesn't look like claude.ai's own code is left out.

/** A name with a dash, or one the browser doesn't know, comes from another extension or from a message. */
const tagName = (el: Element) => (/^[a-z][a-z0-9]*$/i.test(el.localName) && !(el instanceof HTMLUnknownElement) ? el.localName : '(custom element)');

/** A code block's language is whatever a message put after the backticks, and brackets can hold any text. */
const className = (name: string) => {
  const short = name.replace(/\[.*\]/g, '[]').replace(/\(.*\)/g, '()').replace(/^((?:.*:)?lang(?:uage)?-).*/i, '$1*');
  return /^@?[\w:/.%!*()[\]-]{1,60}$/.test(short) && !/[0-9a-f]{8}-|\d{6}/i.test(short) ? short : HIDDEN;
};

// The names highlight.js and Prism give the parts of code.
const TOKEN_CLASS = new RegExp(
  `^(token|hljs|hljs-[a-z_-]+|${[
    'comment prolog doctype cdata punctuation namespace property tag boolean number constant symbol deleted inserted selector attr-name attr-value',
    'string char builtin operator entity url atrule keyword function class-name regex important variable bold italic parameter template-string',
    'interpolation template-punctuation decorator annotation function_ class_ inherited__ invoke__ language_ constant_',
  ].join(' ').replaceAll(' ', '|')})$`,
);

/** In and around a code block any other class can be the language, so only known ones are shown there. */
const inOrAroundCode = (el: Element) => el.closest(h.codeBlock) !== null || (el.closest(MESSAGE) !== null && el.querySelector(h.codeBlock) !== null);
const classNames = (el: Element): string[] => {
  const names = [...el.classList].map(className);
  const shown = inOrAroundCode(el) ? names.map((name) => (CODE_CLASS.test(name) || TOKEN_CLASS.test(name) || /^lang(uage)?-\*$/.test(name) ? name : HIDDEN)) : names;
  return [...new Set(shown)];
};

const attributeName = (name: string) => (/^data-[a-z0-9-]{1,40}$/.test(name) ? name : HIDDEN);

/** claude.ai's own values are plain words. A file name or an id has a dot, a space or a digit. */
const attributeValue = (value: string) => (/^[a-z_-]{1,40}$/i.test(value) ? value : HIDDEN);

/** Text and addresses in a computed style always come in quotes. */
const styleValue = (value: string) => (/["']/.test(value) ? HIDDEN : value);
/** A page can make these up, so they are held to the same rule as attributes. */
const containerName = (value: string) => value.split(' ').map(attributeValue).join(' ');

/** The browser only keeps a real color, but accepts any words inside a function such as `var()`. */
const PLAIN_COLOR = /^([a-z]*|(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([\w\s.,%/+-]+\)|var\(--[\w-]{1,40}\))$/i;
const inlineColor = (value: string) => (PLAIN_COLOR.test(value) ? value : HIDDEN);

function describe(el: Element): string {
  const classes = classNames(el).map((name) => `.${name}`).join('');
  const attributes = el
    .getAttributeNames()
    .filter((name) => name.startsWith('data-') || REPORTED_VALUES.includes(name))
    .sort()
    .map((name) => (REPORTED_VALUES.includes(name) ? `${name}=${attributeValue(el.getAttribute(name)!)}` : attributeName(name)));
  return `${tagName(el)}${classes}${attributes.length ? ` [${attributes.join(' ')}]` : ''}`;
}

/** The value of each of `STYLES`, in that order. */
type Values = Map<Element, string[]>;

function readValues(elements: Iterable<Element>): Values {
  return new Map(
    [...elements].map((el) => {
      const computed = getComputedStyle(el);
      return [el, STYLES.map((name) => computed.getPropertyValue(name))];
    }),
  );
}

const list = (values: string[], shown: (i: number) => boolean = () => true) =>
  STYLES.flatMap((name, i) => (shown(i) ? [`${name}: ${(name === 'container-name' ? containerName : styleValue)(values[i]!)}`] : [])).join('; ');

/** Describes an element and everything it is inside of, up to `<html>`. What was described before is only named by its number. */
function createDescriber(now: Values, withoutTheme: Values | null) {
  const numbers = new Map<Element, number>();
  return (el: Element): string[] => {
    const lines: string[] = [];
    for (let at: Element | null = el; at; at = at.parentElement) {
      const known = numbers.get(at);
      if (known) return [...lines, `  ${known}. ${tagName(at)}, above`];
      numbers.set(at, numbers.size + 1);
      const values = now.get(at)!;
      const own = withoutTheme?.get(at) ?? values;
      lines.push(`  ${numbers.size}. ${describe(at)}`, `     ${list(values)}`);
      if (own.some((value, i) => value !== values[i])) lines.push(`     without the theme: ${list(own, (i) => own[i] !== values[i])}`);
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
  const classes = new Set(tokens.flatMap(classNames));
  const colors = new Set(tokens.map((token) => inlineColor(token.style.color)).filter(Boolean));
  return [`  classes: ${[...classes].join(', ') || 'none'}`, `  colors: ${[...colors].join(', ') || 'none'}`];
}

/** The page's structure and layout as text, so claude.ai's changes can be followed. It holds no page text, names or addresses. */
export function pageReport(withoutTheme: WithoutTheme): string {
  const root = document.documentElement;
  const found = Object.entries(hooks).map(([name, { selector }]) => ({ name, elements: [...document.querySelectorAll(selector)] }));
  const editors = [...document.querySelectorAll(MESSAGE_EDITORS)];
  const covering = covers();
  const parts = INSIDE.map(([name, selector]) => ({ name, elements: [...document.querySelectorAll(selector)] }));

  const described = new Set<Element>();
  for (const el of [...found.flatMap(({ elements }) => elements.slice(0, 1)), ...parts.flatMap(({ elements }) => elements), ...editors, ...covering]) {
    for (let at: Element | null = el; at; at = at.parentElement) described.add(at);
  }
  const now = readValues(described);
  const own = withoutTheme(() => readValues(described));
  const describeOnce = createDescriber(now, own);

  return [
    'Claude themes page report',
    'The structure and layout of the page, without its text.',
    ...(own ? ['"without the theme" gives claude.ai\'s own values where they differ, in the light or dark mode the theme has set.'] : []),
    '',
    `Themes: ${root.hasAttribute('data-ct') ? 'on' : 'off'}`,
    `Window: ${innerWidth} x ${innerHeight}, pixel ratio ${devicePixelRatio}`,
    `Inside html: ${[...root.children].map((el) => tagName(el) + ([CANVAS_ID, STARS_ID, PANEL_ID].includes(el.id) ? `#${el.id}` : '')).join(', ')}`,
    '',
    'Fonts',
    ...fontStates().map(([name, state]) => `  ${name}: ${state}`),
    '',
    ...found.flatMap(({ name, elements }) => [`${name}: ${elements.length} ${elements.length === 1 ? 'match' : 'matches'}`, ...elements.slice(0, 1).flatMap(describeOnce), '']),
    ...parts.flatMap(({ name, elements }) => [`Inside ${name}: ${elements.length}`, ...elements.flatMap(describeOnce), '']),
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

export function saveReport(withoutTheme: WithoutTheme) {
  const url = URL.createObjectURL(new Blob([pageReport(withoutTheme)], { type: 'text/plain' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = FILE_NAME;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
