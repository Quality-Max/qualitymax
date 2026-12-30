// One observation per page state per build. Score every rule on the same observations.
const assert = require('node:assert/strict');
const { chromium } = require('@playwright/test');
const { shop } = require('./shop');

function change(before, after) {
  assert.equal(shop.split(before).length, 2, 'Expected one source match for ' + before);
  return shop.replace(before, after);
}

const builds = [
  ['control', shop],
  ['checkout display', change('money(price())', 'money(2500)')],
  ['lost discount', shop + '<script>window.dropDiscount=true</script>'],
  ['shared price', change("2 * 1250 - (offer.value === 'coupon' ? 500 : 0)", "2 * 1250")],
  ['wrong heading', change("querySelector('h2').textContent = id", "querySelector('h2').textContent = 'Order 42'")],
];

async function observe(browser, html) {
  const page = await browser.newPage();
  try {
    page.setDefaultTimeout(5000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.setContent(html);
    const offer = page.getByLabel('Offer');
    await offer.selectOption('coupon');
    const checkout = await page.getByTestId('checkout-total').innerText();
    await page.getByRole('button', { name: 'Save test order' }).click();
    await offer.selectOption('full');
    assert.equal(await offer.inputValue(), 'full');
    await page.getByRole('button', { name: 'Order 41', exact: true }).click();
    const heading = page.getByRole('heading', { level: 2 });
    const total = page.getByTestId('order-total');
    await heading.waitFor();
    await total.waitFor();
    const saved = await total.innerText();
    const title = await heading.innerText();
    assert.deepEqual(errors, []);
    return { checkout, saved, title };
  } finally {
    await page.close();
  }
}

async function main() {
  const browser = await chromium.launch();
  try {
    const expected = '$20.00'; // Two $12.50 tickets with a $5 discount.
    const rows = [];
    for (const [build, html] of builds) {
      const { checkout, saved, title } = await observe(browser, html);
      const both = checkout === expected && saved === expected;
      rows.push({
        build, checkout, saved, title,
        checkoutOnly: checkout === expected,
        screensAgree: checkout === saved,
        bothPrices: both,
        pricesAndHeading: both && title === 'Order 41',
      });
    }
    console.log(JSON.stringify(rows, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
