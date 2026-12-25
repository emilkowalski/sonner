import { expect, test } from '@playwright/test';
import type { toast } from 'sonner';

declare global {
  interface Window {
    toast: typeof toast;
    callbacks: string[];
  }
}

test.beforeEach(async ({ page }) => {
  await page.goto('/updates');
  await page.waitForFunction(() => window.toast !== undefined);
});

for (const exit of ['auto-close', 'dismiss', 'dismiss all', 'close button']) {
  test(`reusing an id during ${exit} gives the replacement its own lifetime`, async ({ page }) => {
    const card = page.locator('[data-sonner-toast]');
    await page.evaluate((exit) => {
      window.callbacks = [];
      window.toast('Pending', {
        id: 'job',
        duration: exit === 'auto-close' ? 500 : Infinity,
        action: { label: 'Cancel', onClick: () => {} },
        onDismiss: () => window.callbacks.push('dismiss'),
        onAutoClose: () => window.callbacks.push('auto-close'),
      });
    }, exit);
    await expect(card).toContainText('Pending');
    if (exit === 'dismiss') await page.evaluate(() => window.toast.dismiss('job'));
    if (exit === 'dismiss all') await page.evaluate(() => window.toast.dismiss());
    if (exit === 'close button') await card.locator('[data-close-button]').click();

    // Wait for the exit to actually start, past the cancellable dismissal frame.
    await card.evaluate(async (element) => {
      while (element.isConnected && element.dataset.removed !== 'true') await new Promise(requestAnimationFrame);
      if (!element.isConnected) throw new Error('Missed the exit animation');
      window.toast.success('Complete', { id: 'job', duration: 5000 });
    });

    // Give the old exit timer time to fire.
    await page.waitForTimeout(350);
    expect(await card.allTextContents()).toEqual(['Complete']);
    await expect(card).toHaveAttribute('data-removed', 'false');
    await expect(page.locator('output')).toHaveText('Complete');
    expect(await page.evaluate(() => window.callbacks)).toEqual([exit === 'auto-close' ? 'auto-close' : 'dismiss']);
    expect(await page.evaluate(() => window.toast.getToasts().map((t) => t.id))).toEqual(['job']);
  });
}

test('a replacement created inside onAutoClose gets fresh props and expires on its own', async ({ page }) => {
  await page.evaluate(() => {
    window.toast('First', {
      id: 0,
      duration: 300,
      description: 'Old description',
      onAutoClose: () => window.toast('Second', { id: 0, duration: 1000 }),
    });
  });
  const card = page.locator('[data-sonner-toast]');
  await expect(card).toHaveText('Second');
  await page.waitForTimeout(350);
  await expect(card).toBeVisible();
  await expect(card).toHaveCount(0);
  await expect(page.locator('output')).toBeEmpty();
});

test('the last update wins when a polling callback is followed by a message', async ({ page }) => {
  await page.evaluate(() => window.toast('Ready', { id: 'job' }));
  const card = page.locator('[data-sonner-toast]');
  await expect(card).toHaveText('Ready');
  const original = await card.evaluateHandle((element) => element);
  await page.evaluate(async () => {
    // Browsers clamp timers started from nested timers, but not timers started from messages.
    for (let i = 0; i < 12; i++) await new Promise((resolve) => setTimeout(resolve, 1));
    window.toast('Sending', { id: 'job' });
    await new Promise<void>((resolve) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => {
        window.toast.success('Sent', { id: 'job' });
        channel.port1.close();
        channel.port2.close();
        resolve();
      };
      channel.port2.postMessage(null);
    });
  });

  // Both updates must have settled. The correct title can appear briefly before the older one.
  await page.waitForTimeout(100);
  expect(await card.allTextContents()).toEqual(['Sent']);
  expect(await page.locator('output').textContent()).toBe('Sent');
  expect(await original.evaluate((element) => element.isConnected)).toBe(true);
});

test('hovering a toast after narrowing the viewport keeps its action inside the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 580, height: 800 });
  await page.evaluate(() => {
    const message = 'A sample notification can contain a long message with enough words for several lines of ordinary wrapping. '.repeat(4).trim();
    const el = (type: string, key: string | null, props: Record<string, unknown>) => ({
      $$typeof: Symbol.for('react.element'),
      type,
      key,
      ref: null,
      props,
      _owner: null,
    });
    window.toast.custom(
      () =>
        el('div', null, {
          style: {
            background: 'white',
            border: '1px solid #999',
            padding: '12px',
            font: '16px/24px system-ui, sans-serif',
          },
          children: [
            el('p', 'p', { style: { margin: '0 0 8px' }, children: message }),
            el('button', 'b', { type: 'button', children: 'Acknowledge' }),
          ],
        }) as any,
      { duration: Infinity },
    );
  });

  const card = page.locator('[data-sonner-toast]');
  const button = card.getByRole('button', { name: 'Acknowledge' });
  await expect(button).toBeVisible();

  await page.setViewportSize({ width: 320, height: 800 });
  await page.waitForTimeout(100);
  await card.hover();
  await page.waitForTimeout(300);

  const cardBox = await card.boundingBox();
  const buttonBox = await button.boundingBox();
  if (!cardBox || !buttonBox) throw new Error('Toast or button not rendered');

  expect(buttonBox.y + buttonBox.height).toBeLessThanOrEqual(800);
  expect(buttonBox.y + buttonBox.height).toBeLessThanOrEqual(cardBox.y + cardBox.height + 1);
});
