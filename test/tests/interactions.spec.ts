import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/fixtures');
  await page.waitForFunction(() => !!window.toast);
});

test('cancelling a swipe restores the original position', async ({ page }) => {
  await page.evaluate(() => window.toast('Drag me', { duration: Infinity }));
  const toast = page.locator('[data-sonner-toast]');
  await toast.hover();
  await page.mouse.down();
  await page.mouse.move(1250, 690, { steps: 8 });
  await expect(toast).toHaveAttribute('data-swiped', 'true');
  await toast.dispatchEvent('pointercancel', { pointerId: 1 });
  await expect(toast).toHaveAttribute('data-swiping', 'false', { timeout: 500 });
  await expect(toast).toHaveAttribute('data-swiped', 'false');
  await page.mouse.up();
  await expect(toast).toHaveAttribute('data-removed', 'false');
});

test('releasing outside a non-dismissible toast lets the next toast expire', async ({ page }) => {
  await page.evaluate(() => window.toast('Hold', { dismissible: false, duration: Infinity }));
  await page.locator('[data-title]').hover();
  await page.mouse.down();
  await page.mouse.move(10, 10);
  await page.mouse.up();
  await page.evaluate(() => window.toast('Later', { duration: 350 }));
  await expect(page.locator('[data-title]').filter({ hasText: 'Later' })).toBeVisible({ timeout: 800 });
  await expect(page.locator('[data-title]')).toHaveCount(1, { timeout: 1500 });
});

test('slow mouse drag selects title text without swiping', async ({ page }) => {
  await page.evaluate(() => window.toast('Select several words of this notification', { duration: Infinity }));
  const title = page.locator('[data-title]');
  await title.hover();
  const box = (await title.boundingBox())!;
  await page.mouse.move(box.x + 1, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 101, box.y + box.height / 2, { steps: 50 });
  await page.mouse.up();
  expect(await page.evaluate(() => getSelection()?.toString())).toContain('Select');
  await expect(page.locator('[data-sonner-toast]')).toHaveAttribute('data-removed', 'false');
});

test('a deliberate focus move inside another shadow root is preserved', async ({ page }) => {
  await page.evaluate(() => {
    const host = document.body.appendChild(document.createElement('div'));
    host.tabIndex = 0;
    const root = host.attachShadow({ mode: 'open' });
    const opener = root.appendChild(document.createElement('button'));
    const target = root.appendChild(document.createElement('input'));
    opener.focus();
    window.toast('Saved', { action: { label: 'Edit', onClick: () => target.focus() } });
  });
  await page.getByText('Edit').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
  await expect(page.locator('input')).toBeFocused({ timeout: 500 });
});

test('system theme stops responding when the theme becomes explicit', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.evaluate(() => {
    window.configure({ theme: 'system' });
    window.toast('Theme');
  });
  const list = page.locator('ol');
  await expect(list).toHaveAttribute('data-sonner-theme', 'light');
  await page.evaluate(() => window.configure({ theme: 'dark' }));
  await expect(list).toHaveAttribute('data-sonner-theme', 'dark');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  await page.emulateMedia({ colorScheme: 'light' });
  await page.evaluate(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  await expect(list).toHaveAttribute('data-sonner-theme', 'dark', { timeout: 500 });
});
