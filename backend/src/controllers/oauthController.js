// Real Google OAuth flow. Only mounted when GOOGLE_CLIENT_ID/SECRET are set.
// Uses passport-google-oauth20 in stateless mode — we never use Passport
// sessions; the callback handler issues our normal JWT and redirects the
// browser to the frontend with the token in the query string.

const crypto = require('crypto');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../utils/jwt');

function isConfigured() {
  return !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET;
}

let _passport = null;
function configurePassport() {
  if (_passport || !isConfigured()) return _passport;
  try {
    _passport = require('passport');
    const { Strategy } = require('passport-google-oauth20');

    _passport.use(new Strategy({
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL || 'http://localhost:5000/api/auth/google/callback',
    }, async (_accessToken, _refreshToken, profile, done) => {
      try {
        const email = profile.emails?.[0]?.value;
        const googleId = profile.id;
        const name = profile.displayName || 'Google User';
        const avatar = profile.photos?.[0]?.value || '';
        if (!email) return done(new Error('No email returned from Google'));

        let user = await User.findOne({ $or: [{ googleId }, { email }] });
        if (!user) {
          user = await User.create({
            name, email, avatar, googleId,
            emailVerified: true,
            // Random throwaway password — Google-only users won't use it,
            // but our schema enforces minLength:8 if set; we leave it unset.
          });
        } else if (!user.googleId) {
          user.googleId = googleId;
          user.emailVerified = true;
          if (avatar && !user.avatar) user.avatar = avatar;
          await user.save();
        }
        done(null, user);
      } catch (e) {
        done(e);
      }
    }));
    return _passport;
  } catch (e) {
    console.warn('[oauth] passport packages not installed. Run: npm i passport passport-google-oauth20');
    return null;
  }
}

// Step 1: redirect the user to Google
exports.googleStart = (req, res, next) => {
  const p = configurePassport();
  if (!p) {
    return res.status(503).json({ message: 'Google OAuth is not configured on this server' });
  }
  p.authenticate('google', { scope: ['profile', 'email'], session: false })(req, res, next);
};

// Step 2: handle Google's callback, issue JWT, redirect to frontend
exports.googleCallback = (req, res, next) => {
  const p = configurePassport();
  if (!p) return res.status(503).json({ message: 'Google OAuth is not configured' });
  p.authenticate('google', { session: false, failureRedirect: `${process.env.CLIENT_URL}/login?error=google` }, (err, user) => {
    if (err || !user) {
      return res.redirect(`${process.env.CLIENT_URL}/login?error=google`);
    }
    const token = signToken({ id: user._id, role: user.role });
    // Bounce back to a dedicated frontend page that captures the token
    // out of the URL hash and stores it in localStorage. We use the hash
    // (#token=) rather than query so the token doesn't end up in server logs.
    res.redirect(
      `${process.env.CLIENT_URL}/auth/oauth-callback#token=${token}&provider=google`
    );
  });
};

exports.isConfigured = isConfigured;
