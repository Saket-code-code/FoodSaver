# FoodSaver

FoodSaver connects nearby households that want to pass on surplus food. The Noida household pilot starts with whole produce and sealed, labelled pantry food; the first release includes email-verified accounts, neighborhood browsing, atomic reservations, pickup completion, reports, moderation, and password recovery.

## Technology

- React + Vite for the web client
- Node.js 22+ and Express for a stateless API
- PostgreSQL for durable, transactional storage
- HTTP-only, same-site session cookie; passwords hashed with bcrypt
- Docker Compose for local PostgreSQL

The app is a modular monolith. It is stateless and stores data in PostgreSQL; reservation uses one conditional database update, so concurrent claims cannot both succeed. Public listing responses omit the pickup address. Start with one API replica: the current rate limiter is process-local. Before adding replicas, configure a shared edge rate limit or shared rate-limit store and size PostgreSQL pools across all replicas.

## Run locally

Prerequisites: Node.js 22+, npm, and Docker Desktop (or another PostgreSQL 16 server).

1. Copy `.env.example` to `.env` and set `JWT_SECRET` to a random value of at least 32 characters.
2. Start the database: `docker compose up -d db`
3. Install the locked packages: `npm ci`
4. Create the schema: `npm run db:migrate`
5. Run the isolated validation and Postgres integration suite: `npm test` (the database tests run when `TEST_DATABASE_URL` points to a database ending in `_test`)
6. Start web and API: `npm run dev`
7. Open `http://localhost:5173` and create an account.

The web client proxies `/api` to the API at port 4000. In local `MAIL_MODE=console`, verification and password-reset links are printed in the API terminal so you can complete the flow without an email account. Offers are real database records; there is no mock data or local-storage persistence.

## Production build

Set `NODE_ENV=production`, `DATABASE_URL`, `JWT_SECRET`, `WEB_ORIGIN`, `COOKIE_SECURE=true`, `MAIL_MODE=smtp`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `EMAIL_FROM`. For SES in Mumbai, use `SMTP_HOST=email-smtp.ap-south-1.amazonaws.com` and port `587`; create SES SMTP credentials and verify the sender domain separately. Configure `TRUST_PROXY` to the exact number of trusted reverse proxies in front of the app. Run `npm ci`, `npm run build`, and `npm run db:migrate:prod`; then run `npm start`. The API serves the built client from `client/dist` in production. Use TLS at the ingress and a managed PostgreSQL database with backups and monitoring.

`docker-compose.yml` is for local database development. The application container build is in `Dockerfile`; production secrets should be injected by the host, never baked into the image.

## API outline

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `POST /api/auth/verify-email`, `/resend-verification`, `/password-reset`, and `/password-reset/confirm`
- `GET /api/listings?area=&category=&cursor=` (public, available offers only)
- `POST /api/listings` (signed in)
- `POST /api/listings/:id/reserve` (signed in; race-safe)
- `POST /api/listings/:id/collected` and `/cancel` (giver or claimant)
- `POST /api/listings/:id/report` (signed in)
- `GET /api/admin/reports` and `PATCH /api/admin/reports/:id` (admin)
- `GET /api/me/listings` (signed in)
- `DELETE /api/me` (signed in; password confirmation, deletes account/offers and cancels active reservations)
- `GET /api/health` (API and database check)

The admin endpoints require an operator to promote a trusted account using a protected database session after verifying its email and identity: `UPDATE users SET role='admin' WHERE email=lower('trusted-operator@example.org');`. Never expose a SQL console or admin creation route to public users.

## Food safety and privacy

FoodSaver coordinates neighbor-to-neighbor pickup; it does not certify food, provide food-safety advice, or guarantee a handoff. Users should describe allergens and handling details and only share food they know is safe. Exact addresses are returned only to the listing owner through their own activity and the person who successfully reserves the offer. Do not put personal information or medical details in listing descriptions.

## Before a public launch

The project includes verified email and account recovery, an abuse-report and moderator-review console, and Postgres integration tests for concurrent claiming and database constraints. A public service still needs environment-specific operations and trust work: moderator staffing, an approved privacy/retention policy, monitoring and alerting, backup restore rehearsal, accessibility review with users, and security review. Configure these with the chosen hosting, email, and support providers before opening signups broadly. Follow local food donation and privacy requirements for the launch region.

## Project docs

- [One-month build plan](docs/PLAN.md)
- [Architecture and decisions](docs/ARCHITECTURE.md)
- [Security and launch checklist](docs/LAUNCH.md)
- [India pilot and data notes](docs/INDIA_LAUNCH.md)
- [Operations runbook](docs/OPERATIONS.md)
- [Privacy notice draft](docs/PRIVACY_NOTICE_DRAFT.md)
- [Challenge requirements audit](docs/REQUIREMENTS_AUDIT.md)
