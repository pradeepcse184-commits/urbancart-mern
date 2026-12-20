import test from 'node:test';
import assert from 'node:assert/strict';
import { computeTotals, discountPercent, GSTIN_REGEX } from '../src/services/pricing.js';

test('discountPercent', () => {
  assert.equal(discountPercent(1000, 750), 25);
  assert.equal(discountPercent(1000, 1000), 0);
  assert.equal(discountPercent(0, 0), 0);
});

test('totals with GST and shipping', () => {
  const t = computeTotals(
    [{ offerPrice: 499, qty: 2, gstPercent: 5 }, { offerPrice: 1799, qty: 1, gstPercent: 12 }],
    { shippingCharge: 50, freeShippingAbove: 5000 }
  );
  assert.equal(t.subtotal, 2797);
  assert.equal(t.tax, 49.9 + 215.88);
  assert.equal(t.shipping, 50);
  assert.equal(t.total, 2797 + 49.9 + 215.88 + 50);
});

test('free shipping at threshold, none when threshold is 0', () => {
  const lines = [{ offerPrice: 1000, qty: 1, gstPercent: 0 }];
  assert.equal(computeTotals(lines, { shippingCharge: 50, freeShippingAbove: 1000 }).shipping, 0);
  assert.equal(computeTotals(lines, { shippingCharge: 50, freeShippingAbove: 0 }).shipping, 50);
});

test('GSTIN format', () => {
  assert.ok(GSTIN_REGEX.test('33ABCDE1234F1Z5'));
  assert.ok(!GSTIN_REGEX.test('33ABCDE1234F1Y5'));
  assert.ok(!GSTIN_REGEX.test('abc'));
});
