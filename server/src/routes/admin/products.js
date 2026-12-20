import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { z } from 'zod';
import Product from '../../models/Product.js';
import Order from '../../models/Order.js';
import { AppError, escapeRegex, wrap } from '../../utils/errors.js';
import { env } from '../../config/env.js';

const router = Router();
export const uploadDir = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(uploadDir, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${path.extname(file.originalname).toLowerCase()}`),
  }),
  limits: { fileSize: 3 * 1024 * 1024, files: 6 },
  fileFilter: (req, file, cb) =>
    /^image\/(png|jpe?g|webp|gif)$/.test(file.mimetype) ? cb(null, true) : cb(new AppError(400, 'Only PNG, JPG, WEBP or GIF images are allowed')),
});

router.post('/upload', upload.array('images', 6), (req, res) => {
  res.json({ urls: (req.files || []).map((f) => `${env.publicUrl}/uploads/${f.filename}`) });
});

const tag = z.string().trim().min(1).max(30);
const productSchema = z.object({
  name: z.string().trim().min(2, 'Product name is required').max(150),
  description: z.string().max(5000).default(''),
  category: z.string().trim().min(1, 'Category is required').max(60),
  images: z.array(z.string().trim().max(500)).max(10).default([]),
  mrp: z.number().positive('MRP must be greater than 0'),
  offerPrice: z.number().positive('Offer price must be greater than 0'),
  status: z.enum(['Active', 'Inactive']).default('Active'),
  featured: z.boolean().default(false),
  gstApplicable: z.boolean().default(false),
  gstPercent: z.number().min(0).max(100).default(0),
  colors: z.array(tag).min(1, 'Add at least one colour').max(20),
  sizes: z.array(tag).min(1, 'Add at least one size').max(20),
  variants: z.array(z.object({ color: tag, size: tag, stock: z.number().int().min(0, 'Stock cannot be negative') })).default([]),
}).refine((d) => d.offerPrice <= d.mrp, { message: 'Offer price cannot exceed MRP', path: ['offerPrice'] })
  .refine((d) => !d.gstApplicable || d.gstPercent > 0, { message: 'Enter the GST % when GST is applicable', path: ['gstPercent'] });

/** Builds the full colour x size matrix; combinations without an entry get 0 stock. */
function buildProduct(data) {
  const colors = [...new Set(data.colors)];
  const sizes = [...new Set(data.sizes)];
  const given = new Map(data.variants.map((v) => [`${v.color}|${v.size}`, v.stock]));
  const variants = [];
  for (const color of colors) for (const size of sizes) variants.push({ color, size, stock: given.get(`${color}|${size}`) ?? 0 });
  return { ...data, gstPercent: data.gstApplicable ? data.gstPercent : 0, colors, sizes, variants };
}

const listQuery = z.object({
  q: z.string().max(100).optional(),
  status: z.enum(['Active', 'Inactive']).optional(),
  category: z.string().max(60).optional(),
  sort: z.enum(['latest', 'oldest', 'name', 'price_asc', 'price_desc']).default('latest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

router.get('/', wrap(async (req, res) => {
  const q = listQuery.parse(req.query);
  const filter = {};
  if (q.status) filter.status = q.status;
  if (q.category) filter.category = q.category;
  if (q.q) {
    const re = new RegExp(escapeRegex(q.q), 'i');
    filter.$or = [{ name: re }, { category: re }];
  }
  const sort = { latest: { createdAt: -1 }, oldest: { createdAt: 1 }, name: { name: 1 }, price_asc: { offerPrice: 1 }, price_desc: { offerPrice: -1 } }[q.sort];
  const [items, total, categories] = await Promise.all([
    Product.find(filter).sort(sort).skip((q.page - 1) * q.limit).limit(q.limit),
    Product.countDocuments(filter),
    Product.distinct('category'),
  ]);
  res.json({ items, total, page: q.page, pages: Math.max(1, Math.ceil(total / q.limit)), categories });
}));

router.post('/', wrap(async (req, res) => {
  const product = await Product.create(buildProduct(productSchema.parse(req.body)));
  res.status(201).json({ product });
}));

router.get('/:id', wrap(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new AppError(404, 'Product not found');
  res.json({ product });
}));

router.put('/:id', wrap(async (req, res) => {
  const data = buildProduct(productSchema.parse(req.body));
  const product = await Product.findByIdAndUpdate(req.params.id, { $set: data }, { new: true, runValidators: true });
  if (!product) throw new AppError(404, 'Product not found');
  res.json({ product }); // customers read live data, so new stock/prices show up immediately
}));

// Products that appear in past orders are deactivated instead of deleted to keep history intact.
router.delete('/:id', wrap(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new AppError(404, 'Product not found');
  if (await Order.exists({ 'items.product': product._id })) {
    product.status = 'Inactive';
    await product.save();
    return res.json({ message: 'Product has orders, so it was deactivated instead of deleted', deactivated: true });
  }
  await product.deleteOne();
  res.json({ message: 'Product deleted', deactivated: false });
}));

export default router;
