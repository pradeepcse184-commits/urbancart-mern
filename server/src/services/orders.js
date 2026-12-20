import crypto from 'crypto';
import Order from '../models/Order.js';
import { Cart, nextSeq } from '../models/misc.js';
import { AppError } from '../utils/errors.js';
import { checkItems, deductStock, restoreStock } from './inventory.js';
import { computeTotals } from './pricing.js';
import { deliveryDelayMs, getSettings } from './settings.js';
import * as notify from './notifications.js';

const newOrderId = () => {
  const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  return `ORD${d}${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
};

async function newInvoice() {
  const seq = await nextSeq('invoice');
  return { number: `INV-${new Date().getFullYear()}-${String(seq).padStart(6, '0')}`, date: new Date() };
}

/** Prices every line from the DB and returns the validated totals (used by checkout preview and order creation). */
export async function priceCart(items) {
  const settings = await getSettings();
  const { lines, issues } = await checkItems(items);
  const totals = computeTotals(lines, settings);
  return { ...totals, issues };
}

async function insertWithUniqueId(data) {
  for (let i = 0; i < 5; i += 1) {
    try {
      return await Order.create({ ...data, orderId: newOrderId() });
    } catch (err) {
      const dupOrderId = err.code === 11000 && err.keyPattern && err.keyPattern.orderId;
      if (!dupOrderId) throw err;
    }
  }
  throw new AppError(500, 'Could not generate an order id');
}

/**
 * Creates an order from a simulated payment result.
 *  - success: stock is deducted, invoice generated, order goes "On Process", visible to the user.
 *  - failed:  order saved as payment Failed / Pending, NO stock deducted, NO invoice, hidden from the user.
 * Emails are sent after the order is saved and can never cause a duplicate or failed order.
 */
export async function createOrder(user, input) {
  if (input.clientRef) {
    const existing = await Order.findOne({ user: user._id, clientRef: input.clientRef });
    if (existing) return existing; // double-click / retry safe
  }

  const priced = await priceCart(input.items);
  if (priced.issues.length) throw new AppError(409, 'Some items in your cart are unavailable', { issues: priced.issues });

  const success = input.payment === 'success';
  const shippingAddress = input.shippingAddress;
  const billingAddress = input.sameAddress ? input.shippingAddress : input.billingAddress;

  let deducted = false;
  if (success) {
    await deductStock(priced.lines); // atomic; throws 409 if stock changed meanwhile
    deducted = true;
  }

  let order;
  try {
    order = await insertWithUniqueId({
      clientRef: input.clientRef,
      user: user._id,
      customer: input.customer,
      sameAddress: input.sameAddress,
      billingAddress,
      shippingAddress,
      gst: input.gst ? { ...input.gst } : undefined,
      items: priced.lines.map((l) => ({
        product: l.productId,
        name: l.name,
        image: l.image,
        color: l.color,
        size: l.size,
        qty: l.qty,
        mrp: l.mrp,
        offerPrice: l.offerPrice,
        gstPercent: l.gstPercent,
        lineTotal: l.lineTotal,
        tax: l.tax,
      })),
      subtotal: priced.subtotal,
      tax: priced.tax,
      shipping: priced.shipping,
      total: priced.total,
      paymentStatus: success ? 'Success' : 'Failed',
      orderStatus: success ? 'On Process' : 'Pending',
      visibleToUser: success,
      stockDeducted: deducted,
      invoice: success ? await newInvoice() : undefined,
      history: [{ action: success ? 'Order placed - payment successful' : 'Order placed - payment failed', by: 'system' }],
    });
  } catch (err) {
    if (deducted) await restoreStock(priced.lines);
    if (err.code === 11000 && input.clientRef) {
      const existing = await Order.findOne({ user: user._id, clientRef: input.clientRef });
      if (existing) return existing;
    }
    throw err;
  }

  if (success) {
    await Cart.updateOne({ user: user._id }, { $set: { items: [] } });
    notify.orderPlaced(order);
  } else {
    notify.orderFailed(order);
  }
  return order;
}

/**
 * Admin resolves a failed-payment order.
 * Uses an atomic claim (`resolving`) so double clicks / parallel admins cannot process it twice.
 */
export async function resolveFailedOrder(orderId, action, adminEmail) {
  const claimed = await Order.findOneAndUpdate(
    { orderId, paymentStatus: 'Failed', orderStatus: 'Pending', resolving: { $ne: true } },
    { $set: { resolving: true } },
    { new: true }
  );
  if (!claimed) throw new AppError(409, 'Order is not a pending failed order or was already processed');

  try {
    if (action === 'success') {
      await deductStock(claimed.items.map((i) => ({ ...i.toObject(), productId: String(i.product) }))); // re-validates stock
      const invoice = await newInvoice();
      const order = await Order.findOneAndUpdate(
        { _id: claimed._id },
        {
          $set: {
            paymentStatus: 'Success',
            orderStatus: 'On Process',
            visibleToUser: true,
            stockDeducted: true,
            resolving: false,
            invoice,
          },
          $push: { history: { action: 'Failed order approved as Success', by: adminEmail } },
        },
        { new: true }
      );
      notify.failedApproved(order);
      return order;
    }
    const order = await Order.findOneAndUpdate(
      { _id: claimed._id },
      {
        $set: { orderStatus: 'Cancelled', visibleToUser: true, resolving: false },
        $push: { history: { action: 'Failed order cancelled', by: adminEmail } },
      },
      { new: true }
    );
    notify.orderCancelled(order);
    return order;
  } catch (err) {
    await Order.updateOne({ _id: claimed._id }, { $set: { resolving: false } });
    throw err;
  }
}

export async function shipOrder(orderId, { trackingId, trackingLink }, adminEmail) {
  const settings = await getSettings();
  const now = new Date();
  const order = await Order.findOneAndUpdate(
    { orderId, paymentStatus: 'Success', orderStatus: 'On Process' },
    {
      $set: {
        orderStatus: 'Shipped',
        'shipment.trackingId': trackingId,
        'shipment.trackingLink': trackingLink,
        'shipment.shippedAt': now,
        // deliverAt is persisted in MongoDB, so the scheduled delivery survives server restarts
        'shipment.deliverAt': new Date(now.getTime() + deliveryDelayMs(settings)),
      },
      $push: { history: { action: 'Marked as Shipped', by: adminEmail, note: `Tracking ${trackingId}` } },
    },
    { new: true }
  );
  if (!order) throw new AppError(409, 'Only orders that are On Process can be shipped');
  notify.orderShipped(order);
  return order;
}

export async function cancelOrder(orderId, adminEmail) {
  const order = await Order.findOneAndUpdate(
    { orderId, paymentStatus: 'Success', orderStatus: 'On Process' },
    {
      $set: { orderStatus: 'Cancelled' },
      $push: { history: { action: 'Order cancelled by admin', by: adminEmail } },
    },
    { new: false } // returns the pre-update doc so we know whether stock had been deducted
  );
  if (!order) throw new AppError(409, 'Only orders that are On Process can be cancelled');
  if (order.stockDeducted) {
    await restoreStock(order.items.map((i) => ({ ...i.toObject(), productId: String(i.product) })));
    await Order.updateOne({ _id: order._id }, { $set: { stockDeducted: false } });
  }
  const updated = await Order.findById(order._id);
  notify.orderCancelled(updated);
  return updated;
}

/** Moves every Shipped order whose delivery time has passed to Delivered (once, atomically). */
export async function processDeliveries() {
  const due = await Order.find({ orderStatus: 'Shipped', 'shipment.deliverAt': { $lte: new Date() } }).select('_id');
  let count = 0;
  for (const { _id } of due) {
    const order = await Order.findOneAndUpdate(
      { _id, orderStatus: 'Shipped' }, // atomic transition: only one worker/run can win
      {
        $set: { orderStatus: 'Delivered', 'shipment.deliveredAt': new Date() },
        $push: { history: { action: 'Automatically marked as Delivered', by: 'system' } },
      },
      { new: true }
    );
    if (order) {
      count += 1;
      notify.orderDelivered(order);
    }
  }
  return count;
}
