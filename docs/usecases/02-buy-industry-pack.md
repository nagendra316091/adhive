# 2 — Buy & download an Industry Pack

**Phase:** 2 (Industry Packs) · **Effort:** ~2 minutes

## What this tests

- Multi-item bundling: prompts + ads + raw files in one purchase
- Authed download endpoint that resolves item URLs only after purchase
- Sanitization: item URLs hidden pre-purchase, labels still shown so the
  "what's inside" UI works

## Prereqs

- Logged in as **buyer@adhive.io / Buyer@123**

## Steps

1. Go to **`/packs`**
2. Click any pack (e.g. **"Dental Clinic — Patient Acquisition Kit"**)
3. The detail page shows:
   - Industry chip + license + badge (Bestseller/Trending/New if set)
   - Cover image
   - "What's inside" grid (e.g. `12 Posters`, `6 Reels`, `30 Caption sets`)
   - Items list with labels only — no URLs visible, locked state
4. Click **Unlock for $X**
5. Status flips to green: "You own this pack"
6. Click **"Get download URLs"**
7. The items list expands to show:
   - **File items**: raw URLs you can click to download
   - **Prompt items**: full prompt text shown inline (because you paid for the bundle)
   - **Ad items**: list of asset URLs from each bundled ad

## Expected outcome

- Anonymous `GET /api/packs/[slug]` returns items with `kind` and `label`
  but no `fileUrl` / `refId`
- After purchase, `POST /api/packs/[id]/download` returns the full payload
  with resolved URLs for files and full `promptText` for bundled prompts
- `CampaignPack.sales` incremented, creator earnings recorded

## API endpoints exercised

```
GET  /api/packs                 list (filterable by industry)
GET  /api/packs/:slug           detail (sanitized for non-buyers)
POST /api/packs/:id/dev-purchase mock purchase
POST /api/packs/:id/download    resolved items (purchase-gated)
GET  /api/packs/me/owned        "My packs"
```

## Negative tests worth trying

- Try `POST /api/packs/[id]/download` **before** purchase → **HTTP 402**
  "Purchase required to download this pack"
- Logout and refresh `/packs/[slug]` — UI shows login CTA, not unlock button
- The `items` array in the anonymous response has labels but objects are
  stripped of `fileUrl` and `refId` fields
