# Phase 4 — AI generation (real, not stub)

**Effort:** 2 weeks · **Depends on:** phase 1 (so paying users exist to gate usage)

## Goal

Replace the AI generation stubs (`backend/src/routes/aiRoutes.js` is a
placeholder today) with real working AI tools that subscribers can use
inside the platform. This is the "product feature" that justifies the
Pro tier.

## What you ship

| Tool | Provider | Endpoint |
|---|---|---|
| AI ad-copy generator | OpenAI GPT-4o-mini | `POST /api/ai/copy` |
| AI image (poster) generator | Replicate (SDXL or FLUX) | `POST /api/ai/image` |
| AI caption + hashtag generator | OpenAI | `POST /api/ai/caption` |
| AI reel script generator | OpenAI | `POST /api/ai/script` |
| Prompt enhancer (improve user's prompt) | OpenAI | `POST /api/ai/enhance` |

## What you don't ship

- **AI video generation** (Sora/Runway/Kling) — too expensive, too
  unreliable, defer until revenue justifies it
- **Custom fine-tuned models** — way premature
- **Voice generation** — out of scope for an ad marketplace MVP

## Architecture

```
frontend                        backend
─────────                       ───────
[ AI Studio page ]   ─POST─►   [ rateLimitByPlan ]
                                       │
                                       ▼
                              [ generationController ]
                                       │
                                ┌──────┴───────┐
                                ▼              ▼
                       [ openai client ]  [ replicate client ]
                                │              │
                                ▼              ▼
                         [ Generation log: model, cost, userId, output URL ]
```

## Schemas

```js
// backend/src/models/Generation.js — log every call for usage tracking + billing
{
  user: { type: ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['copy', 'image', 'caption', 'script', 'enhance'], required: true },
  provider: { type: String, enum: ['openai', 'replicate'], required: true },
  model: String, // gpt-4o-mini, sdxl, flux-1-pro, etc.
  input: Object, // serialized user input
  output: Object, // text content or media URLs
  promptUsed: { type: ObjectId, ref: 'AIPrompt' }, // if generated FROM a bought prompt
  costCents: Number, // estimated provider cost
  tokensUsed: Number,
  latencyMs: Number,
  createdAt: { type: Date, default: Date.now, index: true },
}
```

Add to `User`:
```js
monthlyGenerationCount: { type: Number, default: 0 },
monthlyGenerationsResetAt: { type: Date },
```

## Rate limiting by plan

```
Free:        10 copy + 5 image / month
Creator Pro: 200 copy + 100 image / month
Business Pro: 500 copy + 250 image / month
Agency:      Unlimited (fair-use cap at 5000)
```

Implement as middleware that checks `user.subscription.plan` against per-plan
quotas, and increments `monthlyGenerationCount`. Reset monthly via cron or
on first request after rollover.

## Environment variables (add to `.env.example`)

```
OPENAI_API_KEY=
OPENAI_ORG_ID=
REPLICATE_API_TOKEN=
AI_GENERATION_ENABLED=true   # kill switch
AI_DAILY_BUDGET_USD=50       # halt all generations if exceeded
```

## Frontend

- New: `/studio` — split-pane AI tools
  - Left: tool picker + input form (industry, vibe, length, etc.)
  - Right: streaming output (use `useChat`-style streaming)
  - Below: "Generation history" list
- On `/prompts/[slug]` detail (post-purchase): add **"Run this prompt in
  the studio"** button — pre-fills the input. This is the killer link
  between "buy a prompt" and "actually use it".
- `/dashboard?tab=generations` — usage meter ("128 / 200 this month"),
  history table, upgrade CTA

## Acceptance criteria

- [ ] A Free user can generate 10 copy + 5 images, then sees an upgrade
      paywall
- [ ] A Pro user can stream a copy generation; the UI shows tokens as they
      arrive
- [ ] After buying a prompt, "Run in studio" pre-fills and the result is
      logged against that prompt for the creator's analytics
- [ ] Every generation has a `Generation` log row with cost in cents
- [ ] If `AI_DAILY_BUDGET_USD` is exceeded, new generations return 503
      with a friendly message

## Common pitfalls

- **Streaming is fragile across Next.js + Vercel.** Test it on the actual
  deploy target before claiming "streaming UI" — sometimes you have to
  use Edge functions for SSE to work right.
- **Don't expose your API key to the frontend.** All calls go through your
  backend; the frontend never sees OpenAI/Replicate directly.
- **Cost runaway is real.** Add hard budget caps (daily + per-user). Log
  cost per generation and alert on anomalies (Sentry/email).
- **Prompt injection**: if you let users include arbitrary text in image
  prompts, you can generate adult/violent content. Use OpenAI's moderation
  endpoint or Replicate's safety models. Reject + log + warn on N strikes.

## When this phase is done

You have a real reason for users to upgrade to Pro. Your usage logs
become a goldmine for figuring out which AI features actually drive
retention — feed that into pricing decisions for phase 7.
