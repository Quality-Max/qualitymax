// A browser crash or a missing element cannot satisfy this check.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { stripVTControlCharacters } = require('node:util');

const run = spawnSync(process.execPath, [
  require.resolve('@playwright/test/cli'), 'test', 'checkout.spec.js',
  '-g', 'saved total for coupon', '--reporter=json', '--retries=0',
], { env: { ...process.env, DROP_DISCOUNT: '1' }, encoding: 'utf8' });
assert.equal(run.status, 1, 'Expected one intentionally broken order');
const report = JSON.parse(run.stdout);
assert.deepEqual(report.errors, []);
assert.equal(report.stats.unexpected, 1);
const result = report.suites[0].specs[0].tests[0].results[0];
assert.equal(result.status, 'failed');
const failure = stripVTControlCharacters(result.error.message);
assert.match(failure, /Locator: +getByTestId\('order-total'\)/);
assert.match(failure, /Expected: +"\$20\.00"/);
assert.match(failure, /Received: +"\$25\.00"/);
console.log('Caught the missing discount in history. Expected $20.00, received $25.00.');
