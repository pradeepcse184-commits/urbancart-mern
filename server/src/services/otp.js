import crypto from 'crypto';
import { env } from '../config/env.js';
import OtpRequest from '../models/OtpRequest.js';
import User from '../models/User.js';
import { AppError } from '../utils/errors.js';
import { getSettings } from './settings.js';
import { sendOtpEmail } from './notifications.js';
import { signToken } from '../middleware/auth.js';

const RESEND_COOLDOWN_MS = 30 * 1000;
const SEND_WINDOW_MS = 10 * 60 * 1000;
const MAX_SENDS_PER_WINDOW = 5;

const hash = (email, otp) => crypto.createHmac('sha256', env.jwtSecret).update(`${email}:${otp}`).digest('hex');
const minutesLeft = (date) => Math.max(1, Math.ceil((date - Date.now()) / 60000));

export async function requestOtp(rawEmail) {
  const email = rawEmail.toLowerCase();
  const settings = await getSettings();
  const now = Date.now();

  const existingUser = await User.findOne({ email });
  if (existingUser && existingUser.status !== 'Active') throw new AppError(403, 'Your account has been deactivated');

  let rec = await OtpRequest.findOneAndUpdate({ email }, { $setOnInsert: { failedAttempts: 0 } }, { upsert: true, new: true });

  if (rec.lockUntil && rec.lockUntil > now) {
    throw new AppError(429, `Too many invalid attempts. Try again in ${minutesLeft(rec.lockUntil)} minute(s).`);
  }
  if (rec.lastSentAt && now - rec.lastSentAt < RESEND_COOLDOWN_MS) {
    const wait = Math.ceil((RESEND_COOLDOWN_MS - (now - rec.lastSentAt)) / 1000);
    throw new AppError(429, `Please wait ${wait}s before requesting another OTP.`);
  }
  const recent = (rec.sentAt || []).filter((t) => now - t < SEND_WINDOW_MS);
  if (recent.length >= MAX_SENDS_PER_WINDOW) {
    throw new AppError(429, 'Too many OTP requests. Please try again after some time.');
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  rec.otpHash = hash(email, otp);
  rec.expiresAt = new Date(now + settings.otpExpiryMinutes * 60 * 1000);
  rec.lastSentAt = new Date(now);
  rec.sentAt = [...recent, new Date(now)];
  // A lock that has expired is cleared; failed attempts are NOT reset by resending an OTP.
  if (rec.lockUntil && rec.lockUntil <= now) {
    rec.lockUntil = null;
    rec.failedAttempts = 0;
  }
  await rec.save();

  try {
    await sendOtpEmail(email, otp, settings.otpExpiryMinutes);
  } catch (err) {
    console.error('[otp] email failed:', err.message);
    throw new AppError(502, 'Could not send the OTP email. Please try again.');
  }
  return { expiresInMinutes: settings.otpExpiryMinutes };
}

export async function verifyOtp(rawEmail, otp) {
  const email = rawEmail.toLowerCase();
  const settings = await getSettings();
  const rec = await OtpRequest.findOne({ email });
  const now = Date.now();

  if (!rec) throw new AppError(400, 'Please request an OTP first');

  if (rec.lockUntil) {
    if (rec.lockUntil > now) {
      throw new AppError(429, `Too many invalid attempts. Try again in ${minutesLeft(rec.lockUntil)} minute(s).`);
    }
    // Lockout expired automatically.
    rec.lockUntil = null;
    rec.failedAttempts = 0;
    await rec.save();
  }
  if (!rec.otpHash) throw new AppError(400, 'Please request a new OTP');
  if (!rec.expiresAt || rec.expiresAt < now) throw new AppError(400, 'OTP has expired. Please request a new one.');

  const given = Buffer.from(hash(email, otp));
  const expected = Buffer.from(rec.otpHash);
  const match = given.length === expected.length && crypto.timingSafeEqual(given, expected);

  if (!match) {
    const updated = await OtpRequest.findOneAndUpdate({ email }, { $inc: { failedAttempts: 1 } }, { new: true });
    if (updated.failedAttempts >= settings.maxOtpAttempts) {
      await OtpRequest.updateOne(
        { email },
        { $set: { lockUntil: new Date(now + settings.lockoutMinutes * 60 * 1000), otpHash: null } }
      );
      throw new AppError(429, `Too many invalid attempts. Login is blocked for ${settings.lockoutMinutes} minute(s).`);
    }
    const left = settings.maxOtpAttempts - updated.failedAttempts;
    throw new AppError(400, `Invalid OTP. ${left} attempt(s) left.`);
  }

  // Single-use: atomically invalidate; if another request already consumed it, this one fails.
  const consumed = await OtpRequest.findOneAndUpdate(
    { email, otpHash: rec.otpHash },
    { $set: { otpHash: null, failedAttempts: 0, lockUntil: null } }
  );
  if (!consumed) throw new AppError(400, 'OTP already used. Please request a new one.');

  let user = await User.findOne({ email });
  if (!user) user = await User.create({ email });
  if (user.status !== 'Active') throw new AppError(403, 'Your account has been deactivated');
  user.lastLoginAt = new Date();
  await user.save();

  return { token: signToken(user._id, 'user'), user };
}
