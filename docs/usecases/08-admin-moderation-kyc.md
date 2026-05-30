# 8 — Admin moderation, KYC, audit log

**Phase:** 8 (Admin v2: analytics, moderation, KYC, audit) · **Effort:** ~4 minutes

## What this tests

- Analytics aggregations (GMV, MRR, take rate, top creators, refund rate)
- Bulk moderation across prompt/pack/ad with reject reasons
- Creator KYC submit → admin review → `User.isVerified` flip
- Append-only audit log capturing every admin write with before/after snapshots
- Per-resource featured/trending toggles without status change
- Admin-only field protection (creators can't self-approve)

## Prereqs

- Best after running Flows 1, 3, and 6 so there's data to display
- Two windows ready: creator + admin

## Steps

### A. Overview analytics

1. Log in as **admin@adhive.io / Admin@123**
2. Go to **`/admin`** — Overview tab is default
3. KPI tiles render with live aggregations:
   - **GMV 30d** — sum of paid purchases this month
   - **MRR** — recurring sub revenue
   - **Signups 30d** — new users this month
   - **Purchases 30d**
4. Second row: prompts / packs / ads counts (approved)
5. Third row: **Take rate** (commission / GMV), **Active (7d)** sellers + buyers, **Refunds 30d**
6. Bottom: **Top creators** leaderboard with avatars + net earnings + sales count

### B. Bulk moderation

7. As **creator@adhive.io** in Window B, submit 3 new prompts at **`/upload/prompt`** (any details). Each lands as `status: 'pending'`
8. Back to admin Window A → click **Moderation** tab
9. Kind selector defaults to **Prompts** — see all pending items
10. Check 2 of the 3 with the row checkboxes
11. Enter a reject reason: e.g. "Too generic"
12. Click **Reject (2)** → both rows flip to rejected, with the reason stored
13. Click **Approve** on the remaining item → it disappears from the queue
14. Try the **Star** button on any pending item to feature it without changing status

### C. Creator KYC

15. As creator in Window B, submit a verification via curl (no UI page yet):
    ```bash
    CREATOR_TOKEN=$(curl -s -X POST http://localhost:5000/api/auth/login \
      -H 'Content-Type: application/json' \
      -d '{"email":"creator@adhive.io","password":"Creator@123"}' | jq -r .token)
    curl -s -X POST http://localhost:5000/api/admin/verification/submit \
      -H "Authorization: Bearer $CREATOR_TOKEN" \
      -H 'Content-Type: application/json' \
      -d '{
        "legalName": "Aria Levin",
        "country": "NL",
        "pitch": "6 years brand work, 200+ paid ads shipped",
        "portfolioUrls": ["https://aria-portfolio.example"],
        "idDocumentUrl": "https://example/id.jpg"
      }'
    ```
16. Admin window: **Verification** tab now shows the submission with portfolio links + ID doc link
17. Click **Approve**
18. Creator's profile now shows the **blue Verified badge** on their cards across the marketplace

### D. Audit log

19. Click **Audit log** tab
20. Every action from this session is logged:
    - `verification.approve` from step 17
    - `prompt.approve.bulk` (with `meta.modified: 2` from step 12) plus `prompt.reject.bulk`
    - `prompt.approve` from step 13
    - `prompt.featured` from step 14
21. Click **Details** on any row → expands a JSON of `before`, `after`, `meta`
22. Notice that password/token fields would be redacted from `meta.body`
    if any had been present (security: redaction enforced server-side)

### E. Privilege escalation check

23. As creator in Window B, try to self-approve a prompt by including
    `status` in your own `PATCH /api/prompts/[id]`:
    ```bash
    curl -X PATCH http://localhost:5000/api/prompts/<your-pending-prompt-id> \
      -H "Authorization: Bearer $CREATOR_TOKEN" \
      -H 'Content-Type: application/json' \
      -d '{"status":"approved"}'
    ```
24. Verify the response: status is still `pending` — the controller strips
    `status`, `rejectionReason`, `isFeatured`, `isTrending` from non-admin requests

## Expected outcome

- Bulk operation = single audit row with `meta.modified: N`, not N rows
- `verification.approve` triggers `User.isVerified = true` (visible immediately on creator's profile)
- Counter increments atomically — no two invoices ever share a number
  even under concurrent load
- Audit logs are append-only; no DELETE / UPDATE endpoint exists
- `dev-emails` endpoint and other dev paths return 404 when `NODE_ENV=production`

## API endpoints exercised

```
GET    /api/admin/analytics/overview          dashboard tiles
GET    /api/admin/analytics/gmv?range=30d     day-bucketed series
GET    /api/admin/analytics/mrr               sub-rolled
GET    /api/admin/analytics/top-creators      leaderboard
GET    /api/admin/analytics/take-rate
GET    /api/admin/analytics/refund-rate
GET    /api/admin/analytics/active            7-day uniques

GET    /api/admin/moderation/:kind/pending    prompt | pack | ad
PATCH  /api/admin/moderation/:kind/:id/moderate
POST   /api/admin/moderation/:kind/bulk       { ids, action, reason }
PATCH  /api/admin/moderation/:kind/:id/featured

POST   /api/admin/verification/submit         creator-side
GET    /api/admin/verification?status=pending admin queue
PATCH  /api/admin/verification/:id/review     approve/reject

GET    /api/admin/audit-log?limit=100
```

## What's intentionally deferred from this phase

- Real Cloudinary-signed-URL gating on ID documents (current dev allows raw URL)
- Pre-aggregated daily rollups (current: live aggregations, fine until ~100k purchases)
- Rules-based fraud signals (duplicate-IP, refund-rate alerts) — skeleton ready
- Multi-admin RBAC (one `admin` role; super-admin defer)
- Audit log archival/partitioning (currently unbounded; archive past 90 days when scale demands it)
