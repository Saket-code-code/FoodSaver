# Operations baseline

## Railway services

Create one PostgreSQL service and one FoodSaver app service from the public GitHub repository. Railway detects the root `Dockerfile`. In the app service settings, set the pre-deploy command to `npm run db:migrate:prod`, health check path to `/api/health`, and restart policy to on failure. Reference the PostgreSQL service's `DATABASE_URL` from the app service. Set `NODE_ENV=production`, `JWT_SECRET`, `WEB_ORIGIN`, `COOKIE_SECURE=true`, `MAIL_MODE=smtp`, `SMTP_HOST=email-smtp.ap-south-1.amazonaws.com`, `SMTP_PORT=587`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`, and `TRUST_PROXY=1` only when Railway is the sole trusted proxy hop. Do not commit service variables.

The health check uses `/api/health`, which verifies database connectivity after migrations. `/api/health/live` only indicates the process is alive. Railway's closest listed region for India is Singapore; use one region for both app and database and disclose this location. Keep the app stateless; database data must never live in the application container filesystem.

## Alerts and logs

- Watch deploy health, restart count, 5xx rate, auth rate-limit responses, database connection usage, query latency, and database storage.
- Ship structured application logs to the host log service. Do not log passwords, cookies, verification/reset tokens, exact pickup addresses, or report details.
- Alert on a failed health check, sustained 5xx responses, repeated database pool timeouts, and backup failures.
- Use a least-privilege database role and a separate restricted admin path for moderation.
- The Express rate limiter currently uses process memory. For multi-replica production, also configure a shared edge/WAF rate limit or replace it with a Redis-backed store before increasing replicas.

## Database operations

- Run schema changes as a pre-deploy operation after verifying a recent backup.
- Keep a rollback plan for every schema change; do not assume an idempotent SQL file reverses an incompatible change.
- Set and test automated backups; rehearse restore to a separate database at least once before opening public signup.
- Give the runtime account only the SQL rights required by the API. Run migrations with a separate deployment identity if the host supports it.

## Moderation

1. A signed-in user reports an offer with a category and optional context.
2. A trusted operator account is promoted to `admin` through a protected database session.
3. Moderator calls `GET /api/admin/reports`; status changes are recorded with reviewer and timestamp.
4. Marking a report `removed` cancels an active or reserved offer. Deletion and appeals need a documented retention and support policy before public launch.

The app includes a small moderator dashboard and review API, but has no appeals workflow or staffing plan. Keep signups limited until a real response owner and review target time are agreed.
