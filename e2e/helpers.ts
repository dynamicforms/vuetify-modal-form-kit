import { type Locator, type Page } from '@playwright/test';

/** The card of the dialog on screen. */
export function openDialog(page: Page): Locator {
  return page.locator('.v-overlay--active.df-modal .v-card');
}

/** The close button in the title bar of the dialog on screen. */
export function titleCloseButton(page: Page): Locator {
  return openDialog(page).locator('.v-card-title').getByRole('button', { name: 'Close', exact: true });
}

/** Opens a docs page at a viewport width and waits for it to hydrate. */
export async function openPage(page: Page, path: string, width = 1280) {
  await page.setViewportSize({ width, height: 900 });
  await page.goto(path);
  await page.waitForLoadState('networkidle');
}
