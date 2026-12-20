import { expect, test } from '@playwright/test';
import { toast } from 'sonner';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test.describe('Basic functionality', () => {
  test('toast is rendered and disappears after the default timeout', async ({ page }) => {
    await page.getByTestId('default-button').click();
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(1);
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
  });

  test('various toast types are rendered correctly', async ({ page }) => {
    await page.getByTestId('success').click();
    await expect(page.getByText('My Success Toast', { exact: true })).toHaveCount(1);

    await page.getByTestId('error').click();
    await expect(page.getByText('My Error Toast', { exact: true })).toHaveCount(1);

    await page.getByTestId('action').click();
    await expect(page.locator('[data-button]')).toHaveCount(1);
  });

  test('show correct toast content based on promise state', async ({ page }) => {
    await page.getByTestId('promise').click();
    await expect(page.getByText('Loading...')).toHaveCount(1);
    await expect(page.getByText('Loaded')).toHaveCount(1);
  });

  test('handle toast promise rejections', async ({ page }) => {
    const rejectedPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('Promise rejected')), 100));
    try {
      toast.promise(rejectedPromise, {});
    } catch {
      throw new Error('Promise should not have rejected without unwrap');
    }

    await expect(toast.promise(rejectedPromise, {}).unwrap()).rejects.toThrow('Promise rejected');
  });

  test('promise toast with extended configuration', async ({ page }) => {
    await page.getByTestId('extended-promise').click();

    // Check loading state
    await expect(page.getByText('Loading...')).toHaveCount(1);

    // Check success state with custom message and description
    await expect(page.getByText('Sonner toast has been added')).toHaveCount(1);
    await expect(page.getByText('Custom description for the Success state')).toHaveCount(1);

    // Verify global description is not shown (overridden by success description)
    await expect(page.getByText('Global description')).toHaveCount(0);
  });

  test('promise toast with extended error configuration', async ({ page }) => {
    await page.getByTestId('extended-promise-error').click();

    // Check loading state
    await expect(page.getByText('Loading...')).toHaveCount(1);

    // Check error state
    await expect(page.getByText('An error occurred')).toHaveCount(1);

    // Verify action button is present
    const actionButton = page.getByText('Retry');
    await expect(actionButton).toHaveCount(1);

    // Click retry button and verify it doesn't close the toast (due to preventDefault)
    await actionButton.click();
    await expect(page.getByText('An error occurred')).toHaveCount(1);
  });

  test('promise toast with Error object rejection', async ({ page }) => {
    await page.getByTestId('error-promise').click();

    // Check error state shows the error message correctly
    await expect(page.getByText('Error Raise: Error: Not implemented')).toHaveCount(1);
  });

  test('render custom jsx in toast', async ({ page }) => {
    await page.getByTestId('custom').click();
    await expect(page.getByText('jsx')).toHaveCount(1);
  });

  test('toast is removed after swiping down', async ({ page }) => {
    await page.getByTestId('default-button').click();
    await page.hover('[data-sonner-toast]');
    await page.mouse.down();
    await page.mouse.move(0, 800);
    await page.mouse.up();
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
  });

  test('dismissible toast is not removed when dragged', async ({ page }) => {
    await page.getByTestId('non-dismissible-toast').click();
    const toast = page.locator('[data-sonner-toast]');
    const dragBoundingBox = await toast.boundingBox();

    if (!dragBoundingBox) return;
    await page.mouse.move(dragBoundingBox.x + dragBoundingBox.width / 2, dragBoundingBox.y);

    await page.mouse.down();
    await page.mouse.move(0, dragBoundingBox.y + 300);

    await page.mouse.up();
    await expect(page.getByTestId('non-dismissible-toast')).toHaveCount(1);
  });

  test('toast is removed after swiping up', async ({ page }) => {
    await page.goto('/?position=top-left');
    await page.getByTestId('default-button').click();
    await page.hover('[data-sonner-toast]');
    await page.mouse.down();
    await page.mouse.move(0, -800);
    await page.mouse.up();
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
  });

  test('toast is not removed when hovered', async ({ page }) => {
    await page.getByTestId('default-button').click();

    // Wait for toast to be visible first
    await expect(page.locator('[data-sonner-toast]')).toBeVisible();

    // Hover the toast
    await page.hover('[data-sonner-toast]');

    // Wait a bit to ensure hover is registered
    await page.waitForTimeout(100);

    // Create a longer timeout to verify toast persists
    await page.waitForTimeout(5000);

    // Verify toast is still visible
    await expect(page.locator('[data-sonner-toast]')).toBeVisible();
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(1);
  });

  test('toast is not removed while focus is inside it', async ({ page }) => {
    await page.getByTestId('close-button').click();
    await expect(page.locator('[data-sonner-toast]')).toBeVisible();

    await page.locator('[data-close-button]').focus();
    await expect(page.locator('[data-sonner-toast]')).toHaveAttribute('data-paused', 'true');

    // Longer than the default 4s duration
    await page.waitForTimeout(5000);
    await expect(page.locator('[data-sonner-toast]')).toBeVisible();

    await page.getByTestId('theme-button').focus();
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0, { timeout: 6000 });
  });

  test('toast clicked with the mouse still expires after the pointer leaves', async ({ page }) => {
    await page.getByTestId('default-button').click();
    await expect(page.locator('[data-sonner-toast]')).toBeVisible();

    // Clicking focuses the toast, but that alone should not pin it
    await page.locator('[data-sonner-toast]').click();
    await page.mouse.move(0, 0);
    await expect(page.locator('[data-sonner-toast]')).toHaveAttribute('data-paused', 'false');
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0, { timeout: 6000 });
  });

  test('toast updated by id while hovered gets a full duration after leaving', async ({ page }) => {
    await page.getByTestId('update-toast-while-hovered').click();
    await expect(page.getByText('Saving')).toBeVisible();

    // Hover partway through the 2s duration, then let the update land
    await page.waitForTimeout(1000);
    await page.hover('[data-sonner-toast]');
    await expect(page.getByText('Saved')).toBeVisible();

    await page.mouse.move(0, 0);
    // The updated toast should still be around well past the ~1s that was
    // left of the original duration
    await page.waitForTimeout(1500);
    await expect(page.getByText('Saved')).toBeVisible();
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0, { timeout: 3000 });
  });

  test('toast still expires when an update removes the focused element', async ({ page }) => {
    await page.getByTestId('update-toast-removing-action').click();
    await expect(page.getByText('Action toast here')).toBeVisible();

    await page.locator('[data-button]').focus();
    await expect(page.locator('[data-sonner-toast]')).toHaveAttribute('data-paused', 'true');

    // The update removes the focused action button; the toast should not
    // stay paused forever waiting for a blur that never comes
    await expect(page.getByText('Updated without action')).toBeVisible();
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0, { timeout: 5000 });
  });

  test('toast is not removed if duration is set to infinity', async ({ page }) => {
    await page.getByTestId('infinity-toast').click();

    await expect(page.locator('[data-sonner-toast]')).toBeVisible();

    const toast = page.locator('[data-sonner-toast]');
    await toast.hover({ force: true });

    await page.waitForTimeout(100);

    await page.waitForTimeout(5000);

    await expect(toast).toBeVisible();
    await expect(toast).toHaveCount(1);
  });

  test('toast is not removed when event prevented in action', async ({ page }) => {
    await page.getByTestId('action-prevent').click();
    await page.locator('[data-button]').click();
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(1);
  });

  test("toast's auto close callback gets executed correctly", async ({ page }) => {
    await page.getByTestId('auto-close-toast-callback').click();
    await expect(page.getByTestId('auto-close-el')).toHaveCount(1);
  });

  test("toast's dismiss callback gets executed correctly", async ({ page }) => {
    await page.getByTestId('dismiss-toast-callback').click();
    const toast = page.locator('[data-sonner-toast]');

    await toast.waitFor({ state: 'visible' });

    const box = await toast.boundingBox();
    if (!box) return;

    const startX = box.x + box.width / 2;
    const startY = box.y + box.height / 2;

    await page.mouse.move(startX, startY);
    await page.mouse.down();

    // Small initial movement to trigger drag
    await page.mouse.move(startX, startY + 20, { steps: 5 });

    // Main swipe movement
    await page.mouse.move(startX, startY + 300, { steps: 10 });
    await page.mouse.up();

    await expect(page.getByTestId('dismiss-el')).toHaveCount(1);
  });

  test("toaster's theme should be light", async ({ page }) => {
    await page.getByTestId('infinity-toast').click();
    await expect(page.locator('[data-sonner-toaster]')).toHaveAttribute('data-sonner-theme', 'light');
  });

  test("toaster's theme should be dark", async ({ page }) => {
    await page.goto('/?theme=dark');
    await page.getByTestId('infinity-toast').click();
    await expect(page.locator('[data-sonner-toaster]')).toHaveAttribute('data-sonner-theme', 'dark');
  });

  test("toaster's theme should be changed", async ({ page }) => {
    await page.getByTestId('infinity-toast').click();
    await expect(page.locator('[data-sonner-toaster]')).toHaveAttribute('data-sonner-theme', 'light');
    await page.getByTestId('theme-button').click();
    await expect(page.locator('[data-sonner-toaster]')).toHaveAttribute('data-sonner-theme', 'dark');
  });

  test('return focus to the previous focused element', async ({ page }) => {
    await page.getByTestId('custom').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(1);
    await page.getByTestId('dismiss-button').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
    await expect(page.getByTestId('custom')).toBeFocused();
  });

  test("toaster's dir prop is reflected correctly", async ({ page }) => {
    await page.goto('/?dir=rtl');
    await page.getByTestId('default-button').click();
    await expect(page.locator('[data-sonner-toaster]')).toHaveAttribute('dir', 'rtl');
  });

  test("toaster respects the HTML's dir attribute", async ({ page }) => {
    await page.evaluate(() => {
      document.documentElement.setAttribute('dir', 'rtl');
    });
    await page.getByTestId('default-button').click();
    await expect(page.locator('[data-sonner-toaster]')).toHaveAttribute('dir', 'rtl');
  });

  test("toaster respects its own dir attribute over HTML's", async ({ page }) => {
    await page.goto('/?dir=ltr');
    await page.evaluate(() => {
      document.documentElement.setAttribute('dir', 'rtl');
    });
    await page.getByTestId('default-button').click();
    await expect(page.locator('[data-sonner-toaster]')).toHaveAttribute('dir', 'ltr');
  });

  test('show correct toast content when updating', async ({ page }) => {
    await page.getByTestId('update-toast').click();
    await expect(page.getByText('My Unupdated Toast')).toHaveCount(0);
    await expect(page.getByText('My Updated Toast')).toHaveCount(1);
  });

  test('should update toast content and duration after 3 seconds', async ({ page }) => {
    await page.getByTestId('update-toast-duration').click();

    const initialToast = page.getByText('My Unupdated Toast, Updated After 3 Seconds');
    await expect(initialToast).toBeVisible();

    await page.waitForTimeout(3000);
    const updatedToast = page.getByText('My Updated Toast, Close After 1 Second');
    await expect(updatedToast).toBeVisible();

    await expect(initialToast).not.toBeVisible();

    await page.waitForTimeout(1200);
    await expect(updatedToast).not.toBeVisible();
  });

  test('cancel button is rendered with custom styles', async ({ page }) => {
    await page.getByTestId('custom-cancel-button-toast').click();
    const button = await page.locator('[data-cancel]');

    await expect(button).toHaveCSS('background-color', 'rgb(254, 226, 226)');
  });

  test('cancel button dismisses the custom toast with empty id', async ({ page }) => {
    await page.getByTestId('custom-with-empty-id').click();

    await expect(page.locator('[data-sonner-toast]')).toHaveCount(1);
    await page.getByTestId('dismiss-button').click();
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
  });

  test('action button is rendered with custom styles', async ({ page }) => {
    await page.getByTestId('action').click();
    const button = await page.locator('[data-button]');

    await expect(button).toHaveCSS('background-color', 'rgb(219, 239, 255)');
  });

  test('string description is rendered', async ({ page }) => {
    await page.getByTestId('string-description').click();
    await expect(page.getByText('string description')).toHaveCount(1);
  });

  test('ReactNode description is rendered', async ({ page }) => {
    await page.getByTestId('react-node-description').click();
    await expect(page.getByText('This is my custom ReactNode description')).toHaveCount(1);
  });

  test('aria labels are custom', async ({ page }) => {
    await page.getByRole('button', { name: 'With custom ARIA labels' }).click();
    await expect(page.getByText('Toast with custom ARIA labels')).toHaveCount(1);
    await expect(page.getByLabel('Notices')).toHaveCount(1);
    await expect(page.getByLabel('Yeet the notice', { exact: true })).toHaveCount(1);
  });

  test('toast with toasterId only appears in the correct Toaster', async ({ page }) => {
    await page.getByTestId('toast-secondary').click();
    const secondaryToaster = page.locator('[data-sonner-toaster][data-x-position="left"][data-y-position="top"]');
    await expect(secondaryToaster.getByText('Secondary Toaster Toast')).toHaveCount(1);
    const globalToaster = page.locator('[data-sonner-toaster][data-x-position="right"][data-y-position="bottom"]');
    await expect(globalToaster.getByText('Secondary Toaster Toast')).toHaveCount(0);
  });

  test('toast without toasterId only appears in the global Toaster', async ({ page }) => {
    await page.getByTestId('toast-global').click();
    const globalToaster = page.locator('[data-sonner-toaster][data-x-position="right"][data-y-position="bottom"]');
    await expect(globalToaster.getByText('Global Toaster Toast')).toHaveCount(1);
    const secondaryToaster = page.locator('[data-sonner-toaster][data-x-position="left"][data-y-position="top"]');
    await expect(secondaryToaster.getByText('Global Toaster Toast')).toHaveCount(0);
  });

  test('toast with testId renders data-testid attribute correctly', async ({ page }) => {
    await page.getByTestId('testid-toast-button').click();
    await expect(page.getByTestId('my-test-toast')).toBeVisible();
    await expect(page.getByTestId('my-test-toast')).toHaveText('Toast with test ID');
  });

  test('toast without testId does not have data-testid attribute', async ({ page }) => {
    await page.getByTestId('default-button').click();
    const toast = page.locator('[data-sonner-toast]');
    await expect(toast).toBeVisible();
    await expect(toast).not.toHaveAttribute('data-testid');
  });

  test('promise toast with testId maintains testId through state changes', async ({ page }) => {
    await page.getByTestId('testid-promise-toast-button').click();
    await expect(page.getByTestId('promise-test-toast')).toBeVisible();
    await expect(page.getByTestId('promise-test-toast')).toHaveText('Loading...');
    await expect(page.getByTestId('promise-test-toast')).toHaveText('Loaded');
  });

  test('classNames.default is only applied to toasts without a type', async ({ page }) => {
    await page.getByTestId('default-button').click();
    await expect(page.locator('[data-sonner-toast]')).toHaveClass(/default-toast-classname/);

    await page.getByTestId('success').click();
    const successToast = page.locator('[data-sonner-toast][data-type="success"]');
    await expect(successToast).toHaveClass(/success-toast-classname/);
    await expect(successToast).not.toHaveClass(/default-toast-classname/);
  });

  test('custom icon is only rendered once in a promise toast', async ({ page }) => {
    await page.getByTestId('promise-custom-icon').click();
    await expect(page.getByText('Loading...')).toHaveCount(1);

    await expect(page.getByText('Loaded')).toHaveCount(1);
    await expect(page.getByTestId('custom-success-icon')).toHaveCount(1);
  });

  test('icons are hidden from assistive technology', async ({ page }) => {
    await page.getByTestId('close-button').click();
    await expect(page.locator('[data-sonner-toast] [data-close-button] svg')).toHaveAttribute('aria-hidden', 'true');

    await page.getByTestId('success').click();
    await expect(page.locator('[data-sonner-toast] [data-icon] svg')).toHaveAttribute('aria-hidden', 'true');
  });

  test('toast created before the Toaster mounts is still shown', async ({ page }) => {
    await page.goto('/?toastOnMount');
    await expect(page.getByText('Toast rendered on mount')).toHaveCount(1);
  });

  test('a new toast reusing the id of a dismissed toast does not inherit its props', async ({ page }) => {
    await page.getByTestId('reused-id-with-action').click();
    await expect(page.locator('[data-action]')).toHaveCount(1);

    // Wait for the first toast to close on its own
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);

    await page.getByTestId('reused-id-without-action').click();
    const newToast = page.locator('[data-sonner-toast]');
    await expect(newToast).toHaveCount(1);
    // Fails if the action button of the previous toast is still rendered
    await expect(newToast).toHaveText('Toast without action');
  });

  test('dismissed toasts do not pile up in the history', async ({ page }) => {
    await page.getByTestId('history-flood').click();
    await expect(page.getByTestId('history-size')).toHaveText('100');
  });

  test('toast is not dismissed by a fast swipe in a direction that is not allowed', async ({ page }) => {
    await page.goto('/?position=top-center&swipeDirections=top,right');
    await page.getByTestId('default-button').click();

    const toast = page.locator('[data-sonner-toast]');
    const box = await toast.boundingBox();
    if (!box) throw new Error('Toast not rendered');

    // Fast flick to the left, `left` is not in swipeDirections
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x - 200, box.y + box.height / 2, { steps: 5 });
    await page.mouse.up();

    // Long enough for the exit animation to have removed the toast if it had been dismissed
    await page.waitForTimeout(500);
    await expect(toast).toHaveCount(1);
  });

  test('toast() clears the loading state of a toast with the same id', async ({ page }) => {
    await page.getByTestId('loading-toast-fixed-id').click();
    const toast = page.locator('[data-sonner-toast]');
    await expect(toast).toHaveAttribute('data-type', 'loading');

    await page.getByTestId('default-toast-fixed-id').click();
    await expect(toast).toHaveText('Done');
    await expect(toast).not.toHaveAttribute('data-type', 'loading');
    await expect(toast.locator('.sonner-loading-wrapper')).toHaveCount(0);
  });

  test('toast.custom() clears the loading state of a toast with the same id', async ({ page }) => {
    await page.getByTestId('loading-toast-fixed-id').click();
    const toast = page.locator('[data-sonner-toast]');
    await expect(toast).toHaveAttribute('data-type', 'loading');

    await page.getByTestId('custom-toast-fixed-id').click();
    await expect(toast).toHaveText('Custom done');
    await expect(toast).not.toHaveAttribute('data-type', 'loading');
    await expect(toast.locator('.sonner-loading-wrapper')).toHaveCount(0);
  });

  test('toast recreated right after being dismissed stays on screen', async ({ page }) => {
    await page.getByTestId('dismiss-and-recreate').click();

    // The pending dismissal must not take the newly created toast down with it
    await page.waitForTimeout(500);
    await expect(page.getByText('Remounted toast')).toHaveCount(1);
  });

  test('description fills the width of the toast', async ({ page }) => {
    await page.getByTestId('react-node-description-wide').click();

    const description = await page.getByTestId('wide-description').boundingBox();
    const toast = await page.locator('[data-sonner-toast]').boundingBox();
    if (!description || !toast) throw new Error('Toast not rendered');

    // Full width minus the padding and the icon-less content offset
    expect(description.width).toBeGreaterThan(toast.width - 60);
  });

  test('action button stays right aligned', async ({ page }) => {
    await page.getByTestId('action').click();

    const button = await page.locator('[data-action]').boundingBox();
    const toast = await page.locator('[data-sonner-toast]').boundingBox();
    if (!button || !toast) throw new Error('Toast not rendered');

    expect(button.x + button.width).toBeGreaterThan(toast.x + toast.width - 30);
  });

  test('toast is dismissed by a fast swipe in an allowed direction', async ({ page }) => {
    await page.goto('/?position=top-center&swipeDirections=top,right');
    await page.getByTestId('default-button').click();

    const toast = page.locator('[data-sonner-toast]');
    const box = await toast.boundingBox();
    if (!box) throw new Error('Toast not rendered');

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width + 200, box.y + box.height / 2, { steps: 5 });
    await page.mouse.up();

    await expect(toast).toHaveCount(0);
  });
});
