import { expect, test } from '@playwright/test';
import { toast } from 'sonner';
import { toast as noStylesToast } from 'sonner/no-styles';

const countInjectedStyles = () =>
  Array.from(document.querySelectorAll('style')).filter((style) => style.textContent?.includes('[data-sonner-toaster]'))
    .length;

test.describe('sonner/no-styles', () => {
  test('renders a styled toast from the stylesheet the app imports', async ({ page }) => {
    await page.goto('/no-styles');
    await page.getByTestId('default-button').click();
    await expect(page.locator('[data-sonner-toaster]')).toHaveCSS('position', 'fixed');
    await expect(page.locator('[data-sonner-toast]')).toHaveCSS('padding', '16px');
    expect(await page.evaluate(countInjectedStyles)).toBe(0);
  });

  test('the default entry still brings its own styles', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('default-button').click();
    await expect(page.locator('[data-sonner-toast]')).toHaveCSS('padding', '16px');
    expect(await page.evaluate(countInjectedStyles)).toBe(1);
  });

  test('shares its toasts with the default entry', () => {
    expect(noStylesToast).toBe(toast);
  });
});
