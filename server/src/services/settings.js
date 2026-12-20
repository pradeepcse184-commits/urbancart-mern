import { Setting } from '../models/misc.js';

export const UNIT_MS = { Seconds: 1000, Minutes: 60 * 1000, Hours: 60 * 60 * 1000, Days: 24 * 60 * 60 * 1000 };

export async function getSettings() {
  return Setting.findOneAndUpdate({ key: 'app' }, { $setOnInsert: { maxOtpAttempts: 3 } }, { upsert: true, new: true });
}

export const deliveryDelayMs = (s) => Math.round(s.autoDeliveryDuration * UNIT_MS[s.autoDeliveryUnit]);
