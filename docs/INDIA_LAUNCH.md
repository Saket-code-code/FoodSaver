# India launch notes

## Pilot decision

The requested first launch is open household sharing in **Noida**. The current app accepts individual accounts, but this code does not verify household identity, food-business status, or recovery-agency registration. Keep the pilot intentionally small until the food categories and handoff rules below are approved.

## Operating boundary

Before opening offers to the public, decide whether FoodSaver is coordinating household-to-household sharing, food businesses, or registered recovery/distribution organizations. The FSSAI surplus-food rules describe responsibilities for food donors, food business operators, and surplus-food distribution organizations, including safe handling, shelf life, labelling, and records. Review the rules with the launch partners and a qualified India food-safety adviser; this document is product planning, not legal advice. [FSSAI 2019 Gazette notification](https://www.fssai.gov.in/docs/food-law/regulations/Gazette_Notification_Surplus_Food_06_08_2019.pdf)

For open household sharing, the safer first scope is whole produce and sealed, labelled shelf-stable food. Exclude home-prepared meals and temperature-sensitive items until the Noida pilot has a reviewed handling and escalation process. Do not represent the app as certifying food or guaranteeing safe pickup. Decide required source/date/expiry/allergen information and how a suspected unsafe offer is escalated. If the pilot includes food businesses or distribution agencies, determine required licensing/registration and recordkeeping with those partners before launch.

## Personal data and hosting

The app stores a person's name/email and an exact pickup address for an offer. The address is omitted from public responses and shown only to the offer owner and successful claimant. Use a clear purpose notice, collect only what the pickup requires, set retention/deletion periods, and establish a support path for data requests. India notified the DPDP Rules, 2025 with phased commencement; have India counsel confirm the provisions and dates applicable to the actual launch and data flows. [MeitY notification and Gazette](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf) · [PIB overview](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2190014&lang=2&reg=48)

Railway's current deploy-region list includes Singapore (`asia-southeast1-eqsg3a`) as its closest listed region for India, not an India region. Keep the app and Postgres together in Singapore for latency, disclose the service location in the privacy notice, and confirm this is acceptable for the chosen pilot. If an India-region workload is a hard requirement, choose a host with an appropriate India region instead of claiming Railway stores the data in India. [Railway regions](https://docs.railway.com/deployments/regions)

For transactional messages, the project supports SMTP. Amazon SES documents a Mumbai endpoint (`ap-south-1`); use an SES SMTP identity and credentials scoped for sending only, verify the sending domain, and request production sending access before live signup. Email itself travels to recipient mail systems outside the app's control, so do not promise email data residency. [Amazon SES endpoints](https://docs.aws.amazon.com/general/latest/gr/ses.html) · [SES sending setup](https://docs.aws.amazon.com/ses/latest/dg/getting-started-sending.html)

## Pilot checklist

- [x] Select launch city: Noida.
- [ ] Recruit a small, known household pilot group and one local food-safety adviser.
- [ ] Confirm allowed household food categories, packaging/date/allergen fields, and pickup windows for Noida.
- [ ] Write and approve privacy notice, terms, retention policy, and incident contact.
- [ ] Decide whether partner verification is required and record how an operator checks it.
- [ ] Configure Railway app/database in Singapore, or choose a different host if India-region hosting is required.
- [ ] Configure SES SMTP in Mumbai, verify domain DNS, and request production access.
- [ ] Staff the moderator queue and define a response time for safety reports.
- [ ] Rehearse data export/deletion, backup restore, and a food-safety incident response.
