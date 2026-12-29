import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createGuard } from '../../src/guard';
import { createPage } from '../../src/page/page';
import { resolve } from '../../src/settings';
import type { Settings } from '../../src/settings';

class FakeSheet {
  static replaced = 0;
  replaceSync() {
    FakeSheet.replaced++;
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
let doc: { adoptedStyleSheets: unknown[]; documentElement: object };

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
  vi.stubGlobal('document', doc);
  vi.stubGlobal('CSSStyleSheet', FakeSheet);
  vi.stubGlobal('MutationObserver', FakeObserver);
});
afterEach(() => vi.unstubAllGlobals());

const look = (tweaks: Settings['tweaks'] = {}) => resolve({ on: true, theme: 'paper', tweaks }, false)!;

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
    page.show(null);
    expect(doc.adoptedStyleSheets).toHaveLength(0);
    expect([...attributes]).toEqual([['data-mode', 'dark']]);
    page.show(look());
    expect(doc.adoptedStyleSheets).toHaveLength(1);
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
});
