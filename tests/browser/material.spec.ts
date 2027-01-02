import { calmed, type Material } from '../../src/material';
import { LOST } from '../../src/page/hooks';
import { shades } from '../../src/page/variables';
import { themes } from '../../src/themes';
import { test, expect, expectBlend, LAYOUT_THEMES, longChat, pixels, RENAMED, rgb, rowHtml, type Message, type PageOptions } from './claude';
import { behindChat, BOX, boxOf, css, expectEndsAboveBox, HOLDER, insideOf, LIST, look, openPanels, over, pageColor, paintTall, pixel, rowsOfTall, SCROLLER, scrollTo, SIDEBAR, TALL, TITLE } from './panels';

test.describe.configure({ timeout: 90_000 });

const SEE_THROUGH = ['tint', 'frost', 'glass', 'bare'] as const satisfies Material[];
const BUBBLE = '.cds-message-bubble';
const BELOW_BOX = '[data-below-box] > div > div:not(:empty)';
const TEXTBOX = '[role=textbox]';
const NOTHING = 'rgba(0, 0, 0, 0)';

for (const theme of LAYOUT_THEMES) {
  const { colors } = themes[theme];

  test(`in Tint, ${theme} lets the background show through the sidebar, the title bar, the message box and your messages`, async ({ claude }) => {
    const { page } = claude;
    await openPanels(claude, theme, { material: 'tint' });
    expectBlend([await pixel(page, 200, 600)], over(colors.side, pageColor(theme), theme), 2);
    expectBlend([await pixel(page, 800, 20)], over(colors.side, pageColor(theme), theme), 2);
    expectBlend([await insideOf(page, BOX)], over(colors.field, behindChat(theme), theme), 2);
    const bubble = await insideOf(page, BUBBLE);
    expectBlend([bubble], colors.user ? over(colors.user, behindChat(theme), theme) : behindChat(theme), 2);
  });

  test(`in Tint, ${theme} lets the background show through the message box and the section below it on New chat`, async ({ claude }) => {
    const { page } = claude;
    await openPanels(claude, theme, { material: 'tint', kind: 'new' });
    for (const part of [BOX, BELOW_BOX]) expectBlend([await insideOf(page, part)], over(colors.field, pageColor(theme), theme), 2);
  });

  for (const material of SEE_THROUGH) {
    test(`no message shows through the title bar or the message box of ${theme} in ${material}`, async ({ claude }) => {
      const { page } = claude;
      await openPanels(claude, theme, { material, options: { messages: TALL } });
      await scrollTo(page, 0.5);
      await expectEndsAboveBox(page);
      const { y } = await boxOf(page, BOX);
      const title = await boxOf(page, TITLE);
      const seen = async () => [
        await pixels(page, { x: SIDEBAR + 10, y: 0, width: 1100, height: title.y + title.height }),
        await pixels(page, { x: SIDEBAR + 10, y, width: 1100, height: 800 - y }),
      ].flat(2).map(rgb);
      const before = await seen();
      await paintTall(page, 'rgb(0, 255, 0)');
      const after = await seen();
      // Whatever color the message has, these parts look the same. Glass makes colors stronger, and with them what is rounded.
      const changed = before.filter((color, i) => color.some((value, channel) => Math.abs(value - after[i]![channel]!) > 2));
      expect(changed).toEqual([]);
    });
  }

  test(`the window never scrolls sideways in ${theme} in Tint`, async ({ claude }) => {
    const { page } = claude;
    await openPanels(claude, theme, { material: 'tint' });
    for (const part of ['html', 'body', '[data-frame-hosted]']) expect(await page.locator(part).evaluate((el) => el.scrollWidth - el.clientWidth), part).toBe(0);
    const share = page.getByRole('button', { name: 'Share' });
    const before = await share.boundingBox();
    await share.evaluate((el) => el.scrollIntoView({ inline: 'center', block: 'center' }));
    expect(await share.boundingBox()).toEqual(before);
  });
}

