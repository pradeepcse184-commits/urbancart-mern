import mongoose from 'mongoose';

// One document per email. Holds the current OTP hash plus brute-force counters,
// so attempt limits and lockouts are enforced on the backend and survive restarts.
const otpSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true },
    otpHash: { type: String, default: null },
    expiresAt: Date,
    failedAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },
    lastSentAt: Date,
    sentAt: [Date], // timestamps of recent OTP sends (rate limiting)
  },
  { timestamps: true }
);

export default mongoose.model('OtpRequest', otpSchema);
