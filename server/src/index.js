import dns from 'node:dns';
dns.setServers(['8.8.8.8', '1.1.1.1']);
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import app from './app.js';
import { env } from './config/env.js';
import Admin from './models/Admin.js';
import { getSettings } from './services/settings.js';
import { startScheduler } from './services/scheduler.js';

async function ensureAdmin() {
  if (!env.adminEmail || !env.adminPassword) return;
  if (await Admin.exists({ email: env.adminEmail })) return;
  await Admin.create({ email: env.adminEmail, passwordHash: await bcrypt.hash(env.adminPassword, 12) });
  console.log(`[setup] Admin account created for ${env.adminEmail}`);
}

await mongoose.connect(env.mongoUri);
console.log('[db] connected');
await ensureAdmin();
await getSettings(); // creates default configuration on first run
startScheduler();

app.listen(env.port, () => console.log(`[server] listening on port ${env.port}`));
