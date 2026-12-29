const { test, expect } = require('@playwright/test');

const { shop } = require('./shop');

// Derive the oracle from the offer terms, independently of the shop.
for (const [offer, expected] of [['full', '$25.00'], ['coupon', '$20.00'], ['half', '$6.26']]) {
  test('saved total for ' + offer, async ({ page }) => {
    await page.setContent(shop);
    if (process.env.DROP_DISCOUNT === '1') {
      await page.evaluate(() => { window.dropDiscount = true; });
    }
    await page.getByLabel('Offer').selectOption(offer);
    await expect(page.getByTestId('checkout-total')).toHaveText(expected);
    await page.getByRole('button', { name: 'Save test order' }).click();
    // Change the cart before reopening the saved record.
    await page.getByLabel('Offer').selectOption(offer === 'full' ? 'half' : 'full');
    await page.getByRole('button', { name: 'Order 41' }).click();
    await expect(page.getByRole('heading', { name: 'Order 41' })).toBeVisible();
    await expect(page.getByTestId('order-total')).toHaveText(expected);
  });
}