for (const material of ['tint', 'frost', 'glass'] as const) {
  test(`the sidebar and the title bar are one surface in ${material}, with no edge between them`, async ({ claude }) => {
    const { page } = claude;
    await openPanels(claude, 'paper', { material });
    // Where nothing of the page's own covers the seam.
    await page.addStyleTag({ content: '[data-column]{margin-left:3px}' });
    const [row] = await pixels(page, { x: 100, y: 40, width: 1100, height: 1 });
    const steps = row!.slice(1).map((color, i) => Math.max(...rgb(color).map((value, channel) => Math.abs(value - rgb(row![i]!)[channel]!))));
    expect(Math.max(...steps)).toBeLessThanOrEqual(1);
  });
}

test('nothing of the first and the last message is faded', async ({ claude }) => {
  const { page } = claude;
  await openPanels(claude, 'paper', { material: 'tint', options: { messages: TALL } });
  // So the message goes on to the very end of the list.
  await page.addStyleTag({ content: '[data-testid=assistant-message]{gap:0 !important}[data-testid=message-actions]{display:none !important}' });
  const edge = async (at: 'top' | 'bottom') => {
    const { y, height } = await boxOf(page, '#tall');
    return pixel(page, 900, at === 'top' ? Math.ceil(y) : Math.floor(y + height) - 1);
  };
  await scrollTo(page, 0);
  expect(await edge('top')).toBe('rgb(255, 0, 0)');
  await scrollTo(page, 1);
  const end = async (selector: string) => page.locator(selector).evaluate((el) => el.getBoundingClientRect().bottom);
  expect(await end('#tall')).toBe(await end(LIST));
  expect(await edge('bottom')).toBe('rgb(255, 0, 0)');
});

test('messages end above the message box in the same frame in which it grows', async ({ claude }) => {
  const { page } = claude;
  await openPanels(claude, 'paper', { material: 'tint', options: { messages: TALL } });
  await page.addStyleTag({ content: '.composer-row{height:auto !important}' });
  await scrollTo(page, 0.5);
  const inNextFrame = await page.evaluate(
    async ([box, holder, list, scroller]) => {
      const find = (selector: string) => document.querySelector<HTMLElement>(selector)!;
      const next = () => new Promise((resolve) => requestAnimationFrame(resolve));
      const height = () => parseFloat(getComputedStyle(find(list!)).getPropertyValue('--ct-ends'));
      const free = () => find(scroller!).clientHeight - 45 - find(holder!).offsetHeight;
      await next();
      const before = height();
      find(box!).innerHTML = '<p>One more line</p>'.repeat(6);
      await next();
      return { before, after: height(), free: free() };
    },
    [TEXTBOX, HOLDER, LIST, SCROLLER],
  );
  expect(inNextFrame.after).toBe(inNextFrame.free);
  expect(inNextFrame.after).toBeLessThan(inNextFrame.before - 100);
  await expectEndsAboveBox(page);
});

