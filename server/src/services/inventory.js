import Product from '../models/Product.js';
import { AppError } from '../utils/errors.js';

export function normalizeItems(items) {
  const map = new Map();
  for (const it of items) {
    const key = `${it.productId}|${it.color}|${it.size}`;
    const existing = map.get(key);
    if (existing) existing.qty += it.qty;
    else map.set(key, { ...it });
  }
  return [...map.values()];
}

/**
 * Loads current product data for each requested item and reports any stock/availability problems.
 * Prices always come from the database, never from the client.
 */
export async function checkItems(rawItems) {
  const items = normalizeItems(rawItems);
  const ids = [...new Set(items.map((i) => i.productId))];
  const products = await Product.find({ _id: { $in: ids } });
  const byId = new Map(products.map((p) => [String(p._id), p]));
  const lines = [];
  const issues = [];

  for (const it of items) {
    const p = byId.get(it.productId);
    if (!p) {
      const reason = 'Product no longer exists';
      lines.push({ productId: it.productId, color: it.color, size: it.size, qty: it.qty, name: 'Unavailable product', image: '', mrp: 0, offerPrice: 0, gstPercent: 0, stock: 0, available: false, reason });
      issues.push({ productId: it.productId, name: 'Unavailable product', color: it.color, size: it.size, reason });
      continue;
    }
    const variant = p.variants.find((v) => v.color === it.color && v.size === it.size);
    const stock = variant ? variant.stock : 0;
    let reason = null;
    if (p.status !== 'Active') reason = 'Product is no longer available';
    else if (!variant) reason = 'Selected colour/size does not exist';
    else if (stock <= 0) reason = 'Out of stock';
    else if (stock < it.qty) reason = `Only ${stock} left in stock`;

    lines.push({
      productId: String(p._id),
      name: p.name,
      image: p.images[0] || '',
      color: it.color,
      size: it.size,
      qty: it.qty,
      mrp: p.mrp,
      offerPrice: p.offerPrice,
      gstPercent: p.gstApplicable ? p.gstPercent : 0,
      stock,
      available: !reason,
      reason,
    });
    if (reason) issues.push({ productId: String(p._id), name: p.name, color: it.color, size: it.size, reason, stock });
  }
  return { lines, issues };
}

/**
 * Atomically deducts stock for every line. Each deduction is a single conditional update
 * (stock >= qty), so concurrent orders cannot oversell. If any line fails, earlier
 * deductions are rolled back and a 409 is thrown.
 */
export async function deductStock(lines) {
  const done = [];
  for (const l of lines) {
    const res = await Product.updateOne(
      {
        _id: l.productId || l.product,
        status: 'Active',
        variants: { $elemMatch: { color: l.color, size: l.size, stock: { $gte: l.qty } } },
      },
      { $inc: { 'variants.$.stock': -l.qty } }
    );
    if (res.modifiedCount !== 1) {
      await restoreStock(done);
      throw new AppError(409, `"${l.name}" (${l.color} / ${l.size}) is out of stock or unavailable`, {
        issues: [{ productId: String(l.productId || l.product), name: l.name, color: l.color, size: l.size, reason: 'Out of stock' }],
      });
    }
    done.push(l);
  }
}

export async function restoreStock(lines) {
  for (const l of lines) {
    await Product.updateOne(
      { _id: l.productId || l.product, variants: { $elemMatch: { color: l.color, size: l.size } } },
      { $inc: { 'variants.$.stock': l.qty } }
    );
  }
}
