import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { config } from './config.js';
import { pool } from './db/pool.js';

export type AuthUser = { id: string; email: string; name: string; role?: string; session_version?: number };
declare global { namespace Express { interface Request { user?: AuthUser } } }

export function signToken(user: AuthUser): string {
  return jwt.sign({ sub: user.id, email: user.email, name: user.name, sessionVersion: user.session_version ?? 0 }, config.JWT_SECRET, { expiresIn: '8h', issuer: 'foodsaver' });
}

export async function requireUser(req: Request, res: Response, next: NextFunction) {
  const token = req.cookies?.foodsaver_session;
  if (!token) return res.status(401).json({ error: 'Sign in to continue.' });
  try {
    const payload = jwt.verify(token, config.JWT_SECRET, { issuer: 'foodsaver' }) as jwt.JwtPayload;
    if (typeof payload.sub !== 'string' || typeof payload.email !== 'string' || typeof payload.name !== 'string' || !Number.isInteger(payload.sessionVersion)) throw new jwt.JsonWebTokenError('Invalid token');
    const result = await pool.query('SELECT name,email,role,verified_at,session_version FROM users WHERE id=$1', [payload.sub]);
    const current = result.rows[0];
    if (!current?.verified_at || current.session_version !== payload.sessionVersion || current.email !== payload.email) {
      res.clearCookie('foodsaver_session');
      return res.status(401).json({ error: 'Your session is no longer valid. Please sign in again.' });
    }
    req.user = { id: payload.sub, email: current.email, name: current.name, role: current.role };
    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      res.clearCookie('foodsaver_session');
      return res.status(401).json({ error: 'Your session expired. Please sign in again.' });
    }
    next(error);
  }
}