test('messages end above the message box in the next chat, and when the box comes later', async ({ claude }) => {
  const { page } = claude;
  await openPanels(claude, 'paper', { material: 'tint', options: { messages: TALL } });
  await claude.goTo('chat', '/chat/2');
  await scrollTo(page, 0.5);
  await expectEndsAboveBox(page);

  await page.evaluate(async (selector) => {
    const holder = document.querySelector(selector)!;
    const parent = holder.parentElement!;
    holder.remove();
    for (let frame = 0; frame < 10; frame++) await new Promise((resolve) => requestAnimationFrame(resolve));
    const next = holder.cloneNode(true) as HTMLElement;
    next.style.paddingTop = '80px';
    parent.append(next);
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, HOLDER);
  await expectEndsAboveBox(page);
});

test("a chat that can't be continued shows its messages down to the bottom", async ({ claude }) => {
  const { page } = claude;
  await openPanels(claude, 'paper', { material: 'tint', options: { messages: TALL } });
  await page.locator(HOLDER).evaluate((el) => el.remove());
  await scrollTo(page, 0.5);
  expect((await rowsOfTall(page)).last).toBeGreaterThan(770);
});

test('a chat too short to scroll has no mask, and a longer one has', async ({ claude }) => {
  await openPanels(claude, 'paper', { material: 'tint', options: { messages: [{ from: 'you', html: '<p>Hi</p>' }] } });
  // The browser needs a frame to find out.
  await scrollTo(claude.page, 0);
  expect(await claude.style(LIST, 'mask-image')).toBe('none');
  await openPanels(claude, 'paper', { material: 'tint', options: { messages: longChat } });
  await expect.poll(() => claude.style(LIST, 'mask-image')).toContain('gradient');
});

test('a short chat gets its mask as soon as it has grown enough to scroll', async ({ claude }) => {
  const { page } = claude;
  const short: Message = { from: 'you', html: '<p>Hi</p>' };
  await openPanels(claude, 'paper', { material: 'tint', options: { messages: [short] } });
  await scrollTo(page, 0);
  expect(await claude.style(LIST, 'mask-image')).toBe('none');
  await page.locator('[data-rocksteady-sizer]').evaluate((el, row) => el.insertAdjacentHTML('beforeend', row), rowHtml(TALL[0]!, 1));
  await expect.poll(() => claude.style(LIST, 'mask-image')).toContain('gradient');
  await scrollTo(page, 0.5);
  await expectEndsAboveBox(page);
});

for (const material of SEE_THROUGH) {
  test(`nothing in the sidebar hides its surface in ${material}`, async ({ claude }) => {
    const { page } = claude;
    for (const floating of [false, true]) {
      await openPanels(claude, 'dunes', { material, floating });
      const covers = await page.locator('[data-app-frame] > aside *').evaluateAll((els, nothing) =>
        els
          .filter((el) => {
            const { width, height } = el.getBoundingClientRect();
            const { backgroundColor, backgroundImage } = getComputedStyle(el);
            return width > 150 && height > 60 && (backgroundColor !== nothing || backgroundImage !== 'none');
          })
          .map((el) => el.className), NOTHING);
      expect(covers, floating ? 'floating' : 'edge to edge').toEqual([]);
    }
  });
}

test('a sidebar that lies over the page is solid', async ({ claude }) => {
  const { page } = claude;
  await openPanels(claude, 'paper', { material: 'tint', options: { closed: true } });
  await page.locator('[data-app-frame]').evaluate((el) => el.toggleAttribute('data-hovering', true));
  expect(await pixel(page, 200, 600)).toBe(css(themes.paper.colors.side));
  await openPanels(claude, 'paper', { material: 'tint', size: { width: 600, height: 800 } });
  await page.addStyleTag({ content: '[data-phone-sheet] .dframe-sidebar{translate:none !important;visibility:visible !important}' });
  expect(await pixel(page, 200, 600)).toBe(css(themes.paper.colors.side));
});

for (const material of SEE_THROUGH) {
  test(`pages without a background have solid panels in ${material}`, async ({ claude }) => {
    const { page } = claude;
    await openPanels(claude, 'paper', { material, kind: 'other' });
    expect(await pixel(page, 200, 600)).toBe(css(themes.paper.colors.side));
  });
}

test('the title bar has a surface of its own with the sidebar closed, in a private chat and below a notice', async ({ claude }) => {
  const { page } = claude;
  const { side } = themes.paper.colors;
  for (const options of [{ closed: true }, { privateChat: true }, { notice: true }] as PageOptions[]) {
    await openPanels(claude, 'paper', { material: 'tint', options });
    const { x, y, width } = await boxOf(page, TITLE);
    const where = JSON.stringify(options);
    // The scrollbar of the chat reaches up behind the title bar.
    const [row] = await pixels(page, { x: x + 20, y: y + 3, width: width - 40, height: 1 });
    expectBlend(row!, over(side, pageColor('paper'), 'paper'), 2);
    expect(await pixel(page, x + width / 2, y + 60), where).not.toBe(row![0]);
  }
});

test('Bare has no panels: only lines around the boxes, a shadow around the letters, and no shade at the sidebar', async ({ claude }) => {
  const { page } = claude;
  await openPanels(claude, 'paper', { material: 'bare' });
  expect(await pixel(page, 200, 600)).toBe(css(themes.paper.colors.bg));
  // What is behind the text of the chat goes on behind the title.
  expect(await pixel(page, 858, 10)).toBe(await pixel(page, 858, 54));
  for (const part of [BOX, BUBBLE, TITLE]) {
    expect(await claude.style(part, 'background-color'), part).toBe(NOTHING);
    expect(await claude.style(part, 'background-image'), part).toBe('none');
    expect(await claude.style(part, 'backdrop-filter'), part).toBe('none');
    expect(await claude.style(part, 'text-shadow'), part).not.toBe('none');
  }
  for (const part of [BOX, BUBBLE]) expect(await claude.style(part, 'box-shadow'), part).toContain('inset');
  expect(await claude.style('.dframe-sidebar', 'text-shadow')).not.toBe('none');
  const [row] = await pixels(page, { x: SIDEBAR - 20, y: 300, width: 40, height: 1 });
  expectBlend(row!, pageColor('paper'));
});

test('in Bare only the boxes of New chat have some of the page color behind them, and they are solid without a background', async ({ claude }) => {
  const { page } = claude;
  const settings = { on: true, theme: 'dunes', material: 'bare' } as const;
  await claude.save({ ...settings, tweaks: {} });
  await claude.open('new');
  const solid = async (part: string) => Number(/\/ ([\d.]+)\)$/.exec(await claude.style(part, 'background-color'))?.[1]);
  for (const part of [BOX, BELOW_BOX]) {
    await expect.poll(() => solid(part), part).toBeCloseTo(shades(calmed(look('dunes', 'bare'))).boxSolid, 2);
    expect(await claude.style(part, 'text-shadow'), part).not.toBe('none');
  }
  await claude.save({ ...settings, tweaks: { dunes: { scene: 'none' } } });
  for (const part of [BOX, BELOW_BOX]) await expect.poll(() => claude.style(part, 'background-color'), part).toBe(NOTHING);
  await claude.save({ ...settings, tweaks: {} });
  await claude.open('chat');
  await expect(page.locator('html')).toHaveAttribute('data-ct', 'dunes');
  expect(await claude.style(BOX, 'background-color')).toBe(NOTHING);

  await claude.open('new', { without: RENAMED.greeting });
  await expect(page.locator('html')).toHaveAttribute(LOST, 'greeting', { timeout: 20_000 });
  for (const part of [BOX, BELOW_BOX]) expect(await claude.style(part, 'background-color'), part).toBe(css(themes.dunes.colors.field));
});

