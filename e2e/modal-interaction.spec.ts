import { openDialog, openPage, titleCloseButton } from './helpers';
import { expect, test } from './test';

const result = (page: import('@playwright/test').Page) => page.locator('.demo-container .v-alert').last();

test.describe('dialogs opened from code', () => {
  test.beforeEach(async ({ page }) => {
    await openPage(page, '/examples/dialog-basic');
  });

  test('a message dialog closes with Escape, Enter, its button and its title bar button', async ({ page }) => {
    const show = page.getByRole('button', { name: 'Show Message' });

    await show.click();
    await expect(openDialog(page)).toContainText('simple message');
    await page.keyboard.press('Escape');
    await expect(openDialog(page)).toHaveCount(0);
    await expect(result(page)).toContainText('close');

    await show.click();
    await expect(openDialog(page)).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(openDialog(page)).toHaveCount(0);

    await show.click();
    await openDialog(page).locator('.v-card-actions').getByRole('button', { name: 'Close' }).click();
    await expect(openDialog(page)).toHaveCount(0);

    await show.click();
    await titleCloseButton(page).click();
    await expect(openDialog(page)).toHaveCount(0);
  });

  test('a message dialog draws its button in Material Design 3, without uppercase', async ({ page }) => {
    await page.getByRole('button', { name: 'Show Message' }).click();
    const close = openDialog(page).locator('.v-card-actions').getByRole('button', { name: 'Close' });

    await expect(close).toHaveCSS('text-transform', 'none');
    await expect(close).toHaveText('Close');
  });

  test('a confirmation resolves to yes with Enter and to no with Escape', async ({ page }) => {
    const show = page.getByRole('button', { name: 'Show Confirmation' });

    await show.click();
    await expect(openDialog(page)).toContainText('Are you sure');
    await page.keyboard.press('Enter');
    await expect(result(page)).toContainText('yes');

    await show.click();
    await page.keyboard.press('Escape');
    await expect(openDialog(page)).toHaveCount(0);
    await expect(result(page)).toContainText('no');

    await show.click();
    await openDialog(page).getByRole('button', { name: 'Yes' }).click();
    await expect(result(page)).toContainText('yes');
  });

  test('a form dialog shows an error after the field is left, and submits once it is corrected', async ({ page }) => {
    await page.getByRole('button', { name: 'Show Form' }).click();
    const dialog = openDialog(page);
    const name = dialog.getByLabel('Full name');
    const email = dialog.getByLabel('Email');

    await name.click();
    await page.keyboard.type('Ana Novak');
    await page.keyboard.press('Tab');
    await expect(email).toBeFocused();
    await page.keyboard.type('ana@');
    // the error shows once the field is left
    await expect(dialog).not.toContainText('valid email address');
    await page.keyboard.press('Tab');
    await expect(dialog).toContainText('Please enter a valid email address');
    await expect(email).toHaveValue('ana@');

    await email.focus();
    await page.keyboard.press('End');
    await page.keyboard.type('example.com');
    await page.keyboard.press('Tab');
    await expect(dialog).not.toContainText('valid email address');

    await email.focus();
    await expect(email).toHaveValue('ana@example.com');
    await page.keyboard.press('Enter');

    await expect(result(page)).toContainText('submit');
    await expect(openDialog(page)).toContainText('Form Submitted');
    await expect(openDialog(page)).toContainText('Name: Ana Novak');
    await expect(openDialog(page)).toContainText('Email: ana@example.com');
    await page.keyboard.press('Escape');
    await expect(openDialog(page)).toHaveCount(0);
  });

  test('Escape in a form dialog cancels it and keeps nothing', async ({ page }) => {
    await page.getByRole('button', { name: 'Show Form' }).click();
    await openDialog(page).getByLabel('Full name').fill('Ana');
    await page.keyboard.press('Escape');

    await expect(openDialog(page)).toHaveCount(0);
    await expect(result(page)).toContainText('cancel');
  });
});

