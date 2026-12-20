import mongoose from 'mongoose';
import { addressSchema, gstSchema } from './shared.js';

const { Schema } = mongoose;

const itemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product' },
    name: String,
    image: String,
    color: String,
    size: String,
    qty: Number,
    mrp: Number,
    offerPrice: Number,
    gstPercent: { type: Number, default: 0 },
    lineTotal: Number,
    tax: Number,
  },
  { _id: false }
);

const historySchema = new Schema(
  { action: String, by: String, note: String, at: { type: Date, default: Date.now } },
  { _id: false }
);

const orderSchema = new Schema(
  {
    orderId: { type: String, required: true, unique: true },
    clientRef: String, // idempotency key from the checkout page (prevents duplicate orders)
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    customer: { name: String, email: String, mobile: String },
    sameAddress: Boolean,
    billingAddress: addressSchema,
    shippingAddress: addressSchema,
    gst: { type: gstSchema, default: undefined },
    items: [itemSchema],
    subtotal: Number,
    tax: Number,
    shipping: Number,
    total: Number,

    // Payment status and order status are tracked separately.
    paymentStatus: { type: String, enum: ['Success', 'Failed'], required: true, index: true },
    orderStatus: {
      type: String,
      enum: ['Pending', 'On Process', 'Shipped', 'Delivered', 'Cancelled'],
      required: true,
      index: true,
    },
    visibleToUser: { type: Boolean, default: false },
    stockDeducted: { type: Boolean, default: false },
    resolving: { type: Boolean, default: false }, // lock used while admin resolves a failed order

    invoice: { number: String, date: Date },
    shipment: {
      trackingId: String,
      trackingLink: String,
      shippedAt: Date,
      deliverAt: { type: Date, index: true },
      deliveredAt: Date,
    },
    history: [historySchema],
  },
  { timestamps: true }
);

orderSchema.index(
  { user: 1, clientRef: 1 },
  { unique: true, partialFilterExpression: { clientRef: { $type: 'string' } } }
);
orderSchema.index({ orderStatus: 1, 'shipment.deliverAt': 1 });

export default mongoose.model('Order', orderSchema);
