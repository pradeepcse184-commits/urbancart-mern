import { Router } from 'express';
import { z } from 'zod';
import Order from '../../models/Order.js';
import { AppError, escapeRegex, wrap } from '../../utils/errors.js';
import { cancelOrder, resolveFailedOrder, shipOrder } from '../../services/orders.js';

const router = Router();

const listQuery = z.object({
  q: z.string().max(100).optional(),
  paymentStatus: z.enum(['Success', 'Failed']).optional(),
  orderStatus: z.enum(['Pending', 'On Process', 'Shipped', 'Delivered', 'Cancelled']).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

router.get('/', wrap(async (req, res) => {
  const q = listQuery.parse(req.query);
  const filter = {};
  if (q.paymentStatus) filter.paymentStatus = q.paymentStatus;
  if (q.orderStatus) filter.orderStatus = q.orderStatus;
  if (q.q) {
    const re = new RegExp(escapeRegex(q.q), 'i');
    filter.$or = [{ orderId: re }, { 'customer.name': re }, { 'customer.email': re }];
  }
  if (q.from || q.to) {
    filter.createdAt = {};
    if (q.from) filter.createdAt.$gte = new Date(`${q.from}T00:00:00.000+05:30`);
    if (q.to) filter.createdAt.$lte = new Date(`${q.to}T23:59:59.999+05:30`);
  }
  const [items, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip((q.page - 1) * q.limit).limit(q.limit).select('-history'),
    Order.countDocuments(filter),
  ]);
  res.json({ items, total, page: q.page, pages: Math.max(1, Math.ceil(total / q.limit)) });
}));

router.get('/:orderId', wrap(async (req, res) => {
  const order = await Order.findOne({ orderId: req.params.orderId }).populate('user', 'name email mobile');
  if (!order) throw new AppError(404, 'Order not found');
  res.json({ order });
}));

const url = z.string().trim().url('Enter a valid URL').refine((u) => /^https?:\/\//i.test(u), 'URL must start with http:// or https://');

const statusSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('Shipped'), trackingId: z.string().trim().min(3, 'Tracking ID is required').max(100), trackingLink: url }),
  z.object({ status: z.literal('Cancelled') }),
]);

router.patch('/:orderId/status', wrap(async (req, res) => {
  const body = statusSchema.parse(req.body);
  const email = req.admin.email;
  const order = body.status === 'Shipped'
    ? await shipOrder(req.params.orderId, body, email)
    : await cancelOrder(req.params.orderId, email);
  res.json({ order });
}));

router.post('/:orderId/resolve', wrap(async (req, res) => {
  const { action } = z.object({ action: z.enum(['success', 'cancel']) }).parse(req.body);
  const order = await resolveFailedOrder(req.params.orderId, action, req.admin.email);
  res.json({ order });
}));

export default router;
