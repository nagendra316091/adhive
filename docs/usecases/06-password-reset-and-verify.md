# 6 — Password reset + email verify (+ OTP)

**Phase:** 6 (Email / OTP / Google OAuth) · **Effort:** ~3 minutes

## What this tests

- Email verification token round-trip
- Forgot-password / reset-password full cycle
- Mock email provider with in-memory dev inbox
- Account-enumeration-safe response (always 200, even for unknown emails)
- Phone OTP send + verify (mock path)

## Prereqs

- Logout of any existing session

## Steps

### A. Signup → verify email

1. Open **`/register`**
2. Sign up with a fresh email like `demo+1@example.com` / `Test1234!` (role: buyer)
3. You're auto-logged in. Note: `user.emailVerified` is currently `false`
4. Open in another tab: **`http://localhost:5000/api/auth/dev-emails`**
5. JSON response shows the most recent emails. Find one with
   `subject: "Verify your AdHive AI email"` — body contains a `token=…` URL
6. Copy the verification URL from `text` (or the `html` `<a href>`)
7. Open it: **`http://localhost:3000/verify-email?token=<copy>`**
8. UI shows "Email verified 🎉" with a "Continue to dashboard" CTA
9. Refresh `/api/auth/me` → `emailVerified: true`

### B. Forgot password → reset

10. Logout → go to **`/login`** → click **"Forgot password?"**
11. Submit the email from above
12. UI shows a green success card: "Check your inbox" (always green, even
    for unknown emails — anti-enumeration)
13. Refresh `/api/auth/dev-emails` → look for `subject: "Reset your AdHive AI password"`
14. Copy the reset token → open **`http://localhost:3000/reset-password?token=<paste>`**
15. Enter a new password twice → submit
16. Auto-logged in, redirected to `/dashboard`
17. Verify the new password works: logout → login with the new one

### C. Phone OTP (curl, since the UI page is deferred)

```bash
# Send
curl -sX POST http://localhost:5000/api/auth/otp/send \
  -H 'Content-Type: application/json' \
  -d '{"phone":"+15551112222"}'
# Response: { "sent": true, "provider": "mock", "devCode": "847291" }

# Verify with that code
curl -sX POST http://localhost:5000/api/auth/otp/verify \
  -H 'Content-Type: application/json' \
  -d '{"phone":"+15551112222","code":"847291"}'
# Response: { "verified": true }

# Fixed dev code 123456 also always works
curl -sX POST http://localhost:5000/api/auth/otp/verify \
  -H 'Content-Type: application/json' \
  -d '{"phone":"+15551112222","code":"123456"}'
```

### D. Google OAuth button

18. On `/login` or `/register`, scroll to the divider — you'll see
    **"Google sign-in is disabled in this environment"** with a dashed border
19. This is intentional — without `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`,
    the button auto-hides itself (gracefully) instead of erroring on click
20. With keys set, it becomes a real **"Continue with Google"** button that
    hits `/api/auth/google` → Google → `/api/auth/google/callback` →
    redirects back to `/auth/oauth-callback#token=…` → JWT in localStorage

## Expected outcome

- Verification tokens are single-use, time-unlimited (cleared on use)
- Reset tokens expire after 60 minutes (server-side check)
- Forgot-password response is identical whether the email exists or not
- Dev-inbox endpoint (`/api/auth/dev-emails`) returns 404 in `NODE_ENV=production`
- OTP codes expire after 10 minutes; verify also accepts the fixed `123456`

## API endpoints exercised

```
POST /api/auth/register
GET  /api/auth/verify-email?token=...
POST /api/auth/forgot-password
POST /api/auth/reset-password
POST /api/auth/otp/send
POST /api/auth/otp/verify
GET  /api/auth/providers          who's configured
GET  /api/auth/dev-emails         dev inspection
GET  /api/auth/google             (only when configured)
GET  /api/auth/google/callback    (only when configured)
```

## Provider switching

Set in `.env` and restart:

```
RESEND_API_KEY=re_…              # real email
GOOGLE_CLIENT_ID=…               # real Google OAuth
GOOGLE_CLIENT_SECRET=…
GOOGLE_CALLBACK_URL=…
TWILIO_ACCOUNT_SID=…             # real SMS
TWILIO_AUTH_TOKEN=…
TWILIO_VERIFY_SERVICE_SID=VA…
```

Then `npm i resend passport passport-google-oauth20 twilio` in `backend/`.
