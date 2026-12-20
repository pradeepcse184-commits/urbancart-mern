import { Router } from 'express';
import { z } from 'zod';
import Order from '../../models/Order.js';
import Product from '../../models/Product.js';
import User from '../../models/User.js';
import { Banner, Setting, Wishlist } from '../../models/misc.js';
import { AppError, escapeRegex, wrap } from '../../utils/errors.js';
import { getSettings } from '../../services/settings.js';

const router = Router();

// An order counts as a sale only if payment succeeded and it was not cancelled.
// (A failed order later approved as Success has paymentStatus Success, so it is included.)
const SALE = { paymentStatus: 'Success', orderStatus: { $ne: 'Cancelled' } };

/* ---------- dashboard ---------- */
router.get('/dashboard', wrap(async (req, res) => {
  const [total, successful, failed, cancelled, onProcess, shipped, delivered, sales, customers, products] = await Promise.all([
    Order.countDocuments(),
    Order.countDocuments({ paymentStatus: 'Success' }),
    Order.countDocuments({ paymentStatus: 'Failed' }),
    Order.countDocuments({ orderStatus: 'Cancelled' }),
    Order.countDocuments({ orderStatus: 'On Process' }),
    Order.countDocuments({ orderStatus: 'Shipped' }),
    Order.countDocuments({ orderStatus: 'Delivered' }),
    Order.aggregate([{ $match: SALE }, { $group: { _id: null, amount: { $sum: '$total' } } }]),
    User.countDocuments(),
    Product.countDocuments(),
  ]);
  res.json({ total, successful, failed, cancelled, onProcess, shipped, delivered, totalSales: sales[0]?.amount || 0, customers, products });
}));

/* ---------- users ---------- */
const userList = z.object({
  q: z.string().max(100).optional(),
  status: z.enum(['Active', 'Inactive']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

router.get('/users', wrap(async (req, res) => {
  const q = userList.parse(req.query);
  const filter = {};
  if (q.status) filter.status = q.status;
  if (q.q) {
    const re = new RegExp(escapeRegex(q.q), 'i');
    filter.$or = [{ name: re }, { email: re }, { mobile: re }];
  }
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit).lean(),
    User.countDocuments(filter),
  ]);
  const stats = await Order.aggregate([
    { $match: { ...SALE, user: { $in: users.map((u) => u._id) } } },
    { $group: { _id: '$user', orders: { $sum: 1 }, amount: { $sum: '$total' } } },
  ]);
  const byUser = new Map(stats.map((s) => [String(s._id), s]));
  const items = users.map((u) => ({ ...u, successfulOrders: byUser.get(String(u._id))?.orders || 0, purchaseAmount: byUser.get(String(u._id))?.amount || 0 }));
  res.json({ items, total, page: q.page, pages: Math.max(1, Math.ceil(total / q.limit)) });
}));

router.get('/users/:id', wrap(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw new AppError(404, 'User not found');
  const [orders, wl] = await Promise.all([
    Order.find({ user: user._id }).sort({ createdAt: -1 }).select('-history'),
    Wishlist.findOne({ user: user._id }).populate('products', 'name images offerPrice status'),
  ]);
  res.json({ user, orders, wishlist: wl ? wl.products.filter(Boolean) : [] });
}));

router.patch('/users/:id/status', wrap(async (req, res) => {
  const { status } = z.object({ status: z.enum(['Active', 'Inactive']) }).parse(req.body);
  const user = await User.findByIdAndUpdate(req.params.id, { $set: { status } }, { new: true });
  if (!user) throw new AppError(404, 'User not found');
  res.json({ user });
}));

/* ---------- reports ---------- */
router.get('/reports', wrap(async (req, res) => {
  const tz = 'Asia/Kolkata';
  const [totals, productWise, dateWise, monthly] = await Promise.all([
    Order.aggregate([{ $group: {
      _id: null,
      orders: { $sum: 1 },
      successful: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'Success'] }, 1, 0] } },
      failed: { $sum: { $cond: [{ $eq: ['$paymentStatus', 'Failed'] }, 1, 0] } },
      cancelled: { $sum: { $cond: [{ $eq: ['$orderStatus', 'Cancelled'] }, 1, 0] } },
      sales: { $sum: { $cond: [{ $and: [{ $eq: ['$paymentStatus', 'Success'] }, { $ne: ['$orderStatus', 'Cancelled'] }] }, '$total', 0] } },
    } }]),
    Order.aggregate([
      { $match: SALE }, { $unwind: '$items' },
      { $group: { _id: '$items.product', name: { $first: '$items.name' }, quantity: { $sum: '$items.qty' }, amount: { $sum: { $add: ['$items.lineTotal', '$items.tax'] } } } },
      { $sort: { amount: -1 } }, { $limit: 50 },
    ]),
    Order.aggregate([
      { $match: SALE },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: tz } }, orders: { $sum: 1 }, amount: { $sum: '$total' } } },
      { $sort: { _id: -1 } }, { $limit: 60 },
    ]),
    Order.aggregate([
      { $match: SALE },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: tz } }, orders: { $sum: 1 }, amount: { $sum: '$total' } } },
      { $sort: { _id: -1 } }, { $limit: 24 },
    ]),
  ]);
  const t = totals[0] || { orders: 0, successful: 0, failed: 0, cancelled: 0, sales: 0 };
  res.json({ summary: t, productWise, dateWise, monthly });
}));

/* ---------- settings ---------- */
router.get('/settings', wrap(async (req, res) => res.json({ settings: await getSettings() })));

const settingsSchema = z.object({
  maxOtpAttempts: z.number().int().min(1).max(10),
  lockoutMinutes: z.number().positive().max(1440),
  otpExpiryMinutes: z.number().positive().max(60),
  autoDeliveryDuration: z.number().positive().max(100000),
  autoDeliveryUnit: z.enum(['Seconds', 'Minutes', 'Hours', 'Days']),
  shippingCharge: z.number().min(0).max(100000),
  freeShippingAbove: z.number().min(0).max(10000000),
});

router.put('/settings', wrap(async (req, res) => {
  const data = settingsSchema.parse(req.body);
  await getSettings(); // ensure the document exists
  const settings = await Setting.findOneAndUpdate({ key: 'app' }, { $set: data }, { new: true });
  res.json({ settings });
}));

/* ---------- banners ---------- */
const bannerSchema = z.object({
  title: z.string().trim().min(1).max(120),
  subtitle: z.string().trim().max(200).optional().default(''),
  image: z.string().trim().min(1).max(500),
  link: z.string().trim().max(300).default('/products'),
  active: z.boolean().default(true),
  sortOrder: z.number().int().default(0),
});

router.get('/banners', wrap(async (req, res) => res.json({ items: await Banner.find().sort({ sortOrder: 1, createdAt: -1 }) })));
router.post('/banners', wrap(async (req, res) => res.status(201).json({ banner: await Banner.create(bannerSchema.parse(req.body)) })));
router.put('/banners/:id', wrap(async (req, res) => {
  const banner = await Banner.findByIdAndUpdate(req.params.id, { $set: bannerSchema.parse(req.body) }, { new: true });
  if (!banner) throw new AppError(404, 'Banner not found');
  res.json({ banner });
}));
router.delete('/banners/:id', wrap(async (req, res) => {
  await Banner.findByIdAndDelete(req.params.id);
  res.json({ message: 'Banner deleted' });
}));

export default router;
