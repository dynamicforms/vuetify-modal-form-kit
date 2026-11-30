import { type Page } from '@playwright/test';

import { openDialog, openPage, titleCloseButton } from './helpers';
import { expect, test } from './test';

const result = (page: Page) => page.locator('.demo-container .v-alert');
// an overlay open above the dialog: a menu, a picker or a tooltip
const overlayAbove = (page: Page) => page.locator('.v-overlay-container .v-overlay--active:not(.df-modal)');

// the dialog is still on screen after one Escape, and the next Escape cancels it
async function expectSecondEscapeCancels(page: Page) {
  await expect(overlayAbove(page)).toHaveCount(0);
  await expect(openDialog(page)).toContainText('Overlays');
  await page.keyboard.press('Escape');
  await expect(openDialog(page)).toHaveCount(0);
  await expect(result(page)).toContainText('cancel');
}

test.describe('Escape closes the topmost overlay of a dialog', () => {
  test.beforeEach(async ({ page }) => {
    await openPage(page, '/examples/dialog-keyboard');
    await page.getByRole('button', { name: 'Open Overlays Dialog' }).click();
    await expect(openDialog(page)).toBeVisible();
  });

  test('with nothing open inside the dialog, Escape cancels it', async ({ page }) => {
    await page.keyboard.press('Escape');
    await expect(openDialog(page)).toHaveCount(0);
    await expect(result(page)).toContainText('cancel');
  });

  test('a select menu closes on the first Escape and the dialog on the second', async ({ page }) => {
    await openDialog(page).getByRole('combobox', { name: 'Colour' }).click();
    await expect(overlayAbove(page).getByRole('option', { name: 'green' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expectSecondEscapeCancels(page);
  });

  test('a date picker closes on the first Escape and the dialog on the second', async ({ page }) => {
    await openDialog(page).getByLabel('Due date').click();
    await expect(overlayAbove(page).locator('.v-date-picker')).toBeVisible();

    await page.keyboard.press('Escape');
    await expectSecondEscapeCancels(page);
  });

  test('a menu opened from the dialog closes on the first Escape and the dialog on the second', async ({ page }) => {
    await openDialog(page).getByRole('button', { name: 'Menu' }).click();
    await expect(overlayAbove(page).getByText('First item')).toBeVisible();

    await page.keyboard.press('Escape');
    await expectSecondEscapeCancels(page);
  });

  test('a tooltip closes on the first Escape and the dialog on the second', async ({ page }) => {
    await openDialog(page).getByRole('button', { name: 'Tooltip' }).hover();
    await expect(overlayAbove(page)).toContainText('A tooltip above the dialog');

    await page.keyboard.press('Escape');
    await expectSecondEscapeCancels(page);
  });

  test('a menu of the rich text toolbar closes on the first Escape and the dialog on the second', async ({ page }) => {
    const editor = openDialog(page).locator('[contenteditable="true"]');
    await editor.click();
    await page.keyboard.type('Some notes');
    await openDialog(page).getByRole('button', { name: 'Paragraph' }).click();
    await expect(overlayAbove(page)).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(overlayAbove(page)).toHaveCount(0);
    await editor.click();
    await expectSecondEscapeCancels(page);
  });

  test('Escape in the rich text editor with no menu open cancels the dialog', async ({ page }) => {
    await openDialog(page).locator('[contenteditable="true"]').click();
    await page.keyboard.type('Some notes');

    await page.keyboard.press('Escape');
    await expect(openDialog(page)).toHaveCount(0);
    await expect(result(page)).toContainText('cancel');
  });

  test('a dialog opened from the dialog closes on the first Escape and the dialog under it on the second', async ({
    page,
  }) => {
    await openDialog(page).getByRole('button', { name: 'Open Nested Dialog' }).click();
    await expect(openDialog(page)).toContainText('A dialog opened from a dialog');

    await page.keyboard.press('Escape');
    await expect(result(page)).toContainText('nested: no');
    await expectSecondEscapeCancels(page);
  });

  test('OK, Cancel and a menu item run from the mouse', async ({ page }) => {
    await openDialog(page).getByRole('button', { name: 'Menu' }).click();
    await overlayAbove(page).getByText('Second item').click();
    await expect(result(page)).toContainText('second item');

    await openDialog(page).getByRole('button', { name: 'OK' }).click();
    await expect(openDialog(page)).toHaveCount(0);
    await expect(result(page)).toContainText('ok');

    await page.getByRole('button', { name: 'Open Overlays Dialog' }).click();
    await openDialog(page).getByRole('button', { name: 'Cancel' }).click();
    await expect(openDialog(page)).toHaveCount(0);
    await expect(result(page)).toContainText('cancel');
  });
});

test.describe('Enter on a focused control of a dialog', () => {
  const actionsRun = (page: Page) => result(page).locator('.actions-run');

  test.beforeEach(async ({ page }) => {
    await openPage(page, '/examples/dialog-keyboard');
    await page.getByRole('button', { name: 'Open Overlays Dialog' }).click();
    await expect(openDialog(page)).toBeVisible();
  });

  test('opens the menu of a menu button and leaves the dialog open', async ({ page }) => {
    await openDialog(page).getByRole('button', { name: 'Menu' }).focus();
    await page.keyboard.press('Enter');
    await expect(overlayAbove(page).getByText('First item')).toBeVisible();
    await expect(openDialog(page)).toContainText('Overlays');
    await expect(result(page)).toHaveCount(0);

    await page.keyboard.press('Escape');
    await expectSecondEscapeCancels(page);
  });

  test('opens the menu of a closed select and leaves the dialog open', async ({ page }) => {
    await openDialog(page).getByRole('combobox', { name: 'Colour' }).focus();
    await page.keyboard.press('Enter');
    await expect(overlayAbove(page).getByRole('option', { name: 'green' })).toBeVisible();
    await expect(openDialog(page)).toContainText('Overlays');

    await page.keyboard.press('Escape');
    await expectSecondEscapeCancels(page);
  });

  test('in the date field runs the confirm action, with a typed date and with focus alone', async ({ page }) => {
    const due = openDialog(page).getByLabel('Due date');
    await due.focus();
    await page.keyboard.type('2026-12-24');
    await page.keyboard.press('Enter');
    await expect(openDialog(page)).toHaveCount(0);
    await expect(result(page)).toContainText('ok');
    await expect(actionsRun(page)).toHaveText('1');

    await page.getByRole('button', { name: 'Open Overlays Dialog' }).click();
    await openDialog(page).getByLabel('Due date').focus();
    await page.keyboard.press('Enter');
    await expect(openDialog(page)).toHaveCount(0);
    await expect(actionsRun(page)).toHaveText('2');
  });

  test("runs the focused action button's action once", async ({ page }) => {
    await openDialog(page).getByRole('button', { name: 'Cancel' }).focus();
    await page.keyboard.press('Enter');
    await expect(openDialog(page)).toHaveCount(0);
    await expect(result(page)).toContainText('cancel');
    await expect(actionsRun(page)).toHaveText('1');

    await page.getByRole('button', { name: 'Open Overlays Dialog' }).click();
    await openDialog(page).getByRole('button', { name: 'OK' }).focus();
    await page.keyboard.press('Enter');
    await expect(openDialog(page)).toHaveCount(0);
    await expect(result(page)).toContainText('ok');
    await expect(actionsRun(page)).toHaveText('2');
  });
});

test('a dialog without a reject action stays open on Escape and has no close button', async ({ page }) => {
  await openPage(page, '/examples/dialog-keyboard');
  await page.getByRole('button', { name: 'Open Done Dialog' }).click();
  await expect(openDialog(page)).toContainText('Done only');
  await expect(titleCloseButton(page)).toHaveCount(0);

  await page.keyboard.press('Escape');
  await expect(openDialog(page)).toContainText('Done only');

  await page.keyboard.press('Enter');
  await expect(openDialog(page)).toHaveCount(0);
  await expect(result(page)).toContainText('done');

  await page.getByRole('button', { name: 'Open Done Dialog' }).click();
  await openDialog(page).getByRole('button', { name: 'Done' }).click();
  await expect(openDialog(page)).toHaveCount(0);
});
