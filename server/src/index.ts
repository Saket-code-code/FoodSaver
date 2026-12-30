import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { createHash, randomBytes } from 'node:crypto';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { pool } from './db/pool.js';
import { config } from './config.js';
import { requireUser, signToken } from './auth.js';
import { sendAccountLink } from './mailer.js';
import { accountDeleteSchema, emailRequestSchema, listingQuerySchema, listingSchema, loginSchema, passwordResetSchema, registerSchema, reportReviewSchema, reportSchema, verifyEmailSchema } from './validation.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', config.TRUST_PROXY);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: config.WEB_ORIGIN, credentials: true }));
app.use((req, res, next) => {
  const origin = req.get('origin');
  if (['POST','PUT','PATCH','DELETE'].includes(req.method) && origin && origin !== config.WEB_ORIGIN) return res.status(403).json({ error: 'Request origin is not allowed.' });
  next();
});
app.use(compression());
app.use(express.json({ limit: '32kb' }));
app.use(cookieParser());
app.use('/api', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: 'draft-8', legacyHeaders: false }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60_000, limit: 15, standardHeaders: 'draft-8', legacyHeaders: false }));
app.use(['/api/auth','/api/me','/api/admin'], (_req, res, next) => { res.setHeader('Cache-Control','no-store'); next(); });

const cookieOptions = { httpOnly: true, secure: config.COOKIE_SECURE === 'true', sameSite: 'lax' as const, path: '/', maxAge: 8 * 60 * 60 * 1000 };
const newToken = () => randomBytes(32).toString('base64url');
const tokenHash = (value: string) => createHash('sha256').update(value).digest('hex');
const tokenExpiry = () => new Date(Date.now() + 30 * 60_000);
async function inTransaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally { client.release(); }
}
const publicListing = `id,title,description,category,quantity,unit,pickup_area AS "pickupArea",available_until AS "availableUntil",status,created_at AS "createdAt"`;
app.param('id', (req, res, next, id) => {
  if (!z.uuid().safeParse(id).success) return res.status(400).json({ error: 'Offer ID is invalid.' });
  next();
});

app.get('/api/health', async (_req, res) => {
  try { await pool.query('SELECT 1'); res.json({ status: 'ok' }); }
  catch { res.status(503).json({ status: 'unavailable' }); }
});
app.get('/api/health/live', (_req, res) => res.json({ status: 'ok' }));

app.post('/api/auth/register', async (req, res, next) => {
  try {
    const input = registerSchema.parse(req.body);
    const hash = await bcrypt.hash(input.password, 12);
    const result = await pool.query('INSERT INTO users (name,email,password_hash) VALUES ($1,$2,$3) RETURNING id,name,email', [input.name, input.email, hash]);
    const user = result.rows[0];
    const rawToken = newToken();
    await pool.query(`INSERT INTO auth_tokens (user_id,token_type,token_hash,expires_at) VALUES ($1,'verify_email',$2,$3) ON CONFLICT (user_id,token_type) DO UPDATE SET token_hash=EXCLUDED.token_hash,expires_at=EXCLUDED.expires_at,created_at=now()`, [user.id,tokenHash(rawToken),tokenExpiry()]);
    try { await sendAccountLink(user.email,user.name,'verify',rawToken); }
    catch (mailError) { console.error('Could not send account verification email.', mailError); return res.status(503).json({ error: 'Account created, but verification email could not be sent. Try resending shortly.' }); }
    res.status(201).json({ message: 'Check your email to verify your account.', email: user.email });
  } catch (error: any) {
    if (error?.code === '23505') return res.status(409).json({ error: 'An account with that email already exists.' });
    next(error);
  }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const input = loginSchema.parse(req.body);
    const result = await pool.query('SELECT id,name,email,password_hash,verified_at,session_version FROM users WHERE email=$1', [input.email]);
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(input.password, user.password_hash))) return res.status(401).json({ error: 'Email or password is incorrect.' });
    if (!user.verified_at) return res.status(403).json({ error: 'Verify your email before signing in. You can request another verification email.' });
    res.cookie('foodsaver_session', signToken(user), cookieOptions).json({ user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) { next(error); }
});

