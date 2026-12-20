import mongoose from 'mongoose';

const { Schema } = mongoose;

export const Cart = mongoose.model(
  'Cart',
  new Schema(
    {
      user: { type: Schema.Types.ObjectId, ref: 'User', unique: true, required: true },
      items: [{ _id: false, productId: String, color: String, size: String, qty: Number }],
    },
    { timestamps: true }
  )
);

export const Wishlist = mongoose.model(
  'Wishlist',
  new Schema(
    {
      user: { type: Schema.Types.ObjectId, ref: 'User', unique: true, required: true },
      products: [{ type: Schema.Types.ObjectId, ref: 'Product' }],
    },
    { timestamps: true }
  )
);

export const Banner = mongoose.model(
  'Banner',
  new Schema(
    {
      title: { type: String, required: true },
      subtitle: String,
      image: { type: String, required: true },
      link: { type: String, default: '/products' },
      active: { type: Boolean, default: true },
      sortOrder: { type: Number, default: 0 },
    },
    { timestamps: true }
  )
);

// Admin-editable settings (single document, key = "app").
export const Setting = mongoose.model(
  'Setting',
  new Schema(
    {
      key: { type: String, unique: true, default: 'app' },
      maxOtpAttempts: { type: Number, default: 3 },
      lockoutMinutes: { type: Number, default: 10 },
      otpExpiryMinutes: { type: Number, default: 5 },
      autoDeliveryDuration: { type: Number, default: 2 },
      autoDeliveryUnit: { type: String, enum: ['Seconds', 'Minutes', 'Hours', 'Days'], default: 'Days' },
      shippingCharge: { type: Number, default: 50 },
      freeShippingAbove: { type: Number, default: 1000 },
    },
    { timestamps: true }
  )
);

const Counter = mongoose.model('Counter', new Schema({ _id: String, seq: { type: Number, default: 0 } }));

export async function nextSeq(name) {
  const doc = await Counter.findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { upsert: true, new: true });
  return doc.seq;
}