test('Frosted and Glass blur what is behind them, and the others do not', async ({ claude }) => {
  const { page } = claude;
  for (const material of SEE_THROUGH) {
    await openPanels(claude, 'paper', { material, options: { closed: true } });
    const before = (selector: string) => page.locator(selector).first().evaluate((el) => getComputedStyle(el, '::before').backdropFilter);
    const expected = material === 'frost' || material === 'glass' ? expect.stringContaining('blur') : 'none';
    expect(await before(TITLE), material).toEqual(expected);
    expect(await claude.style(BOX, 'backdrop-filter'), material).toEqual(expected);
    // Its message lies in the mask, where the browser would blur nothing but the message itself.
    expect(await claude.style(BUBBLE, 'backdrop-filter'), material).toBe('none');
    await openPanels(claude, 'paper', { material });
    expect(await before('[data-app-frame] > aside'), material).toEqual(expected);
  }
});

test('code blocks, side panes and notices stay solid in every look', async ({ claude }) => {
  for (const material of SEE_THROUGH) {
    await openPanels(claude, 'paper', { material, options: { sidePane: true, activity: true, notice: true }, size: { width: 2200, height: 800 } });
    const { code, sheet } = themes.paper.colors;
    for (const [part, color] of [['[data-not-prose] > [role=group]', code], ['[data-testid=chat-side-pane]', sheet!], ['[data-testid=activity-panel]', sheet!], ['[data-notice]', sheet!], ['[data-testid=notice-region-slot-shift]', sheet!]] as const) {
      expect(await claude.style(part, 'background-color'), `${part} in ${material}`).toBe(css(color));
    }
  }
});

