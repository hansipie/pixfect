/** SCAN DIR journey: choose a folder, get the images to repair, open one, come back to the list. */
import { expect, test } from '@playwright/test';
import { join } from 'node:path';
import { launch, SAMPLES, stubOpen, waitForResult, type Launched } from './helpers';

let l: Launched;

test.beforeEach(async () => {
  l = await launch();
});

test.afterEach(async () => {
  await l.app.close();
});

test('SCAN DIR lists the images to repair and opens the selected one', async () => {
  await stubOpen(l.app, [SAMPLES]);
  await l.page.getByTestId('menu-scan').click();
  const scan = l.page.getByTestId('scan');
  await expect(scan).toContainText('7 TO REPAIR / 14 IMAGES', { timeout: 60_000 });
  await expect(l.page.getByTestId('scan-item')).toHaveCount(7);
  await expect(scan).not.toContainText('clean-16x16');

  // However long the list is, only the list scrolls: the actions stay on screen.
  await l.page.setViewportSize({ width: 1000, height: 500 });
  await expect(l.page.getByTestId('scan-close')).toBeInViewport({ ratio: 1 });

  await l.page.getByText(join('frames', 'frame-2.png')).click();
  await waitForResult(l.page);
  await expect(l.page.getByTestId('workspace')).toHaveAttribute('data-file', 'frame-2.png');

  // The export dialog starts in the folder of the image, not in the scanned folder.
  await l.app.evaluate(({ dialog }) => {
    dialog.showSaveDialog = (async (...args: unknown[]) => {
      const { defaultPath } = args[args.length - 1] as { defaultPath?: string };
      (globalThis as { savePath?: string | undefined }).savePath = defaultPath;
      return { canceled: true, filePath: '' };
    }) as typeof dialog.showSaveDialog;
  });
  await l.page.getByTestId('export-1x').click();
  await expect
    .poll(() => l.app.evaluate(() => (globalThis as { savePath?: string }).savePath))
    .toBe(join(SAMPLES, 'frames', 'frame-2-pixfect.png'));

  await l.page.getByTestId('close-image').click();
  await expect(l.page.getByTestId('scan-item')).toHaveCount(7);
  await l.page.getByTestId('scan-close').click();
  await expect(l.page.getByTestId('title-screen')).toBeVisible();
});
