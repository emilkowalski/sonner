import { expect, test } from '@playwright/test';

for (const outcome of ['success', 'rejection', 'resolved error', 'HTTP error'] as const) {
  test('an undefined result leaves no empty notification after ' + outcome, async ({ page }) => {
    await page.goto('/fixtures');
    await page.waitForFunction(() => !!window.toast);
    const count = await page.evaluate(async (outcome) => {
      const result = window.toast.promise(
        async () => {
          if (outcome === 'rejection') throw new Error('Rejected');
          if (outcome === 'resolved error') return new Error('Failed');
          if (outcome === 'HTTP error') return new Response(null, { status: 404 });
          return 'ok';
        },
        {
          loading: 'Working',
          success: () => undefined,
          error: () => undefined,
        },
      );
      await result.unwrap().catch(() => {});
      return window.toast.getToasts().length;
    }, outcome);
    expect(count).toBe(0);
    await expect(page.locator('li')).toHaveCount(0);
  });
}
