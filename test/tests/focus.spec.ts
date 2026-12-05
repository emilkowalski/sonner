import { expect, test } from '@playwright/test';

for (const query of ['', '?delegate', '?plain']) {
  test(`keeps focus moved by a toast action ${query}`, async ({ page }) => {
    await page.goto(`/focus${query}`);
    await page.getByRole('button', { name: 'Show toast', exact: true }).click();
    await page.keyboard.press('Alt+t');
    const action = page.getByRole('button', { name: 'Go to destination', exact: true });
    await action.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: 'Destination', exact: true })).toBeFocused();
  });

  test(`keeps focus moved during toast cleanup ${query}`, async ({ page }) => {
    await page.goto(`/focus${query ? `${query}&cleanup` : '?cleanup'}`);
    await page.getByRole('button', { name: 'Show toast', exact: true }).click();
    const close = page.getByRole('button', { name: 'Close toast', exact: true });
    await close.focus();
    await page.keyboard.press('Enter');
    await expect(close).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Destination', exact: true })).toBeFocused();
  });
}

test('returns focus when a focused toast is removed without another destination', async ({ page }) => {
  await page.goto('/focus?plain&close');
  const opener = page.getByRole('button', { name: 'Show toast', exact: true });
  await opener.click();
  const close = page.getByRole('button', { name: 'Close toast', exact: true });
  await close.focus();
  await page.keyboard.press('Enter');
  await expect(close).toHaveCount(0);
  await expect(opener).toBeFocused();
});

for (const query of ['', '?plain']) {
  test(`allows Tab to leave the toast ${query}`, async ({ page, browserName }) => {
    await page.goto(`/focus${query}`);
    await page.getByRole('button', { name: 'Show toast', exact: true }).click();
    await page.getByRole('button', { name: 'Go to destination', exact: true }).focus();
    await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
    await expect(page.getByRole('button', { name: 'Next control', exact: true })).toBeFocused();
  });
}
