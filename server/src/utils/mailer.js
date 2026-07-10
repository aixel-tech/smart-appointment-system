import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

// Nodemailer SMTP wrapper (Arch §7, D-14). The transport is built lazily from
// env so the app runs without SMTP configured — in that case sends are skipped
// (logged), never failing. Swap the transport by changing env only.
let transport = null;

function getTransport() {
  if (!env.SMTP_HOST) return null;
  if (!transport) {
    transport = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT ?? 587,
      secure: (env.SMTP_PORT ?? 587) === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });
  }
  return transport;
}

// Send one email. Throws on a real SMTP failure so callers (the fire-and-forget
// notification hooks) can log it; returns { skipped:true } when SMTP is absent.
export async function sendMail({ to, subject, html }) {
  const t = getTransport();
  if (!t) {
    console.warn(`[mailer] SMTP not configured — skipped email to ${to} (${subject})`);
    return { skipped: true };
  }
  return t.sendMail({ from: env.MAIL_FROM ?? env.SMTP_USER, to, subject, html });
}

export default sendMail;
