// Pure pricing helpers (no DB access) so they can be unit tested.
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export function discountPercent(mrp, offerPrice) {
  if (!mrp || offerPrice >= mrp) return 0;
  return Math.round(((mrp - offerPrice) / mrp) * 100);
}

/**
 * lines: [{ offerPrice, qty, gstPercent }]
 * Offer prices are GST-exclusive; GST is added per line using the product's GST %.
 * Shipping is free at/above `freeShippingAbove` (0 disables free shipping).
 */
export function computeTotals(lines, { shippingCharge = 0, freeShippingAbove = 0 } = {}) {
  let subtotal = 0;
  let tax = 0;
  const out = lines.map((l) => {
    const lineTotal = round2(l.offerPrice * l.qty);
    const lineTax = round2((lineTotal * (l.gstPercent || 0)) / 100);
    subtotal += lineTotal;
    tax += lineTax;
    return { ...l, lineTotal, tax: lineTax };
  });
  subtotal = round2(subtotal);
  tax = round2(tax);
  const free = freeShippingAbove > 0 && subtotal >= freeShippingAbove;
  const shipping = subtotal === 0 || free ? 0 : shippingCharge;
  return { lines: out, subtotal, tax, shipping, total: round2(subtotal + tax + shipping) };
}

export const GSTIN_REGEX = /^[0-3][0-9][A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
