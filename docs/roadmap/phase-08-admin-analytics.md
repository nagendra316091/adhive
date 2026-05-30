# Phase 8 — Admin v2, analytics, moderation

**Effort:** 2 weeks · **Depends on:** phases 1-7 (so there's data + activity worth managing)

## Goal

Today `/admin` exists with basic user + ad moderation. As volume grows
you need: real moderation queues, content takedown, fraud detection,
creator KYC, and a proper analytics dashboard. Skip this phase too long
and your inbox becomes the ops tool.

## What you ship

- Moderation queues (Prompts / Packs / Ads / Hiring briefs) with bulk
  actions
- Fraud signals dashboard (duplicate accounts, refund spikes, chargeback
  rates)
- Creator verification flow (manual review of portfolios + IDs)
- Featured content controls (mark Featured/Trending without touching DB)
- Real analytics: GMV, MRR, ARPU, take rate, top creators, top categories
- Audit log of admin actions

## What you don't ship

- ML-based fraud detection (rules-based only for v1)
- Custom report builder (canned dashboards only)
- Multi-admin RBAC (one admin role for v1; add `super-admin` later)

## Schemas

```js
// backend/src/models/ModerationItem.js
{
  itemType: { type: String, enum: ['prompt', 'pack', 'ad', 'brief', 'user'], required: true, index: true },
  itemId: { type: ObjectId, required: true, index: true },
  status: { type: String, enum: ['pending', 'approved', 'rejected', 'escalated'], default: 'pending', index: true },
  reason: String, // why it's in queue: 'auto-flagged', 'reported', 'new'
  reporter: { type: ObjectId, ref: 'User' }, // if user-reported
  notes: [{ admin: ObjectId, body: String, at: Date }],
  reviewedBy: { type: ObjectId, ref: 'User' },
  reviewedAt: Date,
  createdAt: { type: Date, default: Date.now, index: true },
}

// backend/src/models/AuditLog.js
{
  admin: { type: ObjectId, ref: 'User', required: true, index: true },
  action: { type: String, required: true }, // 'user.ban', 'prompt.approve', etc.
  target: { type: String }, // 'user:123abc'
  before: Object, // snapshot
  after: Object,
  ip: String,
  createdAt: { type: Date, default: Date.now, index: true },
}

// backend/src/models/Verification.js (creator KYC)
{
  user: { type: ObjectId, ref: 'User', required: true, unique: true },
  status: { type: String, enum: ['unsubmitted', 'pending', 'approved', 'rejected'], default: 'unsubmitted' },
  legalName: String,
  country: String,
  idDocumentUrl: String, // Cloudinary, private folder
  portfolioUrls: [String],
  notes: String,
  reviewedBy: { type: ObjectId, ref: 'User' },
  reviewedAt: Date,
}
```

## Analytics endpoints

Aggregations on `Purchase`, `Payout`, `Subscription`, `Generation`:

| Metric | Window | Endpoint |
|---|---|---|
| GMV (gross merchandise value) | day/week/month | `GET /api/admin/analytics/gmv?range=30d` |
| MRR (monthly recurring revenue) | current | `GET /api/admin/analytics/mrr` |
| New signups | day/week/month | `GET /api/admin/analytics/signups?range=30d` |
| Active sellers | week | `GET /api/admin/analytics/active-sellers` |
| Active buyers | week | `GET /api/admin/analytics/active-buyers` |
| Take rate (commission / GMV) | month | `GET /api/admin/analytics/take-rate` |
| Top creators by revenue | month | `GET /api/admin/analytics/top-creators` |
| Top categories | month | `GET /api/admin/analytics/top-categories` |
| Refund rate | month | `GET /api/admin/analytics/refunds` |

For dashboards, use **`recharts`** (already implied by the SaaS stack) or
**Tremor** if you want shadcn-flavored charts.

## Admin pages (Next.js)

- `/admin` — dashboard tiles (GMV today, signups, MRR, refund rate)
- `/admin/moderation/prompts` — queue with bulk approve/reject
- `/admin/moderation/packs`
- `/admin/moderation/ads`
- `/admin/moderation/briefs`
- `/admin/verification` — creator KYC queue
- `/admin/users` — user list with ban/unban, role change
- `/admin/featured` — toggle Featured/Trending on prompts/packs/ads
- `/admin/audit-log` — searchable audit log
- `/admin/fraud` — duplicate-account detection, chargeback spike alerts

## Fraud signals (rules-based for v1)

| Signal | Threshold | Action |
|---|---|---|
| 3+ accounts from same IP in 24h | trigger | flag for manual review |
| 5+ purchases by new user in 1h | trigger | hold payout until reviewed |
| Chargeback rate > 1% on creator | trigger | freeze payouts |
| Same Cloudinary asset hash across creators | trigger | flag duplicate |
| Refund rate > 5% on creator | trigger | warn + manual review |

Store these as cron-emitted `ModerationItem`s with reason auto-flagged.

## Acceptance criteria

- [ ] Admin can approve/reject 20 pending prompts via the moderation queue
      in under 2 minutes (bulk actions matter)
- [ ] Banning a user logs to `AuditLog` and prevents all their future actions
- [ ] Creator KYC submission → admin sees private ID document via signed
      URL → approves → creator gets "Verified" badge
- [ ] Featuring a prompt makes it appear in the home page Trending section
      within 1 minute (no deploy needed)
- [ ] Analytics dashboard loads in under 2s on 100k purchases — i.e., use
      pre-aggregated daily rollups, not live aggregations

## Common pitfalls

- **ID documents are sensitive PII.** Store on a separate Cloudinary
  account, restricted access, encrypted at rest. Don't return URLs in
  general API responses — only signed-URL on admin request.
- **Live aggregations on `Purchase` get slow fast.** Add a nightly
  rollup job that writes `DailyRollup` documents and serve analytics
  from those.
- **Audit log can become huge.** Partition or archive after 90 days.
- **GDPR/CCPA**: when a user requests deletion, you must remove their
  PII while preserving the financial transaction record (tax audits).
  Replace user reference with a tombstone, don't `deleteOne`.
