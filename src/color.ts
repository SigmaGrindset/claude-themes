export type Hex = `#${string}`;
export type Rgb = readonly [number, number, number];

const BLACK: Rgb = [0, 0, 0];
const WHITE: Rgb = [255, 255, 255];

export function parseHex(hex: Hex): Rgb {
  let digits = hex.slice(1);
  if (digits.length === 3) digits = [...digits].map((d) => d + d).join('');
  const n = parseInt(digits.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function toHex(c: Rgb): Hex {
  const part = (v: number) => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, '0');
  return `#${part(c[0])}${part(c[1])}${part(c[2])}`;
}

export function mix(a: Rgb, b: Rgb, shareOfB: number): Rgb {
  return [0, 1, 2].map((i) => a[i]! + (b[i]! - a[i]!) * shareOfB) as unknown as Rgb;
}

export function luminance(c: Rgb): number {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: Rgb, b: Rgb): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Smallest 1% step from `from` toward `to` that reaches `min` on every surface, or null. */
function stepToward(from: Rgb, to: Rgb, surfaces: Rgb[], min: number): number | null {
  for (let step = 1; step <= 100; step++) {
    const c = mix(from, to, step / 100);
    if (surfaces.every((s) => contrast(toRounded(c), s) >= min)) return step;
  }
  return null;
}

const toRounded = (c: Rgb): Rgb => parseHex(toHex(c));

export function readable(color: Hex, surfaces: Hex[], min = 4.5): Hex {
  const c = parseHex(color);
  const s = surfaces.map(parseHex);
  if (s.every((x) => contrast(c, x) >= min)) return color;
  const toBlack = stepToward(c, BLACK, s, min);
  const toWhite = stepToward(c, WHITE, s, min);
  if (toBlack !== null && (toWhite === null || toBlack <= toWhite)) return toHex(mix(c, BLACK, toBlack / 100));
  if (toWhite !== null) return toHex(mix(c, WHITE, toWhite / 100));
  const worst = (end: Rgb) => Math.min(...s.map((x) => contrast(end, x)));
  return worst(BLACK) >= worst(WHITE) ? '#000000' : '#ffffff';
}

export function textOn(fill: Hex, preferred: Hex): Hex {
  const f = parseHex(fill);
  if (contrast(parseHex(preferred), f) >= 4.5) return preferred;
  return contrast(WHITE, f) >= contrast(BLACK, f) ? '#ffffff' : '#000000';
}
