# AdHive AI

The AI-powered ad marketplace. Creators sell prompts, packs, and finished campaigns; businesses buy, download, or hire — and admins keep the whole thing moderated and paying out. Built with **Next.js 14 + Express + MongoDB + Socket.io + Stripe + Razorpay**.

> Members-only marketplace for ChatGPT, Midjourney, Kling, Runway, Canva AI, and Sora prompts; ready-made industry campaign kits for healthcare, restaurants, real estate, gyms, salons, and local businesses; hire-on-demand AI creators with milestone escrow; full AI Studio for in-platform generation.

---

## What's built

| Area | Status |
|---|---|
| **Phase 1** — AI Prompt Marketplace (model, CRUD, locked previews, unlock-on-purchase) | ✅ Shipped |
| **Phase 2** — Industry Packs (campaign kits, multi-file bundles, authed download) | ✅ Shipped |
| **Phase 3** — Hiring system (briefs, proposals, milestone escrow, approve/revise flow) | ✅ Shipped |
| **Phase 4** — AI Studio (real OpenAI + Replicate, streaming SSE, plan-based quotas) | ✅ Shipped |
| **Phase 5** — Real-time chat + notifications (Socket.io, per-user push, bell badge) | ✅ Shipped |
| **Phase 6** — Email + OTP + Google OAuth (Resend, Twilio Verify, Passport) | ✅ Shipped |
| **Phase 7** — Razorpay + Stripe Connect payouts + PDF invoices | ✅ Shipped |
| **Phase 8** — Admin v2: analytics, moderation queues, KYC, audit log | ✅ Shipped |

Every integration follows a **mock-first pattern**: the app boots and is fully demoable without any third-party keys. Real providers engage automatically when env vars are set. See [docs/roadmap/](docs/roadmap/README.md) for the per-phase implementation guide.

---

## Tech stack

**Frontend** Next.js 14 (App Router), React 18, Tailwind, Framer Motion, Zustand, Axios, React Hook Form, Zod, socket.io-client, next-themes (light default, dark toggle), custom SVG generative art.

**Backend** Node 20, Express 4, Mongoose 8, Socket.io, JWT, bcrypt, Multer + Cloudinary, Stripe + Razorpay, Resend (Twilio Verify, Passport-Google), pdfkit, Helmet, express-rate-limit, express-mongo-sanitize, xss-clean, Zod.

**DB** MongoDB. **Storage** Cloudinary. **Email** Resend (mock fallback). **Payments** Stripe + Razorpay. **OTP** Twilio Verify. **OAuth** Google via Passport.

---

## Quick start

### Prereqs

- Node 20+
- MongoDB running locally (`mongodb://127.0.0.1:27017/adhive`) or an Atlas URI

That's it. No third-party API keys are required to run the full app — all integrations have working mock providers that activate when the corresponding env vars are missing.

### 1. Backend

```bash
cd backend
cp .env.example .env       # MONGO_URI + JWT_SECRET are the only required values
npm install
npm run seed               # loads users + categories + ads + prompts + packs + hiring data
npm run dev                # http://localhost:5000 (API + Socket.io)
```

### 2. Frontend

```bash
cd frontend
cp .env.example .env.local # NEXT_PUBLIC_API_URL=http://localhost:5000/api
npm install
npm run dev                # http://localhost:3000
```

### 3. Demo accounts (after `npm run seed`)

| Role | Email | Password |
|---|---|---|
| Admin | admin@adhive.io | Admin@123 |
| Creator | creator@adhive.io | Creator@123 |
| Buyer | buyer@adhive.io | Buyer@123 |
| Agency | agency@adhive.io | Agency@123 |

---

## App surface (live URLs)

### Public
- `/` — AI-powered marketplace landing
- `/prompts` — AI Prompt Marketplace (filter by tool, locked preview, unlock-to-reveal)
- `/prompts/[slug]` — prompt detail with Stripe-or-dev unlock + Studio launch button
- `/packs` — Industry Packs marketplace (filter by industry, content summary, locked items)
- `/packs/[slug]` — pack detail with cover, content summary, unlock + download
- `/hire` — open hiring briefs from buyers
- `/hire/new` — buyer posts a brief with deliverables + budget range
- `/hire/[slug]` — role-aware detail (visitor / proposer / buyer / hired-creator)
- `/categories`, `/features`, `/how-it-works`, `/testimonials` — marketing pages
- `/pricing` — subscription tiers
- `/login`, `/register`, `/forgot-password`, `/reset-password?token=…`, `/verify-email?token=…`
- `/auth/oauth-callback` — Google OAuth landing (catches JWT from URL hash)