test.describe('dialog sizes', () => {
  // Vuetify 4's default thresholds: sm 600px, md 840px, lg 1145px, xl 1545px
  for (const [size, button, width, windowedFrom] of [
    ['small', 'S', 400, 600],
    ['medium', 'M', 600, 840],
    ['large', 'L', 800, 1145],
    ['x-large', 'XL', 1140, 1545],
  ] as const) {
    test(`a ${size} dialog is ${width}px wide from ${windowedFrom}px and fullscreen below`, async ({ page }) => {
      await openPage(page, '/examples/dialog-basic', windowedFrom);
      await page.getByRole('button', { name: button, exact: true }).click();
      const dialog = page.locator('.v-overlay--active.df-modal .v-overlay__content');
      await expect(dialog).toBeVisible();
      await expect.poll(async () => Math.round((await dialog.boundingBox())!.width)).toBe(width);
      await page.keyboard.press('Escape');

      await page.setViewportSize({ width: windowedFrom - 1, height: 900 });
      await page.getByRole('button', { name: button, exact: true }).click();
      await expect(dialog).toBeVisible();
      await expect.poll(async () => Math.round((await dialog.boundingBox())!.width)).toBe(windowedFrom - 1);
      await page.keyboard.press('Escape');
    });
  }

  test('the inputs in an open dialog change its title and size', async ({ page }) => {
    await openPage(page, '/examples/dialog-basic', 1300);
    await page.getByRole('button', { name: 'M', exact: true }).click();
    const dialog = openDialog(page);
    const content = page.locator('.v-overlay--active.df-modal .v-overlay__content');
    await expect.poll(async () => Math.round((await content.boundingBox())!.width)).toBe(600);

    const title = dialog.getByLabel('Dialog title');
    await title.click();
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('Resized');
    await page.keyboard.press('Tab');
    await expect(dialog.locator('.v-card-title')).toContainText('Resized');

    await dialog.getByLabel('Dialog size').click();
    const menu = page.locator('.v-overlay-container .v-overlay--active.v-menu .v-overlay__content');
    // a click while the menu still moves into place can miss the option
    await menu.evaluate((el) => Promise.all(el.getAnimations({ subtree: true }).map((a) => a.finished)));
    await menu.getByRole('option', { name: 'large', exact: true }).click();
    await expect(
      dialog.locator('.v-input', { hasText: 'Dialog size' }).locator('.v-autocomplete__selection'),
    ).toHaveText('large');
    await expect.poll(async () => Math.round((await content.boundingBox())!.width)).toBe(800);
    await expect(dialog.locator('.v-card-title')).toContainText('Resized');

    // the pick closes the menu: Escape reaches the dialog
    await expect(page.locator('.v-overlay-container .v-list-item')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(openDialog(page)).toHaveCount(0);
  });
});

test.describe('a dialog declared in a template', () => {
  test.beforeEach(async ({ page }) => {
    await openPage(page, '/examples/dialog-template');
  });

  test('takes typed values, and Enter in a field runs the confirm action', async ({ page }) => {
    await page.getByRole('button', { name: 'Open Login Dialog' }).click();
    const dialog = openDialog(page);
    const username = dialog.getByLabel('Username');
    const password = dialog.getByLabel('Password');

    await expect(username).toBeFocused();
    await page.keyboard.type('ana');
    await page.keyboard.press('Tab');
    await expect(password).toBeFocused();
    await page.keyboard.type('secret');
    await page.keyboard.press('Shift+Tab');
    await expect(username).toHaveValue('ana');
    await page.keyboard.press('Enter');

    await expect(openDialog(page)).toHaveCount(0);
    await expect(page.locator('.demo-container .v-alert')).toContainText('login');
  });

  test('Escape and the title bar button run the reject action', async ({ page }) => {
    const open = page.getByRole('button', { name: 'Open Login Dialog' });

    await open.click();
    await expect(openDialog(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(openDialog(page)).toHaveCount(0);
    await expect(page.locator('.demo-container .v-alert')).toContainText('cancel');

    await open.click();
    await titleCloseButton(page).click();
    await expect(openDialog(page)).toHaveCount(0);
  });
});
