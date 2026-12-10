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
});
