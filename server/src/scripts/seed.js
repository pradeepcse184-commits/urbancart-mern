// Loads demo products and banners into MongoDB:  npm run seed
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import Product from '../models/Product.js';
import Admin from '../models/Admin.js';
import { Banner } from '../models/misc.js';
import { getSettings } from '../services/settings.js';

const img = (seed) => `https://picsum.photos/seed/${seed}/600/700`;

function make(name, category, mrp, offerPrice, colors, sizes, stockFn, extra = {}) {
  const variants = [];
  colors.forEach((color, ci) => sizes.forEach((size, si) => variants.push({ color, size, stock: stockFn(ci, si) })));
  return {
    name, category, mrp, offerPrice, colors, sizes, variants,
    description: `${name} - comfortable, durable and made for everyday wear.`,
    images: [img(name.replace(/\s/g, '')), img(`${name}-2`.replace(/\s/g, ''))],
    ...extra,
  };
}

const products = [
  make('Classic Cotton T-Shirt', 'T-Shirts', 799, 499, ['Red', 'Blue', 'Black'], ['S', 'M', 'L'], (c, s) => [10, 15, 5, 8, 12, 0, 10, 0, 7][c * 3 + s], { featured: true, gstApplicable: true, gstPercent: 5 }),
  make('Graphic Print Tee', 'T-Shirts', 999, 699, ['White', 'Black'], ['M', 'L', 'XL'], () => 6, { gstApplicable: true, gstPercent: 5 }),
  make('Oversized Hoodie', 'Hoodies', 2499, 1799, ['Grey', 'Navy'], ['M', 'L', 'XL'], (c, s) => 4 + s, { featured: true, gstApplicable: true, gstPercent: 12 }),
  make('Zip Up Hoodie', 'Hoodies', 2199, 2199, ['Black'], ['S', 'M', 'L'], () => 9, { gstApplicable: true, gstPercent: 12 }),
  make('Slim Fit Jeans', 'Jeans', 2299, 1599, ['Indigo', 'Black'], ['30', '32', '34'], () => 12, { featured: true, gstApplicable: true, gstPercent: 12 }),
  make('Relaxed Fit Jeans', 'Jeans', 2499, 1999, ['Light Blue'], ['30', '32', '34', '36'], () => 7, { gstApplicable: true, gstPercent: 12 }),
  make('Running Shoes', 'Shoes', 3999, 2799, ['White', 'Black'], ['7', '8', '9', '10'], () => 5, { featured: true, gstApplicable: true, gstPercent: 18 }),
  make('Canvas Sneakers', 'Shoes', 1999, 1499, ['White'], ['7', '8', '9'], () => 3, { gstApplicable: false }),
];

await mongoose.connect(env.mongoUri);
await getSettings();
if (env.adminEmail && env.adminPassword && !(await Admin.exists({ email: env.adminEmail }))) {
  await Admin.create({ email: env.adminEmail, passwordHash: await bcrypt.hash(env.adminPassword, 12) });
  console.log('Admin created:', env.adminEmail);
}
if ((await Product.countDocuments()) === 0) {
  await Product.insertMany(products);
  console.log(`Inserted ${products.length} products`);
} else console.log('Products already exist - skipped');
if ((await Banner.countDocuments()) === 0) {
  await Banner.insertMany([
    { title: 'Season Sale - up to 40% off', subtitle: 'Fresh styles at unbeatable prices', image: 'https://picsum.photos/seed/banner1/1400/500', link: '/products?offers=1', sortOrder: 1 },
    { title: 'New Arrivals', subtitle: 'Be the first to wear the latest drops', image: 'https://picsum.photos/seed/banner2/1400/500', link: '/products?sort=latest', sortOrder: 2 },
  ]);
  console.log('Inserted banners');
}
await mongoose.disconnect();
