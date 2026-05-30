const router = require('express').Router();
const c = require('../controllers/authController');
const oauth = require('../controllers/oauthController');
const validate = require('../middleware/validate');
const { protect, optionalAuth } = require('../middleware/auth');
const v = require('../validators/authValidators');

router.post('/register', validate(v.registerSchema), c.register);
router.post('/login', validate(v.loginSchema), c.login);

// Public: which auth providers are configured (drives frontend buttons)
router.get('/providers', c.providers);

// Legacy POST — kept for any older clients that posted a googleId directly
router.post('/google', c.googleAuthLegacy);

// Real Google OAuth flow — only works when GOOGLE_CLIENT_ID/SECRET are set
router.get('/google', oauth.googleStart);
router.get('/google/callback', oauth.googleCallback);

router.get('/verify-email', c.verifyEmail);
router.post('/forgot-password', validate(v.forgotPasswordSchema), c.forgotPassword);
router.post('/reset-password', validate(v.resetPasswordSchema), c.resetPassword);

// Phone OTP. The /otp/verify uses optionalAuth so an authed user gets
// `phoneVerified=true` written to their profile; anonymous callers still
// get a verified/not-verified response.
router.post('/otp/send', c.otpSend);
router.post('/otp/verify', optionalAuth, c.otpVerify);

router.get('/me', protect, c.me);
router.post('/logout', protect, c.logout);

// Dev-only: inspect emails sent through the mock provider
router.get('/dev-emails', c.devEmailInbox);

module.exports = router;
