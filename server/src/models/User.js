import mongoose from 'mongoose';
import { addressSchema, gstSchema } from './shared.js';

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, trim: true, default: '' },
    mobile: { type: String, trim: true, default: '' },
    billingAddress: addressSchema,
    shippingAddress: addressSchema,
    gst: gstSchema,
    status: { type: String, enum: ['Active', 'Inactive'], default: 'Active', index: true },
    lastLoginAt: Date,
  },
  { timestamps: true }
);

export default mongoose.model('User', userSchema);
