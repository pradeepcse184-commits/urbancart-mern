import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { wrap } from '../utils/errors.js';
import { requestOtp, verifyOtp } from '../services/otp.js';
import { requireUser } from '../middleware/auth.js';

const router = Router();

// Extra network-level throttle on top of the per-email limits enforced in the OTP service.
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 40, standardHeaders: true, legacyHeaders: false, message: { message: 'Too many requests, slow down.' } });

const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address').max(200);

router.post('/request-otp', limiter, wrap(async (req, res) => {
  const { email } = z.object({ email: emailSchema }).parse(req.body);
  const result = await requestOtp(email);
  res.json({ message: 'OTP sent to your email', ...result });
}));

router.post('/verify-otp', limiter, wrap(async (req, res) => {
  const { email, otp } = z.object({ email: emailSchema, otp: z.string().regex(/^\d{6}$/, 'OTP must be 6 digits') }).parse(req.body);
  const { token, user } = await verifyOtp(email, otp);
  res.json({ token, user });
}));

router.get('/me', requireUser, (req, res) => res.json({ user: req.user }));

// Stateless JWT: the client discards its token. Endpoint exists for symmetry/auditing.
router.post('/logout', (req, res) => res.json({ message: 'Logged out' }));

export default router;
