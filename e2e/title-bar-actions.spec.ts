import { type Locator, type Page } from '@playwright/test';

import { openDialog, openPage, titleCloseButton } from './helpers';
import { expect, test } from './test';

const result = (page: Page) => page.locator('.demo-container .v-alert').last();

function minimiseButton(page: Page): Locator {
  return openDialog(page).locator('.v-card-title').getByRole('button', { name: 'Minimise' });
}

function actionsRow(page: Page): Locator {
  return openDialog(page).locator('.v-card-actions');
}

for (const variant of [
  { name: 'a dialog opened from code', open: 'Export From Code', suffix: '' },
  { name: 'a <df-modal> bound with v-model', open: 'Export From Template', suffix: ' (template)' },
]) {
  test.describe(variant.name, () => {
    test.beforeEach(async ({ page }) => {
      await openPage(page, '/examples/dialog-title-bar');
    });

    const open = (page: Page) => page.getByRole('button', { name: variant.open }).click();

    test('draws Minimise in the title bar before the close button, not in the actions row', async ({ page }) => {
      await open(page);
      await expect(minimiseButton(page)).toBeVisible();
      await expect(actionsRow(page).getByRole('button', { name: 'Minimise' })).toHaveCount(0);
      await expect(actionsRow(page).getByRole('button', { name: 'Cancel' })).toBeVisible();

      const titleButtons = openDialog(page).locator('.v-card-title .v-btn');
      await expect(titleButtons).toHaveCount(2);
      await expect(titleButtons.first()).toHaveAccessibleName('Minimise');
    });

    test('Minimise holds the other actions while it runs, then closes the dialog with its result', async ({ page }) => {
      await open(page);
      await minimiseButton(page).click();

      await expect(actionsRow(page).getByRole('button', { name: 'Cancel' })).toBeDisabled();
      await expect(actionsRow(page).getByRole('button', { name: 'Export' })).toBeDisabled();
      await expect(titleCloseButton(page)).toBeDisabled();
      await page.keyboard.press('Escape');

      await expect(openDialog(page)).toHaveCount(0);
      await expect(result(page)).toContainText(`minimise${variant.suffix}`);
    });

    test('while Export runs, Minimise is disabled', async ({ page }) => {
      await open(page);
      await actionsRow(page).getByRole('button', { name: 'Export' }).click();

      await expect(minimiseButton(page)).toBeDisabled();
      await expect(openDialog(page)).toHaveCount(0);
      await expect(result(page)).toContainText(`export${variant.suffix}`);
    });

    test('the close button and Escape run Cancel, Enter runs Export', async ({ page }) => {
      await open(page);
      await titleCloseButton(page).click();
      await expect(openDialog(page)).toHaveCount(0);
      await expect(result(page)).toContainText(`cancel${variant.suffix}`);

      await open(page);
      await expect(openDialog(page)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(openDialog(page)).toHaveCount(0);
      await expect(result(page)).toContainText(`cancel${variant.suffix}`);

      await open(page);
      await expect(openDialog(page)).toBeVisible();
      await page.keyboard.press('Enter');
      await expect(openDialog(page)).toHaveCount(0);
      await expect(result(page)).toContainText(`export${variant.suffix}`);
    });
  });
}
