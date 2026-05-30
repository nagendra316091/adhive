# 7 — Creator payouts + invoice PDFs

**Phase:** 7 (Razorpay + Stripe Connect + Invoices) · **Effort:** ~4 minutes

## What this tests

- Stripe Connect Standard onboarding flow (mock + real both work)
- Weekly payout runner with idempotency (re-running doesn't double-pay)
- Sequential invoice numbering via atomic Counter
- PDF generation (pdfkit) for purchase receipts + payout statements
- Razorpay HMAC signature verification (constant-time)

## Prereqs

- Run **Flows 1, 2, and 3** first so the creator has unpaid earnings to pay out
- Have access to two windows: creator + admin

## Steps

### A. Creator sets up payouts

1. Window A: log in as **creator@adhive.io / Creator@123**
2. Go to **`/dashboard?tab=payouts`**
3. Status banner says **"Not configured"** (amber)
4. Click **"Set up payouts"**
5. With no real Stripe keys: mock onboarding runs immediately and status
   flips to **"Ready for payouts"** (emerald)
6. Cards now show: unpaid earnings ($X.XX), lifetime payouts (0), next payout (Next Monday)

### B. Admin triggers the weekly run

7. Window B: log in as **admin@adhive.io / Admin@123**
8. Get the admin token (DevTools → Application → Local Storage → `adhive_token`)
9. Trigger the payout run:
   ```bash
   curl -X POST http://localhost:5000/api/payments/payouts/run \
     -H "Authorization: Bearer <admin-token>"
   ```
10. Response:
    ```json
    {
      "processed": 1,
      "skipped": 0,
      "failed": 0,
      "payouts": [{ "name": "Aria Levin", "amount": 23800, "id": "..." }]
    }
    ```

### C. Idempotency check

11. Run the same curl AGAIN
12. Response: `processed: 0, skipped: 1` — earnings already paid out, no double-pay

### D. Creator views payout

13. Window A refresh `/dashboard?tab=payouts`
14. **Payout history** table shows 1 row with **Statement** link
15. Click the **Statement** link → PDF downloads with invoice number `STA-2026-000001`
16. The PDF includes:
    - Brand header
    - "Paid to" block with creator name
    - Period (last 7 days)
    - Line items table (one row per purchase that funded this payout)
    - Total in bold
    - Provider + reference at the bottom

### E. Buyer downloads a receipt

17. Switch to a buyer session
18. Go to **`/dashboard?tab=purchases`**
19. Click any **Receipt** link → PDF downloads with invoice number `INV-2026-000001`
20. PDF shows: buyer + creator parties, item title, subtotal, platform fee, total, payment reference

### F. Razorpay flow (curl)

```bash
# 1. Log in as buyer, get token
BUYER_TOKEN=$(curl -s -X POST http://localhost:5000/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"buyer@adhive.io","password":"Buyer@123"}' | jq -r .token)

# 2. Pick a prompt
PROMPT_ID=$(curl -s 'http://localhost:5000/api/prompts?limit=20' | jq -r '.items[-1]._id')

# 3. Create Razorpay order
ORDER=$(curl -s -X POST http://localhost:5000/api/payments/razorpay/order \
  -H "Authorization: Bearer $BUYER_TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{\"kind\":\"prompt\",\"itemId\":\"$PROMPT_ID\"}")
echo $ORDER  # → { orderId, key, amount, currency }
ORDER_ID=$(echo $ORDER | jq -r .orderId)

# 4. Dev-complete: get a properly signed mock payment payload
SIGNED=$(curl -s -X POST http://localhost:5000/api/payments/razorpay/dev-complete \
  -H "Authorization: Bearer $BUYER_TOKEN" \
  -H 'Content-Type: application/json' \
  -d "{\"orderId\":\"$ORDER_ID\"}")

# 5. Verify the signature — flips the Purchase to paid
curl -s -X POST http://localhost:5000/api/payments/razorpay/verify \
  -H "Authorization: Bearer $BUYER_TOKEN" \
  -H 'Content-Type: application/json' \
  -d "$SIGNED"
# → { "status": "paid", "purchase": {...} }
```

Try sending a TAMPERED signature (replace any char) → **HTTP 400** "Invalid signature — payment not verified".

## Expected outcome

- `Payout` document persisted with `status: 'paid'`, `provider: 'dev'`
  (or `stripe` if real keys set), `purchases: [...purchaseIds]`
- `Counter` doc for `invoice:INV:2026` increments atomically (no race)
- PDFs cached on `Purchase.invoiceUrl` / `Payout.invoiceUrl` (in prod
  these would be Cloudinary signed URLs; in dev we regenerate each request)
- Razorpay HMAC uses `crypto.timingSafeEqual` to prevent timing attacks

## API endpoints exercised

```
POST /api/payments/connect/onboarding-link
GET  /api/payments/connect/status
POST /api/payments/connect/dev-complete       (404 in production)
GET  /api/payments/payouts/unpaid
GET  /api/payments/payouts/me
POST /api/payments/payouts/run                admin-only

POST /api/payments/razorpay/order
POST /api/payments/razorpay/verify
POST /api/payments/razorpay/dev-complete      (404 in production)
POST /api/payments/razorpay/webhook           HMAC-verified

GET  /api/payments/invoices/purchase/:id      buyer/creator/admin
GET  /api/payments/invoices/payout/:id        creator/admin
```

## Provider switching

```
STRIPE_SECRET_KEY=sk_live_…       # real Connect transfers
RAZORPAY_KEY_ID=rzp_live_…
RAZORPAY_KEY_SECRET=…
RAZORPAY_WEBHOOK_SECRET=…
MIN_PAYOUT_CENTS=2500             # raise the minimum payout floor
```

Then `npm i razorpay` in backend. The placeholder-key regex
(`sk_test_xxx`, `sk_*_dummy`) auto-flips the system to live mode.
