import mongoose from 'mongoose';

// Stock lives on each colour + size combination.
const variantSchema = new mongoose.Schema(
  {
    color: { type: String, required: true },
    size: { type: String, required: true },
    stock: { type: Number, required: true, min: 0, default: 0 },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    description: { type: String, default: '' },
    category: { type: String, required: true, trim: true, index: true },
    images: [String],
    mrp: { type: Number, required: true, min: 0 },
    offerPrice: { type: Number, required: true, min: 0 },
    status: { type: String, enum: ['Active', 'Inactive'], default: 'Active', index: true },
    featured: { type: Boolean, default: false },
    gstApplicable: { type: Boolean, default: false },
    gstPercent: { type: Number, default: 0, min: 0, max: 100 },
    colors: [String],
    sizes: [String],
    variants: [variantSchema],
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true }, id: false }
);

productSchema.virtual('totalStock').get(function totalStock() {
  return (this.variants || []).reduce((sum, v) => sum + v.stock, 0);
});

productSchema.virtual('discountPercent').get(function discountPercent() {
  return this.mrp > 0 && this.offerPrice < this.mrp ? Math.round(((this.mrp - this.offerPrice) / this.mrp) * 100) : 0;
});

export default mongoose.model('Product', productSchema);
