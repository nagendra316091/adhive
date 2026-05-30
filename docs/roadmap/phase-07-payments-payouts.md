# Phase 7 — Razorpay + creator payouts + invoices

**Effort:** 1.5 weeks · **Depends on:** phase 1, 2, 3 (so there's stuff to pay for)

## Goal

Today the app has Stripe wired for one-time + subscriptions, but:
- **No Razorpay** (the brief calls for India support)
- **No creator payouts** (Stripe Connect onboarding isn't built)
- **No invoices** (compliance requirement in most countries above a
  certain revenue threshold)

This phase finishes the payment story.

## What you ship

- Razorpay integration mirroring Stripe (one-time + subscriptions)
- Country-aware provider routing: India → Razorpay, rest → Stripe
- Stripe Connect Standard onboarding for creators
- Automated weekly payouts to creators (configurable cadence)
- Invoice PDF generation per purchase + per payout

## What you don't ship

- Multi-currency display (show USD only for v1, even if charged INR)
- Crypto / Web3 payments
- Buy-now-pay-later (Klarna, Afterpay) — Stripe handles via Payment Element
  for free, defer the UI surface
- Tax calculation (Stripe Tax / GST) — important but a 2-week project of
  its own; do it when revenue justifies the audit

## Architecture

```
[ Checkout button ]
      │
      ├── user.country === 'IN' or currency === 'INR'  ──► Razorpay
      └── else                                          ──► Stripe
                                                            (Stripe Connect transfers
                                                             to creator's Connect account
                                                             on weekly cron)
```

## Razorpay setup

Routes mirror Stripe shape:

```js
// backend/src/controllers/razorpayController.js
POST /api/payments/razorpay/checkout      — create order
POST /api/payments/razorpay/verify         — verify signature after frontend success
POST /api/payments/razorpay/subscribe      — subscription create
POST /api/payments/razorpay/webhook        — handle order.paid, subscription.charged
```

Frontend: replace `window.location = stripeUrl` with the Razorpay Checkout
modal (`new Razorpay({...}).open()`). Use the user's country (from profile
or geo-IP) to decide which one to mount.

## Creator payouts (Stripe Connect)

### One-time onboarding

- `POST /api/payments/connect/onboarding-link` — generates Account Link
  for Stripe Connect Standard
- Creator completes Stripe-hosted onboarding (KYC, bank details)
- Stripe webhooks back: `account.updated` → mark
  `User.stripeAccountId` ready + `payoutsEnabled: true`

### Payout cron (weekly, runs Monday 02:00 UTC)

```js
// backend/src/jobs/weeklyPayouts.js
const creators = await User.find({ payoutsEnabled: true });
for (const creator of creators) {
  const earnings = await computeUnpaidEarnings(creator._id);
  if (earnings.total < MIN_PAYOUT) continue;
  await stripe.transfers.create({
    amount: earnings.total,
    currency: 'usd',
    destination: creator.stripeAccountId,
    description: `AdHive payout — week of ${weekRange}`,
    metadata: { creatorId: creator._id.toString() },
  });
  await markEarningsPaid(creator._id, earnings.purchaseIds);
}
```

Run via Render/Railway scheduled job, or node-cron embedded in process.

## Invoices

Use `pdfkit` or `puppeteer` to render invoices on demand:
- Buyer: receipt for every purchase (Stripe sends one too, but yours is
  branded and lives in the dashboard)
- Creator: weekly statement PDF with all transactions in the period

Routes:
- `GET /api/invoices/purchase/:id` — buyer's receipt
- `GET /api/invoices/payout/:id` — creator's statement

Generate **lazily on first access**, cache to Cloudinary
(`folder: 'invoices/'`), serve subsequent requests from there.

## Schemas

Add to `Purchase`:
```js
invoiceNumber: { type: String, unique: true }, // INV-2026-000142
invoiceUrl: String, // Cloudinary URL once generated
```

New: `Payout` model:
```js
{
  creator: { type: ObjectId, ref: 'User', required: true, index: true },
  amount: Number, // cents
  currency: { type: String, default: 'USD' },
  weekRange: { start: Date, end: Date },
  stripeTransferId: String,
  purchases: [{ type: ObjectId, ref: 'Purchase' }],
  invoiceUrl: String,
  status: { type: String, enum: ['pending', 'processing', 'paid', 'failed'], default: 'pending' },
  createdAt: Date,
}
```

## Acceptance criteria

- [ ] Indian user lands on Razorpay checkout; US user lands on Stripe;
      both end up with the same `Purchase` row shape
- [ ] Creator completes Connect onboarding from `/dashboard?tab=payouts`;
      sees a status banner before completion
- [ ] On Monday cron, eligible creators get transferred their unpaid earnings;
      a `Payout` row is created; an email is sent
- [ ] Buyer can download a PDF receipt from `/dashboard?tab=purchases`;
      invoice numbers are unique and sequential

## Common pitfalls

- **Razorpay signature verification**: easy to skip and you'll get
  scammed. Always verify `razorpay_payment_id|razorpay_order_id` HMAC
  against your secret.
- **Stripe Connect Standard means YOUR Stripe account handles disputes**
  for purchases — you collect, then transfer. Don't use Express unless you
  want each creator to manage their own disputes.
- **Currency mismatch**: if you charge INR via Razorpay and want to pay
  out USD via Stripe, you're now in FX territory. Simplify: charge INR,
  pay out INR (use Stripe Connect with INR or a payout service like
  Wise/Cashfree).
- **Sequential invoice numbers**: use a dedicated MongoDB counter
  collection (`findOneAndUpdate` with `$inc`) — don't rely on `count()`
  which has race conditions.
- **GST/Tax**: India SaaS over a certain revenue threshold must register
  GSTIN and issue tax invoices. Talk to a CA before you cross it.
