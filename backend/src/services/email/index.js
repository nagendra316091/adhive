// Email service. Routes between providers:
//   - Resend     → if RESEND_API_KEY is set
//   - SMTP       → if SMTP_HOST is set (legacy nodemailer fallback)
//   - Mock (dev) → otherwise; logs to console + keeps last 50 in memory
//                  so devs can `/api/admin/dev-emails` to inspect them
//
// Two public APIs:
//   sendRaw({ to, subject, html, text })       — full control
//   sendTemplate(template, to, vars)           — looks up templates.js

const templates = require('./templates');

// In-memory ring buffer for dev inspection
const DEV_INBOX = [];
const DEV_INBOX_CAP = 50;
function pushDevEmail(msg) {
  DEV_INBOX.unshift({ ...msg, sentAt: new Date() });
  if (DEV_INBOX.length > DEV_INBOX_CAP) DEV_INBOX.length = DEV_INBOX_CAP;
}

function hasResend() {
  return !!process.env.RESEND_API_KEY && process.env.RESEND_API_KEY !== '';
}
function hasSmtp() {
  return !!process.env.SMTP_HOST && process.env.SMTP_HOST !== '';
}

let _resend = null;
function resend() {
  if (_resend) return _resend;
  if (!hasResend()) return null;
  try {
    const { Resend } = require('resend');
    _resend = new Resend(process.env.RESEND_API_KEY);
    return _resend;
  } catch (e) {
    console.warn('[email] resend package not installed — falling back. Run: npm i resend');
    return null;
  }
}

let _smtp = null;
function smtp() {
  if (_smtp) return _smtp;
  if (!hasSmtp()) return null;
  const nodemailer = require('nodemailer');
  _smtp = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: false,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  return _smtp;
}

const FROM = process.env.EMAIL_FROM || 'AdHive AI <hello@adhive.ai>';

exports.providerStatus = () => ({
  email: hasResend() ? 'resend' : hasSmtp() ? 'smtp' : 'mock',
});

async function sendRaw({ to, subject, html, text }) {
  const r = resend();
  if (r) {
    try {
      const res = await r.emails.send({ from: FROM, to, subject, html, text });
      return { provider: 'resend', id: res?.data?.id || null };
    } catch (e) {
      console.warn('[email:resend] failed, falling through to mock:', e.message);
    }
  }
  const t = smtp();
  if (t) {
    try {
      const info = await t.sendMail({ from: FROM, to, subject, html, text });
      return { provider: 'smtp', id: info.messageId };
    } catch (e) {
      console.warn('[email:smtp] failed, falling through to mock:', e.message);
    }
  }
  // Mock — log to console + dev inbox
  pushDevEmail({ to, from: FROM, subject, text, html });
  console.log(`[email:mock] → ${to} · "${subject}"`);
  return { provider: 'mock', id: null };
}

async function sendTemplate(templateName, to, vars) {
  const t = templates.resolve(templateName, vars);
  if (!t) {
    console.warn(`[email] no template for "${templateName}" — skipping`);
    return null;
  }
  return sendRaw({ to, subject: t.subject, html: t.html, text: t.text });
}

exports.sendRaw = sendRaw;
exports.sendTemplate = sendTemplate;
exports.devInbox = () => DEV_INBOX.slice(); // copy

// Backwards-compat shim — old code still does `const { sendEmail } = require('../utils/email')`
exports.sendEmail = sendRaw;
