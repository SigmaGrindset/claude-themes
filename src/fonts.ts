import { browser, type PublicPath } from 'wxt/browser';
import type { Look } from './settings';
import type { Family } from './themes/types';

export const fontStack: Record<Family, string> = {
  figtree: '"CT Figtree", system-ui, sans-serif',
  hanken: '"CT Hanken Grotesk", system-ui, sans-serif',
  instrument: '"CT Instrument Sans", system-ui, sans-serif',
  plexSans: '"CT Plex Sans", system-ui, sans-serif',
  literata: '"CT Literata", Georgia, serif',
  newsreader: '"CT Newsreader", Georgia, serif',
  plexMono: '"CT Plex Mono", ui-monospace, Consolas, monospace',
};
const SYSTEM_STACK = 'system-ui, sans-serif';

/** The families a look uses for body and display text. `null` is the computer's own font. */
function textFamilies({ font, theme }: Look): { body: Family | null; display: Family | null } {
  if (font === 'theme') return { body: theme.body, display: theme.display };
  const family = font === 'system' ? null : font === 'mono' ? 'plexMono' : font;
  return { body: family, display: family };
}

export function stacksFor(look: Look): { body: string; display: string; code: string } {
  const { body, display } = textFamilies(look);
  const stack = (family: Family | null) => (family ? fontStack[family] : SYSTEM_STACK);
  return { body: stack(body), display: stack(display), code: fontStack.plexMono };
}

export function familiesFor(look: Look): Family[] {
  const { body, display } = textFamilies(look);
  return [...new Set([body, display, 'plexMono' as const])].filter((family) => family !== null);
}

interface Files {
  /** File names are `<name>-<characters>-<cut>.woff2`. */
  name: string;
  cuts: { cut: string; style: 'normal' | 'italic'; weight: string }[];
  latin: string;
  latinExt: string;
}

const uprightAndItalic = (weight: string): Files['cuts'] => [
  { cut: 'wght-normal', style: 'normal', weight },
  { cut: 'wght-italic', style: 'italic', weight },
];

