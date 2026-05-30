# Phase 1 — AI Prompt Marketplace backend

**Effort:** 1.5–2 weeks · **Depends on:** nothing (start here)

## Goal

Turn the static `/prompts` page (currently hand-written demo data) into a
real product backed by MongoDB. Creators can list prompts, buyers can buy
and unlock them, AdHive AI takes a 15% commission.

## What you ship

- `AIPrompt` Mongo model + Express routes
- Real `/prompts` listing fed from API (currently hardcoded)
- `/prompts/[id]` detail page with "Unlock" CTA
- Stripe one-time checkout for individual prompt purchase
- Unlocked prompt view: actual prompt text revealed to the buyer
- Creator upload flow at `/upload?type=prompt` — separate from ad upload

## What you don't ship in this phase

- Prompt **packs** (collections of multiple prompts) — that's phase 2
- AI generation (running the prompt for the user) — phase 4
- Reviews/ratings on prompts — fold in with existing review model later
- Creator analytics — phase 8

## Schema

```js
// backend/src/models/AIPrompt.js
{
  creator: { type: ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, maxLength: 120 },
  description: { type: String, maxLength: 1000 },
  // The actual prompt text — gated by purchase
  promptText: { type: String, required: true },
  // Truncated preview shown to non-buyers (first ~60 chars + …)
  previewText: { type: String, required: true },
  tool: {
    type: String,
    enum: ['chatgpt', 'midjourney', 'kling', 'runway', 'canva-ai', 'sora', 'other'],
    required: true,
    index: true,
  },
  category: {
    type: String,
    enum: ['image', 'video', 'copy', 'hashtags', 'storyboard'],
    required: true,
    index: true,
  },
  industry: { type: String, index: true }, // healthcare, restaurant, etc.
  difficulty: { type: String, enum: ['beginner', 'intermediate', 'advanced'], default: 'intermediate' },
  tags: [{ type: String, index: true }],
  // Example outputs (Cloudinary URLs)
  exampleOutputs: [{ url: String, type: String }],
  // Pricing in cents
  price: { type: Number, required: true, min: 0 },
  currency: { type: String, default: 'USD' },
  license: { type: String, enum: ['personal', 'commercial', 'extended'], default: 'commercial' },
  status: { type: String, enum: ['draft', 'pending', 'approved', 'rejected'], default: 'pending', index: true },
  // Denormalized stats
  sales: { type: Number, default: 0 },
  avgRating: { type: Number, default: 0 },
  ratingCount: { type: Number, default: 0 },
  slug: { type: String, unique: true, index: true },
  views: { type: Number, default: 0 },
}
```

## Routes (`backend/src/routes/promptRoutes.js`)

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/prompts` | public | List/search prompts; query: `tool`, `industry`, `category`, `minPrice`, `maxPrice`, `q`, `sort`, `page`, `limit` |
| GET | `/api/prompts/:slug` | public | Detail; returns `previewText` only unless caller has unlocked it |
| POST | `/api/prompts` | creator/agency/admin | Create draft prompt |
| PATCH | `/api/prompts/:id` | owner/admin | Update (resets to pending on content change) |
| DELETE | `/api/prompts/:id` | owner/admin | Soft delete |
| POST | `/api/prompts/:id/unlock` | authed | After successful Stripe checkout, marks prompt unlocked for caller; returns `promptText` |
| GET | `/api/prompts/me/unlocked` | authed | List prompts this user has bought |

## Unlock flow

1. Buyer clicks "Unlock — $X" on `/prompts/[slug]`
2. Frontend calls `POST /api/payments/checkout-prompt` with `{ promptId }`
3. Backend creates Stripe Checkout Session with `metadata.promptId` and
   `metadata.userId`; returns session URL
4. Buyer pays on Stripe
5. Stripe webhook `checkout.session.completed` writes a `Purchase` row
   (existing model — add `promptId` field) and increments `AIPrompt.sales`
6. Buyer returns to `/checkout/success`, which calls
   `POST /api/prompts/:id/unlock` to reveal the prompt text

## Frontend changes

- `frontend/src/app/prompts/page.tsx` — currently hardcoded. Convert to
  client component with `useEffect` + `api.get('/prompts')`. Keep the filter
  UI but wire it to query params.
- New: `frontend/src/app/prompts/[slug]/page.tsx` — detail page with
  preview, "Unlock" CTA, example outputs, creator card, reviews. After
  purchase, replace preview with full prompt + "Copy" button.
- New: `frontend/src/app/upload/prompt/page.tsx` — creator upload form
  (split from ad upload; share components).

## Acceptance criteria

- [ ] A creator can create a prompt via `/upload/prompt`, submit it, and see
      it as "pending" on their dashboard
- [ ] Admin can approve via `/admin` → `Prompts` tab (use existing approval
      UI pattern)
- [ ] Once approved, the prompt appears on `/prompts` with correct filtering
- [ ] A buyer can hit Stripe checkout and, after paying, see the full prompt
      text — and re-access it from a "My Prompts" page
- [ ] Webhook is idempotent (re-running it doesn't double-increment sales)
- [ ] Tests: at least the unlock flow covered E2E

## Common pitfalls

- **Don't put the prompt text in the GET response** for non-buyers. Easy to
  leak. Gate at the API layer, not the frontend.
- **Stripe metadata size limit is 500 chars per value.** Use the promptId only,
  fetch everything else by lookup.
- **Slug collisions**: generate `slug = slugify(title) + '-' + nanoid(6)`.

## When this phase is done

You have a sellable product. Skip to phase 2 if you want the bundling
upsell, or to phase 4 if you want to add real AI generation on top.
