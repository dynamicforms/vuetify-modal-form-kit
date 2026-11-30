import { type Locator } from '@playwright/test';

import { openPage } from './helpers';
import { expect, test } from './test';

async function box(locator: Locator) {
  const b = await locator.boundingBox();
  if (!b) throw new Error('not visible');
  return b;
}

test.describe('a responsive FormBuilder layout', () => {
  // Vuetify 4's default thresholds: sm from 600px, md from 840px, lg from 1145px, xl from 1545px
  for (const [width, breakpoint] of [
    [599, 'xs'],
    [600, 'sm'],
    [839, 'sm'],
    [840, 'md'],
    [1145, 'lg'],
    [1545, 'xl'],
  ] as const) {
    test(`renders the ${breakpoint} layout at ${width}px`, async ({ page }) => {
      await openPage(page, '/examples/form-builder-responsive', width);
      await expect(page.locator('.demo-container .v-chip')).toContainText(`Current breakpoint: ${breakpoint}`);
    });
  }

  test("spaces a row's columns and its rows 24px apart, and lines the fields up with the card", async ({ page }) => {
    await openPage(page, '/examples/form-builder-responsive', 900);
    const demo = page.locator('.demo-container');
    const first = await box(demo.getByLabel('First Name'));
    const last = await box(demo.getByLabel('Last Name'));
    const firstField = await box(demo.locator('.v-field', { has: page.getByLabel('First Name') }));
    const lastField = await box(demo.locator('.v-field', { has: page.getByLabel('Last Name') }));
    const ssnField = await box(demo.locator('.v-field', { has: page.getByLabel('SSN') }));
    const row = await box(demo.locator('.v-row', { has: page.getByLabel('First Name') }));

    expect(first.y).toBeCloseTo(last.y, 0);
    expect(lastField.x - (firstField.x + firstField.width)).toBeCloseTo(24, 0);
    // no negative margin: the row starts where the card's text does
    expect(firstField.x).toBeCloseTo(row.x, 0);
    expect(lastField.x + lastField.width).toBeCloseTo(row.x + row.width, 0);
    expect(ssnField.x).toBeCloseTo(firstField.x, 0);
  });

  test('sizes a column by its share of 12, less the gap, and switches the layout at a breakpoint', async ({ page }) => {
    await openPage(page, '/examples/form-builder-responsive', 900);
    const demo = page.locator('.demo-container');
    const row = await box(demo.locator('.v-row', { has: page.getByLabel('House Number') }));
    const street = await box(demo.locator('.v-field', { has: page.getByLabel('Street', { exact: true }) }));
    const house = await box(demo.locator('.v-field', { has: page.getByLabel('House Number') }));

    expect(street.width).toBeCloseTo((8 * (row.width + 24)) / 12 - 24, 0);
    expect(house.width).toBeCloseTo((4 * (row.width + 24)) / 12 - 24, 0);

    await page.setViewportSize({ width: 500, height: 900 });
    await expect(demo.locator('.v-chip')).toContainText('Current breakpoint: xs');
    await expect(demo.getByLabel('Full Name')).toBeVisible();
    await expect(demo.getByLabel('House Number')).toHaveCount(0);
  });
});

test.describe('a FormBuilder layout with template-declared fields', () => {
  test('keeps what is typed into teleported fields after Tab, a pick and re-focus', async ({ page }) => {
    await openPage(page, '/examples/form-builder', 1280);
    const demo = page.locator('.demo-container').first();
    const first = demo.getByLabel('First name');
    const email = demo.getByLabel('Email');

    await first.click();
    await page.keyboard.type('Ana');
    await page.keyboard.press('Tab');
    await expect(demo.getByLabel('Last name')).toBeFocused();
    await page.keyboard.type('Novak');

    await email.click();
    await page.keyboard.type('ana@example.com');
    await page.keyboard.press('Tab');
    await expect(email).toHaveValue('ana@example.com');

    await demo.locator('.v-select .v-field').click();
    await page.locator('.v-overlay-container .v-list-item', { hasText: /^Phone$/ }).click();
    await expect(demo.locator('.v-select')).toContainText('Phone');

    await email.focus();
    await page.keyboard.press('Tab');
    await expect(email).toHaveValue('ana@example.com');
    await expect(first).toHaveValue('Ana');
    await expect(demo.getByLabel('Last name')).toHaveValue('Novak');
  });

  test('puts the two-column rows side by side, 24px apart', async ({ page }) => {
    await openPage(page, '/examples/form-builder', 1280);
    const demo = page.locator('.demo-container').first();
    const firstField = await box(demo.locator('.v-field', { has: page.getByLabel('First name') }));
    const lastField = await box(demo.locator('.v-field', { has: page.getByLabel('Last name') }));

    expect(firstField.y).toBeCloseTo(lastField.y, 0);
    expect(lastField.x - (firstField.x + firstField.width)).toBeCloseTo(24, 0);
    expect(firstField.width).toBeCloseTo(lastField.width, 0);
  });
});