// Weights and character ranges come from the @fontsource packages the files were copied from.
const files: Record<Family, Files> = {
  figtree: {
    name: 'figtree',
    cuts: uprightAndItalic('300 900'),
    latin: 'U+D, U+20-7E, U+A0-AC, U+AE-FF, U+131, U+152-153, U+2C6, U+2DA, U+2DC, U+300-301, U+303-304, U+308, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2039-203A, U+2044, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215',
    latinExt: 'U+D, U+20, U+A0, U+100-113, U+116-127, U+12A-12B, U+12E-130, U+132-137, U+139-13E, U+141-148, U+14A-14D, U+150-151, U+154-161, U+164-165, U+16A-17E, U+1CD-1CE, U+218-21B, U+237, U+2C7, U+2DD, U+300-301, U+303-304, U+308, U+1E80-1E85, U+1E9E, U+1EF2-1EF3, U+2020, U+20B9',
  },
  hanken: {
    name: 'hanken-grotesk',
    cuts: uprightAndItalic('100 900'),
    latin: 'U+20-7E, U+A0-FF, U+131, U+152-153, U+1FA-1FB, U+2C6, U+2DA, U+2DC, U+300-304, U+308-30A, U+323, U+1EA0-1EA1, U+1EA4-1EAD, U+1EB8-1EB9, U+1EBE-1EC7, U+1ECC-1ECD, U+1ED0-1ED9, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2039-203A, U+2044, U+20AC, U+2122, U+2212, U+2215',
    latinExt: 'U+20, U+A0, U+100-130, U+132-151, U+154-17E, U+18F, U+192, U+19D, U+1A0-1A1, U+1AF-1B0, U+1CD-1D4, U+1E6-1E7, U+1EA-1EB, U+1FA-1FF, U+218-21B, U+232-233, U+237, U+259, U+272, U+2C7, U+2DD, U+2F5-2F6, U+300-301, U+303-304, U+308-309, U+323, U+1E20-1E21, U+1E44-1E45, U+1E80-1E85, U+1E9E, U+1EF2-1EF9, U+2020, U+20AB, U+20B1, U+20B3-20B4, U+20B8, U+20BD',
  },
  instrument: {
    name: 'instrument-sans',
    cuts: uprightAndItalic('400 700'),
    latin: 'U+20-7E, U+A0-A3, U+A5, U+A7-AB, U+AE-B0, U+B4, U+B6-B8, U+BA-BB, U+BF-FF, U+131, U+152-153, U+2C6, U+2DA, U+2DC, U+300-301, U+303-304, U+308, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2039-203A, U+20AC, U+2122, U+2191, U+2193, U+2212',
    latinExt: 'U+20, U+A0, U+100-107, U+10A-113, U+116-11B, U+11E-123, U+126-127, U+12A-12B, U+12E-130, U+132-133, U+136-137, U+139-13E, U+141-148, U+14A-14D, U+150-151, U+154-15B, U+15E-161, U+164-165, U+16A-17E, U+1CD-1CE, U+218-21B, U+237, U+2C7, U+2DD, U+300-301, U+303-304, U+308, U+1E80-1E85, U+1E9E, U+1EF2-1EF3',
  },
  plexSans: {
    name: 'ibm-plex-sans',
    cuts: uprightAndItalic('100 700'),
    latin: 'U+20-7E, U+A0-FF, U+131, U+152-153, U+1D5-1D8, U+1DB-1DC, U+1FA-1FB, U+2BB-2BC, U+2C6, U+2DA, U+2DC, U+300-304, U+308-30A, U+323, U+1EA0-1EA1, U+1EA4-1EAD, U+1EB8-1EB9, U+1EBE-1EC7, U+1ECC-1ECD, U+1ED0-1ED9, U+2002, U+2009, U+200B, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2032-2033, U+2039-203A, U+2044, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
    latinExt: 'U+20, U+A0, U+100-130, U+132-151, U+154-17F, U+18F, U+192, U+1A0-1A1, U+1AF-1B0, U+1CD-1DC, U+1FA-1FF, U+218-21B, U+237, U+259, U+2BC, U+2C7, U+2DD, U+300-301, U+303-304, U+308-309, U+323, U+1E80-1E85, U+1E9E, U+1EF2-1EF9, U+2020, U+20A1, U+20A4, U+20A6, U+20A8-20AB, U+20AD-20AE, U+20B1-20B2, U+20B4-20B5, U+20B8-20BA, U+20BD, U+20BF, U+2113',
  },
  literata: {
    name: 'literata',
    cuts: uprightAndItalic('200 900'),
    latin: 'U+20-7E, U+A0-FF, U+131, U+152-153, U+1D5-1D8, U+1DB-1DC, U+1FA-1FB, U+22A-22D, U+2BB-2BC, U+2C6, U+2DA, U+2DC, U+300-304, U+308-30A, U+323, U+327, U+1E08-1E09, U+1E2E-1E2F, U+1E4C-1E4F, U+1EA0-1EA1, U+1EA4-1EAD, U+1EB8-1EB9, U+1EBE-1EC7, U+1ECC-1ECD, U+1ED0-1ED9, U+2009, U+200B, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2032-2033, U+2039-203A, U+2044, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215',
    latinExt: 'U+20, U+A0, U+100-130, U+132-151, U+154-17E, U+18F, U+192, U+1A0-1A1, U+1AF-1B0, U+1C4-1DC, U+1E6-1E7, U+1EA-1EB, U+1FA-21B, U+22A-22D, U+230-233, U+237, U+251, U+259, U+261, U+2B9-2BA, U+2BC, U+2BE-2BF, U+2C7-2CC, U+2DD, U+300-301, U+303-304, U+308-309, U+323, U+1E08-1E09, U+1E0C-1E0F, U+1E14-1E17, U+1E1C-1E1D, U+1E20-1E21, U+1E24-1E25, U+1E2A-1E2B, U+1E2E-1E2F, U+1E36-1E3B, U+1E42-1E49, U+1E4C-1E53, U+1E5A-1E69, U+1E6C-1E6F, U+1E78-1E7B, U+1E80-1E85, U+1E8E-1E8F, U+1E92-1E93, U+1E97, U+1E9E, U+1EF2-1EF9, U+2020, U+20A1, U+20A3-20A4, U+20A6-20A7, U+20A9, U+20AB, U+20AD-20AE, U+20B1-20B2, U+20B4-20B5, U+20B8-20BA, U+20BC-20BD, U+2113',
  },
  newsreader: {
    name: 'newsreader',
    // The optical size cut, so large headings get the display shapes.
    cuts: [{ cut: 'opsz-normal', style: 'normal', weight: '200 800' }],
    latin: 'U+20-7E, U+A0-FF, U+131, U+152-153, U+1FA-1FB, U+22A-22D, U+2BC, U+2C6, U+2DA, U+2DC, U+300-304, U+308-30A, U+323, U+1EA0-1EA1, U+1EA4-1EAD, U+1EB8-1EB9, U+1EBE-1EC7, U+1ECC-1ECD, U+1ED0-1ED9, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2032-2033, U+2039-203A, U+2044, U+20AC, U+2122, U+2212, U+2215',
    latinExt: 'U+20, U+A0, U+100-130, U+134-148, U+14A-151, U+154-17E, U+18F, U+192, U+1A0-1A1, U+1AF-1B0, U+1C4-1CC, U+1E6-1E7, U+1EA-1EB, U+1FA-21B, U+22A-22D, U+230-233, U+237, U+259, U+2B9-2BA, U+2BC, U+2C7, U+2DD, U+300-301, U+303-304, U+308-309, U+323, U+1E80-1E85, U+1E9E, U+1EF2-1EF9, U+2020, U+20A1, U+20A3-20A4, U+20A6-20A7, U+20A9, U+20AB, U+20AD, U+20B1-20B2, U+20B5, U+20B9-20BA, U+20BC-20BD',
  },
  plexMono: {
    name: 'ibm-plex-mono',
    cuts: [
      { cut: '400-normal', style: 'normal', weight: '400' },
      { cut: '500-normal', style: 'normal', weight: '500' },
    ],
    latin: 'U+0, U+D, U+20-7E, U+A0-FF, U+131, U+152-153, U+1D5-1D8, U+1DB-1DC, U+1FA-1FB, U+2BB-2BC, U+2C6, U+2DA, U+2DC, U+300-304, U+308-30A, U+323, U+1EA0-1EA1, U+1EA4-1EAD, U+1EB8-1EB9, U+1EBE-1EC7, U+1ECC-1ECD, U+1ED0-1ED9, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2032-2033, U+2039-203A, U+2044, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215',
    latinExt: 'U+0, U+D, U+20, U+A0, U+100-130, U+132-151, U+154-17F, U+18F, U+192, U+1A0-1A1, U+1AF-1B0, U+1CD-1DC, U+1FA-1FF, U+218-21B, U+237, U+259, U+2BC, U+2C7, U+2DD, U+300-301, U+303-304, U+308-309, U+323, U+1E80-1E85, U+1E9E, U+1EF2-1EF9, U+2020, U+20A1, U+20A4, U+20A6, U+20A8-20AB, U+20AD-20AE, U+20B1-20B2, U+20B4-20B5, U+20B8-20BA, U+20BD, U+20BF, U+2113',
  },
};

