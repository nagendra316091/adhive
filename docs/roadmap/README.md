# AdHive AI — Build Roadmap

This folder is the **phased 3-6 month plan** to take AdHive AI from the current
MVP scaffold to a launchable AI-Powered Ad Marketplace.

The full product brief (the one you pasted) describes ~3-6 months of
engineering work. This roadmap breaks it into **8 phases** that each ship
something usable, so you never sit on a half-built tree for more than 2-3
weeks at a time.

## How to read this

- Each phase has its own file: `phase-01-...` through `phase-08-...`
- Phases are **sequential by default** — phase N depends on N-1 work being
  in place
- Each phase has: **goal**, **scope (what you ship)**, **out of scope
  (what you don't)**, **schemas**, **routes**, **frontend pages**,
  **acceptance criteria**, **estimated effort**
- Effort estimates assume one full-time mid-level full-stack engineer.
  Halve them for senior, double for part-time/learning.

## Quick index

| # | Phase | Effort | Outcome |
|---|---|---|---|
| 0 | Already shipped (current state) | — | MVP scaffold, auth, marketplace, payments |
| 1 | [AI Prompt Marketplace — backend](./phase-01-prompts-backend.md) | 1.5–2 wks | Browseable AI prompt catalog with real data |
| 2 | [Industry Packs — backend](./phase-02-packs-backend.md) | 1.5 wks | Campaign kits with multi-file bundles |
| 3 | [Hiring system](./phase-03-hiring.md) | 2.5–3 wks | Buyers commission creators with escrow |
| 4 | [AI generation (real, not stub)](./phase-04-ai-generation.md) | 2 wks | OpenAI + Replicate-backed copy/image/caption tools |
| 5 | [Real-time chat + notifications](./phase-05-chat-notifications.md) | 1.5–2 wks | Socket.io chat, real notifications |
| 6 | [Email, OTP, Google OAuth](./phase-06-auth-comms.md) | 1 wk | Production-grade auth |
| 7 | [Razorpay + payouts + invoices](./phase-07-payments-payouts.md) | 1.5 wks | India payments, creator payouts, invoicing |
| 8 | [Admin v2, analytics, moderation](./phase-08-admin-analytics.md) | 2 wks | Real ops tools |

**Total realistic effort:** ~14-16 weeks (3.5–4 months) full-time.

## Cross-cutting concerns (not phases — done continuously)

- **Testing**: Vitest + Supertest for the backend, Playwright for the
  frontend. Aim for E2E coverage of the critical money paths
  (signup → buy prompt → download).
- **Observability**: Sentry (errors), PostHog (product analytics),
  structured logging via pino. Add from day 1, not as a phase.
- **Security**: re-audit each phase. Helmet/sanitize/JWT exist already;
  webhooks, file uploads, and chat are the new risk surfaces.
- **DX**: TypeScript everywhere (backend is currently CommonJS JS — see
  [migration note](./typescript-migration.md))

## What's intentionally not in this roadmap

- **Mobile native apps** — not needed for MVP, the web is already
  mobile-responsive
- **Recruiter role** — too speculative. Defer until creators+buyers
  flywheel works
- **Agency Premium tier** — collapse into Business Pro for now; differentiate
  later if data shows demand
- **AI video generation** — Sora/Runway integrations are expensive and
  the licensing is messy. Defer past phase 4 until you have revenue
- **Mobile apps, browser extension, public API** — all explicit non-goals
  for MVP

## What's been shipped today (May 2026)

- ✅ Rebrand to AdHive AI
- ✅ Homepage repositioned around AI-Powered angle (Prompts / Packs / Hire 3-card surface)
- ✅ Logged-out nav: AI Prompts, Industry Packs, Catalog, How it works, Creators, Pricing
- ✅ `/prompts` page (frontend only — 9 hand-written demo prompts, filter UI)
- ✅ `/packs` page (frontend only — 6 industry kits, filter UI)
- ✅ Warm Editorial palette (emerald + ivory), light by default
- ✅ Framer Motion entrance + scroll-reveal across new pages
- ✅ SVG generative art (gradient mesh, constellation, grid backdrop)
- ✅ Verified Unsplash hero imagery
- ❌ **None of the new pages have real backend** — they're all hand-coded data
  arrays. Phase 1 and 2 wire them to MongoDB.

## First decision to make

You can't do all 8 phases at once. Pick which one to start.

- **If you want to ship something sellable fastest**: do **Phase 1 (Prompts backend)** first.
  It turns the existing `/prompts` page into a real product you can charge for.
- **If you have an audience already**: do **Phase 3 (Hiring)** first — that's
  what monetizes the hardest, but only matters if you already have creators.
- **If you're optimizing for portfolio impact**: do **Phase 4 (AI generation)** —
  it's the most demoable feature and shows real AI integration.

Open the phase doc and you'll see exactly what to build.