### Logged-in
- `/dashboard` — overview / purchases / sales / payouts (creators) / my ads
- `/dashboard?tab=payouts` — Connect onboarding + unpaid earnings + payout history + PDF statements
- `/studio` — AI Studio (5 tools: ad copy, captions, scripts, prompt enhancer, image)
- `/messages` — DM inbox
- `/messages/[id]` — live thread (Socket.io)
- `/upload`, `/upload/prompt`, `/upload/pack` — creator submission forms

### Admin
- `/admin` — overview tiles (GMV, MRR, signups, take rate, top creators)
- `/admin?tab=moderation` — moderation queues (prompt/pack/ad) with bulk approve/reject
- `/admin?tab=verification` — creator KYC review queue
- `/admin?tab=users` — user list with ban toggle
- `/admin?tab=audit` — append-only audit log of every admin action
- `/admin?tab=transactions` — full transaction ledger

---

## Architecture

```
┌──────────────────────────┐         ┌──────────────────────────┐
│  Next.js 14 frontend     │  HTTPS  │  Express REST API        │
│  - App Router pages      │ ──────► │  - JWT middleware        │
│  - Zustand + socket.io   │         │  - MVC: routes→ctrl→svc  │
│  - Axios + SSE streaming │ ◄────── │  - Webhooks (Stripe/Razor│
│  - Framer Motion + SVG   │   WSS   │  - Socket.io (chat+notif)│
└──────────────────────────┘ ◄────►  └────────────┬─────────────┘
                                                  │
                       ┌──────────┬───────────────┼─────────┬─────────────┐
                       ▼          ▼               ▼         ▼             ▼
                    MongoDB   Cloudinary       Stripe    Razorpay    OpenAI / Replicate
                   (Mongoose)  (storage)      (Connect)   (India)        (AI gen)
                                                                         │
                                                                  Resend / Twilio
                                                                  (email / OTP)
```

**Backend** follows MVC: `routes/ → controllers/ → models/`. Middleware handles auth, role gates, validation (Zod), error wrapping, file upload, rate limiting, AI quota, audit logging.

**Frontend** uses Next App Router. Server components for SEO surfaces (home, marketplace), client components for dashboards/forms. Socket.io client wraps in a singleton that follows the auth lifecycle. SSE consumed via raw `fetch` for AI streaming. Light theme by default — emerald + warm-ivory editorial palette, switchable via the moon icon.

---

## Mock-first integrations

Every external dependency is gated by env vars. When the var is missing, the app falls back to a working mock that exercises the full code path. No mocks were placed in the critical control flow — they're providers behind a router interface, so swapping in real keys is a no-code-change deployment.

| Integration | Real provider | Mock fallback | Env var |
|---|---|---|---|
| Email | Resend (HTML + plain) | Console log + in-memory dev inbox at `/api/auth/dev-emails` | `RESEND_API_KEY` |
| Phone OTP | Twilio Verify | Random 6-digit + fixed `123456` accepted | `TWILIO_VERIFY_SERVICE_SID` |
| Google OAuth | passport-google-oauth20 | Button shows "disabled in this environment" | `GOOGLE_CLIENT_ID` |
| AI text | OpenAI gpt-4o-mini (streaming) | Canned templates per type, streamed token-by-token | `OPENAI_API_KEY` |
| AI image | Replicate FLUX / SDXL | picsum.photos seed pattern | `REPLICATE_API_TOKEN` |
| Card payments | Stripe Checkout | Frontend "dev-purchase" endpoint flips Purchase to paid | `STRIPE_SECRET_KEY` (real) |
| Indian payments | Razorpay (orders + HMAC verify) | Deterministic mock signature for round-trip tests | `RAZORPAY_KEY_ID` |
| Creator payouts | Stripe Connect Standard | Mock account that admin payout-runner marks released | (see Stripe) |
| Invoice PDFs | pdfkit (always) | — | — |
| Realtime chat | Socket.io (always) | — | — |

Every endpoint that creates a Purchase has a `dev-purchase` sibling that's auto-disabled in production (`NODE_ENV=production`).

---

## Folder structure

