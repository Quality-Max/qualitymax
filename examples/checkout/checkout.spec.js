const { test, expect } = require('@playwright/test');

// The fixture runs in a blank tab. No accounts, payments or network requests.
const shop = `
  <h1>Concert tickets</h1>
  <label>Offer
    <select id="offer">
      <option value="full">Two regular tickets</option>
      <option value="coupon">Two regular tickets with $5 off</option>
      <option value="half">One $12.51 ticket at half price</option>
    </select>
  </label>
  <p>Checkout <output data-testid="checkout-total"></output></p>
  <button>Save test order</button>
  <nav aria-label="Order history"></nav>
  <section hidden>
    <h2></h2>
    Saved total <output data-testid="order-total"></output>
  </section>
  <script>
    const offer = document.querySelector('select');
    const price = () => {
      if (offer.value === 'half') return Math.round(1251 / 2);
      return 2 * 1250 - (offer.value === 'coupon' ? 500 : 0);
    };
    const money = cents => '$' + (cents / 100).toFixed(2);
    const render = () => document.querySelector('output').textContent = money(price());
    offer.onchange = render;
    render();
    let next = 41;
    document.querySelector('button').onclick = () => {
      const id = 'Order ' + next++;
      const saved = window.dropDiscount && offer.value === 'coupon' ? 2500 : price();
      const entry = document.createElement('button');
      entry.textContent = id;
      entry.onclick = () => {
        document.querySelector('section').hidden = false;
        document.querySelector('h2').textContent = id;
        document.querySelector('[data-testid="order-total"]').textContent = money(saved);
      };
      document.querySelector('nav').append(entry);
    };
  </script>`;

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
