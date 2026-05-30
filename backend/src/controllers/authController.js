const crypto = require('crypto');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../utils/jwt');
const emailService = require('../services/email');
const otp = require('../services/otp');

const buildAuthResponse = (user) => {
  const token = signToken({ id: user._id, role: user.role });
  return { token, user: user.toPublicJSON() };
};

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;
  const existing = await User.findOne({ email });
  if (existing) throw new ApiError(409, 'Email already registered');

  const emailVerifyToken = crypto.randomBytes(24).toString('hex');
  const user = await User.create({
    name,
    email,
    password,
    role: 'user',
    emailVerifyToken,
  });

  emailService.sendTemplate('verify', user.email, {
    name: user.name,
    url: `${process.env.CLIENT_URL}/verify-email?token=${emailVerifyToken}`,
  }).catch((e) => console.warn('[auth] verify email failed:', e.message));

  // Broadcast new signup to all connected admins (real-time dashboard)
  try {
    const io = req.app.locals.io;
    if (io) {
      io.to('admins').emit('admin:user:new', {
        _id: String(user._id),
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      });
    }
  } catch (e) { /* socket optional */ }

  res.status(201).json(buildAuthResponse(user));
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');
  if (!user || !user.password) throw new ApiError(401, 'Invalid credentials');
  const ok = await user.comparePassword(password);
  if (!ok) throw new ApiError(401, 'Invalid credentials');
  if (user.isBanned) throw new ApiError(403, 'Account suspended');
  res.json(buildAuthResponse(user));
});

exports.me = asyncHandler(async (req, res) => {
  res.json({ user: req.user.toPublicJSON() });
});

exports.logout = (_req, res) => {
  res.clearCookie('token');
  res.json({ message: 'Logged out' });
};

exports.verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.query;
  if (!token) throw new ApiError(400, 'Token required');
  const user = await User.findOne({ emailVerifyToken: token }).select('+emailVerifyToken');
  if (!user) throw new ApiError(400, 'Invalid token');
  user.emailVerified = true;
  user.emailVerifyToken = undefined;
  await user.save();
  res.json({ message: 'Email verified' });
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  const { email: addr } = req.body;
  const user = await User.findOne({ email: addr });
  // Always respond success to prevent account enumeration
  if (user) {
    const token = crypto.randomBytes(24).toString('hex');
    user.passwordResetToken = token;
    user.passwordResetExpires = Date.now() + 60 * 60 * 1000;
    await user.save();
    emailService.sendTemplate('reset', addr, {
      url: `${process.env.CLIENT_URL}/reset-password?token=${token}`,
    }).catch((e) => console.warn('[auth] reset email failed:', e.message));
  }
  res.json({ message: 'If that email exists, a reset link was sent.' });
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  const user = await User.findOne({
    passwordResetToken: token,
    passwordResetExpires: { $gt: Date.now() },
  }).select('+passwordResetToken +passwordResetExpires');
  if (!user) throw new ApiError(400, 'Invalid or expired token');
  user.password = password;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();
  res.json(buildAuthResponse(user));
});

// Returns which auth providers are configured. The frontend uses this to
// decide whether to render the "Continue with Google" button etc.
exports.providers = asyncHandler(async (_req, res) => {
  res.json({
    google: !!process.env.GOOGLE_CLIENT_ID && !!process.env.GOOGLE_CLIENT_SECRET,
    otp: otp.providerStatus().otp,
    email: emailService.providerStatus().email,
  });
});

// Legacy POST endpoint kept for backwards compat — it just trusts the body,
// which is unsafe in production. Real OAuth uses the GET /google + /google/callback
// pair below.
exports.googleAuthLegacy = asyncHandler(async (req, res) => {
  const { googleId, email: addr, name, avatar } = req.body;
  if (!googleId || !addr) throw new ApiError(400, 'Missing google profile');
  let user = await User.findOne({ $or: [{ googleId }, { email: addr }] });
  if (!user) {
    user = await User.create({ name, email: addr, avatar: avatar || '', googleId, emailVerified: true });
  } else if (!user.googleId) {
    user.googleId = googleId;
    user.emailVerified = true;
    await user.save();
  }
  res.json(buildAuthResponse(user));
});

// Aliased so the route file can keep referring to either name during the
// transition. Real OAuth handlers live in oauthController.js.
exports.googleAuth = exports.googleAuthLegacy;

// ── Phone OTP ────────────────────────────────────────────────────────────
exports.otpSend = asyncHandler(async (req, res) => {
  const { phone } = req.body;
  if (!phone) throw new ApiError(400, 'phone is required');
  const result = await otp.send(phone);
  // Don't return the code in production — only in dev so the test page can show it
  res.json({
    sent: true,
    provider: result.provider,
    devCode: result.devCode, // undefined in production
  });
});

exports.otpVerify = asyncHandler(async (req, res) => {
  const { phone, code } = req.body;
  if (!phone || !code) throw new ApiError(400, 'phone and code required');
  const ok = await otp.verify(phone, code);
  if (!ok) throw new ApiError(400, 'Invalid or expired code');
  // Mark phone as verified on the authenticated user, if there is one
  if (req.user) {
    await User.updateOne({ _id: req.user._id }, { phoneVerified: true, phone });
  }
  res.json({ verified: true });
});

// ── Dev-only: inspect emails sent through the mock provider ─────────────
exports.devEmailInbox = asyncHandler(async (_req, res) => {
  if (process.env.NODE_ENV === 'production') throw new ApiError(404, 'Not found');
  res.json({ items: emailService.devInbox() });
});
