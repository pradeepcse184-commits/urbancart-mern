import { Router } from 'express';
import bcrypt from 'bcryptjs';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import Admin from '../../models/Admin.js';
import { AppError, wrap } from '../../utils/errors.js';
import { requireAdmin, signToken } from '../../middleware/auth.js';
import ordersRouter from './orders.js';
import productsRouter from './products.js';
import manageRouter from './manage.js';

const router = Router();

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many login attempts, try again later.' } });

router.post('/auth/login', loginLimiter, wrap(async (req, res) => {
  const { email, password } = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(200) }).parse(req.body);
  const admin = await Admin.findOne({ email }).select('+passwordHash');
  const ok = admin && (await bcrypt.compare(password, admin.passwordHash));
  if (!ok) throw new AppError(401, 'Invalid email or password');
  res.json({ token: signToken(admin._id, 'admin'), admin: { _id: admin._id, email: admin.email, name: admin.name } });
}));

// Everything below needs a valid ADMIN token (customer tokens are rejected with 403).
router.use(requireAdmin);

router.get('/auth/me', (req, res) => res.json({ admin: { _id: req.admin._id, email: req.admin.email, name: req.admin.name } }));

router.use('/orders', ordersRouter);
router.use('/products', productsRouter);
router.use('/', manageRouter);

export default router;
