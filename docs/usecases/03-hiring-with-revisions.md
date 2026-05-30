# 3 — Full hiring flow with revisions

**Phase:** 3 (Hiring system) · **Effort:** ~5 minutes · **Best demo**

## What this tests

- Brief → proposal → accept → escrow → submit → revise → resubmit → release
- The full milestone state machine
- Auto-rejection of losing proposals on acceptance
- Role-aware detail page (the same URL looks different for buyer vs creator)
- Per-transition notifications (Phase 5) — visible in both bells

## Prereqs

- Window A: **buyer@adhive.io / Buyer@123**
- Window B (incognito): **creator@adhive.io / Creator@123**

## Steps

### A. Buyer posts a brief

1. Window A → **`/hire/new`**
2. Fill in:
   - Title: anything (e.g. "Need 5 reels for product launch")
   - Brief: any markdown
   - Industry: `general`
   - Budget min: `500`, max: `2000`
   - Add 2 deliverables (e.g. "5 reels", "captions")
3. Submit → redirected to `/hire/[slug]`

### B. Creator submits a proposal

4. Window B → **`/hire`** → find your new brief → open it
5. Scroll to **"Submit a proposal"**:
   - Pitch message: any text >10 chars
   - Timeline: `7` days
   - Milestones: 2 rows summing exactly to your total bid (e.g. M1 $400 + M2 $600 = $1000)
6. Submit
7. Window A's **notification bell** bumps with `proposal-received`

### C. Buyer accepts

8. Window A refresh → 1 proposal visible in the list with creator's pitch + milestone breakdown (expandable)
9. Click **Accept proposal**
10. Brief status flips to `hired`, **Milestone workspace** renders below with 2 milestones in `pending` status
11. Window B's bell → `proposal-accepted`

### D. Buyer funds milestone 1

12. Window A: click **"Fund $X into escrow"** on M1 → confirm
13. M1 status → `funded`, buyer sees "creator working" label
14. Window B's bell → `milestone-funded`

### E. Creator submits work

15. Window B refresh `/hire/[slug]` → M1 shows a **"Submit deliverable"** input
16. Paste any URL (e.g. `https://picsum.photos/seed/test/800/800`) → click Submit
17. M1 status → `submitted`
18. Window A's bell → `milestone-submitted`

### F. Buyer requests revision

19. Window A refresh → M1 shows **Approve** + **Request revision** controls
20. Type a revision note in the input → click **Request**
21. M1 status → `revisions-requested`, the note appears in the milestone's revision history
22. Window B's bell → `milestone-revision`

### G. Creator re-submits

23. Window B refresh → "Submit deliverable" input is back
24. Paste another URL → Submit
25. M1 status → `submitted` again; **deliverables history shows BOTH submissions** (append, not replace)

### H. Buyer approves & releases

26. Window A refresh → click **"Approve & release $X"** → confirm
27. M1 status → `released`, green callout shows the creator payout amount net of 15% commission
28. Window B's bell → `milestone-released`
29. Brief auto-status: still `in-progress` (M2 still pending)

## Expected outcome

- Proposal records auto-rejected: any other proposals on the brief flip to `rejected` on acceptance
- Milestone amounts must sum to proposal `totalPrice` — Mongoose pre-save throws otherwise
- Commission snapshotted at release time (rate change later wouldn't rewrite history)
- Creator's `User.totalEarnings` += `creatorPayout`
- Brief auto-syncs to `in-progress` on first fund, `completed` when all milestones are `released`

## API endpoints exercised

```
POST   /api/hire/briefs                       buyer
POST   /api/hire/briefs/:id/proposals         creator
POST   /api/hire/proposals/:id/accept         buyer
POST   /api/hire/milestones/:id/fund          buyer
POST   /api/hire/milestones/:id/submit        creator
POST   /api/hire/milestones/:id/request-revision  buyer
POST   /api/hire/milestones/:id/approve       buyer
GET    /api/hire/briefs/:id/milestones        either party
```

## Security checks worth running

- Non-buyer trying to fund: `POST /api/hire/milestones/:id/fund` from
  Window B (creator) → **HTTP 403**
- Non-creator trying to submit: from Window A → **HTTP 403**
- Creator proposing on own brief → **HTTP 400**
- Mismatched milestone sum → **HTTP 400** (`milestone amounts (X) must sum to totalPrice (Y)`)
