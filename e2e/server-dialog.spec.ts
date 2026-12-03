import { openDialog, openPage, titleCloseButton } from './helpers';
import { expect, type Page, test } from './test';

const answers = [
  { label: 'at once', fails: false },
  { label: 'on the next task', fails: false },
  { label: 'after 1 s', fails: false },
  { label: 'with an error', fails: true },
];

const lastResult = (page: Page) => page.locator('.demo-container .last-result');
const dialogTitled = (page: Page, title: string) => openDialog(page).filter({ hasText: title });

async function choose(page: Page, answer: string, options: { notice?: boolean; confirm?: boolean } = {}) {
  await page.getByRole('radio', { name: answer }).check();
  if (options.notice) await page.getByRole('checkbox', { name: 'Show a notice while the request runs' }).check();
  if (options.confirm) await page.getByRole('checkbox', { name: 'Ask for a confirmation before saving' }).check();
}

test.describe('a form dialog saving to a server', () => {
  test.beforeEach(async ({ page }) => {
    await openPage(page, '/examples/dialog-server');
  });

  for (const { label, fails } of answers) {
    test.describe(`answered ${label}`, () => {
      test('Save settles the dialog with the stored record, or keeps it open with the error', async ({ page }) => {
        await choose(page, label);
        const opener = page.getByRole('button', { name: 'Edit Record' });
        await opener.click();
        const dialog = dialogTitled(page, 'Edit record');
        await expect(dialog.getByLabel('Name')).toHaveValue('Ana Novak');

        await dialog.getByRole('button', { name: 'Save' }).click();

        if (fails) {
          await expect(dialog).toContainText('The server refused the record');
          await expect(dialog.getByLabel('Name')).toBeEditable();
          await expect(dialog.getByRole('button', { name: 'Save' })).toBeEnabled();
          await page.keyboard.press('Escape');
          await expect(openDialog(page)).toHaveCount(0);
          await expect(lastResult(page)).toHaveText('cancel');
        } else {
          await expect(openDialog(page)).toHaveCount(0);
          await expect(lastResult(page)).toHaveText('save: record 42, Ana Novak');
        }
        await expect(opener).toBeFocused();
      });

      test('Enter submits once, and the form is read-only until the answer', async ({ page }) => {
        await choose(page, label);
        await page.getByRole('button', { name: 'Edit Record' }).click();
        const dialog = dialogTitled(page, 'Edit record');
        await dialog.getByLabel('Name').fill('Ana Kovač');

        await page.keyboard.press('Enter');
        if (label === 'after 1 s') {
          await expect(dialog.getByLabel('Name')).not.toBeEditable();
          await expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled();
          await page.keyboard.press('Enter');
        }

        if (fails) {
          await expect(dialog).toContainText('The server refused the record');
          await expect(dialog.getByLabel('Name')).toHaveValue('Ana Kovač');
          await expect(dialog.getByLabel('Name')).toBeEditable();
        } else {
          await expect(openDialog(page)).toHaveCount(0);
          await expect(lastResult(page)).toHaveText('save: record 42, Ana Kovač');
        }
      });

      test('a notice opened while the request runs stays on screen, and the form dialog settles under it', async ({
        page,
      }) => {
        await choose(page, label, { notice: true });
        await page.getByRole('button', { name: 'Edit Record' }).click();
        await dialogTitled(page, 'Edit record').getByRole('button', { name: 'Save' }).click();

        const notice = dialogTitled(page, 'Notice');
        await expect(notice).toBeVisible();
        if (fails) {
          await notice.locator('.v-card-actions').getByRole('button', { name: 'Close' }).click();
          await expect(dialogTitled(page, 'Edit record')).toContainText('The server refused the record');
        } else {
          await expect(lastResult(page)).toHaveText('save: record 42, Ana Novak');
          await expect(notice).toBeVisible();
          await notice.locator('.v-card-actions').getByRole('button', { name: 'Close' }).click();
          await expect(openDialog(page)).toHaveCount(0);
        }
      });

      test('a confirmation the save awaits is answered first, then the request settles the dialog', async ({
        page,
      }) => {
        await choose(page, label, { confirm: true });
        await page.getByRole('button', { name: 'Edit Record' }).click();
        await page.keyboard.press('Enter');

        const confirmation = dialogTitled(page, 'Overwrite the stored record');
        await expect(confirmation).toBeVisible();
        await confirmation.getByRole('button', { name: 'Yes' }).click();

        if (fails) {
          await expect(dialogTitled(page, 'Edit record')).toContainText('The server refused the record');
        } else {
          await expect(openDialog(page)).toHaveCount(0);
          await expect(lastResult(page)).toHaveText('save: record 42, Ana Novak');
        }
      });
    });
  }

  test('while Save runs, Cancel, the close button, Escape and Enter wait for its answer', async ({ page }) => {
    await choose(page, 'after 1 s');
    await page.getByRole('button', { name: 'Edit Record' }).click();
    const dialog = dialogTitled(page, 'Edit record');
    await dialog.getByRole('button', { name: 'Save' }).click();

    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await expect(titleCloseButton(page)).toBeDisabled();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Enter');
    await dialog.getByRole('button', { name: 'Cancel' }).click({ force: true });

    await expect(openDialog(page)).toHaveCount(0);
    await expect(lastResult(page)).toHaveText('save: record 42, Ana Novak');
  });

  test('Cancel settles the dialog with cancel', async ({ page }) => {
    await page.getByRole('button', { name: 'Edit Record' }).click();
    await dialogTitled(page, 'Edit record').getByRole('button', { name: 'Cancel' }).click();

    await expect(openDialog(page)).toHaveCount(0);
    await expect(lastResult(page)).toHaveText('cancel');
  });

  test('a confirmation answered no leaves the form dialog open and editable', async ({ page }) => {
    await choose(page, 'after 1 s', { confirm: true });
    await page.getByRole('button', { name: 'Edit Record' }).click();
    await page.keyboard.press('Enter');
    await dialogTitled(page, 'Overwrite the stored record').getByRole('button', { name: 'No' }).click();

    const dialog = dialogTitled(page, 'Edit record');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel('Name')).toBeEditable();
    await expect(dialog.getByRole('button', { name: 'Save' })).toBeEnabled();
  });
});
