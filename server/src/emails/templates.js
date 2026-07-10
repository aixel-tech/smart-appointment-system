import { formatInBusinessTz } from '../utils/time.js';
import { env } from '../config/env.js';

// Simple inline-styled HTML — no template engine (Arch §7). Every template
// interpolates only DB-validated fields (SEC §4). Input shape:
//   { customerEmail, customerName, serviceName, providerName, start, price }

const money = (paisa) => `Rs ${((paisa ?? 0) / 100).toLocaleString('en-PK')}`;
const when = (start) => formatInBusinessTz(start, 'EEE d MMM yyyy, HH:mm');

function layout(title, bodyHtml) {
  return `<div style="font-family:system-ui,Arial,sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
  <h2 style="color:#0F766E">${title}</h2>
  ${bodyHtml}
  <hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0"/>
  <p style="font-size:12px;color:#94a3b8">Smart Appointments</p>
</div>`;
}

function details(d) {
  return `<table style="font-size:14px;line-height:1.8">
    <tr><td style="color:#64748b">Service</td><td style="padding-left:16px">${d.serviceName}</td></tr>
    <tr><td style="color:#64748b">Provider</td><td style="padding-left:16px">${d.providerName}</td></tr>
    <tr><td style="color:#64748b">When</td><td style="padding-left:16px">${when(d.start)}</td></tr>
    <tr><td style="color:#64748b">Price</td><td style="padding-left:16px">${money(d.price)}</td></tr>
  </table>`;
}

const manageLink = () =>
  `<p style="font-size:14px"><a href="${env.CLIENT_URL}/appointments" style="color:#0F766E">Manage your appointments</a></p>`;

export function confirmationEmail(d) {
  return {
    to: d.customerEmail,
    subject: 'Your appointment is confirmed',
    html: layout(
      'Booking confirmed',
      `<p>Hi ${d.customerName}, your appointment is confirmed.</p>${details(d)}${manageLink()}`
    ),
  };
}

export function reminderEmail(d) {
  return {
    to: d.customerEmail,
    subject: 'Reminder: your appointment is tomorrow',
    html: layout(
      'Appointment reminder',
      `<p>Hi ${d.customerName}, this is a reminder for your upcoming appointment.</p>${details(d)}${manageLink()}`
    ),
  };
}

export function cancellationEmail(d) {
  return {
    to: d.customerEmail,
    subject: 'Your appointment was cancelled',
    html: layout(
      'Booking cancelled',
      `<p>Hi ${d.customerName}, your appointment has been cancelled.</p>${details(d)}
       <p style="font-size:14px">You can book again any time.</p>`
    ),
  };
}

export function rescheduleEmail(d) {
  return {
    to: d.customerEmail,
    subject: 'Your appointment was rescheduled',
    html: layout(
      'Booking rescheduled',
      `<p>Hi ${d.customerName}, your appointment has a new time.</p>${details(d)}${manageLink()}`
    ),
  };
}
