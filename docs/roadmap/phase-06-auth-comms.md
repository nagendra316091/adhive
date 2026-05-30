# Phase 6 — Email, OTP, Google OAuth

**Effort:** 1 week · **Depends on:** nothing critical (can run parallel to other phases)

## Goal

Replace the placeholder auth/email pieces (`utils/email.js` exists but
isn't wired; `authController.js` has a `googleAuth` stub) with production
patterns. This is "boring infrastructure" work that you can't skip
before launch.

## What you ship

| Item | Provider | Status today |
|---|---|---|
| Transactional email | Resend or Postmark | Stub in `utils/email.js` |
| Email verification (signup) | Resend | Missing |
| Password reset | Resend | Missing |
| Phone OTP | Twilio Verify | Missing |
| Google OAuth | Passport-google-oauth20 | Stub in controller |
| Hiring/milestone notification emails | Resend | Missing |

## What you don't ship

- Multi-factor auth (TOTP) — overkill for v1
- SSO (SAML/OIDC) — only enterprise customers ask for this
- Magic links — nice to have, not required
- WhatsApp OTP — Twilio Verify can do it, but defer until India launch

## Provider picks

- **Email**: **Resend** (developer-friendly API, free tier 100/day, generous
  pricing thereafter). Postmark is the conservative pick if you want better
  inbox reputation out of the gate.
- **Phone**: **Twilio Verify** (Verify API handles OTP generation, retries,
  rate limiting for you — don't roll your own).
- **Google**: existing `passport-google-oauth20` strategy plugged in
  properly.

## Backend changes

### `backend/src/services/emailService.js` (rewrite)

```js
const { Resend } = require('resend');
const resend = new Resend(process.env.RESEND_API_KEY);

async function sendTemplate(template, to, vars) {
  // template = 'welcome' | 'verify' | 'reset' | 'sale' | 'milestone-funded' | ...
  const tpl = TEMPLATES[template];
  return resend.emails.send({
    from: process.env.EMAIL_FROM, // 'AdHive AI <hello@adhive.ai>'
    to,
    subject: tpl.subject(vars),
    html: tpl.html(vars),
  });
}
```

Templates live in `backend/src/services/emailTemplates/` — one file per
template. Use simple HTML; don't pull in a templating engine for v1.

### Verification flow

1. User signs up → user row created with `emailVerified: false`,
   `verificationToken` generated (random 32 bytes)
2. `emailService.sendTemplate('verify', email, { url })` triggered
3. User clicks link → `GET /api/auth/verify-email?token=...` → marks
   `emailVerified: true`, clears token
4. **Block paid features for unverified users** (or whitelist read-only)

### Password reset flow

1. `POST /api/auth/forgot-password { email }` → write `resetToken` with
   1h expiry, send email
2. `POST /api/auth/reset-password { token, password }` → verify token,
   hash new password, invalidate token

### Google OAuth

- Add `passport-google-oauth20` strategy in `backend/src/config/passport.js`
- Mount routes:
  - `GET /api/auth/google` — redirect to Google
  - `GET /api/auth/google/callback` — Passport handles, then issue our JWT
- Frontend `/login` and `/register`: add "Continue with Google" button

### Phone OTP

- `POST /api/auth/otp/send { phone }` → Twilio Verify start
- `POST /api/auth/otp/verify { phone, code }` → Twilio Verify check;
  on success, mark `User.phoneVerified = true`

## Frontend changes

- `/login` + `/register`: add Google button, optional phone OTP step
- `/verify-email?token=...` — confirmation page
- `/forgot-password` + `/reset-password` flows
- Settings: "Verify your phone" + "Verify your email" CTAs if missing

## Environment vars (add)

```
RESEND_API_KEY=
EMAIL_FROM=AdHive AI <hello@adhive.ai>
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_VERIFY_SERVICE_SID=
```

## Acceptance criteria

- [ ] Signup → user receives verification email within 60s in inbox (not
      spam) — test with multiple providers (gmail, outlook, proton)
- [ ] Clicking link verifies email and lands on `/dashboard?welcome=1`
- [ ] Forgot password flow works end-to-end
- [ ] Google sign-in creates or links a user account by email
- [ ] OTP flow: phone receives SMS code, entering it verifies the user

## Common pitfalls

- **Don't use Gmail SMTP for transactional email.** Inbox placement will
  be terrible. Use a real provider.
- **Reverse-DNS, SPF, DKIM, DMARC** — set all four on your domain.
  Resend's onboarding walks you through it.
- **Token reuse**: tokens in verification/reset links must be single-use
  AND time-limited. Tracking via DB column with expiry.
- **Don't email-spam**: rate-limit `forgot-password` requests by IP +
  email (else attackers can flood a victim's inbox).
- **Twilio Verify is rate-limited per phone** — don't expose retry buttons
  without backoff.
