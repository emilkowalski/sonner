import { expect, test, type Page } from '@playwright/test';

async function getFocusState(page: Page) {
  return page.evaluate(() => {
    const openerHost = document.getElementById('opener-host');
    const openerRoot = openerHost?.shadowRoot;
    const destination = openerRoot?.getElementById('destination') as HTMLElement | null;
    return {
      documentActiveId: (document.activeElement as HTMLElement | null)?.id ?? null,
      openerRootActiveId: (openerRoot?.activeElement as HTMLElement | null)?.id ?? null,
      destinationFocusInCount: Number(destination?.dataset.focusinCount ?? '0'),
    };
  });
}

test.describe('Shadow root focus restoration', () => {
  test('preserves deliberate focus move from toast action across shadow roots', async ({ page, browserName }) => {
    await page.goto('/shadow-focus');
    await page.locator('#opener').click();
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(1);

    const tabKey = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
    await page.keyboard.press('Alt+KeyT');
    await page.keyboard.press(tabKey);
    await page.keyboard.press(tabKey);
    await expect(page.locator('[data-action]')).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);

    const state = await getFocusState(page);
    expect(state.documentActiveId).toBe('opener-host');
    expect(state.openerRootActiveId).toBe('destination');
    expect(state.destinationFocusInCount).toBeGreaterThan(0);
  });

  test('preserves deliberate focus move from toast action after ordinary Tab entry', async ({ page, browserName }) => {
    await page.goto('/shadow-focus');
    await page.locator('#opener').click();
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(1);

    const tabKey = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
    await page.keyboard.press(tabKey);
    await page.keyboard.press(tabKey);
    await expect(page.locator('[data-action]')).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);

    const state = await getFocusState(page);
    expect(state.documentActiveId).toBe('opener-host');
    expect(state.openerRootActiveId).toBe('destination');
    expect(state.destinationFocusInCount).toBeGreaterThan(0);
  });

  test('preserves deliberate focus move from toast action when opener shadow root delegates focus', async ({
    page,
    browserName,
  }) => {
    await page.goto('/shadow-focus?delegate=1');
    await page.locator('#opener').click();
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(1);

    const tabKey = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
    await page.keyboard.press('Alt+KeyT');
    await page.keyboard.press(tabKey);
    await page.keyboard.press(tabKey);
    await expect(page.locator('[data-action]')).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);

    const state = await getFocusState(page);
    expect(state.documentActiveId).toBe('opener-host');
    expect(state.openerRootActiveId).toBe('destination');
    expect(state.destinationFocusInCount).toBeGreaterThan(0);
  });

  test('preserves deliberate focus move from ref cleanup when last toast unmounts across shadow roots', async ({
    page,
    browserName,
  }) => {
    await page.goto('/shadow-focus?cleanup=1');
    await page.locator('#opener').click();
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(1);

    const tabKey = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
    await page.keyboard.press('Alt+KeyT');
    await page.keyboard.press(tabKey);
    await page.keyboard.press(tabKey);
    await expect(page.locator('[data-close-button]')).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);

    const state = await getFocusState(page);
    expect(state.documentActiveId).toBe('opener-host');
    expect(state.openerRootActiveId).toBe('destination');
    expect(state.destinationFocusInCount).toBeGreaterThan(0);
  });

  test('still restores focus to opener host when last toast unmounts without a deliberate focus move', async ({
    page,
    browserName,
  }) => {
    await page.goto('/shadow-focus?restore=1');
    await page.locator('#opener').click();
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(1);

    const tabKey = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
    await page.keyboard.press('Alt+KeyT');
    await page.keyboard.press(tabKey);
    await page.keyboard.press(tabKey);
    await expect(page.locator('[data-close-button]')).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);

    const state = await getFocusState(page);
    expect(state.documentActiveId).toBe('opener-host');
    expect(state.openerRootActiveId).toBeNull();
  });

  test('still restores focus via delegatesFocus when last toast unmounts without a deliberate focus move', async ({
    page,
    browserName,
  }) => {
    await page.goto('/shadow-focus?restore=1&delegate=1');
    await page.locator('#opener').click();
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(1);

    const tabKey = browserName === 'webkit' ? 'Alt+Tab' : 'Tab';
    await page.keyboard.press('Alt+KeyT');
    await page.keyboard.press(tabKey);
    await page.keyboard.press(tabKey);
    await expect(page.locator('[data-close-button]')).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);

    const state = await getFocusState(page);
    expect(state.documentActiveId).toBe('opener-host');
    expect(state.openerRootActiveId).toBe('first');
  });
});
