import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middleware/error.js';
import authRouter from './routes/auth.js';
import shopRouter from './routes/shop.js';
import accountRouter from './routes/account.js';
import adminRouter from './routes/admin/index.js';
import { uploadDir } from './routes/admin/products.js';

const app = express();
app.set('trust proxy', 1); // correct client IPs behind Render/Railway/Vercel proxies (rate limiting)

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } })); // allow images to load cross-origin
app.use(cors({
  origin(origin, cb) {
    if (!origin || env.clientUrls.includes(origin)) return cb(null, true);
    return cb(new Error('Not allowed by CORS'));
  },
}));
app.use(express.json({ limit: '1mb' }));
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 1000, standardHeaders: true, legacyHeaders: false }));

app.use('/uploads', express.static(uploadDir, { maxAge: '7d' }));
app.get('/api/health', (req, res) => res.json({ ok: true }));

// Order matters: accountRouter protects everything it receives with the customer auth middleware,
// so it is mounted last, after the public and admin routers.
app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);
app.use('/api', shopRouter);
app.use('/api', accountRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
