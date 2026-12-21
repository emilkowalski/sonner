import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/fixtures');
  await page.waitForFunction(() => !!window.toast);
  await page.addStyleTag({ content: '[data-sonner-toast] {transition:none!important}' });
});

for (const dir of ['rtl', 'ltr'] as const) {
  test('mobile insets apply on both sides in ' + dir, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 750 });
    await page.evaluate((dir) => {
      window.configure({ dir, mobileOffset: { left: 12, right: 38 } });
      window.toast('Hello');
    }, dir);
    await expect(page.locator('[data-sonner-toast]')).toHaveAttribute('data-mounted', 'true');
    for (const selector of ['ol', 'li']) {
      expect.soft(await page.locator(selector).boundingBox()).toMatchObject({ x: 12, width: 340 });
    }
  });
}

test('rewrapped content still fits when expanded', async ({ page }) => {
  await page.setViewportSize({ width: 570, height: 800 });
  await page.getByText('Wrap', { exact: true }).click();
  const toast = page.locator('li');
  await expect(toast).toHaveAttribute('data-mounted', 'true');
  await page.setViewportSize({ width: 320, height: 800 });
  const button = toast.getByRole('button');
  await expect(button).toBeInViewport();
  await toast.hover();
  await expect(toast).toHaveAttribute('data-expanded', 'true');
  await expect(button).toBeInViewport({ timeout: 800 });
});

test('collapsed custom content cannot extend below the front toast', async ({ page }) => {
  await page.evaluate(() => window.configure({ position: 'top-right' }));
  await page.getByText('Wrap', { exact: true }).click();
  await expect(page.locator('article')).toBeVisible();
  await page.evaluate(() => window.toast('Short'));
  const back = page.locator('[data-front=false]');
  await expect(back).toHaveAttribute('data-expanded', 'false');
  await expect(back.getByRole('button')).not.toBeInViewport({ timeout: 800 });
});

for (const width of ['auto', '480px']) {
  test('center position respects ' + width + ' toast width', async ({ page }) => {
    await page.evaluate((width) => window.toast('Centered', { position: 'top-center', style: { width } }), width);
    const box = (await page.locator('li').boundingBox())!;
    expect(box.x + box.width / 2).toBeCloseTo(page.viewportSize()!.width / 2, 0);
  });
}

test('a custom child wider than the toaster stays centered', async ({ page }) => {
  await page.getByText('Custom width', { exact: true }).click();
  const box = (await page.getByText('Wide', { exact: true }).boundingBox())!;
  expect(box.x + box.width / 2).toBeCloseTo(page.viewportSize()!.width / 2, 0);
});

test('forced colors keep the loading indicator distinct from its background', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Requires forced colors emulation');
  await page.emulateMedia({ forcedColors: 'active' });
  await page.evaluate(() => window.toast.loading('Loading'));
  const background = await page.locator('li').evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(
    await page
      .locator('.sonner-loading-bar')
      .first()
      .evaluate((el) => getComputedStyle(el).backgroundColor),
  ).not.toBe(background);
});

test('unstyled loader stays inside its icon slot', async ({ page }) => {
  await page.addStyleTag({ content: 'li {display:flex;gap:8px;padding:20px} [data-icon] {width:24px;height:24px}' });
  await page.evaluate(() => window.toast.loading('A long description of pending work', { unstyled: true }));
  const icon = (await page.locator('[data-icon]').boundingBox())!;
  const spinner = (await page.locator('.sonner-loading-wrapper').boundingBox())!;
  expect(spinner.x).toBeGreaterThanOrEqual(icon.x);
  expect(spinner.x + spinner.width).toBeLessThanOrEqual(icon.x + icon.width);
});

test('updating loading to success transitions between icons', async ({ page }) => {
  await page.evaluate(() => window.toast.loading('Working', { id: 1 }));
  await expect(page.locator('.sonner-loading-wrapper')).toBeVisible();
  await page.evaluate(() => window.toast.success('Done', { id: 1 }));
  await expect(page.locator('[data-type=success] [data-icon] > svg')).toHaveCSS('animation-name', 'sonner-fade-in', {
    timeout: 800,
  });
});

test('replacing a title with long content updates the expanded height', async ({ page }) => {
  await page.evaluate(() => window.toast('Small', { id: 1 }));
  const toast = page.locator('li');
  await toast.hover();
  const h = (await toast.boundingBox())!.height;
  await page.evaluate(() => window.toast('Longer content '.repeat(30), { id: 1 }));
  await expect(page.locator('[data-title]')).toContainText('Longer');
  await toast.hover();
  expect((await toast.boundingBox())!.height).toBeGreaterThan(h * 2);
});
