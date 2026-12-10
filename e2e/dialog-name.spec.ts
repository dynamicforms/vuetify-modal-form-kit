import { openPage } from './helpers';
import { expect, test } from './test';

test.describe('the accessible name of a dialog', () => {
  test('a message dialog is named by its title', async ({ page }) => {
    await openPage(page, '/examples/dialog-basic');
    await page.getByRole('button', { name: 'Show Message' }).click();

    const dialog = page.getByRole('dialog', { name: 'Information', exact: true });
    await expect(dialog).toBeVisible();
    await expect(dialog).toMatchAriaSnapshot('- dialog "Information"');
  });

  test('a yes/no dialog is named by its title', async ({ page }) => {
    await openPage(page, '/examples/dialog-basic');
    await page.getByRole('button', { name: 'Show Confirmation' }).click();

    await expect(page.getByRole('dialog', { name: 'Confirm Action', exact: true })).toBeVisible();
  });

  test('a template dialog is named by its title, not by its icon', async ({ page }) => {
    await openPage(page, '/examples/dialog-template');
    await page.getByRole('button', { name: 'Open Login Dialog' }).click();

    await expect(page.getByRole('dialog', { name: 'Log in', exact: true })).toBeVisible();
  });
});
