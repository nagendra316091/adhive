const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// First moment of next month, UTC. Used as the rolling AI quota reset point.
function firstOfNextMonth() {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
}

const socialSchema = new mongoose.Schema(
  { instagram: String, twitter: String, linkedin: String, website: String, behance: String, dribbble: String },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    password: { type: String, minlength: 8, select: false },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
      index: true,
    },
    avatar: { type: String, default: '' },
    bio: { type: String, default: '', maxlength: 500 },
    headline: { type: String, default: '' },
    location: { type: String, default: '' }, // legacy free-form; superseded by city + country
    city: { type: String, default: '', trim: true, maxlength: 80 },
    pincode: { type: String, default: '', trim: true, maxlength: 12 },
    socials: socialSchema,
    skills: [{ type: String }],
    // creator monetization
    stripeAccountId: { type: String, default: '' },
    stripeCustomerId: { type: String, default: '' },
    // Stripe Connect onboarding state — set by the account.updated webhook
    // (or by the mock onboarding flow in dev).
    stripeAccountStatus: {
      type: String,
      enum: ['none', 'onboarding', 'ready', 'restricted'],
      default: 'none',
    },
    payoutsEnabled: { type: Boolean, default: false },
    // ISO-3166 alpha-2 country code; drives which provider we route to
    country: { type: String, default: '', uppercase: true, maxlength: 2 },
    payoutsCurrency: { type: String, default: 'INR' },
    isVerified: { type: Boolean, default: false }, // premium creator verification
    emailVerified: { type: Boolean, default: false },
    emailVerifyToken: { type: String, select: false },
    passwordResetToken: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    googleId: { type: String, default: '' },
    phone: { type: String, default: '' },
    phoneVerified: { type: Boolean, default: false },
    // marketplace stats (denormalized for speed)
    followersCount: { type: Number, default: 0 },
    followingCount: { type: Number, default: 0 },
    totalEarnings: { type: Number, default: 0 },
    avgRating: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    // moderation
    isBanned: { type: Boolean, default: false },
    // subscription
    activeSubscription: { type: mongoose.Schema.Types.ObjectId, ref: 'Subscription' },
    // AI Studio usage tracking — reset monthly by the quota middleware
    aiUsage: {
      copyCount: { type: Number, default: 0 },
      imageCount: { type: Number, default: 0 },
      resetAt: { type: Date, default: () => firstOfNextMonth() },
    },
  },
  { timestamps: true }
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('password') || !this.password) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

userSchema.methods.comparePassword = function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.toPublicJSON = function () {
  const obj = this.toObject({ virtuals: true });
  delete obj.password;
  delete obj.emailVerifyToken;
  delete obj.passwordResetToken;
  delete obj.passwordResetExpires;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
