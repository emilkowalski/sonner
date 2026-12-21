import { test, expect, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/fixtures');
  await page.waitForFunction(() => !!window.toast);
});

async function pauseClock(page: Page) {
  const now = Date.now();
  await page.clock.install({ time: now });
  await page.clock.pauseAt(now + 1000);
}

test('keyboard focus pauses auto-close until focus leaves', async ({ page }) => {
  await pauseClock(page);
  await page.evaluate(() => window.toast('Saved', { closeButton: true, duration: 1000 }));
  await page.clock.runFor(50);
  await page.locator('[data-close-button]').focus();
  await page.clock.runFor(1500);
  await expect(page.locator('[data-close-button]')).toBeFocused({ timeout: 500 });
  await page.getByText('Wrap', { exact: true }).focus();
  await page.clock.runFor(1500);
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
});

test('updating a paused toast gives the new message its full duration', async ({ page }) => {
  await pauseClock(page);
  await page.evaluate(() => window.toast('Before', { id: 1, duration: 1000 }));
  await page.clock.runFor(650);
  const list = page.locator('[data-sonner-toast]');
  await list.dispatchEvent('mouseover');
  await expect(list).toHaveAttribute('data-expanded', 'true');
  await page.evaluate(() => window.toast('After', { id: 1, duration: 1000 }));
  await page.clock.runFor(100);
  await list.dispatchEvent('mouseout');
  await expect(list).toHaveAttribute('data-expanded', 'false');
  await page.clock.runFor(800);
  await expect(list).toHaveText('After', { timeout: 500 });
  await page.clock.runFor(500);
  await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
});

for (const exit of ['auto', 'dismiss', 'all', 'close']) {
  test('a reused ID survives the previous exit via ' + exit, async ({ page }) => {
    await pauseClock(page);
    await page.evaluate(() => window.toast('Before', { id: 'job', duration: 1000, closeButton: true }));
    await page.clock.runFor(100);
    const item = page.locator('[data-sonner-toast]');
    await expect(item).toHaveText('Before');
    if (exit === 'auto') await page.clock.runFor(950);
    if (exit === 'dismiss') await page.evaluate(() => window.toast.dismiss('job'));
    if (exit === 'all') await page.evaluate(() => window.toast.dismiss());
    if (exit === 'close') await page.locator('[data-close-button]').dispatchEvent('click');
    await page.clock.runFor(60);
    await expect(item).toHaveAttribute('data-removed', 'true');
    await page.evaluate(() => window.toast('After', { id: 'job', duration: 1000 }));
    await page.clock.runFor(400);
    await expect(item).toHaveText('After', { timeout: 500 });
    await expect(page.locator('output')).toHaveText('After');
    await expect(item.locator('[data-close-button]')).toHaveCount(0);
    await page.clock.runFor(900);
    await expect(item).toHaveCount(0);
  });
}

test('late timer tasks cannot overwrite newer messages', async ({ page }) => {
  await page.evaluate(async () => {
    await new Promise<void>((resolve) => {
      let retries = 12;
      function poll(): void {
        if (--retries) return void setTimeout(poll);
        window.toast('Busy', { id: 1 });
        window.addEventListener('message', function finish(e) {
          if (e.data !== 'finished') return;
          window.removeEventListener('message', finish);
          window.toast('Ready', { id: 1 });
          setTimeout(resolve, 80);
        });
        window.postMessage('finished', '*');
      }
      poll();
    });
  });
  expect(await page.evaluate(() => window.toast.getToasts()[0].title)).toBe('Ready');
  await expect.soft(page.locator('output')).toHaveText('Ready', { timeout: 500 });
  await expect(page.locator('[data-sonner-toast]')).toHaveText('Ready', { timeout: 500 });
});

test('a previously displayed toast expires across a toaster remount', async ({ page }) => {
  await pauseClock(page);
  await page.evaluate(() => window.toast('Old', { duration: 500 }));
  await page.clock.runFor(50);
  await expect(page.locator('[data-sonner-toast]')).toHaveText('Old');
  await page.evaluate(() => window.configure(null));
  await expect(page.locator('section')).toHaveCount(0);
  await page.clock.runFor(1000);
  await page.evaluate(() => {
    window.toast('Queued');
    window.configure({});
  });
  await expect(page.locator('section')).toHaveCount(1);
  await page.clock.runFor(50);
  await expect(page.locator('[data-sonner-toast]')).toHaveText(['Queued'], { timeout: 500 });
});

test('auto-close fires only the auto-close callback, even on a reused id', async ({ page }) => {
  await pauseClock(page);
  await page.evaluate(() => {
    document.title = '';
    window.toast('Start', {
      id: 'task',
      duration: 500,
      onDismiss: () => {
        document.title += 'dismiss';
      },
      onAutoClose: () => {
        document.title += 'auto';
        window.toast('Continue', { id: 'task', duration: 1000 });
      },
    });
  });
  await page.clock.runFor(850);
  await expect(page.locator('li')).toHaveText('Continue');
  await page.clock.runFor(1000);
  await expect(page.locator('li')).toHaveCount(0);
  expect(await page.title()).toBe('auto');
});

test('a live update preserves its element and auto-close does not fire onDismiss', async ({ page }) => {
  await pauseClock(page);
  await page.evaluate(() => {
    document.title = '';
    window.toast('Start', {
      id: 'task',
      duration: 500,
      onDismiss: () => {
        document.title += 'dismiss';
      },
      onAutoClose: () => {
        document.title += 'auto';
      },
    });
  });
  await page.clock.runFor(50);
  await page.locator('li').evaluate((el) => el.setAttribute('data-original', ''));
  await page.evaluate(() => window.toast('Finish', { id: 'task' }));
  await page.clock.runFor(50);
  await expect(page.locator('li[data-original]')).toHaveText('Finish');
  await page.clock.runFor(900);
  await expect(page.locator('li')).toHaveCount(0);
  expect(await page.title()).toBe('auto');
});

test('removing the focused toast resumes the others', async ({ page }) => {
  await pauseClock(page);
  await page.evaluate(() => {
    window.toast('Other', { duration: 1000 });
    window.toast('Close me', { closeButton: true });
  });
  await page.clock.runFor(100);
  await page.locator('[data-close-button]').focus();
  await page.keyboard.press('Enter');
  await page.clock.runFor(300);
  await expect(page.locator('li')).toHaveText('Other');
  await page.clock.runFor(1500);
  await expect(page.locator('li')).toHaveCount(0, { timeout: 800 });
});
