# Operations baseline

## Railway services

Create one Railway project with PostgreSQL and FoodSaver app services in the same environment and region. Connect the app service to the public GitHub repository; Railway detects the root `Dockerfile`. Reference the database service's private `DATABASE_URL`, not `DATABASE_PUBLIC_URL`. Set the app pre-deploy command to `npm run db:migrate:prod`, health check path to `/api/health`, and restart policy to on failure. Configure `NODE_ENV=production`, a unique 32+ character `JWT_SECRET`, the exact HTTPS `WEB_ORIGIN`, `COOKIE_SECURE=true`, `MAIL_MODE=smtp`, `SMTP_HOST=email-smtp.ap-south-1.amazonaws.com`, `SMTP_PORT=587`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`, and `TRUST_PROXY=1` only when Railway is the sole trusted proxy hop. Keep secrets in Railway variables and never commit them.

The health check uses `/api/health`, which verifies database connectivity after migrations. `/api/health/live` only indicates the process is alive. Railway's current region list has Singapore (`asia-southeast1-eqsg3a`) as its closest listed region for India; use one region for app and database and disclose the Singapore data location. Railway documents its private network as WireGuard-encrypted. Keep the app stateless; database data must never live in the application container filesystem.

## Alerts and logs

- Watch deploy health, restart count, 5xx rate, auth rate-limit responses, database connection usage, query latency, and database storage.
- Ship structured application logs to the host log service. Do not log passwords, cookies, verification/reset tokens, exact pickup addresses, or report details.
- Alert on a failed health check, sustained 5xx responses, repeated database pool timeouts, and backup failures.
- Use a least-privilege database role and a separate restricted admin path for moderation.
- The Express rate limiter currently uses process memory. For multi-replica production, also configure a shared edge/WAF rate limit or replace it with a Redis-backed store before increasing replicas.
- Start with one app replica and `DB_POOL_MAX=10`; size the pool from the database connection limit before adding replicas. The app opens one PostgreSQL pool per process.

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

## GitHub release controls

1. Create a public repository named `FoodSaver` under `Saket-code-code`; push the local `main` branch and verify all files, the two-commit history, `AGENTS.md`, and the Actions workflow are present.
2. Enable the dependency graph and Dependabot alerts/security updates. `.github/dependabot.yml` proposes weekly npm and Actions updates; review every dependency PR.
3. Protect `main`: block force pushes and deletion, require the `build` Actions check before merge, and require conversation resolution. For this solo project, leave required human approvals at zero unless another reviewer is added.
4. Keep deployment secrets in Railway only. The CI workflow must not receive production database or SMTP secrets.
5. Confirm the first GitHub Actions run passes all PostgreSQL tests; no skipped database tests are acceptable for the release commit.
