# Did the saved order keep its discount?

Run [the hand-written tests](checkout.spec.js) and [the adapted Cloud test](generated.spec.js) with Node.js 22 or 24, npm and Chromium.
Both use a [synthetic shop](shop.js) in Chromium. Each order lives in one tab.
No external shop, account, database or payment service is needed.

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
runs four passing checks and verifies the exact failure in both coupon tests.

## Inspect two attempts at the same defect

Run the following from `examples/checkout` in a POSIX shell. Keep the report
and traces outside the repository. This example uses a temporary directory.

```sh
out=$(mktemp -d)
echo "$out"
DROP_DISCOUNT=1 npx playwright test checkout.spec.js -g coupon --workers=1 \
  --retries=1 --trace on --reporter=json --output="$out/artifacts" > "$out/coupon.json"
```

The test command should exit with code 1. In the [retry report reader](https://qualitymax.io/tools/flaky-test-detector),
choose `coupon.json`. Look for one test that ended in failure and zero that
passed on retry. Both attempts should reach the saved price assertion.

Open each `trace.zip` under `artifacts` in the [trace analyzer](https://qualitymax.io/tools/playwright-trace-analyzer)
to locate the failed action. Use `npx playwright show-trace <path-to-zip>`
with the actual file path to inspect the snapshot. Confirm that `order-total`
shows $25.00 where the test expected $20.00. A browser startup failure can
give the same exit code and tells you nothing about the order.

The two helpers process files in your tab. Use this synthetic example.
Traces from real applications can include customer data or session details.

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

## Reproduce the generated test

The [complete adapted script](generated.spec.js) comes from the stored Cloud
script retrieved via MCP using `get_script`. We replaced the temporary host
and URL assertion with a fixed test URL. Playwright intercepts navigation and
serves the fixture locally. The offer changes, locators, step order and price
assertions are preserved. We explicitly requested both price checks during
generation. This exercise measures whether the test detects a specified
regression. It does not measure autonomous discovery or verify the ZIP export.

Run only this script with `npx playwright test generated.spec.js`. Then run
`node verify-defect.js` to check the broken fixture with both scripts.
The verifier requires a failed assertion on the saved total with the exact
expected and received amounts. An unrelated timeout fails verification.

### Inspect a saved run without replay

Using [read access to the saved execution](https://docs.qualitymax.io/guides/mcp-saved-runs/),
we called `get_execution` for each completed attempt. The control reported
one pass and the broken page reported one failure on `order-total` ($20.00
expected, $25.00 received). The inspection calls requested no execution.
We did not independently measure the account-wide run count. These are
vendor observations with private IDs omitted. Local reproduction checks
the browser behavior only.

## Managed run record

On December 26, 2026, we served the [same shop](shop.js) at two
temporary URLs. The second page set `window.dropDiscount = true`. Both pages
started at Order 41. No sign-in or payment was involved.

We approved discovery for the coupon journey only. The crawl stopped before
creating cases because its host could not start a sandboxed browser. We entered
one case manually and used QualityMax Cloud to generate Playwright from it.
We replaced the base URL fallback with the known fixture URL. Between the two
completed checks we changed only that URL.

| Managed attempt | Checkout | Reopened Order 41 | Recorded duration |
| --- | --- | --- | --- |
| First control | Not reached | Not reached | 30.83 s |
| Restored control | $20.00 | $20.00 | 18.30 s |
| Broken page | $20.00 | $25.00 instead of $20.00 | 28.68 s |

The first run timed out waiting for the offer. Both URLs returned HTTP 502
when checked and the fixture server was down. We restarted the server and
verified both pages before repeating the control. The times are individual
execution durations. They do not measure throughput or billable minutes.
We could not verify the total charge or hosted browser and runner versions.

This excerpt inlines the two button locators. Navigation, step wrappers and
intermediate visibility checks are omitted. The hand-written spec includes
two additional cases.

```js
await page.getByLabel('Offer').selectOption('coupon');
await expect(page.getByTestId('checkout-total')).toHaveText('$20.00');
await page.getByRole('button', { name: 'Save test order' }).click();
await page.getByLabel('Offer').selectOption('full');
await expect(page.getByLabel('Offer')).toHaveValue('full');
await page.getByRole('button', { name: 'Order 41' }).click();
await expect(page.getByRole('heading', { name: 'Order 41' })).toBeVisible();
await expect(page.getByTestId('order-total')).toHaveText('$20.00');
```

We read the completed failure twice through MCP using the same execution ID.
We requested the log detail to distinguish a wrong amount from a missing
element. No new run was requested. Here is the redacted finding.

```text
get_execution   include_receipt_details=true   include_logs=true
Status          failed (1 test, 0 passed)
Locator         getByTestId('order-total')
Expected        "$20.00"
Received        "$25.00"
```

The seeded fault changes the saved value in memory. A real failure with
the same output would still require checking the write, read and display
paths. Only the coupon case ran on managed browsers. For the local checks
we used Node.js 24 and Playwright 1.66.0. If Chromium fails to launch,
install the matching browser as shown above before interpreting any result.

## When both screens agree on the wrong price

After installing Chromium as above, run these commands from this directory.

```sh
node oracle-matrix.js > observed.json
diff -u oracle-results.json observed.json
```

[The experiment](oracle-matrix.js) runs one control and four deliberately
altered versions of this shop. Each gets a fresh page and browser context.
It selects the coupon, reads checkout, saves, switches to full price and
reopens Order 41. It scores four rules on the same observations. In the
[recorded output](oracle-results.json), true means the rule passed. A false
value on a changed build is a detection. A browser error stops the run.

| Rule | Checkout display wrong | Discount lost on save | Both show $25 | Heading says Order 42 |
| --- | --- | --- | --- | --- |
| Checkout is $20 | Caught | Missed | Caught | Missed |
| Both screens agree | Caught | Caught | Missed | Missed |
| Both prices are $20 | Caught | Caught | Caught | Missed |
| Both prices are $20 and heading says Order 41 | Caught | Caught | Caught | Caught |

All rules pass on the control. The first two catch two changes each but
miss different bugs. The last rule can still miss a wrong record with the
right heading and price. Try adding a second order with a different buyer.
The faults and rules are hand-picked for teaching. This experiment measures
neither AI generation quality nor defect rates in production.