app.post('/api/auth/resend-verification', async (req, res, next) => {
  try {
    const input = emailRequestSchema.parse(req.body);
    const result = await pool.query('SELECT id,name,email FROM users WHERE email=$1 AND verified_at IS NULL', [input.email]);
    const user = result.rows[0];
    if (user) {
      const rawToken = newToken();
      await pool.query(`INSERT INTO auth_tokens (user_id,token_type,token_hash,expires_at) VALUES ($1,'verify_email',$2,$3) ON CONFLICT (user_id,token_type) DO UPDATE SET token_hash=EXCLUDED.token_hash,expires_at=EXCLUDED.expires_at,created_at=now()`, [user.id,tokenHash(rawToken),tokenExpiry()]);
      try { await sendAccountLink(user.email,user.name,'verify',rawToken); }
      catch { console.error('Verification email delivery failed.'); }
    }
    res.status(202).json({ message: 'If the account needs verification, a new link is on the way.' });
  } catch (error) { next(error); }
});

app.post('/api/auth/verify-email', async (req, res, next) => {
  try {
    const input = verifyEmailSchema.parse(req.body);
    const user = await inTransaction(async (client) => {
      const token = await client.query(`SELECT user_id FROM auth_tokens WHERE token_type='verify_email' AND token_hash=$1 AND expires_at>now() FOR UPDATE`, [tokenHash(input.token)]);
      if (!token.rowCount) return null;
      const userResult = await client.query('UPDATE users SET verified_at=coalesce(verified_at,now()) WHERE id=$1 RETURNING id,name,email,role,session_version', [token.rows[0].user_id]);
      await client.query(`DELETE FROM auth_tokens WHERE user_id=$1 AND token_type='verify_email'`, [token.rows[0].user_id]);
      return userResult.rows[0];
    });
    if (!user) return res.status(400).json({ error: 'This verification link is invalid or expired. Request a new one.' });
    res.cookie('foodsaver_session', signToken(user), cookieOptions).json({ user });
  } catch (error) { next(error); }
});

app.post('/api/auth/password-reset', async (req, res, next) => {
  try {
    const input = emailRequestSchema.parse(req.body);
    const result = await pool.query('SELECT id,name,email FROM users WHERE email=$1 AND verified_at IS NOT NULL', [input.email]);
    const user = result.rows[0];
    if (user) {
      const rawToken = newToken();
      await pool.query(`INSERT INTO auth_tokens (user_id,token_type,token_hash,expires_at) VALUES ($1,'password_reset',$2,$3) ON CONFLICT (user_id,token_type) DO UPDATE SET token_hash=EXCLUDED.token_hash,expires_at=EXCLUDED.expires_at,created_at=now()`, [user.id,tokenHash(rawToken),tokenExpiry()]);
      try { await sendAccountLink(user.email,user.name,'reset',rawToken); }
      catch { console.error('Password reset email delivery failed.'); }
    }
    res.status(202).json({ message: 'If a verified account matches, password reset instructions are on the way.' });
  } catch (error) { next(error); }
});

app.post('/api/auth/password-reset/confirm', async (req, res, next) => {
  try {
    const input = passwordResetSchema.parse(req.body);
    const hash = await bcrypt.hash(input.password,12);
    const changed = await inTransaction(async (client) => {
      const token = await client.query(`SELECT user_id FROM auth_tokens WHERE token_type='password_reset' AND token_hash=$1 AND expires_at>now() FOR UPDATE`, [tokenHash(input.token)]);
      if (!token.rowCount) return false;
      await client.query('UPDATE users SET password_hash=$2,session_version=session_version+1 WHERE id=$1', [token.rows[0].user_id,hash]);
      await client.query('DELETE FROM auth_tokens WHERE user_id=$1', [token.rows[0].user_id]);
      return true;
    });
    if (!changed) return res.status(400).json({ error: 'This reset link is invalid or expired. Request a new one.' });
    res.clearCookie('foodsaver_session', { ...cookieOptions, maxAge: undefined }).json({ message: 'Password changed. Sign in with your new password.' });
  } catch (error) { next(error); }
});

app.post('/api/auth/logout', (_req, res) => res.clearCookie('foodsaver_session', { ...cookieOptions, maxAge: undefined }).status(204).end());
app.get('/api/auth/me', requireUser, (req, res) => res.json({ user: req.user }));

async function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (!req.user) return res.status(401).json({ error: 'Sign in to continue.' });
  try {
    const result = await pool.query('SELECT role FROM users WHERE id=$1', [req.user.id]);
    if (result.rows[0]?.role !== 'admin') return res.status(403).json({ error: 'Moderator access is required.' });
    next();
  } catch (error) { next(error); }
}