```
adhive/
├── backend/src/
│   ├── config/         db, cloudinary, stripe
│   ├── models/         User, Ad, AIPrompt, CampaignPack, Brief, Proposal,
│   │                   Milestone, Purchase, Payout, Counter, Subscription,
│   │                   Transaction, Review, Notification, Message,
│   │                   Generation, Verification, AuditLog
│   ├── controllers/    auth, oauth, payment, payout, invoice,
│   │                   ad, prompt, pack, brief, proposal, milestone,
│   │                   message, notification, ai, verification, admin,
│   │                   analytics
│   ├── routes/         one router per surface
│   ├── middleware/     auth, errorHandler, validate, upload, aiQuota, audit
│   ├── services/       email/, ai/, razorpay/, otp, invoicePdf,
│   │                   notificationService
│   ├── socket/         Socket.io setup + chat namespace
│   ├── validators/     Zod schemas
│   ├── seed/           demo data loader
│   └── server.js       (Express + http.Server + Socket.io attached)
└── frontend/src/
    ├── app/
    │   ├── (auth)/login, register
    │   ├── (marketing)/pricing
    │   ├── prompts/, prompts/[slug]/
    │   ├── packs/, packs/[slug]/
    │   ├── hire/, hire/new/, hire/[id]/
    │   ├── studio/
    │   ├── messages/, messages/[id]/
    │   ├── dashboard/, upload/, upload/prompt/, upload/pack/
    │   ├── admin/
    │   ├── verify-email/, forgot-password/, reset-password/
    │   ├── auth/oauth-callback/
    │   ├── categories/, features/, how-it-works/, testimonials/
    │   ├── creator/[id]/, ads/[id]/, checkout/success/
    │   └── page.tsx (landing)
    ├── components/     Navbar, Footer, Motion, GenerativeArt,
    │                   NotificationBell, GoogleSignInButton, Section, Providers
    ├── lib/            api (Axios), socket (Socket.io), utils
    ├── store/          auth (Zustand)
    ├── types/          shared TypeScript types
    └── styles/         globals.css (Warm Editorial palette)
```

---

## Switching to real providers

No code changes — just add env vars and `npm install` the matching package.

```bash
# Email (Resend)
RESEND_API_KEY=re_…
EMAIL_FROM=AdHive AI <hello@yourdomain>
# → npm i resend in backend/

# Google OAuth
GOOGLE_CLIENT_ID=…
GOOGLE_CLIENT_SECRET=…
GOOGLE_CALLBACK_URL=https://api.yourdomain/api/auth/google/callback
# → npm i passport passport-google-oauth20

# Phone OTP (Twilio Verify)
TWILIO_ACCOUNT_SID=…
TWILIO_AUTH_TOKEN=…
TWILIO_VERIFY_SERVICE_SID=VA…
# → npm i twilio

# AI generation
OPENAI_API_KEY=sk-…
OPENAI_MODEL=gpt-4o-mini      # default
REPLICATE_API_TOKEN=r8_…
REPLICATE_IMAGE_MODEL=black-forest-labs/flux-1.1-pro
AI_DAILY_BUDGET_USD=50        # hard kill switch
# → npm i openai replicate

# Razorpay (India)
RAZORPAY_KEY_ID=rzp_live_…
RAZORPAY_KEY_SECRET=…
RAZORPAY_WEBHOOK_SECRET=…
# → npm i razorpay

# Real Stripe (for live mode + Connect payouts)
STRIPE_SECRET_KEY=sk_live_…
STRIPE_WEBHOOK_SECRET=whsec_…
STRIPE_PRICE_BASIC=price_…
STRIPE_PRICE_PRO=price_…
STRIPE_PRICE_AGENCY=price_…
```

Restart the backend after setting them — provider auto-detection re-routes.

---

## Deployment

**Frontend → Vercel.** Point at `frontend/`. Set `NEXT_PUBLIC_API_URL` to your backend URL.

**Backend → Render or Railway.** Point at `backend/`, build `npm install`, start `npm start`. Set every var from `.env.example` you want to enable. Add the Stripe webhook to `/api/payments/webhook` (signing secret in `STRIPE_WEBHOOK_SECRET`); add the Razorpay webhook to `/api/payments/razorpay/webhook` (`RAZORPAY_WEBHOOK_SECRET`).

**Sockets** require sticky sessions (`Connection: Upgrade`) or the Redis adapter. Render + Railway support WebSockets out of the box; behind nginx, add `proxy_set_header Upgrade $http_upgrade`.

**MongoDB → Atlas** free tier. **Cloudinary** free tier for media. **Resend** free tier (100/day). **Twilio** trial credit for OTP testing.

---

## Security checklist (already wired)

- bcrypt password hashing (cost 12)
- JWT with short access tokens, role claim, socket re-verification on connect
- Helmet, CORS allowlist, rate limit on `/api/auth`
- `express-mongo-sanitize` + `xss-clean`
- Multer file-type + size validation
- Role guards (`requireRole('admin')`) + per-resource ownership checks
- Stripe webhook signature verification
- Razorpay HMAC verification (constant-time compare via `crypto.timingSafeEqual`)
- Zod validation at every mutating endpoint
- Admin-only fields stripped server-side from creator updates (status, isFeatured, etc.)
- AI quota + daily $ budget cap with kill switch
- Append-only audit log for all admin writes, with password/token redaction
- Account-enumeration-safe forgot-password response
- `dev-*` endpoints (mock purchases, dev OTP, dev email inbox) auto-disable in `NODE_ENV=production`

---

## Roadmap reference

The full per-phase implementation plan, schemas, and acceptance criteria lives in [docs/roadmap/](docs/roadmap/README.md). The eight phases have all shipped; the roadmap docs remain useful as schema/route reference.

---

## License

MIT.
