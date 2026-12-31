# FoodSaver: one-month build plan

## Goal

Help Noida households pass surplus whole produce and sealed, labelled pantry food to nearby people before it goes to waste. The first release must make an understandable offer-to-pickup flow possible without payment or complicated logistics. The food scope is intentionally narrow until a local safety review supports expanding it.

## Four-week plan

### Week 1 — Understand and define

- Speak with at least five potential givers and five potential recipients; include one community organization or food pantry.
- Map how surplus is currently handled, what makes pickup fail, and what details people need before claiming.
- Choose one Noida launch neighborhood and agree on permitted food categories, pickup expectations, and safety language for open household sharing.
- Write user stories, acceptance criteria, and a small set of representative scenarios.
- Review the supplied challenge repo and lifecycle instructions; capture the read-only repo explanation and architecture diagram if using that repo for the challenge evidence.

### Week 2 — Core product and data safety

- Build account registration and login, listing creation, and neighborhood/category browsing.
- Keep the exact address out of public listing payloads.
- Add the PostgreSQL schema and indexes; make claiming a single conditional update.
- Add clear form validation, a food-scope acknowledgement, empty states, expiration, cancellation, and failure handling.

### Week 3 — Pickup and trust

- Add activity history, reserved pickup details, and collected/cancelled transitions.
- Run moderated usability sessions with people who did not build the product.
- Improve mobile access, keyboard use, screen-reader labels, contrast, and plain-language copy.
- Review the abuse/reporting flow, email verification, password recovery, and deletion flow with pilot users before exposing a public signup link.

### Week 4 — Reliability and release

- Exercise normal, expired, duplicate-claim, unauthorized, and database-failure flows.
- Review privacy, food-safety messaging, accessibility, dependencies, and configuration.
- Deploy a preview and production environment with TLS, managed PostgreSQL, backups, logs, and alerts.
- Write a runbook, capture the eight lifecycle stages and model choices, and publish the repo and live URL.

## Challenge evidence

Keep a dated `evidence/` folder (screenshots and short notes) covering: Understand (research and problem statement), Plan (scope and acceptance criteria), Design (architecture diagram), Build (implementation choices), Test (checks and findings), Debug (reproduced issue and resolution), Review (diff/security review), and Automate (CI, dependency updates, deployment/release path). Include the live URL and operating notes in the final Automate evidence. In the Codex Evidence Pack, record each model used, the stage it supported, and why that model/effort level was appropriate.

## Measures of impact

- Offers claimed before their pickup deadline
- Offers marked collected
- Median time from post to claim
- Claim cancellation and no-show rates
- Self-reported useful food passed on (quantity and category, never a health claim)
- Giver and recipient feedback after pickup

Do not claim pounds or meals “saved” until a defensible measurement method is agreed with users and partners.
