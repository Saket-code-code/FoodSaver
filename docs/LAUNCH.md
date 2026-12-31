# Public launch checklist

## Must be configured

- [ ] Production database URL, least-privilege role, TLS, automated backup, and restore test
- [ ] Unique 32+ character signing secret from a secret manager
- [ ] HTTPS domain, secure cookies, exact trusted proxy count, and correct web origin
- [ ] Centralized logs, error reporting, database health/latency alerts, and incident contact
- [ ] Dependency update and vulnerability review process
- [ ] Privacy notice, terms, retention policy, and data access contact reviewed and published
- [x] Email verification, resend, and password recovery flows are implemented
- [x] User reporting and moderator console are implemented
- [x] Account deletion flow is implemented
- [ ] Moderator staffing and response process
- [ ] Noida household food rules and allergen wording reviewed locally; current app only allows whole produce and sealed, labelled shelf-stable food
- [ ] Accessibility review with keyboard and screen-reader users
- [ ] Load check for browse and claim flows with realistic concurrency

## Release checks

- [ ] Public listing payload contains no exact address or account email
- [ ] Run the Postgres concurrency integration test and confirm one success and one conflict
- [x] Run database integration suite in GitHub Actions with its PostgreSQL service (passed for `89e7ef1`)
- [x] Confirm the GitHub Actions `build` job passes with its PostgreSQL service
- [ ] Unauthorized create/claim/complete requests are rejected
- [ ] Expired listings do not appear as available
- [ ] Production cookies are secure and session lifetime is documented
- [ ] Backup restore, rollback, and service shutdown procedures are documented
- [ ] No secrets, real user data, or local `.env` files are committed
- [ ] Confirm Railway's app and database are in the same Singapore region, app uses the private database URL, and the published privacy notice identifies the hosting location
- [ ] Protect GitHub `main` and require the `build` status check
