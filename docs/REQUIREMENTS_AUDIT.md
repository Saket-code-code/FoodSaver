# Challenge requirements audit

Assessment date: 2026-12-31. The supplied live URL was opened and checked separately; its deployed commit could not be matched to the current local source tree.

## Submission requirements

| Requirement | Status | Evidence and remaining work |
|---|---|---|
| Public GitHub repository with commit history and `AGENTS.md` | Partial | Local repository has four commits and `AGENTS.md`. Public repository and pushed history have not been verified. Confirm the Railway source repository, then push this local history to that repository or create/push the requested public repository. |
| Codex Evidence Pack with lifecycle stages and models used | Partial | `EVIDENCE.md` maps Understand, Plan, Design, Build, Test, Debug, Review, and Automate. It still needs actual stage screenshots/notes and a verified CI run. The reasoning-effort setting was not exposed, so the pack must say that instead of inventing a value. |
| Live URL or runnable release | Live URL verified | The supplied Railway URL renders the FoodSaver home page. `/api/health` returned `{"status":"ok"}`; `/api/listings` returned an empty list; unauthenticated `/api/auth/me` returned the expected sign-in error. This is a public smoke check, not an end-to-end product test. |

## Judging points

| Judging point | Assessment | Evidence / gap |
|---|---|---|
| Lifecycle coverage and depth (30) | Good coverage, incomplete evidence | The project includes problem framing, one-month plan, architecture, implementation, unit/integration test code, review checklist, CI, and deployment documentation. User interviews, full database test run, accessibility review, real release evidence, and stage screenshots remain. |
| Codex capability use and fit (25) | Good implementation fit, incomplete challenge evidence | Codex produced a modular full-stack app, schema, auth/report flows, CI and operations materials. The Evidence Pack needs real artifacts for each stage and rationale tied to actual work. |
| Model and reasoning-effort discipline (20) | Partially evidenced | Model entry is GPT-6 (Codex); effort controls were not exposed. Include that limitation and screenshots/notes of the actual decisions and review work. |
| Working result and engineering craft (15) | Live shell is working; important flows unverified | Local typecheck/build pass, 4 unit tests pass, and the live health endpoint passes. Two PostgreSQL tests were skipped locally. Email delivery, signup, listing creation, concurrent live claims, backup restore, monitoring, and production load remain unverified. |
| Problem worth solving and originality (10) | Strong problem, impact not yet demonstrated | Household food surplus and local access are concrete problems. Noida household interviews and pilot measurements are still needed before claiming impact. |

## Observed live state

- The home page is titled “FoodSaver — good food, passed on” and presents nearby household food sharing.
- The public offers endpoint currently returns zero offers; this is an empty-state result, not evidence of a broken API.
- Health returns `ok`, indicating the API and its database query responded at check time.
- The account endpoint rejects an anonymous request as expected.
- No account was created and no email or pickup transaction was sent during this inspection.
- The live revision could not be confirmed as the same as the current local revision.

## Release blockers and next evidence

1. Publish/push the public GitHub repository, then confirm the `build` workflow passes with its PostgreSQL service.
2. Confirm Railway references the intended repository/revision and keep production secrets scoped to the FoodSaver service.
3. Verify SMTP delivery with an approved test mailbox; then exercise registration, verification, reset, listing, claim, report, and deletion flows in a non-production test environment.
4. Review the Noida food scope, privacy notice and retention period, moderator response process, and incident contact with the responsible local people.
5. Run database concurrency tests, restore rehearsal, accessibility review, and realistic load checks before calling it production-ready.
6. Capture challenge evidence for all eight lifecycle stages, blur private information, and include the live URL and successful CI run.