app.get('/api/listings', async (req, res, next) => {
  try {
    const q = listingQuerySchema.parse(req.query);
    const result = await pool.query(
      `SELECT ${publicListing} FROM listings WHERE status='available' AND category IN ('Produce','Pantry') AND available_until > now() AND ($1::text IS NULL OR pickup_area ILIKE '%' || $1 || '%') AND ($2::text IS NULL OR category=$2) AND ($3::timestamptz IS NULL OR created_at < $3) ORDER BY created_at DESC LIMIT 30`,
      [q.area ?? null, q.category ?? null, q.cursor ?? null],
    );
    res.json({ listings: result.rows, nextCursor: result.rows.length === 30 ? result.rows.at(-1)?.createdAt : null });
  } catch (error) { next(error); }
});

app.get('/api/listings/:id', async (req, res, next) => {
  try {
    const result = await pool.query(`SELECT ${publicListing} FROM listings WHERE id=$1 AND status='available' AND category IN ('Produce','Pantry') AND available_until > now()`, [req.params.id]);
    if (!result.rowCount) return res.status(404).json({ error: 'This food offer is no longer available.' });
    res.json({ listing: result.rows[0] });
  } catch (error) { next(error); }
});

app.post('/api/listings', requireUser, async (req, res, next) => {
  try {
    const input = listingSchema.parse(req.body);
    const result = await pool.query(`INSERT INTO listings (owner_id,title,description,safety_acknowledged_at,category,quantity,unit,pickup_area,pickup_address,pickup_instructions,available_until) VALUES ($1,$2,$3,now(),$4,$5,$6,$7,$8,$9,$10) RETURNING ${publicListing}`,
      [req.user!.id,input.title,input.description,input.category,input.quantity,input.unit,input.pickupArea,input.pickupAddress,input.pickupInstructions,input.availableUntil]);
    res.status(201).json({ listing: result.rows[0] });
  } catch (error) { next(error); }
});

app.post('/api/listings/:id/report', requireUser, async (req, res, next) => {
  try {
    const input = reportSchema.parse(req.body);
    const result = await pool.query(
      `INSERT INTO listing_reports (listing_id,reporter_id,reason,details) SELECT id,$2,$3,$4 FROM listings WHERE id=$1 AND owner_id<>$2 AND status IN ('available','reserved') RETURNING id,reason,status,created_at AS "createdAt"`,
      [req.params.id,req.user!.id,input.reason,input.details],
    );
    if (!result.rowCount) return res.status(404).json({ error: 'Offer not found or cannot be reported.' });
    res.status(201).json({ report: result.rows[0] });
  } catch (error: any) {
    if (error?.code === '23505') return res.status(409).json({ error: 'You have already reported this offer.' });
    next(error);
  }
});

app.get('/api/admin/reports', requireUser, requireAdmin, async (_req, res, next) => {
  try {
    const result = await pool.query(`SELECT r.id,r.reason,r.details,r.status,r.created_at AS "createdAt",l.id AS "listingId",l.title,l.pickup_area AS "pickupArea",l.status AS "listingStatus" FROM listing_reports r JOIN listings l ON l.id=r.listing_id WHERE r.status IN ('open','reviewing') ORDER BY r.created_at ASC LIMIT 100`);
    res.json({ reports: result.rows });
  } catch (error) { next(error); }
});

app.patch('/api/admin/reports/:id', requireUser, requireAdmin, async (req, res, next) => {
  try {
    const input = reportReviewSchema.parse(req.body);
    const report = await inTransaction(async (client) => {
      const updated = await client.query(`UPDATE listing_reports SET status=$2,reviewed_by=$3,reviewed_at=now() WHERE id=$1 AND status IN ('open','reviewing') RETURNING id,status`, [req.params.id,input.status,req.user!.id]);
      if (!updated.rowCount) return null;
      if (input.status === 'removed') {
        await client.query(`UPDATE listings SET status='cancelled',updated_at=now() WHERE id=(SELECT listing_id FROM listing_reports WHERE id=$1) AND status IN ('available','reserved')`, [req.params.id]);
      }
      return updated.rows[0];
    });
    if (!report) return res.status(404).json({ error: 'Open report not found.' });
    res.json({ report });
  } catch (error) { next(error); }
});

