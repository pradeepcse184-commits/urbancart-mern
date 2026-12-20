import { processDeliveries } from './orders.js';

const INTERVAL_MS = 5000;
let running = false;

async function tick() {
  if (running) return; // never overlap runs
  running = true;
  try {
    const n = await processDeliveries();
    if (n) console.log(`[scheduler] ${n} order(s) marked Delivered`);
  } catch (err) {
    console.error('[scheduler] error:', err.message);
  } finally {
    running = false;
  }
}

/**
 * Background job. The delivery time of every shipped order is stored in MongoDB
 * (shipment.deliverAt), so after a restart the very first tick catches up on anything
 * that became due while the server was down.
 */
export function startScheduler() {
  tick();
  return setInterval(tick, INTERVAL_MS);
}
