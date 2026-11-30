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
