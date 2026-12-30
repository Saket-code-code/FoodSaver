# FoodSaver project notes

## Stack

- Node.js 22+ and TypeScript
- React + Vite client in `client/`
- Express API in `server/src/`
- PostgreSQL schema in `server/src/db/schema.sql`
- npm scripts are the source of truth for local commands

## Module map

- `client/src/App.tsx`: browsing, account forms, listing creation, reservation and pickup flows
- `client/src/styles.css`: responsive visual system
- `server/src/index.ts`: HTTP routes, validation, rate limits, static production web serving
- `server/src/auth.ts`: signed cookie session and request authentication
- `server/src/mailer.ts`: SMTP account verification and password reset mail
- `server/src/validation.ts`: API request schemas
- `server/src/config.ts`: startup configuration validation
- `server/src/db/pool.ts`: PostgreSQL pool
- `server/src/db/schema.sql`: database tables, constraints, and indexes
- `docs/`: project plan, architecture, India pilot scope, privacy draft, release checklist, and Railway operations runbook

## Commands

- `npm ci`: install locked dependencies
- `docker compose up -d db`: start local PostgreSQL
- `npm run db:migrate`: apply schema locally
- `npm run dev`: start web and API in development
- `npm run typecheck`: type-check client and server
- `npm run build`: create production client and server builds
- `npm test`: run the isolated Postgres integration tests (requires `TEST_DATABASE_URL` ending in `_test`)
- `npm run db:migrate:prod`: apply schema from the production build
- `npm start`: run the production server

## Working rules

- Keep exact pickup addresses out of public listing responses.
- Keep reservation as a conditional database update so competing claims cannot both win.
- Store only hashed, expiring email action tokens; never put raw tokens in logs outside local development.
- Validate request input at the API boundary and keep database constraints for core invariants.
- Never run schema changes against production without an explicit, reviewed release operation and a verified backup.
- Keep credentials in environment configuration; never commit `.env` or user data.
- Run integration tests only against a dedicated database whose name ends in `_test`.
- Keep Railway deployment secrets out of GitHub Actions; CI receives only its disposable local PostgreSQL service.
- Record the current behavior before changing an existing flow; review the focused diff and run typecheck/build before shipping.
