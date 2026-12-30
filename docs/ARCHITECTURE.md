# Architecture

```mermaid
flowchart LR
  Browser[React web client] -->|same-origin /api, secure cookie| API[Express API]
  API --> Auth[Auth and input validation]
  API --> Listings[Listing and reservation routes]
  Auth --> DB[(PostgreSQL)]
  Listings --> DB
  Proxy[TLS reverse proxy / load balancer] --> API
  Browser -. production assets .-> Proxy
```

## Design choices

- **Modular monolith:** one deployable API keeps the solo build and operations manageable. Keep auth, listing, and storage boundaries clear so future workers, messaging, or search can be extracted only when measured traffic requires it.
- **PostgreSQL:** the source of truth for users and offers. Foreign keys and checks enforce core relationships and state constraints. Partial indexes keep the public open-offer query bounded.
- **Safe reservation:** `UPDATE ... WHERE status='available' AND available_until > now()` is one atomic operation. Exactly one concurrent claimant can receive the pickup information.
- **Privacy by response shape:** public list/detail queries select only neighborhood and public listing fields. The address is included only in authenticated owner/claimant activity or the successful reservation response.
- **Stateless app tier:** session tokens are signed and stored in HTTP-only, same-site cookies. API instances need no sticky in-memory session state.
- **Bounded inputs:** request bodies are capped, validated with Zod, and protected by per-route rate limits. Helmet sets browser security headers and production deployment requires TLS.
- **Scalable reads:** cursor pagination and category/area filters avoid an unbounded all-listings response. For large traffic, add measured database connection pooling, a dedicated search index, and a cache for public reads.

## Current state transitions

```text
available -> reserved -> collected
    |            |
    +-> cancelled +-> cancelled
    +-> expired (availability deadline passed; excluded from public reads)
```

Expired rows are hidden from browsing based on `available_until`; the current schema does not run a background worker to rewrite their status. That is a deliberate first-release simplification. A scheduled job can be added when reporting or notifications require a persisted expired transition.

## Production scaling path

1. Run two or more API containers behind a TLS-terminating load balancer.
2. Use managed PostgreSQL with connection pooling, automated backups, and tested restore procedures.
3. Add a queue and worker only for email, reminders, image processing, or other retryable background work.
4. Add object storage for user-uploaded images with signed uploads and moderation; image uploads are not in the current release.
5. Add a search service only after query latency and product needs justify it.
