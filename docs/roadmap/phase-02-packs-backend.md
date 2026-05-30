# Phase 2 — Industry Packs backend

**Effort:** 1.5 weeks · **Depends on:** Phase 1 (uses same purchase flow)

## Goal

Turn `/packs` into a real product. A "pack" is a bundle of multiple files
(posters, reels, captions, hashtags) sold as one downloadable kit. Higher
ASP than individual prompts/ads.

## What you ship

- `CampaignPack` model + routes
- Real `/packs` listing + `/packs/[slug]` detail
- Creator pack-builder UI: drag files in, group them, set price
- Stripe checkout per pack
- Authenticated download endpoint that signs Cloudinary URLs

## What you don't ship

- Subscription "all-you-can-eat" packs — that's a Pricing change, defer
  until you see what buyers actually want
- Custom packs (buyer builds their own from the catalog) — too clever for v1

## Schema

```js
// backend/src/models/CampaignPack.js
{
  creator: { type: ObjectId, ref: 'User', required: true, index: true },
  title: String,
  description: String,
  industry: {
    type: String,
    enum: ['healthcare', 'restaurant', 'gym-fitness', 'real-estate', 'salon-spa', 'local-business', 'fashion', 'other'],
    required: true,
    index: true,
  },
  // Files included in the pack — references to Ad/AIPrompt or raw Cloudinary uploads
  items: [{
    kind: { type: String, enum: ['ad', 'prompt', 'file'], required: true },
    refId: { type: ObjectId }, // when kind is 'ad' or 'prompt'
    label: String, // shown to buyer
    fileUrl: String, // when kind is 'file'
    fileType: String, // image, video, doc, zip
    fileSize: Number,
  }],
  coverImage: { type: String, required: true }, // Cloudinary URL
  contentSummary: [{ // shown on the card: "12 posters, 6 reels, ..."
    icon: String,
    label: String,
    count: Number,
  }],
  price: { type: Number, required: true, min: 0 },
  currency: { type: String, default: 'USD' },
  license: { type: String, enum: ['personal', 'commercial', 'extended'], default: 'commercial' },
  status: { type: String, enum: ['draft', 'pending', 'approved', 'rejected'], default: 'pending', index: true },
  sales: { type: Number, default: 0 },
  avgRating: { type: Number, default: 0 },
  ratingCount: { type: Number, default: 0 },
  isFeatured: { type: Boolean, default: false },
  isTrending: { type: Boolean, default: false }, // computed nightly
  slug: { type: String, unique: true, index: true },
}
```

## Routes

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/packs` | public | List/filter; `industry`, `q`, `sort`, etc. |
| GET | `/api/packs/:slug` | public | Detail (no signed URLs unless purchased) |
| POST | `/api/packs` | creator/agency/admin | Create draft |
| PATCH | `/api/packs/:id` | owner/admin | Update |
| DELETE | `/api/packs/:id` | owner/admin | Soft delete |
| POST | `/api/packs/:id/download` | authed + purchased | Returns array of signed Cloudinary URLs (5-min expiry) |
| POST | `/api/payments/checkout-pack` | authed | Stripe checkout session |

## Frontend changes

- `frontend/src/app/packs/page.tsx` — convert to client + wire to API
- New: `frontend/src/app/packs/[slug]/page.tsx` — detail; lists items in
  the pack, shows the cover + sample previews, "Buy now" CTA
- New: `frontend/src/app/upload/pack/page.tsx` — pack builder:
  - Tabs: "Add new files" / "Pick from my existing assets"
  - Drag-to-reorder item list
  - Auto-compute `contentSummary` from item types
  - Cover image upload (Cloudinary)
- Update `/dashboard` to show pack earnings separately from prompt/ad sales

## Acceptance criteria

- [ ] Creator can build a pack from existing ads/prompts they already own
- [ ] Buyer pays once, gets ALL files via signed URLs in a single zip
      (server-side: stream-zip them on download)
- [ ] Download endpoint refuses unauthenticated requests, and only returns
      signed URLs to verified buyers
- [ ] Pack purchases are visible on buyer's `/dashboard?tab=purchases`

## Common pitfalls

- **Zipping large packs on the fly is memory-heavy** — use streaming zip
  (`archiver` npm pkg). Don't load everything into RAM.
- **Cloudinary signed URLs**: use `delivery_type: 'authenticated'` and
  generate short-lived signed URLs on each download — don't ship public URLs.
- **Refunds**: when Stripe refunds, revoke `Purchase` and decrement
  `pack.sales`. Add a webhook handler.
