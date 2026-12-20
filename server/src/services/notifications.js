import { env } from '../config/env.js';
import { safeSend, sendMail } from './email.js';

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => `Rs. ${Number(n || 0).toFixed(2)}`;

const itemsTable = (order) => `
<table cellpadding="6" cellspacing="0" style="border-collapse:collapse;width:100%;font-size:14px">
  <tr style="background:#f3f4f6;text-align:left"><th>Product</th><th>Variant</th><th>Qty</th><th>Total</th></tr>
  ${order.items.map((i) => `<tr style="border-bottom:1px solid #e5e7eb"><td>${esc(i.name)}</td><td>${esc(i.color)} / ${esc(i.size)}</td><td>${i.qty}</td><td>${money(i.lineTotal)}</td></tr>`).join('')}
</table>
<p style="text-align:right;font-size:15px"><b>Amount: ${money(order.total)}</b></p>`;

function layout(title, body) {
  return `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#111827">
    <h2 style="color:#4f46e5">${esc(title)}</h2>${body}
    <p style="color:#6b7280;font-size:12px;margin-top:24px">${esc(env.company.name)}</p></div>`;
}

const strip = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

function mail(to, subject, title, body) {
  const html = layout(title, body);
  return { to, subject, html, text: strip(html) };
}

// OTP mail is awaited by the caller so that a delivery failure is reported to the user.
export function sendOtpEmail(email, otp, minutes) {
  return sendMail(
    mail(
      email,
      `Your login OTP: ${otp}`,
      'Your one-time password',
      `<p>Use this OTP to log in:</p><p style="font-size:28px;letter-spacing:6px"><b>${otp}</b></p>
       <p>It expires in <b>${minutes} minute(s)</b>. If you did not request it, ignore this email.</p>`
    )
  );
}

export const orderPlaced = (order) => {
  safeSend(mail(order.customer.email, `Order confirmed - ${order.orderId}`, 'Thank you for your order!',
    `<p>Hi ${esc(order.customer.name)}, your order <b>${order.orderId}</b> is confirmed and is now <b>On Process</b>.</p>${itemsTable(order)}`));
  safeSend(mail(env.adminNotifyEmail, `New order ${order.orderId}`, 'New order received',
    `<p>Customer: ${esc(order.customer.name)} (${esc(order.customer.email)})</p>${itemsTable(order)}`));
};

export const orderFailed = (order) => {
  safeSend(mail(order.customer.email, `Payment failed - ${order.orderId}`, 'Payment failed',
    `<p>Hi ${esc(order.customer.name)}, the payment for order <b>${order.orderId}</b> failed. No amount has been confirmed and no stock was reserved.</p>${itemsTable(order)}`));
  safeSend(mail(env.adminNotifyEmail, `Failed order ${order.orderId}`, 'Failed order',
    `<p>Order <b>${order.orderId}</b> by ${esc(order.customer.name)} (${esc(order.customer.email)}) has a failed payment. Review it in the admin dashboard.</p>${itemsTable(order)}`));
};

export const failedApproved = (order) =>
  safeSend(mail(order.customer.email, `Order confirmed - ${order.orderId}`, 'Your order is confirmed',
    `<p>Good news! Payment for order <b>${order.orderId}</b> has been confirmed. Status: <b>On Process</b>.</p>${itemsTable(order)}`));

export const orderCancelled = (order) =>
  safeSend(mail(order.customer.email, `Order cancelled - ${order.orderId}`, 'Order cancelled',
    `<p>Your order <b>${order.orderId}</b> has been cancelled. If any amount was charged it will be refunded as per our policy.</p>${itemsTable(order)}`));

export const orderShipped = (order) =>
  safeSend(mail(order.customer.email, `Order shipped - ${order.orderId}`, 'Your order is on the way',
    `<p>Order <b>${order.orderId}</b> has been shipped.</p>
     <p>Tracking ID: <b>${esc(order.shipment.trackingId)}</b><br/>Track here: <a href="${esc(order.shipment.trackingLink)}">${esc(order.shipment.trackingLink)}</a></p>`));

export const orderDelivered = (order) =>
  safeSend(mail(order.customer.email, `Order delivered - ${order.orderId}`, 'Your order was delivered',
    `<p>Order <b>${order.orderId}</b> has been delivered. We hope you enjoy your purchase!</p>`));
