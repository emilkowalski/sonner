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

for (const direction of ['left', 'right']) {
  test(`swiping ${direction} still works when an update removes the pressed element`, async ({ page }) => {
    await page.evaluate(() => window.toast('Upload', { id: 'file', description: 'Saving', duration: Infinity }));
    const card = page.locator('[data-sonner-toast]');
    const description = card.locator('[data-description]');
    await description.hover();
    const box = await description.boundingBox();
    if (!box) throw new Error('Description not rendered');

    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 24, box.y + box.height / 2, { steps: 5 });
    await expect(card).toHaveAttribute('data-swiped', 'true');
    await page.evaluate(() => window.toast('Saved', { id: 'file', description: '' }));
    await expect(description).toHaveCount(0);

    // Release outside the toast. Only a swipe to the right should dismiss it.
    await page.mouse.move(direction === 'right' ? page.viewportSize()!.width - 1 : 0, 0);
    await page.mouse.up();
    if (direction === 'right') {
      await expect(card).toHaveCount(0);
    } else {
      await expect(card).toHaveAttribute('data-swiping', 'false');
      await expect(card).toHaveText('Saved');
    }
  });
}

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
