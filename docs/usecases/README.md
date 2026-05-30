# Use cases — manual E2E test flows

End-to-end flows you can walk through in the running app to demonstrate every
shipped phase. Run them in order — each builds on what the previous left
behind so notifications, audit log, and earnings stack up naturally for the
later flows.

## Prep (once)

- Both servers running: `localhost:3000` (frontend) + `localhost:5000` (backend)
- Seed loaded: `cd backend && npm run seed`
- Have **two browsers** ready — one normal window + one incognito — so you
  can be logged in as two users at the same time

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Admin | admin@adhive.io | Admin@123 |
| Creator | creator@adhive.io | Creator@123 |
| Buyer | buyer@adhive.io | Buyer@123 |
| Agency | agency@adhive.io | Agency@123 |

## The flows

| # | Flow | Phase | Time |
|---|---|---|---|
| 1 | [Buy & unlock an AI Prompt](./01-buy-ai-prompt.md) | 1 | 2 min |
| 2 | [Buy & download an Industry Pack](./02-buy-industry-pack.md) | 2 | 2 min |
| 3 | [Full hiring flow with revisions](./03-hiring-with-revisions.md) | 3 | 5 min |
| 4 | [AI Studio with a bought prompt](./04-ai-studio-with-prompt.md) | 4 | 3 min |
| 5 | [Real-time chat between two windows](./05-real-time-chat.md) | 5 | 2 min |
| 6 | [Password reset + email verify](./06-password-reset-and-verify.md) | 6 | 3 min |
| 7 | [Creator payouts + invoice PDFs](./07-creator-payouts-and-invoices.md) | 7 | 4 min |
| 8 | [Admin moderation, KYC, audit log](./08-admin-moderation-kyc.md) | 8 | 4 min |

## Recommended sequence

Doing flows **1 → 8 in order** lets each leave behind state the next reads:

- Flows 1 & 2 fill the creator's `totalEarnings` so Flow 7 has money to pay out
- Flow 3 generates milestone notifications + audit-log entries Flow 8 inspects
- Flow 4 ties Flow 1's prompt into a real generation log
- Flow 6's new user creates a fresh audit-log row for Flow 8

## Quick health check

Before starting, verify both servers respond:

```bash
curl -s http://localhost:5000/api/health
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000/
```

Both should return 200.
