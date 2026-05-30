# Phase 3 — Hiring system

**Effort:** 2.5–3 weeks · **Depends on:** phase 1 (so buyers exist with payment methods)

## Goal

Let buyers commission custom work from any creator on the platform, with
**escrow, milestones, and revisions** managed by AdHive AI. This is the
"Fiverr + Behance" surface — and the highest-ASP product type.

## What you ship

- `HiringRequest` + `Proposal` + `Milestone` + `Deliverable` models
- Buyer flow: post a brief → receive proposals → pick one → fund escrow →
  approve milestones → release payment
- Creator flow: browse open briefs → submit proposal → deliver work →
  request payout
- Stripe Connect Standard for creator payouts (not direct charges — too
  complex for v1)

## What you don't ship

- Open bidding (auction style) — too messy. Use **invited proposals only**:
  buyer posts brief, creators apply, buyer picks 1
- In-platform video calls — punt to Zoom/Google Meet links in chat
- Rate cards / hourly billing — only fixed-price milestones for v1
- Dispute resolution — escalate to admin manually for first 6 months

## Schemas

```js
// backend/src/models/HiringRequest.js
{
  buyer: { type: ObjectId, ref: 'User', required: true, index: true },
  title: String,
  brief: String, // markdown supported
  industry: String,
  budget: { min: Number, max: Number, currency: { type: String, default: 'USD' } },
  deadline: Date,
  deliverables: [{ label: String, type: String }], // expected outputs
  attachments: [{ url: String, label: String }],
  status: {
    type: String,
    enum: ['open', 'proposals-in', 'hired', 'in-progress', 'completed', 'cancelled', 'disputed'],
    default: 'open',
  },
  hiredCreator: { type: ObjectId, ref: 'User' },
  hiredProposal: { type: ObjectId, ref: 'Proposal' },
  visibility: { type: String, enum: ['public', 'private'], default: 'public' },
  // Invited creators (when private)
  invitedCreators: [{ type: ObjectId, ref: 'User' }],
}

// backend/src/models/Proposal.js
{
  hiringRequest: { type: ObjectId, ref: 'HiringRequest', required: true, index: true },
  creator: { type: ObjectId, ref: 'User', required: true, index: true },
  message: String,
  totalPrice: Number, // cents
  milestones: [{
    title: String,
    description: String,
    amount: Number,
    daysAfterStart: Number,
  }],
  estimatedDays: Number,
  status: { type: String, enum: ['submitted', 'accepted', 'rejected', 'withdrawn'], default: 'submitted' },
}

// backend/src/models/Milestone.js (created when proposal accepted)
{
  hiringRequest: { type: ObjectId, ref: 'HiringRequest', required: true, index: true },
  title: String,
  description: String,
  amount: Number, // cents
  status: {
    type: String,
    enum: ['pending', 'funded', 'submitted', 'revisions-requested', 'approved', 'released'],
    default: 'pending',
  },
  fundedAt: Date,
  submittedAt: Date,
  approvedAt: Date,
  releasedAt: Date,
  // Stripe Payment Intent ID while funds are in escrow
  stripePaymentIntentId: String,
  // Deliverables submitted by creator for this milestone
  deliverables: [{ url: String, label: String, submittedAt: Date }],
  revisionRequests: [{ note: String, requestedAt: Date }],
}
```

## Routes

### Briefs (buyer side)
- `POST /api/hire/briefs` — post a brief
- `GET /api/hire/briefs` — list public briefs (with filters)
- `GET /api/hire/briefs/:id` — detail
- `PATCH /api/hire/briefs/:id` — update (only while `open`)
- `POST /api/hire/briefs/:id/cancel`

### Proposals (creator side)
- `POST /api/hire/briefs/:id/proposals` — submit
- `GET /api/hire/briefs/:id/proposals` — list (buyer/admin only)
- `POST /api/hire/proposals/:id/accept` — accept → creates Milestones, charges first
- `POST /api/hire/proposals/:id/reject`

### Milestones (during work)
- `POST /api/hire/milestones/:id/fund` — buyer funds escrow (Stripe charge)
- `POST /api/hire/milestones/:id/submit` — creator submits deliverables
- `POST /api/hire/milestones/:id/approve` — buyer approves → triggers payout
- `POST /api/hire/milestones/:id/request-revision`

### Connect onboarding (creator side, one-time)
- `POST /api/payments/connect/onboarding-link` — Stripe Connect Standard

## Frontend

- `/hire` — public listing of open briefs (creators discover work)
- `/hire/new` — buyer posts brief
- `/hire/[id]` — brief detail; switch UI based on viewer (buyer = sees
  proposals; creator = sees own proposal status; visitor = sees apply CTA)
- `/dashboard?tab=hiring` — for both sides:
  - Buyer: my briefs + active milestones + funded escrow
  - Creator: my proposals + active milestones + earnings
- `/dashboard/projects/[milestoneId]` — milestone workspace: chat + file
  drop + approve/revise buttons

## Acceptance criteria

- [ ] Buyer posts a brief, two creators submit proposals, buyer picks one
- [ ] Buyer funds milestone 1 — Stripe charges the buyer; funds held on
      AdHive AI's Stripe account (not paid out yet)
- [ ] Creator uploads deliverables and clicks "Submit milestone"
- [ ] Buyer clicks "Approve" — Stripe transfers (`amount - 10% commission`)
      to creator's Connect account
- [ ] If buyer requests revision, milestone goes back to `funded` state
      (no transfer)
- [ ] Cancellation refunds buyer (minus Stripe fees) if no work submitted yet

## Common pitfalls

- **Stripe Connect Standard requires creators to complete onboarding before
  they can receive payouts.** Block proposal submission for un-onboarded
  creators with a clear CTA.
- **Don't auto-release on a timer.** Some marketplaces do "auto-approve
  after 14 days" — this creates dispute incentives. Manual approve only
  for v1, escalate stuck milestones to admin.
- **Commission tracking**: store `commissionAmount` on the Milestone at
  release time, not computed on demand — your commission rate may change
  but past records shouldn't.

## When this phase is done

You have all three monetization legs running: **buy a prompt** (phase 1),
**buy a pack** (phase 2), **hire a creator** (phase 3). The platform is
viable. Everything after this is amplifying what already works.
