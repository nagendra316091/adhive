# 4 — AI Studio with a bought prompt

**Phase:** 4 (AI Studio) · **Effort:** ~3 minutes

## What this tests

- 5 AI generation endpoints (copy, caption, script, enhance, image)
- SSE streaming (text endpoints)
- Plan-based quota enforcement
- Daily $ budget cap (kill switch)
- Bought prompts used as system instructions, linked back to the Generation log

## Prereqs

- Logged in as **buyer@adhive.io / Buyer@123**
- Already completed **Flow 1** (so you own at least one prompt)

## Steps

### A. Run a bought prompt

1. Open **`/prompts`** → click the prompt you unlocked in Flow 1
2. Click **"Run this prompt in Studio"**
3. `/studio?tool=copy&promptId=…` opens with a brand banner:
   "Running with prompt: …"
4. Fill in any input fields → click **Generate**
5. Watch the output **stream token-by-token** with a blinking cursor

### B. Try each tool

6. Switch to **Captions & tags** — fill niche + tone → Generate
7. Switch to **Reel script** — set topic + duration → Generate
8. Switch to **Prompt enhancer** — paste a raw prompt → Generate
9. Switch to **Image / poster** — paste a prompt + pick `4:5` + count `2`
   → 2 images render (picsum-backed in mock mode)

### C. Watch the sidebar update live

10. Right sidebar shows:
    - Plan chip (`free`)
    - **Text usage meter** with progress bar
    - **Image usage meter** (color flips to red at 80%)
    - **Recent generations** list with type, provider, prompt-link
11. Generations made via Flow A show the bought prompt's title as a hyperlink

### D. Hit the quota wall

12. Free plan = 10 images / month. Run **Image** 11 times rapidly
13. The 11th request returns **HTTP 402**: "You've hit your image quota
    for free (10/10). Upgrade your plan to keep generating."
14. UI shows the toast error

## Expected outcome

- Every generation creates a `Generation` document with provider, model,
  tokens, latency, costCents (0 for mock, real $ for OpenAI)
- Quota counters live on `User.aiUsage.copyCount` / `imageCount`
- Streaming uses real SSE — text appears in the UI as the server emits chunks
- When `promptId` is sent, the system prompt becomes the bought prompt's text
  AND the Generation row is linked back via `promptUsed`

## API endpoints exercised

```
POST /api/ai/copy        copy generation (sync)
POST /api/ai/caption     caption + hashtags
POST /api/ai/script      reel script
POST /api/ai/enhance     prompt rewrite
POST /api/ai/image       image generation
POST /api/ai/stream      SSE streaming text
GET  /api/ai/usage       sidebar usage meter
GET  /api/ai/history     recent generations
```

## Provider behavior

- **Mock** (default): canned templates per type, simulated 12–30ms delays per
  chunk, picsum images
- **Real**: set `OPENAI_API_KEY` + `REPLICATE_API_TOKEN` in `.env`, restart;
  Studio header re-renders to show `OpenAI` / `Replicate` instead of `mock (dev)`

## Kill switches worth knowing

- `AI_GENERATION_ENABLED=false` → all endpoints 503 with friendly message
- `AI_DAILY_BUDGET_USD=0.01` → first generation works (mock costs nothing),
  but with real OpenAI the second call would 503 after the daily cap trips