test('muted text on the panels stands out more than elsewhere, and is normal text with more contrast', async ({ claude }) => {
  const { page } = claude;
  await openPanels(claude, 'paper', { material: 'glass' });
  const muted = (selector: string) => page.locator(selector).first().evaluate((el) => {
    const probe = document.createElement('span');
    probe.style.color = 'var(--cds-text-secondary)';
    el.append(probe);
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  });
  const { panelMuted, muted: usual } = shades(look('paper', 'glass'));
  expect(panelMuted).not.toBe(usual);
  const PANELS = ['[data-testid=sidebar]', TITLE, BOX];
  for (const part of PANELS) expect(await muted(part), part).toBe(css(panelMuted));
  await page.evaluate(() => document.documentElement.setAttribute('data-cds-contrast', 'more'));
  for (const part of PANELS) expect(await muted(part), part).toBe(css(themes.paper.colors.text));
});

test('in Minimal without the message list, nothing shows below the message box', async ({ claude }) => {
  const { page } = claude;
  await openPanels(claude, 'minimal', { material: 'tint', options: { messages: TALL, without: RENAMED.messageList } });
  await expect(page.locator('html')).toHaveAttribute(LOST, 'messageList', { timeout: 20_000 });
  await scrollTo(page, 0.5);
  const { y, height } = await boxOf(page, BOX);
  // The box has a shadow there, so only the red of the message counts.
  const below = (await pixels(page, { x: 900, y: y + height, width: 1, height: 9 })).flat().map(rgb);
  for (const [red, green] of below) expect(red - green).toBeLessThan(5);
});

test('Bare has no lines around the sidebar and the title bar of Minimal, and both stay where they are', async ({ claude }) => {
  const { page } = claude;
  const places = async () => [await boxOf(page, '.dframe-sidebar'), await boxOf(page, TITLE), await boxOf(page, SCROLLER)];
  await openPanels(claude, 'minimal', { material: 'tint' });
  const before = await places();
  await openPanels(claude, 'minimal', { material: 'bare' });
  for (const part of ['.dframe-sidebar', TITLE]) expect(await claude.style(part, 'border-top-color'), part).toBe(NOTHING);
  expect(await places()).toEqual(before);
});

test('only the message box gets a line in the accent color while something in it has the focus', async ({ claude }) => {
  const { page } = claude;
  await openPanels(claude, 'paper', { material: 'tint', kind: 'new' });
  const shadow = (part: string) => claude.style(part, 'box-shadow');
  const before = [await shadow(BOX), await shadow(BELOW_BOX)];
  await page.locator('[data-below-box] button').focus();
  expect([await shadow(BOX), await shadow(BELOW_BOX)]).toEqual(before);
  await page.locator(TEXTBOX).focus();
  expect(await shadow(BOX)).not.toBe(before[0]);
  expect(await shadow(BELOW_BOX)).toBe(before[1]);
});

