import { type Page } from '@playwright/test';

import { openDialog, openPage } from './helpers';
import { expect, test } from './test';

// the label of the focused element, or its tag where it has none, and whether it is inside the dialog on screen
async function focused(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    return {
      inDialog: !!el?.closest('.df-modal.v-overlay--active .v-overlay__content'),
      text: el ? (el.getAttribute('aria-label') ?? el.textContent?.trim() ?? el.tagName) : null,
    };
  });
}

async function expectFocusInDialog(page: Page) {
  await expect.poll(async () => (await focused(page)).inDialog).toBe(true);
}

// presses `key` `times` times and checks after each press that focus stayed in the dialog
async function expectFocusStaysIn(page: Page, key: string, times: number) {
  for (let i = 0; i < times; i++) {
    await page.keyboard.press(key);
    await expectFocusInDialog(page);
  }
}

const overlayAbove = (page: Page) => page.locator('.v-overlay-container .v-overlay--active:not(.df-modal)');

test.describe('focus stays inside a dialog', () => {
  test.beforeEach(async ({ page }) => {
    await openPage(page, '/examples/dialog-keyboard');
    await page.getByRole('button', { name: 'Open Overlays Dialog' }).click();
    await expect(openDialog(page)).toBeVisible();
  });

  test('Tab cycles through the controls of the dialog', async ({ page }) => {
    await expectFocusStaysIn(page, 'Tab', 25);
  });

  test('Shift+Tab cycles through the controls of the dialog', async ({ page }) => {
    await expectFocusStaysIn(page, 'Shift+Tab', 25);
  });

  test('Tab from the last control moves to the first, Shift+Tab from the first to the last', async ({ page }) => {
    await openDialog(page).getByRole('button', { name: 'OK' }).focus();
    await page.keyboard.press('Tab');
    await expectFocusInDialog(page);
    await page.keyboard.press('Shift+Tab');
    await expect(openDialog(page).getByRole('button', { name: 'OK' })).toBeFocused();
  });

  test('a click on the scrim keeps focus on the focused control', async ({ page }) => {
    const menu = openDialog(page).getByRole('button', { name: 'Menu' });
    await menu.focus();
    await page.mouse.click(5, 5);
    await expect(menu).toBeFocused();
    await expect(openDialog(page)).toBeVisible();
  });

  test('a select menu keeps focus while open, and Tab moves on to the next field of the dialog', async ({ page }) => {
    const colour = openDialog(page).getByRole('combobox', { name: 'Colour' });
    await colour.click();
    await expect(overlayAbove(page).getByRole('option', { name: 'green' })).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await expect(overlayAbove(page).getByRole('option', { name: 'green' })).toBeVisible();

    await page.keyboard.press('Tab');
    await expect(overlayAbove(page)).toHaveCount(0);
    await expectFocusInDialog(page);
    expect((await focused(page)).text).not.toBe('Colour');
  });

  test('a date picker keeps focus while open', async ({ page }) => {
    const due = openDialog(page).getByLabel('Due date');
    await due.click();
    const picker = overlayAbove(page).locator('.v-date-picker');
    await expect(picker).toBeVisible();
    await picker.getByRole('button', { name: 'Next month' }).click();
    await expect(picker).toBeVisible();
    // the picker's own button, or the field it belongs to
    await expect
      .poll(() =>
        page.evaluate(() => {
          const el = document.activeElement;
          if (el?.closest('.v-date-picker')) return 'picker';
          return (el as HTMLInputElement | null)?.labels?.[0]?.textContent ?? '';
        }),
      )
      .toMatch(/^(picker|Due date)$/);
  });

  test('a menu opened from the dialog keeps focus while open', async ({ page }) => {
    await openDialog(page).getByRole('button', { name: 'Menu' }).click();
    const item = overlayAbove(page).getByText('First item');
    await expect(item).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await expect(item).toBeVisible();
    await expect
      .poll(() => page.evaluate(() => !!document.activeElement?.closest('.v-menu .v-overlay__content')))
      .toBe(true);
  });

  test('a dialog opened from the dialog traps focus, and on close focus returns to the dialog under it', async ({
    page,
  }) => {
    const opener = openDialog(page).getByRole('button', { name: 'Open Nested Dialog' });
    await opener.click();
    await expect(openDialog(page)).toContainText('A dialog opened from a dialog');
    await expectFocusStaysIn(page, 'Tab', 6);
    await expectFocusStaysIn(page, 'Shift+Tab', 6);

    await page.keyboard.press('Escape');
    await expect(openDialog(page)).toContainText('Overlays');
    await expect(opener).toBeFocused();
  });

  test('closing the dialog returns focus to the button that opened it', async ({ page }) => {
    await openDialog(page).getByRole('button', { name: 'Cancel' }).click();
    await expect(openDialog(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Open Overlays Dialog' })).toBeFocused();
  });
});

test('a dialog with one action keeps Tab and Shift+Tab on it', async ({ page }) => {
  await openPage(page, '/examples/dialog-keyboard');
  await page.getByRole('button', { name: 'Open Done Dialog' }).click();
  await expect(openDialog(page)).toContainText('Done only');
  await expectFocusStaysIn(page, 'Tab', 4);
  await expectFocusStaysIn(page, 'Shift+Tab', 4);

  await page.keyboard.press('Enter');
  await expect(openDialog(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Open Done Dialog' })).toBeFocused();
});

// the content element of the dialog on screen holds focus
async function expectDialogFocused(page: Page) {
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.matches('.df-modal.v-overlay--active .v-overlay__content')))
    .toBe(true);
}

test.describe('focus returns to the same element of a dialog whose content changed while covered', () => {
  const row = (page: Page, id: string) => openDialog(page).locator(`[data-row="${id}"]`);

  test.beforeEach(async ({ page }) => {
    await openPage(page, '/examples/dialog-focus');
    await page.getByRole('button', { name: 'Open Rows Dialog' }).click();
    await expect(openDialog(page)).toContainText('Rows');
  });

  test('a button with the label of other buttons, in a row moved while covered', async ({ page }) => {
    const insert = row(page, 'C').getByRole('button', { name: 'Insert' });
    await insert.click();
    await expect(openDialog(page)).toContainText('Changes');
    await openDialog(page).getByRole('button', { name: 'Reverse Rows' }).click();
    await page.keyboard.press('Escape');

    await expect(openDialog(page)).toContainText('Rows');
    await expect(openDialog(page).locator('[data-row]').first()).toHaveAttribute('data-row', 'C');
    await expect(insert).toBeFocused();
  });

  test('a field with the label of other fields, after a row above it was removed while covered', async ({ page }) => {
    const name = row(page, 'B').getByLabel('Name');
    await name.click();
    await page.keyboard.press('Enter');
    await expect(openDialog(page)).toContainText('Changes');
    await openDialog(page).getByRole('button', { name: 'Remove First Row' }).click();
    await page.keyboard.press('Escape');

    await expect(openDialog(page)).toContainText('Rows');
    await expect(row(page, 'A')).toHaveCount(0);
    await expect(name).toBeFocused();
  });

  test('the dialog itself, where the focused element was removed while covered', async ({ page }) => {
    await row(page, 'A').getByRole('button', { name: 'Insert' }).click();
    await openDialog(page).getByRole('button', { name: 'Remove First Row' }).click();
    await openDialog(page).getByRole('button', { name: 'Done' }).click();

    await expect(openDialog(page)).toContainText('Rows');
    await expectDialogFocused(page);
  });
});

test.describe('focus returns from dialogs opened from code', () => {
  test.beforeEach(async ({ page }) => {
    await openPage(page, '/examples/dialog-focus');
  });

  test('a dialog opened from the page returns focus to the page button', async ({ page }) => {
    const opener = page.getByRole('button', { name: 'Open Message' });
    await opener.click();
    await expect(openDialog(page)).toContainText('A dialog opened from code.');
    await page.keyboard.press('Escape');
    await expect(openDialog(page)).toHaveCount(0);
    await expect(opener).toBeFocused();
  });

  test('a dialog stacked on a dialog focuses the dialog below on close, which returns focus to the page', async ({
    page,
  }) => {
    const opener = page.getByRole('button', { name: 'Open Stacked Messages' });
    await opener.click();
    await openDialog(page).getByRole('button', { name: 'Open Second Message' }).click();
    await expect(openDialog(page)).toContainText('A dialog from code above a dialog from code.');
    await expectFocusInDialog(page);

    await page.keyboard.press('Escape');
    await expect(openDialog(page)).toContainText('First');
    await expectDialogFocused(page);

    await page.keyboard.press('Escape');
    await expect(openDialog(page)).toHaveCount(0);
    await expect(opener).toBeFocused();
  });

  test('a button that a click does not focus, as in macOS Safari and Firefox, gets focus back', async ({ page }) => {
    const opener = page.getByRole('button', { name: 'Open Message' });
    // a pointer press and a click without the focus a click gives the button in Chromium
    await opener.evaluate((el) => {
      el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      (el as HTMLElement).click();
    });
    await expect(openDialog(page)).toContainText('A dialog opened from code.');
    await page.keyboard.press('Escape');
    await expect(openDialog(page)).toHaveCount(0);
    await expect(opener).toBeFocused();
  });
});

test('a dialog whose opener is removed on close leaves focus off the removed button', async ({ page }) => {
  await openPage(page, '/examples/dialog-focus');
  await page.getByRole('button', { name: 'Open Once', exact: true }).click();
  await expect(openDialog(page)).toContainText('Once');
  await page.keyboard.press('Escape');
  await expect(openDialog(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Open Once', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Restore Open Once' })).toBeVisible();
  // with no dialog open, focus is on the page itself: not on the removed button, and not in the closed dialog
  await expect
    .poll(() =>
      page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return 'body';
        if (!el.isConnected) return 'removed element';
        return el.closest('.df-modal') ? 'closed dialog' : `${el.tagName}: ${el.textContent?.trim()}`;
      }),
    )
    .toBe('body');
});
