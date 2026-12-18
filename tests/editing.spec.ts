import { expect, test, type Page } from '@playwright/test';
import { PerspectiveCamera, Vector3 } from 'three';

async function pointOn(page: Page, point: [number, number, number]) {
  const box = await page.locator('#viewport canvas').boundingBox();
  if (!box) throw new Error('No usable canvas');
  const camera = new PerspectiveCamera(46, box.width / box.height, .1, 60);
  camera.position.set(4.3, 3.2, 6.2);
  camera.lookAt(0, .45, 0);
  camera.updateMatrixWorld();
  const p = new Vector3(...point).project(camera);
  return { x: box.x + (1 + p.x) * box.width / 2, y: box.y + (1 - p.y) * box.height / 2 };
}

test('clicking meshes or blank space selects or clears; an orbit drag does not pick', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#viewport')).toHaveAttribute('data-state', 'ready');
  const cube = page.getByRole('button', { name: 'Cube', exact: true });
  const sphere = page.getByRole('button', { name: 'Sphere', exact: true });
  const a = await pointOn(page, [-1.05, .65, 0]);
  const b = await pointOn(page, [1.05, .72, 0]);
  await page.mouse.click(a.x, a.y);
  await expect(cube).toHaveAttribute('aria-pressed', 'true');
  await page.mouse.move(b.x, b.y);
  await page.mouse.down();
  await page.mouse.move(b.x + 90, b.y + 12, { steps: 5 });
  await page.mouse.move(b.x, b.y, { steps: 5 });
  await page.mouse.up();
  await expect(cube).toHaveAttribute('aria-pressed', 'true');
  await expect(sphere).toHaveAttribute('aria-pressed', 'false');
  await page.getByRole('button', { name: 'Reset camera' }).click();
  await page.mouse.click(b.x, b.y);
  await expect(sphere).toHaveAttribute('aria-pressed', 'true');
  const box = await page.locator('#viewport canvas').boundingBox();
  if (!box) throw new Error('No usable canvas');
  await page.mouse.click(box.x + 7, box.y + 7);
  await expect(sphere).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('#transform')).toBeHidden();
});

test('keyboard selection and inspector edit only the selected object; invalid values do not apply', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#viewport')).toHaveAttribute('data-state', 'ready');
  await page.getByRole('button', { name: 'Sphere', exact: true }).press('Enter');
  const x = page.getByRole('spinbutton', { name: 'X', exact: true });
  const y = page.getByRole('spinbutton', { name: 'Y', exact: true });
  const z = page.getByRole('spinbutton', { name: 'Z', exact: true });
  const scale = page.getByRole('spinbutton', { name: 'Uniform scale' });
  await expect(x).toHaveValue('1.05');
  await x.fill('2');
  await scale.fill('1.5');
  await scale.press('Enter');
  await expect(page.locator('#selection-message')).toHaveText('Sphere updated.');
  await expect(y).toHaveValue('0.72');
  await expect(z).toHaveValue('0');
  await scale.fill('0');
  await page.getByRole('button', { name: 'Apply transform' }).click();
  await expect(scale).toHaveJSProperty('value', '0');
  expect(await scale.evaluate((element: HTMLInputElement) => element.validity.rangeUnderflow)).toBe(true);
  await page.getByRole('button', { name: 'Cube', exact: true }).press('Enter');
  await expect(x).toHaveValue('-1.05');
  await expect(scale).toHaveValue('1');
  await page.getByRole('button', { name: 'Sphere', exact: true }).press('Enter');
  await expect(x).toHaveValue('2');
  await expect(scale).toHaveValue('1.5');
  await page.getByRole('button', {name: 'Reset camera'}).click();
  await expect(scale).toHaveValue('1.5');
  if (process.env.SCENE_EDIT_PREVIEW) {
    await page.screenshot({ path: process.env.SCENE_EDIT_PREVIEW, fullPage: true });
  }
});

test.describe('touch and high-DPI pointer coordinates', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  test('a tap reaches the correct mesh using CSS coordinates', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#viewport')).toHaveAttribute('data-state', 'ready');
    const b = await pointOn(page, [1.05, .72, 0]);
    await page.touchscreen.tap(b.x, b.y);
    await expect(page.getByRole('button', { name: 'Sphere', exact: true })).toHaveAttribute('aria-pressed', 'true');
  });
});

test('an overlap picks the front shape rather than scene-list order', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#viewport')).toHaveAttribute('data-state', 'ready');
  await page.getByRole('button', { name: 'Sphere', exact: true }).click();
  await page.getByRole('spinbutton', { name: 'X', exact: true }).fill('1.625');
  await page.getByRole('spinbutton', { name: 'Y', exact: true }).fill('1.925');
  await page.getByRole('spinbutton', { name: 'Z', exact: true }).fill('3.1');
  await page.getByRole('button', { name: 'Apply transform' }).click();
  await page.getByRole('button', { name: 'Cube', exact: true }).click();
  await page.locator('#viewport canvas').scrollIntoViewIfNeeded();
  const target = await pointOn(page, [-1.05, .65, 0]);
  await page.mouse.click(target.x, target.y);
  await expect(page.getByRole('button', { name: 'Sphere', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('grounding uses the resized bounds and preserves horizontal position', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#viewport')).toHaveAttribute('data-state', 'ready');
  await page.getByRole('button', { name: 'Sphere', exact: true }).click();
  await page.getByRole('spinbutton', { name: 'X', exact: true }).fill('2');
  await page.getByRole('spinbutton', { name: 'Y', exact: true }).fill('-1');
  await page.getByRole('spinbutton', { name: 'Z', exact: true }).fill('0.5');
  await page.getByRole('spinbutton', { name: 'Uniform scale' }).fill('1.5');
  await page.getByRole('button', { name: 'Apply & ground' }).click();
  await expect(page.locator('#selection-message')).toHaveText('Sphere placed on the grid.');
  await expect(page.getByRole('spinbutton', { name: 'X', exact: true })).toHaveValue('2');
  await expect(page.getByRole('spinbutton', { name: 'Y', exact: true })).toHaveValue('1.08');
  await expect(page.getByRole('spinbutton', { name: 'Z', exact: true })).toHaveValue('0.5');
  await expect(page.getByRole('spinbutton', { name: 'Uniform scale' })).toHaveValue('1.5');
});
