import { Router } from 'express';
import { z } from 'zod';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import { Cart, Wishlist } from '../models/misc.js';
import { AppError, wrap } from '../utils/errors.js';
import { requireUser } from '../middleware/auth.js';
import { createOrder, priceCart } from '../services/orders.js';
import { streamInvoice } from '../services/invoice.js';
import { GSTIN_REGEX } from '../services/pricing.js';
import { cartItemsSchema } from './shop.js';

const router = Router();
router.use(requireUser); // every route here is for a logged-in customer

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid id');
const mobile = z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10 digit mobile number');

const address = z.object({
  line1: z.string().trim().min(3, 'Address is required').max(200),
  line2: z.string().trim().max(200).optional().default(''),
  city: z.string().trim().min(1, 'City is required').max(80),
  state: z.string().trim().min(1, 'State is required').max(80),
  country: z.string().trim().min(1, 'Country is required').max(80),
  pincode: z.string().trim().regex(/^\d{6}$/, 'PIN code must be 6 digits'),
});

const gst = z.object({
  businessName: z.string().trim().min(2, 'Business name is required').max(150),
  gstin: z.string().trim().toUpperCase().regex(GSTIN_REGEX, 'Invalid GSTIN format'),
  address: z.string().trim().min(3, 'GST address is required').max(300),
  state: z.string().trim().min(2, 'GST state is required').max(80),
});

/* ---------- cart (persisted per user) ---------- */
router.get('/cart', wrap(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user._id });
  res.json({ items: cart ? cart.items : [] });
}));

router.put('/cart', wrap(async (req, res) => {
  const { items } = cartItemsSchema.parse(req.body);
  await Cart.findOneAndUpdate({ user: req.user._id }, { $set: { items } }, { upsert: true });
  res.json({ items });
}));

/* ---------- wishlist ---------- */
router.get('/wishlist', wrap(async (req, res) => {
  const wl = await Wishlist.findOne({ user: req.user._id }).populate('products');
  const items = wl ? wl.products.filter(Boolean) : []; // inactive products are returned too and flagged by status
  res.json({ items, ids: items.map((p) => String(p._id)) });
}));

router.post('/wishlist/:productId', wrap(async (req, res) => {
  const id = objectId.parse(req.params.productId);
  if (!(await Product.exists({ _id: id }))) throw new AppError(404, 'Product not found');
  await Wishlist.updateOne({ user: req.user._id }, { $addToSet: { products: id } }, { upsert: true });
  res.json({ message: 'Added to wishlist' });
}));

router.delete('/wishlist/:productId', wrap(async (req, res) => {
  const id = objectId.parse(req.params.productId);
  await Wishlist.updateOne({ user: req.user._id }, { $pull: { products: id } });
  res.json({ message: 'Removed from wishlist' });
}));

/* ---------- profile ---------- */
const profileSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(100),
  mobile,
  billingAddress: address.nullable().optional(),
  shippingAddress: address.nullable().optional(),
  gst: gst.nullable().optional(),
});

router.get('/user/profile', (req, res) => res.json({ user: req.user }));

router.put('/user/profile', wrap(async (req, res) => {
  const body = profileSchema.parse(req.body);
  const user = await User.findById(req.user._id);
  user.name = body.name;
  user.mobile = body.mobile;
  user.billingAddress = body.billingAddress || undefined;
  user.shippingAddress = body.shippingAddress || undefined;
  user.gst = body.gst || undefined;
  await user.save();
  res.json({ user });
}));

/* ---------- checkout / orders ---------- */
router.post('/checkout/validate', wrap(async (req, res) => {
  const { items } = cartItemsSchema.parse(req.body);
  if (!items.length) throw new AppError(400, 'Your cart is empty');
  const { lines, subtotal, tax, shipping, total, issues } = await priceCart(items);
  res.json({ lines, subtotal, tax, shipping, total, issues });
}));

const orderSchema = cartItemsSchema.extend({
  customer: z.object({
    name: z.string().trim().min(2, 'Customer name is required').max(100),
    email: z.string().trim().toLowerCase().email('Valid email is required'),
    mobile,
  }),
  sameAddress: z.boolean(),
  shippingAddress: address,
  billingAddress: address.optional(),
  gst: gst.nullable().optional(),
  payment: z.enum(['success', 'failed']),
  clientRef: z.string().max(64).optional(),
}).refine((d) => d.items.length > 0, { message: 'Your cart is empty', path: ['items'] })
  .refine((d) => d.sameAddress || d.billingAddress, { message: 'Billing address is required', path: ['billingAddress'] });

const publicOrder = (o) => {
  const obj = o.toObject();
  delete obj.history;
  delete obj.resolving;
  delete obj.clientRef;
  return obj;
};

router.post('/orders', wrap(async (req, res) => {
  const input = orderSchema.parse(req.body);
  const order = await createOrder(req.user, input);
  res.status(201).json({ order: publicOrder(order) });
}));

/* ---------- user dashboard ---------- */
// Ownership is enforced in every query via `user: req.user._id`.
// Failed orders stay hidden (visibleToUser=false) until an admin resolves them.
const mine = (req) => ({ user: req.user._id, visibleToUser: true });

router.get('/user/dashboard', wrap(async (req, res) => {
  const base = mine(req);
  const [successful, processing, shipped, delivered, wl, recent] = await Promise.all([
    Order.countDocuments({ ...base, paymentStatus: 'Success' }),
    Order.countDocuments({ ...base, orderStatus: 'On Process' }),
    Order.countDocuments({ ...base, orderStatus: 'Shipped' }),
    Order.countDocuments({ ...base, orderStatus: 'Delivered' }),
    Wishlist.findOne({ user: req.user._id }),
    Order.find(base).sort({ createdAt: -1 }).limit(5).select('-history -resolving -clientRef'),
  ]);
  res.json({ successful, processing, shipped, delivered, wishlist: wl ? wl.products.length : 0, recent });
}));

router.get('/user/orders', wrap(async (req, res) => {
  const items = await Order.find(mine(req)).sort({ createdAt: -1 }).select('-history -resolving -clientRef');
  res.json({ items });
}));

router.get('/user/orders/:orderId', wrap(async (req, res) => {
  const order = await Order.findOne({ ...mine(req), orderId: req.params.orderId });
  if (!order) throw new AppError(404, 'Order not found');
  res.json({ order: publicOrder(order) });
}));

router.get('/user/orders/:orderId/invoice', wrap(async (req, res) => {
  const order = await Order.findOne({ ...mine(req), orderId: req.params.orderId });
  if (!order) throw new AppError(404, 'Order not found');
  // Invoice only for paid orders that are not cancelled.
  if (order.paymentStatus !== 'Success' || order.orderStatus === 'Cancelled' || !order.invoice?.number) {
    throw new AppError(403, 'Invoice is not available for this order');
  }
  streamInvoice(order, res);
}));

export default router;
