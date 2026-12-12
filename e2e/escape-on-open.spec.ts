import { type Locator, type Page } from '@playwright/test';

import { openDialog, openPage } from './helpers';
import { expect, test } from './test';

const result = (page: Page) => page.locator('.demo-container .v-alert');
const overlayAbove = (page: Page) => page.locator('.v-overlay-container .v-overlay--active:not(.df-modal)');

// when Escape arrives after the click that opens an overlay: in the same task, once the overlay has rendered; in the
// task queued at the click, before the timers of that render; after the overlay's transition
const timings = ['in the same task', 'in the next task', 'after the transition'] as const;
type Timing = (typeof timings)[number];

const active = '.v-overlay-container .v-overlay--active';

// clicks `button`, then presses Escape on the focused element at `timing`; answers the number of active overlays when
// Escape is pressed
async function clickThenEscape(page: Page, button: Locator, timing: Timing): Promise<number> {
  if (timing === 'after the transition') {
    await button.click();
    await page.waitForTimeout(350);
    const count = await page.locator(active).count();
    await page.keyboard.press('Escape');
    return count;
  }
  return button.evaluate(
    async (el: HTMLElement, { sameTask, selector }) => {
      let count = 0;
      const escape = () => {
        count = document.querySelectorAll(selector).length;
        (document.activeElement ?? document.body).dispatchEvent(
          new KeyboardEvent('keydown', {
            key: 'Escape',
            code: 'Escape',
            bubbles: true,
            cancelable: true,
          }),
        );
      };
      el.focus();
      el.click();
      if (sameTask) {
        // the render the click started
        await Promise.resolve();
        escape();
      } else {
        await new Promise<void>((resolve) => {
          setTimeout(() => {
            escape();
            resolve();
          });
        });
      }
      return count;
    },
    { sameTask: timing === 'in the same task', selector: active },
  );
}

for (const timing of timings) {
  test.describe(`Escape pressed ${timing} as an overlay opens`, () => {
    test.beforeEach(async ({ page }) => {
      await openPage(page, '/examples/dialog-keyboard');
    });

    test('cancels the dialog that opens', async ({ page }) => {
      expect(await clickThenEscape(page, page.getByRole('button', { name: 'Open Overlays Dialog' }), timing)).toBe(1);
      await expect(openDialog(page)).toHaveCount(0);
      await expect(result(page)).toContainText('cancel');
      await expect(result(page).locator('.actions-run')).toHaveText('1');
    });

    test('answers a dialog from code opened from the page', async ({ page }) => {
      await openPage(page, '/examples/dialog-basic');
      expect(await clickThenEscape(page, page.getByRole('button', { name: 'Show Confirmation' }), timing)).toBe(1);
      await expect(openDialog(page)).toHaveCount(0);
      await expect(page.locator('.demo-container .v-alert')).toContainText('no');
    });

    test('answers a dialog from code opened above a dialog and leaves the dialog under it', async ({ page }) => {
      await page.getByRole('button', { name: 'Open Overlays Dialog' }).click();
      await expect(openDialog(page)).toBeVisible();
      await page.waitForTimeout(350);

      const nested = openDialog(page).getByRole('button', {
        name: 'Open Nested Dialog',
      });
      expect(await clickThenEscape(page, nested, timing)).toBeGreaterThan(0);
      await expect(result(page)).toContainText('nested: no');
      await expect(openDialog(page)).toContainText('Overlays');
    });

    test('closes a menu that opens in the dialog and leaves the dialog open', async ({ page }) => {
      await page.getByRole('button', { name: 'Open Overlays Dialog' }).click();
      await expect(openDialog(page)).toBeVisible();
      await page.waitForTimeout(350);

      expect(await clickThenEscape(page, openDialog(page).getByRole('button', { name: 'Menu' }), timing)).toBe(2);
      await expect(overlayAbove(page)).toHaveCount(0);
      await expect(openDialog(page)).toContainText('Overlays');
      await expect(result(page)).toHaveCount(0);

      await page.keyboard.press('Escape');
      await expect(openDialog(page)).toHaveCount(0);
      await expect(result(page)).toContainText('cancel');
    });
  });
}

test.describe('A key pressed behind a held-back Escape', () => {
  test.beforeEach(async ({ page }) => {
    await openPage(page, '/examples/dialog-keyboard');
  });

  test('reaches the page after the Escape, and the Escape does not cancel the dialog later', async ({ page }) => {
    await page.getByRole('button', { name: 'Open Overlays Dialog' }).click();
    await expect(openDialog(page)).toBeVisible();
    await page.waitForTimeout(350);
    await page.evaluate(() => {
      const keys: string[] = [];
      Object.assign(window, { keys });
      document.addEventListener('keydown', (e) => keys.push(e.key));
    });

    // the menu opens in a task that stays busy after the render: the keys pressed meanwhile wait in the browser's
    // input queue, next to the timers of that render
    await openDialog(page)
      .getByRole('button', { name: 'Menu' })
      .evaluate((button: HTMLElement) => {
        setTimeout(() => {
          const observer = new MutationObserver(() => {
            if (!document.querySelector('.v-overlay-container .v-overlay--active:not(.df-modal)')) return;
            observer.disconnect();
            const end = performance.now() + 600;
            while (performance.now() < end);
          });
          observer.observe(document.body, { subtree: true, childList: true, attributes: true });
          button.focus();
          button.click();
        });
      });
    await page.keyboard.press('Escape');
    await page.keyboard.press('Enter');

    await expect
      .poll(() => page.evaluate(() => (window as unknown as { keys: string[] }).keys))
      .toEqual(['Escape', 'Enter']);
    await page.waitForTimeout(350);
    await expect(openDialog(page)).toContainText('Overlays');
    await expect(result(page)).toHaveCount(0);
  });
});
