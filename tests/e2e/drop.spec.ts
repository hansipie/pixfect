/** Drag & drop in the real Electron renderer: a steady drop hint and drops of files without a path. */
/// <reference lib="dom" />
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SAMPLES, launch, type Launched } from './helpers';

let l: Launched;
test.beforeEach(async () => {
  l = await launch();
});
test.afterEach(async () => {
  await l.app.close();
});

test('the drop hint stays visible while the file moves over different elements', async () => {
  const states = await l.page.evaluate(async () => {
    const dt = new DataTransfer();
    dt.items.add(new File([new Uint8Array([0])], 'x.png', { type: 'image/png' }));
    const fire = (type: string, el: Element) =>
      el.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }));
    const hint = async () => {
      await new Promise((r) => setTimeout(r, 30));
      return document.querySelector('[data-testid="drop-hint"]') !== null;
    };
    const title = document.querySelector('.title')!;
    const subtitle = document.querySelector('.subtitle')!;
    const out: boolean[] = [];
    fire('dragenter', title);
    fire('dragover', title);
    out.push(await hint());
    // Crossing into another element: enter the new one, then leave the old one.
    fire('dragenter', subtitle);
    fire('dragleave', title);
    fire('dragover', subtitle);
    out.push(await hint());
    // Leaving the window.
    fire('dragleave', subtitle);
    out.push(await hint());
    return out;
  });
  expect(states).toEqual([true, true, false]);
});

test('a dropped image without a path on disk is loaded from its content', async () => {
  const bytes = [...readFileSync(join(SAMPLES, 'clean-16x16.png'))];
  await l.page.evaluate((data) => {
    const dt = new DataTransfer();
    // Files created in the page have no path, like files from a Wayland document portal.
    dt.items.add(new File([new Uint8Array(data)], 'portal.png', { type: 'image/png' }));
    const target = document.querySelector('.title')!;
    for (const type of ['dragenter', 'dragover', 'drop'])
      target.dispatchEvent(
        new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt }),
      );
  }, bytes);
  await expect(l.page.getByTestId('workspace')).toHaveAttribute('data-file', 'portal.png');
  await expect(l.page.getByTestId('hud')).toContainText('16×16');
  await expect(l.page.getByTestId('drop-hint')).toHaveCount(0);
});
