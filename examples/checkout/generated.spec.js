const { test, expect } = require('@playwright/test');

// Adapted from the saved QualityMax Cloud script. See README for changes.
const { shop } = require('./shop');
const BASE = 'https://tickets.invalid/';

test.describe('Discount survives reopening Order 41', () => {
  test('coupon discount persists after saving and reopening Order 41', async ({ page }) => {
    await test.step('Step 1: Open the synthetic ticket shop', async () => {
      const defect = process.env.DROP_DISCOUNT === '1' ? '<script>window.dropDiscount=true</script>' : '';
      await page.route(BASE, route => route.fulfill({ contentType: 'text/html', body: shop + defect }));
      await page.goto(BASE);
      await expect(page).toHaveURL(BASE);
      await expect(page.getByLabel('Offer')).toBeVisible();
    });

    await test.step('Step 2: Select the coupon offer and verify checkout total', async () => {
      await page.getByLabel('Offer').selectOption('coupon');
      await expect(page.getByTestId('checkout-total')).toHaveText('$20.00');
    });

    await test.step('Step 3: Click Save test order', async () => {
      const saveButton = page.getByRole('button', { name: 'Save test order' });
      await expect(saveButton).toBeVisible();
      await saveButton.click();
    });

    await test.step('Step 4: Change Offer to full', async () => {
      await page.getByLabel('Offer').selectOption('full');
      await expect(page.getByLabel('Offer')).toHaveValue('full');
    });

    await test.step('Step 5: Click Order 41 and verify heading and order total', async () => {
      const orderButton = page.getByRole('button', { name: 'Order 41' });
      await expect(orderButton).toBeVisible();
      await orderButton.click();
      await expect(page.getByRole('heading', { name: 'Order 41' })).toBeVisible();
      await expect(page.getByTestId('order-total')).toHaveText('$20.00');
    });
  });
});
