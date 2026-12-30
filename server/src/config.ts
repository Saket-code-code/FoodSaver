import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  JWT_SECRET: z.string().min(32),
  WEB_ORIGIN: z.string().url().refine((value) => new URL(value).origin === value.replace(/\/$/, ''), 'WEB_ORIGIN must be a site origin without a path.').default('http://localhost:5173'),
  COOKIE_SECURE: z.enum(['true', 'false']).default('false'),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  MAIL_MODE: z.enum(['console','smtp']).default('console'),
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASSWORD: z.string().min(1).optional(),
  EMAIL_FROM: z.string().email().optional(),
});

export const config = schema.parse(process.env);
if (config.NODE_ENV === 'production' && config.COOKIE_SECURE !== 'true') {
  throw new Error('COOKIE_SECURE=true is required in production.');
}
if (config.NODE_ENV === 'production' && !config.WEB_ORIGIN.startsWith('https://')) {
  throw new Error('WEB_ORIGIN must use HTTPS in production.');
}
if (config.NODE_ENV === 'production' && (config.MAIL_MODE !== 'smtp' || !config.SMTP_HOST || !config.SMTP_USER || !config.SMTP_PASSWORD || !config.EMAIL_FROM)) {
  throw new Error('Production requires MAIL_MODE=smtp and complete SMTP/EMAIL_FROM settings.');
}