test.describe('on a screen on which Chrome scrolls ahead of the page', () => {
  // As with a display scale of 150% and more, or on a Mac.
  test.use({ flags: ['--enable-prefer-compositing-to-lcd-text'] });
  test('messages never show behind the title bar or the message box, in no frame of the scrolling', async ({ claude }) => {
    const { page } = claude;
    await openPanels(claude, 'paper', { material: 'tint', options: { messages: TALL } });
    await scrollTo(page, 0.3);
    const box = await boxOf(page, BOX);
    const devtools = await page.context().newCDPSession(page);
    const frames: string[] = [];
    devtools.on('Page.screencastFrame', ({ data, sessionId }) => {
      frames.push(data);
      void devtools.send('Page.screencastFrameAck', { sessionId });
    });
    // Busy, as while a reply streams.
    await page.evaluate(() => {
      const work = () => {
        const end = performance.now() + 30;
        while (performance.now() < end);
        requestAnimationFrame(work);
      };
      work();
    });
    await devtools.send('Page.startScreencast', { format: 'png' });
    await page.mouse.move(900, 400);
    for (const way of [120, 120, 120, -120, -120, -120]) {
      await page.mouse.wheel(0, way);
      await page.waitForTimeout(80);
    }
    await devtools.send('Page.stopScreencast');
    expect(frames.length).toBeGreaterThan(5);
    const seen = await page.evaluate(async (all) => {
      const rows = [];
      for (const data of all) {
        const image = new Image();
        image.src = `data:image/png;base64,${data}`;
        await image.decode();
        const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
        context.drawImage(image, 0, 0);
        const column = context.getImageData(900, 0, 1, image.height).data;
        const red = Array.from({ length: image.height }, (_, y) => y).filter((y) => column[y * 4]! - Math.max(column[y * 4 + 1]!, column[y * 4 + 2]!) > 60);
        rows.push([red[0]!, red.at(-1)!]);
      }
      return rows;
    }, frames);
    for (const [first, last] of seen) {
      expect(first).toBeGreaterThanOrEqual(45);
      expect(last).toBeLessThan(box.y);
    }
  });
});

test('without the composerHolder, the boxes of New chat are solid in a theme that has its own for them', async ({ claude }) => {
  const { page } = claude;
  await claude.save({ on: true, theme: 'hole', material: 'glass', tweaks: {} });
  await claude.open('new', { without: RENAMED.composerHolder });
  await expect(page.locator('html')).toHaveAttribute(LOST, 'composerHolder', { timeout: 20_000 });
  for (const part of [BOX, BELOW_BOX]) {
    expect(await claude.style(part, 'background-color'), part).toBe(css(themes.hole.colors.field));
    expect(await claude.style(part, 'background-image'), part).toBe('none');
  }
});

for (const name of ['messageList', 'composerHolder'] as const) {
  test(`without the ${name}, messages can't end early, so the panels are solid`, async ({ claude }) => {
    const { page } = claude;
    await openPanels(claude, 'paper', { material: 'tint', options: { messages: longChat, without: RENAMED[name] } });
    await expect(page.locator('html')).toHaveAttribute(LOST, name, { timeout: 20_000 });
    const { side, field } = themes.paper.colors;
    expect(await pixel(page, 200, 600)).toBe(css(side));
    expect(await pixel(page, 800, 3)).toBe(css(side));
    expect(await insideOf(page, BOX)).toBe(css(field));
  });
}

test('a look changes the page at once, and Off leaves nothing of it', async ({ claude }) => {
  const { page } = claude;
  await openPanels(claude, 'paper', { material: 'solid', options: { messages: TALL } });
  const { side } = themes.paper.colors;
  const mask = () => claude.style(LIST, 'mask-image');
  await scrollTo(page, 0.5);
  expect(await pixel(page, 200, 600)).toBe(css(side));
  expect(await mask()).toBe('none');
  const change = (settings: object) => claude.save({ on: true, theme: 'paper', tweaks: { paper: { scene: 'none' } }, ...settings });
  await change({ material: 'tint' });
  await expect.poll(mask).toContain('gradient');
  await expect.poll(() => pixel(page, 200, 600)).not.toBe(css(side));
  await expectEndsAboveBox(page);
  await change({ on: false, material: 'tint' });
  await expect.poll(mask).toBe('none');
  for (const name of ['--ct-ends', '--ct-side', '--ct-box', '--ct-blur']) {
    for (const part of ['html', LIST]) expect(await claude.style(part, name), `${name} on ${part}`).toBe('');
  }
  await page.locator(TEXTBOX).evaluate((el) => void (el.innerHTML = '<p>One more line</p>'.repeat(6)));
  expect(await claude.style(LIST, '--ct-ends')).toBe('');
});
