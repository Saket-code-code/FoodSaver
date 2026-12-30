# FoodSaver privacy notice draft — not ready to publish

This is a product-data inventory and draft, not a legally reviewed notice. Replace every bracketed item and have India counsel review it before public signup.

## Who operates FoodSaver

Operator: **[legal name / organization]**. Contact for privacy requests: **[email and postal contact]**. Initial pilot location: Noida, Uttar Pradesh, India.

## Data the app handles

- Account name and email address; password is stored as a bcrypt hash.
- Offer title, category, quantity, description, area, exact pickup address, pickup instructions, and expiry/pickup deadline.
- Reservation and pickup status, plus abuse reports and moderation outcomes.
- Short-lived email verification and password-reset token hashes. Raw tokens are sent in email links and are not stored in the database.

The exact pickup address is omitted from public browse responses. It is shown to the offer owner and the person who successfully reserves it. Do not include medical details or other sensitive information in an offer.

## Why and where data is used

FoodSaver uses account data to authenticate users, offer data to coordinate pickup, and report data to review safety/conduct concerns. If deployed as currently planned, Railway's nearest listed app/database region for India is Singapore. Transactional email is configured for an Amazon SES SMTP endpoint in Mumbai; the email is also delivered to the recipient's mail provider, so do not promise that email content remains in one region.

## Retention and deletion

Users can request deletion in Account settings. The current deletion operation removes the user's account, their offers and reports, and cancels their active reservations. Reports they reviewed are retained with reviewer identity cleared. Expired listings are hidden from browse but are currently retained in the database until the owner deletes their account or an operator performs a reviewed retention cleanup. **[Set and publish a retention period and implement the cleanup before launch.]**

## User choices and requests

Before launch, document how people can access, correct, delete, or complain about their data, what response timelines apply, and who handles requests. **[Add the operator's support and privacy contact.]**

## Security and incidents

The service uses TLS at the host, HTTP-only secure cookies in production, hashed passwords, input validation, rate limits, database constraints, and protected pickup addresses. **[Describe backups, incident response, and breach communication after the operating process is tested.]**
