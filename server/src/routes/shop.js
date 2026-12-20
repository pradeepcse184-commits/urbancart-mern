import { Router } from 'express';
import { z } from 'zod';
import Product from '../models/Product.js';
import { Banner } from '../models/misc.js';
import { AppError, escapeRegex, wrap } from '../utils/errors.js';
import { checkItems } from '../services/inventory.js';

const router = Router();
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');

const listQuery = z.object({
  search: z.string().max(100).optional(),
  category: z.string().max(60).optional(),
  color: z.string().max(30).optional(),
  size: z.string().max(30).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  sort: z.enum(['latest', 'price_asc', 'price_desc']).default('latest'),
  featured: z.enum(['1']).optional(),
  offers: z.enum(['1']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(48).default(12),
});

router.get('/products', wrap(async (req, res) => {
  const q = listQuery.parse(req.query);
  const filter = { status: 'Active' }; // only active products are ever listed to customers
  if (q.search) {
    const re = new RegExp(escapeRegex(q.search), 'i');
    filter.$or = [{ name: re }, { description: re }, { category: re }];
  }
  if (q.category) filter.category = q.category;
  if (q.color) filter.colors = q.color;
  if (q.size) filter.sizes = q.size;
  if (q.minPrice != null || q.maxPrice != null) {
    filter.offerPrice = {};
    if (q.minPrice != null) filter.offerPrice.$gte = q.minPrice;
    if (q.maxPrice != null) filter.offerPrice.$lte = q.maxPrice;
  }
  if (q.featured) filter.featured = true;
  if (q.offers) filter.$expr = { $lt: ['$offerPrice', '$mrp'] };

  const sort = { latest: { createdAt: -1 }, price_asc: { offerPrice: 1 }, price_desc: { offerPrice: -1 } }[q.sort];
  const [items, total] = await Promise.all([
    Product.find(filter).sort(sort).skip((q.page - 1) * q.limit).limit(q.limit),
    Product.countDocuments(filter),
  ]);
  res.json({ items, total, page: q.page, pages: Math.max(1, Math.ceil(total / q.limit)) });
}));

router.get('/products/meta', wrap(async (req, res) => {
  const active = { status: 'Active' };
  const [categories, colors, sizes, price] = await Promise.all([
    Product.distinct('category', active),
    Product.distinct('colors', active),
    Product.distinct('sizes', active),
    Product.aggregate([{ $match: active }, { $group: { _id: null, min: { $min: '$offerPrice' }, max: { $max: '$offerPrice' } } }]),
  ]);
  res.json({ categories: categories.sort(), colors: colors.sort(), sizes, price: price[0] || { min: 0, max: 0 } });
}));

router.get('/products/:id', wrap(async (req, res) => {
  const id = objectId.parse(req.params.id);
  const product = await Product.findOne({ _id: id, status: 'Active' });
  if (!product) throw new AppError(404, 'Product not found');
  res.json({ product });
}));

router.get('/banners', wrap(async (req, res) => {
  res.json({ items: await Banner.find({ active: true }).sort({ sortOrder: 1, createdAt: -1 }) });
}));

// Works for guests too: returns current price/stock for each cart line.
export const cartItemsSchema = z.object({
  items: z.array(z.object({
    productId: objectId,
    color: z.string().min(1).max(30),
    size: z.string().min(1).max(30),
    qty: z.number().int().min(1).max(100),
  })).max(50),
});

router.post('/cart/validate', wrap(async (req, res) => {
  const { items } = cartItemsSchema.parse(req.body);
  res.json(await checkItems(items));
}));

export default router;
