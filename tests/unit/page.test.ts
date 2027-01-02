import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGuard } from '../../src/guard';
import { createPage } from '../../src/page/page';
import { resolve } from '../../src/settings';
import type { SceneView } from '../../src/scenes/types';
import type { Settings } from '../../src/settings';

const player = vi.hoisted(() => ({ show: vi.fn<(view: SceneView | null) => void>(), dispose: vi.fn() }));
vi.mock('../../src/scenes/player', () => ({ createPlayer: () => player }));
const loadFonts = vi.hoisted(() => vi.fn<(families: string[]) => Promise<void>>(() => Promise.resolve()));
vi.mock('../../src/fonts', async (original) => ({ ...(await original<object>()), loadFonts }));

class FakeSheet {
  static replaced = 0;
  text = '';
  replaceSync(text: string) {
    FakeSheet.replaced++;
    this.text = text;
  }
}

class FakeObserver {
  observe() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

let attributes: Map<string, string>;
let doc: { adoptedStyleSheets: FakeSheet[]; documentElement: object };

beforeEach(() => {
  attributes = new Map([['data-mode', 'dark']]);
  doc = {
    adoptedStyleSheets: [],
    documentElement: {
      getAttribute: (name: string) => attributes.get(name) ?? null,
      setAttribute: (name: string, value: string) => void attributes.set(name, value),
      removeAttribute: (name: string) => void attributes.delete(name),
    },
  };
  FakeSheet.replaced = 0;
  vi.clearAllMocks();
  vi.stubGlobal('document', doc);
  vi.stubGlobal('CSSStyleSheet', FakeSheet);
  vi.stubGlobal('MutationObserver', FakeObserver);
  vi.stubGlobal('ResizeObserver', FakeObserver);
  vi.stubGlobal('addEventListener', () => {});
});
afterEach(() => vi.unstubAllGlobals());

const look = (tweaks: Settings['tweaks'] = {}) => resolve({ on: true, theme: 'paper', material: 'solid', floating: false, tweaks }, false)!;

describe('page', () => {
  it('replaces the text only when it changed', () => {
    const page = createPage(createGuard(() => {}));
    page.show(look());
    page.show(look());
    expect(FakeSheet.replaced).toBe(1);
    page.show(look({ paper: { accent: '#a8482c' } }));
    expect(FakeSheet.replaced).toBe(2);
    expect(doc.adoptedStyleSheets).toHaveLength(1);
  });

  it('shows nothing and puts everything back for null', () => {
    const page = createPage(createGuard(() => {}));
    page.show(look());
    expect(attributes.get('data-ct')).toBe('paper');
    expect(attributes.get('data-mode')).toBe('light');
    const [sheet] = doc.adoptedStyleSheets;
    const { text } = sheet!;
    expect(text).not.toBe('');
    page.show(null);
    expect(doc.adoptedStyleSheets).toHaveLength(0);
    expect(sheet!.text).toBe('');
    expect([...attributes]).toEqual([['data-mode', 'dark']]);
    page.show(look());
    expect(doc.adoptedStyleSheets).toEqual([sheet]);
    expect(sheet!.text).toBe(text);
  });

  it('shows nothing after dispose', () => {
    const page = createPage(createGuard(() => {}));
    page.show(look());
    page.dispose();
    expect(doc.adoptedStyleSheets).toHaveLength(0);
    page.show(look());
    expect(doc.adoptedStyleSheets).toHaveLength(0);
    expect([...attributes]).toEqual([['data-mode', 'dark']]);
  });

  it('gives the player the scene in the theme colors, and light or dark by the theme', () => {
    const page = createPage(createGuard(() => {}));
    page.show(look({ paper: { scene: 'dunes', accent: '#a8482c', dim: 0.3, motion: 2 } }));
    const colors = { bg: [207, 220, 226], text: [29, 52, 72], accent: [168, 72, 44], light: true };
    expect(player.show).toHaveBeenLastCalledWith({ scene: 'dunes', colors, dim: 0.3, motion: 2 });
    const paper = look();
    page.show({ ...paper, theme: { ...paper.theme, mode: 'dark' } });
    expect(player.show.mock.lastCall![0]).toMatchObject({ scene: 'paper', colors: { light: false }, dim: 0, motion: 0 });
  });

  it('calms the scene in bare, which has nothing behind its text, and only once', () => {
    const page = createPage(createGuard(() => {}));
    page.show({ ...look(), material: 'bare', dim: 0.2 });
    expect(player.show.mock.lastCall![0]!.dim).toBeCloseTo(1 - 0.8 * 0.75, 5);
  });

  it('asks for the fonts of the look, and for none on Off', () => {
    const page = createPage(createGuard(() => {}));
    page.show(null);
    expect(loadFonts).not.toHaveBeenCalled();
    page.show(look({ paper: { font: 'literata' } }));
    expect(loadFonts.mock.lastCall![0]).toEqual(['literata', 'plexMono']);
  });

  it('stops the player on Off, and ends it on dispose', () => {
    const page = createPage(createGuard(() => {}));
    page.show(look());
    page.show(null);
    expect(player.show).toHaveBeenLastCalledWith(null);
    expect(player.dispose).not.toHaveBeenCalled();
    page.dispose();
    expect(player.dispose).toHaveBeenCalledTimes(1);
  });
});
