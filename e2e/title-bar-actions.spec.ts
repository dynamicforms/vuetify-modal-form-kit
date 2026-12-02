import { type Locator, type Page } from '@playwright/test';

import { openDialog, openPage, titleCloseButton } from './helpers';
import { expect, test } from './test';

const result = (page: Page) => page.locator('.demo-container .v-alert').filter({ hasText: 'Last result' });
const failure = (page: Page) => page.locator('.demo-container .minimise-failure');

const answers = [
  { label: 'at once', fails: false },
  { label: 'on the next task', fails: false },
  { label: 'after 500 ms', fails: false },
  { label: 'with an error', fails: true },
];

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

    for (const { label, fails } of answers) {
      test(`Minimise answered ${label}: the dialog closes with its result, or stays open on failure`, async ({
        page,
      }) => {
        await page.getByRole('radio', { name: label }).check();
        await open(page);
        await minimiseButton(page).click();

        if (fails) {
          await expect(failure(page)).toContainText('The server could not move the export to the background');
          await expect(openDialog(page)).toBeVisible();
          await expect(minimiseButton(page)).toBeEnabled();
          await expect(actionsRow(page).getByRole('button', { name: 'Cancel' })).toBeEnabled();
          await expect(actionsRow(page).getByRole('button', { name: 'Export' })).toBeEnabled();
          await expect(titleCloseButton(page)).toBeEnabled();
          await page.keyboard.press('Escape');
          await expect(openDialog(page)).toHaveCount(0);
          await expect(result(page)).toContainText(`cancel${variant.suffix}`);
        } else {
          await expect(openDialog(page)).toHaveCount(0);
          await expect(result(page)).toContainText(`minimise${variant.suffix}`);
          await expect(failure(page)).toHaveCount(0);
        }
      });
    }

    test('a long title ends before the title bar buttons, and the title bar keeps its height', async ({ page }) => {
      await open(page);
      const titleBar = openDialog(page).locator('.v-card-title');
      // offsetHeight: the dialog's transition scales its bounding box
      const height = () => titleBar.evaluate((el) => (el as HTMLElement).offsetHeight);
      const shortHeight = await height();
      await page.keyboard.press('Escape');
      await expect(openDialog(page)).toHaveCount(0);

      await page.getByRole('checkbox', { name: 'Long title' }).check();
      await open(page);
      const content = openDialog(page).locator('.df-modal-title-content');
      await expect(content).toContainText('attendance');
      const text = (await content.boundingBox())!;
      const minimise = (await minimiseButton(page).boundingBox())!;
      const bar = (await titleBar.boundingBox())!;
      expect(text.x + text.width).toBeLessThanOrEqual(minimise.x);
      expect(await height()).toBe(shortHeight);
      expect(minimise.y).toBeGreaterThanOrEqual(bar.y);
      expect(minimise.y + minimise.height).toBeLessThanOrEqual(bar.y + bar.height);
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
