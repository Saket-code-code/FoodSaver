import { z } from 'zod';

const email = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
const password = z.string().min(12).max(128).refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password must be at most 72 UTF-8 bytes.');
const token = z.string().min(40).max(128).regex(/^[A-Za-z0-9_-]+$/);

export const registerSchema = z.object({ name: z.string().trim().min(2).max(100), email, password });
export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(128).refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password is too long.'),
});

export const listingSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(5).max(1000),
  safetyAcknowledged: z.literal(true),
  category: z.enum(['Produce','Pantry']),
  quantity: z.number().int().min(1).max(500),
  unit: z.string().trim().min(1).max(24),
  pickupArea: z.string().trim().min(2).max(120),
  pickupAddress: z.string().trim().min(5).max(250),
  pickupInstructions: z.string().trim().max(500).default(''),
  availableUntil: z.string().datetime().refine((value) => Date.parse(value) > Date.now(), 'Pickup deadline must be in the future.'),
});

export const reportSchema = z.object({
  reason: z.enum(['food_safety','spam','inaccurate','harassment','other']),
  details: z.string().trim().max(1000).default(''),
});

export const reportReviewSchema = z.object({ status: z.enum(['reviewing','dismissed','removed']) });
export const emailRequestSchema = z.object({ email });
export const verifyEmailSchema = z.object({ token });
export const passwordResetSchema = z.object({ token, password });
export const accountDeleteSchema = z.object({ password: z.string().min(1).max(128).refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'Password is too long.') });
export const listingQuerySchema = z.object({
  area: z.string().trim().max(120).optional(),
  category: z.enum(['Produce','Pantry']).optional(),
  cursor: z.string().datetime().optional(),
});
