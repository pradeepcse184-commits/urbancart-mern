import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

const { smtp } = env;
const transporter = smtp.host
  ? nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.port === 465,
      auth: smtp.user ? { user: smtp.user, pass: smtp.pass } : undefined,
    })
  : null;

if (!transporter) console.warn('[email] SMTP_HOST not set - emails will be printed to the console instead of sent.');

/** Sends an email. Throws if delivery fails (used for OTP where the caller must know). */
export async function sendMail({ to, subject, html, text }) {
  if (!to) return { skipped: true };
  if (!transporter) {
    console.log(`\n[email:dev] To: ${to}\nSubject: ${subject}\n${text || html}\n`);
    return { dev: true };
  }
  return transporter.sendMail({ from: smtp.from, to, subject, html, text });
}

/** Fire-and-forget variant: a mail failure is logged but never breaks order processing. */
export function safeSend(mail) {
  return sendMail(mail).catch((err) => console.error(`[email] failed "${mail.subject}" -> ${mail.to}: ${err.message}`));
}
