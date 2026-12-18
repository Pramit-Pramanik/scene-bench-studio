import { expect, test } from '@playwright/test';
import { createHash } from 'node:crypto';

const fingerprint = (buffer: Buffer) => createHash('sha256').update(buffer).digest('hex');

test('renders both primitives; orbit and zoom move the camera; reset restores the view', async ({ page }) => {
  await page.setViewportSize({ width: 1060, height: 760 });
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  const viewport = page.locator('#viewport');
  const canvas = viewport.locator('canvas');
  await expect(viewport).toHaveAttribute('data-state', 'ready');
  await expect(page.locator('#objects li')).toHaveText(['Cube', 'Sphere']);
  const frame = await canvas.boundingBox();
  if (!frame) throw new Error('No visible canvas');
  const x = frame.x + frame.width / 2;
  const y = frame.y + frame.height / 2;
  const photo = () => canvas.screenshot({ timeout: 3000 }).then(fingerprint);
  const home = await photo();

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 105, y + 30, { steps: 8 });
  await page.mouse.up();
  await page.mouse.move(frame.x - 3, y);
  const orbit = await photo();
  expect(orbit).not.toBe(home);

  await page.mouse.move(x, y);
  await page.mouse.wheel(0, -260);
  await page.mouse.move(frame.x - 3, y);
  await expect.poll(photo).not.toBe(orbit);

  await page.getByRole('button', { name: 'Reset camera' }).click();
  await expect.poll(photo).toBe(home);
  expect(errors).toEqual([]);
  if (process.env.SCENE_PREVIEW_FILE) {
    await page.screenshot({ path: process.env.SCENE_PREVIEW_FILE, fullPage: true });
  }
});

test('resizes the rendered viewport without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto('/');
  await expect(page.locator('#viewport')).toHaveAttribute('data-state', 'ready');
  const dimensions = () => page.locator('canvas').evaluate(canvas => [canvas.width, canvas.clientWidth]);
  const [before, cssWidth] = await dimensions();
  expect(before).toBeGreaterThan(100);
  expect(cssWidth).toBeLessThanOrEqual(360);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.setViewportSize({ width: 980, height: 720 });
  await expect.poll(async () => (await dimensions())[0]).toBeGreaterThan(before);
});

test('explains unavailable WebGL and disables camera controls', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type: string, ...args: unknown[]) {
      if (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl') return null;
      return Reflect.apply(original, this, [type, ...args]);
    } as typeof original;
  });
  await page.goto('/');
  await expect(page.locator('#viewport')).toHaveAttribute('data-state', 'unavailable');
  await expect(page.locator('#fallback')).toBeVisible();
  await expect(page.locator('#fallback')).toHaveAttribute('role', 'status');
  await expect(page.locator('#fallback')).toContainText('could not start WebGL');
  await expect(page.getByRole('button', { name: 'Reset camera' })).toBeDisabled();
});