app.post('/api/listings/:id/reserve', requireUser, async (req, res, next) => {
  try {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const updated = await client.query(`UPDATE listings SET status='reserved',reserved_by=$2,reserved_at=now(),updated_at=now() WHERE id=$1 AND owner_id<>$2 AND status='available' AND category IN ('Produce','Pantry') AND available_until>now() RETURNING id,title,description,category,quantity,unit,pickup_area AS "pickupArea",pickup_address AS "pickupAddress",pickup_instructions AS "pickupInstructions",available_until AS "availableUntil",status`, [req.params.id,req.user!.id]);
      if (!updated.rowCount) { await client.query('ROLLBACK'); return res.status(409).json({ error: 'This offer was just claimed, expired, or belongs to your account.' }); }
      await client.query('COMMIT');
      res.status(201).json({ listing: updated.rows[0] });
    } catch (error) { await client.query('ROLLBACK'); throw error; }
    finally { client.release(); }
  } catch (error) { next(error); }
});

app.post('/api/listings/:id/collected', requireUser, async (req, res, next) => {
  try {
    const result = await pool.query(`UPDATE listings SET status='collected',collected_at=now(),updated_at=now() WHERE id=$1 AND status='reserved' AND (owner_id=$2 OR reserved_by=$2) RETURNING id,status,collected_at AS "collectedAt"`, [req.params.id,req.user!.id]);
    if (!result.rowCount) return res.status(409).json({ error: 'Only the giver or recipient can mark a reserved offer collected.' });
    res.json({ listing: result.rows[0] });
  } catch (error) { next(error); }
});

app.post('/api/listings/:id/cancel', requireUser, async (req, res, next) => {
  try {
    const result = await pool.query(`UPDATE listings SET status='cancelled',updated_at=now() WHERE id=$1 AND status IN ('available','reserved') AND (owner_id=$2 OR reserved_by=$2) RETURNING id,status`, [req.params.id,req.user!.id]);
    if (!result.rowCount) return res.status(409).json({ error: 'This offer cannot be cancelled from its current state.' });
    res.json({ listing: result.rows[0] });
  } catch (error) { next(error); }
});

app.get('/api/me/listings', requireUser, async (req, res, next) => {
  try {
    const result = await pool.query(`SELECT id,title,description,category,quantity,unit,pickup_area AS "pickupArea",pickup_address AS "pickupAddress",pickup_instructions AS "pickupInstructions",available_until AS "availableUntil",status,created_at AS "createdAt" FROM listings WHERE owner_id=$1 OR reserved_by=$1 ORDER BY created_at DESC LIMIT 100`, [req.user!.id]);
    res.json({ listings: result.rows });
  } catch (error) { next(error); }
});

app.delete('/api/me', requireUser, async (req, res, next) => {
  try {
    const input = accountDeleteSchema.parse(req.body);
    const user = await pool.query('SELECT password_hash FROM users WHERE id=$1', [req.user!.id]);
    if (!user.rowCount || !(await bcrypt.compare(input.password,user.rows[0].password_hash))) return res.status(401).json({ error: 'Password is incorrect.' });
    await inTransaction(async (client) => {
      await client.query(`UPDATE listings SET status='cancelled',reserved_by=NULL,reserved_at=NULL,updated_at=now() WHERE reserved_by=$1 AND status='reserved'`, [req.user!.id]);
      await client.query('DELETE FROM listing_reports WHERE reporter_id=$1', [req.user!.id]);
      await client.query('UPDATE listing_reports SET reviewed_by=NULL WHERE reviewed_by=$1', [req.user!.id]);
      await client.query('DELETE FROM listings WHERE owner_id=$1', [req.user!.id]);
      await client.query('DELETE FROM auth_tokens WHERE user_id=$1', [req.user!.id]);
      await client.query('DELETE FROM users WHERE id=$1', [req.user!.id]);
    });
    res.clearCookie('foodsaver_session', { ...cookieOptions, maxAge: undefined }).status(204).end();
  } catch (error) { next(error); }
});

if (config.NODE_ENV === 'production') {
  app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found.' }));
  const webDir = path.resolve(process.cwd(), 'client/dist');
  app.use(express.static(webDir, { index: false, maxAge: '1h', etag: true }));
  app.get('*', (_req, res) => res.sendFile(path.join(webDir, 'index.html')));
}

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  if (error instanceof z.ZodError) return res.status(400).json({ error: 'Please check the submitted information.', details: error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })) });
  if (error && typeof error === 'object' && 'type' in error) {
    const type = String(error.type);
    if (type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body must be valid JSON.' });
    if (type === 'entity.too.large') return res.status(413).json({ error: 'Request body is too large.' });
  }
  console.error('Request failed', error);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

const server = app.listen(config.PORT, () => console.log(`FoodSaver API listening on :${config.PORT}`));
async function shutdown(signal: string) {
  console.log(`${signal} received; closing gracefully.`);
  server.close(async () => { await pool.end(); process.exit(0); });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
