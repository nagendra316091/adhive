# 1 — Buy & unlock an AI Prompt

**Phase:** 1 (AI Prompt Marketplace) · **Effort:** ~2 minutes

## What this tests

- Sanitization layer: gated `promptText` is hidden until purchase
- Dev-purchase flow that simulates a Stripe checkout success
- Receipt PDF + sequential invoice number generation
- The "Run this prompt in Studio" handoff into Phase 4

## Prereqs

- Logged in as **buyer@adhive.io / Buyer@123**

## Steps

1. Go to **`/prompts`**
2. You should see a grid of prompt cards. Each shows a **locked preview**
   (first ~60 chars of the prompt + `...`)
3. Click any card to open the detail page (`/prompts/[slug]`)
4. Verify: the full prompt is NOT visible. The text block is labeled
   "Locked preview" and has a `🔒 Locked` indicator
5. Right sidebar shows the price and an **"Unlock for $X.XX"** button
6. Click **Unlock** — the dev-purchase endpoint fires and the page reloads
7. Verify the post-purchase state:
   - Text block now labeled **"Full prompt"** with a working **Copy** button
   - Green sidebar callout: "You own this prompt"
   - New **"Run this prompt in Studio"** CTA appears (for `copy`/`hashtags`/`image` category prompts)
8. Open **`/dashboard?tab=purchases`**
9. The purchase appears at the top with a **Receipt** link → click it
10. A PDF receipt downloads with invoice number `INV-2026-000001` (sequential)

## Expected outcome

- Anonymous `GET /api/prompts/[slug]` response has no `promptText` field
- After `POST /api/prompts/[id]/dev-purchase`, the same endpoint returns `promptText`
- `Purchase` row created with `status: 'paid'`, `creatorPayout` = price × 0.85
- Creator's `User.totalEarnings` incremented
- Invoice number reserved on first PDF access (lazy)

## API endpoints exercised

```
GET  /api/prompts                  list (sanitized)
GET  /api/prompts/:slug            detail (sanitized for anonymous)
POST /api/prompts/:id/dev-purchase mock purchase (404 in production)
POST /api/prompts/:id/unlock       reveal promptText after purchase
GET  /api/prompts/me/unlocked      "My prompts" list
GET  /api/payments/invoices/purchase/:id PDF receipt
```

## Negative tests worth trying

- Open `/prompts/[slug]` **anonymously** (logout first) → no purchase button,
  only a "Log in to buy" CTA
- Try `POST /api/prompts/[id]/unlock` BEFORE purchasing → returns **HTTP 402**
  with "Purchase required to unlock this prompt"
- After purchase, the buyer's `/api/prompts/me/unlocked` includes the row
