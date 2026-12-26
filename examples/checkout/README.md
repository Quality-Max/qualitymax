# Did the saved order keep its discount?

Run [the Playwright spec](checkout.spec.js) with Node.js 22 or 24, npm and Chromium.
This hand-written example runs a synthetic shop in a blank tab. It uses no account,
network requests, database or payment service. The order lives only in that tab.

From the root of this repository, run these commands.

```sh
cd examples/checkout
npm ci --ignore-scripts
npx playwright install chromium
npm test
node verify-defect.js
```

| Offer | Checkout | Order 41 | With the defect |
| --- | --- | --- | --- |
| Two tickets at $12.50 | $25.00 | $25.00 | Unchanged |
| Same tickets with $5 off | $20.00 | $20.00 | History shows $25.00 |
| Half of $12.51, rounded half up | $6.26 | $6.26 | Unchanged |

The last command runs only the discount case and checks the exact failure.
To see that failure directly in a POSIX shell, run
`DROP_DISCOUNT=1 npm test -- -g coupon`. Expect a nonzero exit.
The [GitHub Actions check](https://github.com/Quality-Max/qualitymax/actions/workflows/checkout-example.yml)
runs three controls and one deliberately broken case on a GitHub runner.

## What to change in a generated test

If the script reads the expected amount from checkout, both screens can be
wrong together. Use the offer terms to set the expectation before the first click.

```diff
- const expected = await page.getByTestId('checkout-total').innerText()
+ const expected = '$20.00'
+ await expect(page.getByTestId('checkout-total')).toHaveText(expected)
```

After saving, change the cart, reopen the same order and check the saved value.
On your own staging site replace the synthetic shop with the authorized URL and
use the actual order ID. Never submit a real payment. The sample does not test
server persistence. Check that separately after starting a new session.

[Discover a staging flow](https://docs.qualitymax.io/discovery-generation/) ·
[QualityMax Cloud setup](https://docs.qualitymax.io/qualitymax-cloud/) ·
[Inspect a saved failure](https://docs.qualitymax.io/execution/#inspect-a-saved-run-with-mcp)
