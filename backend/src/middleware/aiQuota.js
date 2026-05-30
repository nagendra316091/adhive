// AI-Studio quota + budget middleware.
//
// Per-user: every plan has monthly limits on `copy` and `image` generations.
// The 5 endpoint types are bucketed:
//   copy:  copy, caption, script, enhance  (cheap; all share the copy bucket)
//   image: image                           (expensive; own bucket)
//
// Per-platform: a daily USD ceiling stops cost runaway. The check uses today's
// generations (sum of costCents) — when over the cap, all new generations 503.

const Generation = require('../models/Generation');
const Subscription = require('../models/Subscription');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// Monthly per-user quotas. Free is generous in dev so the studio is demoable.
const QUOTAS = {
  free:   { copy: 25,   image: 10 },
  basic:  { copy: 100,  image: 40 },
  pro:    { copy: 500,  image: 200 },
  agency: { copy: 5000, image: 2000 },
};

const COPY_BUCKET_TYPES = new Set(['copy', 'caption', 'script', 'enhance']);

async function currentPlan(user) {
  if (!user.activeSubscription) return 'free';
  const sub = await Subscription.findById(user.activeSubscription).lean();
  if (!sub) return 'free';
  if (sub.status !== 'active' && sub.status !== 'trialing') return 'free';
  return sub.plan || 'free';
}

function firstOfNextMonthUTC() {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));
}

// Reset the user's monthly usage counters if we've rolled past resetAt.
// Mutates and saves the User doc.
async function rollIfNeeded(user) {
  if (!user.aiUsage) {
    user.aiUsage = { copyCount: 0, imageCount: 0, resetAt: firstOfNextMonthUTC() };
    await User.updateOne({ _id: user._id }, { aiUsage: user.aiUsage });
    return;
  }
  if (user.aiUsage.resetAt && new Date(user.aiUsage.resetAt) <= new Date()) {
    user.aiUsage = { copyCount: 0, imageCount: 0, resetAt: firstOfNextMonthUTC() };
    await User.updateOne({ _id: user._id }, { aiUsage: user.aiUsage });
  }
}

// Factory: returns a middleware specific to the given generation type
exports.checkQuota = (type) => asyncHandler(async (req, _res, next) => {
  if (!req.user) throw new ApiError(401, 'Not authenticated');
  if (process.env.AI_GENERATION_ENABLED === 'false') {
    throw new ApiError(503, 'AI generation is temporarily disabled');
  }

  await rollIfNeeded(req.user);

  const plan = await currentPlan(req.user);
  const quotas = QUOTAS[plan] || QUOTAS.free;
  const bucket = COPY_BUCKET_TYPES.has(type) ? 'copy' : 'image';
  const used = bucket === 'copy' ? req.user.aiUsage.copyCount : req.user.aiUsage.imageCount;
  const cap = quotas[bucket];

  if (used >= cap) {
    throw new ApiError(
      402,
      `You've hit your ${bucket} quota for ${plan} (${used}/${cap}). Upgrade your plan to keep generating.`
    );
  }

  // Daily budget guard — sum costCents across all users for today
  const dailyBudgetUsd = Number(process.env.AI_DAILY_BUDGET_USD || 50);
  if (dailyBudgetUsd > 0) {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const agg = await Generation.aggregate([
      { $match: { createdAt: { $gte: startOfDay }, status: 'success' } },
      { $group: { _id: null, total: { $sum: '$costCents' } } },
    ]);
    const spentCents = agg[0]?.total || 0;
    const capCents = dailyBudgetUsd * 100;
    if (spentCents >= capCents) {
      throw new ApiError(
        503,
        `Daily AI budget exceeded ($${(spentCents / 100).toFixed(2)} / $${dailyBudgetUsd}). Try again tomorrow.`
      );
    }
    req.aiBudgetRemainingCents = capCents - spentCents;
  }

  // Attach context for the controller to consume
  req.aiContext = { plan, bucket, used, cap };
  next();
});

// Bump the relevant counter after a successful generation (called from the
// controller so failures don't count against quota).
exports.incrementUsage = async (userId, type) => {
  const bucket = COPY_BUCKET_TYPES.has(type) ? 'copy' : 'image';
  const field = bucket === 'copy' ? 'aiUsage.copyCount' : 'aiUsage.imageCount';
  await User.updateOne({ _id: userId }, { $inc: { [field]: 1 } });
};

// Exposed for /studio so the UI can render the usage meter
exports.getUserQuota = async (user) => {
  await rollIfNeeded(user);
  const plan = await currentPlan(user);
  const quotas = QUOTAS[plan] || QUOTAS.free;
  return {
    plan,
    copy: { used: user.aiUsage.copyCount, cap: quotas.copy },
    image: { used: user.aiUsage.imageCount, cap: quotas.image },
    resetAt: user.aiUsage.resetAt,
  };
};
