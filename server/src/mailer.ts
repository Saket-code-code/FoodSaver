import nodemailer from 'nodemailer';
import { config } from './config.js';

const transport = config.MAIL_MODE === 'smtp' ? nodemailer.createTransport({
  host: config.SMTP_HOST!,
  port: config.SMTP_PORT,
  secure: config.SMTP_PORT === 465,
  requireTLS: config.SMTP_PORT !== 465,
  auth: { user: config.SMTP_USER!, pass: config.SMTP_PASSWORD! },
  connectionTimeout: 8_000,
  greetingTimeout: 8_000,
  socketTimeout: 15_000,
}) : null;

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}

export async function sendAccountLink(to: string, name: string, action: 'verify' | 'reset', token: string) {
  const url = new URL('/', config.WEB_ORIGIN);
  url.searchParams.set(action, token);
  const safeName = escapeHtml(name);
  const purpose = action === 'verify' ? 'confirm your FoodSaver email' : 'set a new FoodSaver password';
  const subject = action === 'verify' ? 'Confirm your FoodSaver email' : 'Reset your FoodSaver password';
  const link = url.toString();
  const text = `Hi ${name},\n\nUse this link to ${purpose}:\n${link}\n\nThis link expires in 30 minutes. If you did not request this, you can ignore this email.`;
  const html = `<p>Hi ${safeName},</p><p>Use this link to ${purpose}:</p><p><a href="${escapeHtml(link)}">Continue to FoodSaver</a></p><p>This link expires in 30 minutes. If you did not request this, you can ignore this email.</p>`;
  if (!transport) {
    console.info(`[mail:development] ${action} link for ${to}: ${link}`);
    return;
  }
  await transport.sendMail({ from: config.EMAIL_FROM!, to, subject, text, html });
}