/** The name a stack starts with, such as `CT Figtree`. */
const faceName = (family: Family) => /"(.+?)"/.exec(fontStack[family])![1]!;

type State = 'not used' | 'loading' | 'loaded' | 'failed';
const states = new Map<Family, State>();
const loads = new Map<Family, Promise<void>>();
const reported = new Set<Family>();

/** claude.ai only allows fonts from its own servers as files, but a font made from data is fine. */
async function loadFace(family: Family, file: string, descriptors: FontFaceDescriptors) {
  const response = await fetch(browser.runtime.getURL(`/fonts/${file}` as PublicPath));
  return new FontFace(faceName(family), await response.arrayBuffer(), descriptors).load();
}

/** A family is added as a whole, so a failed one can be tried again from the start. */
async function loadFamily(family: Family) {
  states.set(family, 'loading');
  try {
    const { name, cuts, latin, latinExt } = files[family];
    const faces = await Promise.all(
      cuts.flatMap(({ cut, style, weight }) => [
        loadFace(family, `${name}-latin-${cut}.woff2`, { style, weight, unicodeRange: latin }),
        loadFace(family, `${name}-latin-ext-${cut}.woff2`, { style, weight, unicodeRange: latinExt }),
      ]),
    );
    for (const face of faces) document.fonts.add(face);
    states.set(family, 'loaded');
  } catch (error) {
    states.set(family, 'failed');
    loads.delete(family);
    if (reported.has(family)) return;
    reported.add(family);
    console.error(`Claude themes could not load the font ${faceName(family)}. The next one in line shows instead.`, error);
  }
}

/** Never rejects: without a font, the next one in its stack shows. A family that failed is tried again on the next call. */
export async function loadFonts(families: Family[]): Promise<void> {
  await Promise.all(
    families.map((family) => {
      const load = loads.get(family) ?? loadFamily(family);
      loads.set(family, load);
      return load;
    }),
  );
}

export const fontStates = (): [name: string, state: State][] =>
  (Object.keys(fontStack) as Family[]).map((family) => [faceName(family), states.get(family) ?? 'not used']);
