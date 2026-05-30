const mongoose = require('mongoose');
const AIPrompt = require('../models/AIPrompt');
const Purchase = require('../models/Purchase');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// Strip promptText (the gated payload) from a prompt unless requester owns / has purchased / is admin.
function sanitizePrompt(promptDoc, viewer, owns = false) {
  const p = promptDoc.toObject ? promptDoc.toObject() : promptDoc;
  const isOwner = viewer && String(p.creator?._id || p.creator) === String(viewer._id);
  const isAdmin = viewer?.role === 'admin';
  if (owns || isOwner || isAdmin) return p;
  // Hide the actual prompt text — keep only the public preview
  delete p.promptText;
  return p;
}

exports.listPrompts = asyncHandler(async (req, res) => {
  const { q, tool, category, industry, difficulty, minPrice, maxPrice, rating, creator, sort, page, limit } = req.query;

  const filter = { status: 'approved' };
  if (q) filter.$text = { $search: q };
  if (tool) filter.tool = tool;
  if (category) filter.category = category;
  if (industry) filter.industry = industry;
  if (difficulty) filter.difficulty = difficulty;
  if (creator) filter.creator = creator;
  if (rating) filter.avgRating = { $gte: rating };
  const minP = minPrice !== undefined && minPrice !== '' ? Number(minPrice) : undefined;
  const maxP = maxPrice !== undefined && maxPrice !== '' ? Number(maxPrice) : undefined;
  if (Number.isFinite(minP) || Number.isFinite(maxP)) {
    filter.price = {};
    if (Number.isFinite(minP)) filter.price.$gte = minP;
    if (Number.isFinite(maxP)) filter.price.$lte = maxP;
  }

  const sortMap = {
    newest: { createdAt: -1 },
    trending: { views: -1, sales: -1 },
    'top-rated': { avgRating: -1, ratingCount: -1 },
    'best-selling': { sales: -1 },
    'price-asc': { price: 1 },
    'price-desc': { price: -1 },
  };
  const sortBy = sortMap[sort] || sortMap.newest;

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    AIPrompt.find(filter)
      .sort(sortBy)
      .skip(skip)
      .limit(limit)
      .populate('creator', 'name avatar isVerified avgRating')
      .lean(),
    AIPrompt.countDocuments(filter),
  ]);

  res.json({
    items: items.map((p) => sanitizePrompt(p, req.user)),
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
  });
});

exports.getPrompt = asyncHandler(async (req, res) => {
  // Accept both ObjectId and slug
  const { id } = req.params;
  const query = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { slug: id };
  const prompt = await AIPrompt.findOne(query).populate(
    'creator',
    'name avatar bio isVerified avgRating headline'
  );
  if (!prompt) throw new ApiError(404, 'Prompt not found');

  // Bump view count fire-and-forget
  AIPrompt.updateOne({ _id: prompt._id }, { $inc: { views: 1 } }).catch(() => {});

  let owns = false;
  if (req.user) {
    const p = await Purchase.findOne({
      buyer: req.user._id,
      prompt: prompt._id,
      status: 'paid',
    });
    owns = !!p;
  }

  res.json({ prompt: sanitizePrompt(prompt, req.user, owns), owns });
});

exports.createPrompt = asyncHandler(async (req, res) => {
  const prompt = await AIPrompt.create({
    ...req.body,
    creator: req.user._id,
    // Admins auto-approve; everyone else goes through moderation
    status: req.user.role === 'admin' ? 'approved' : 'pending',
  });

  res.status(201).json({ prompt });
});

exports.updatePrompt = asyncHandler(async (req, res) => {
  const prompt = await AIPrompt.findById(req.params.id);
  if (!prompt) throw new ApiError(404, 'Prompt not found');
  const isOwner = String(prompt.creator) === String(req.user._id);
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) throw new ApiError(403, 'Not allowed');

  // Strip admin-only fields when caller isn't admin (defense in depth — they're
  // already filtered out at schema level if missing, but a malicious owner
  // can't escalate by submitting them).
  const ADMIN_ONLY = ['status', 'rejectionReason', 'isFeatured', 'isTrending'];
  const body = { ...req.body };
  if (!isAdmin) {
    for (const f of ADMIN_ONLY) delete body[f];
  }

  const SENSITIVE = ['title', 'description', 'promptText', 'previewText', 'tool', 'category', 'price'];
  const touchedSensitive = SENSITIVE.some((f) => body[f] !== undefined);

  Object.assign(prompt, body);
  // Owner edits to gated content re-queue for moderation; admin edits don't
  if (touchedSensitive && !isAdmin) prompt.status = 'pending';

  await prompt.save();
  res.json({ prompt });
});

exports.deletePrompt = asyncHandler(async (req, res) => {
  const prompt = await AIPrompt.findById(req.params.id);
  if (!prompt) throw new ApiError(404, 'Prompt not found');
  if (String(prompt.creator) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new ApiError(403, 'Not allowed');
  }
  await prompt.deleteOne();
  res.json({ message: 'Deleted' });
});

// Returns the full prompt text after verifying the caller has purchased it.
// Called by the success page after Stripe checkout completes.
exports.unlock = asyncHandler(async (req, res) => {
  const prompt = await AIPrompt.findById(req.params.id);
  if (!prompt) throw new ApiError(404, 'Prompt not found');

  // Owner / admin: always unlocked
  if (
    String(prompt.creator) === String(req.user._id) ||
    req.user.role === 'admin'
  ) {
    return res.json({ promptText: prompt.promptText, unlocked: true });
  }

  const purchase = await Purchase.findOne({
    buyer: req.user._id,
    prompt: prompt._id,
    status: 'paid',
  });

  if (!purchase) throw new ApiError(402, 'Purchase required to unlock this prompt');

  purchase.downloadCount += 1;
  purchase.lastDownloadedAt = new Date();
  await purchase.save();

  res.json({ promptText: prompt.promptText, unlocked: true });
});

// All prompts the caller has bought (for "My Prompts" surface in dashboard)
exports.myUnlocked = asyncHandler(async (req, res) => {
  const purchases = await Purchase.find({
    buyer: req.user._id,
    prompt: { $exists: true },
    status: 'paid',
  })
    .sort({ createdAt: -1 })
    .populate({
      path: 'prompt',
      populate: { path: 'creator', select: 'name avatar isVerified' },
    })
    .lean();

  res.json({
    items: purchases
      .filter((p) => p.prompt) // skip orphaned (deleted prompts)
      .map((p) => ({
        ...p.prompt,
        purchasedAt: p.createdAt,
      })),
  });
});

// DEV-ONLY: simulate a successful purchase without going through Stripe.
// Gated by NODE_ENV !== 'production' so it can't be accidentally used live.
// This is how Phase 1 demos the unlock flow without real payment keys.
exports.devMockPurchase = asyncHandler(async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    throw new ApiError(404, 'Not found');
  }
  const prompt = await AIPrompt.findById(req.params.id);
  if (!prompt) throw new ApiError(404, 'Prompt not found');
  if (String(prompt.creator) === String(req.user._id)) {
    throw new ApiError(400, 'You already own this prompt (you are the creator)');
  }

  const existing = await Purchase.findOne({ buyer: req.user._id, prompt: prompt._id });
  if (existing && existing.status === 'paid') {
    return res.json({ message: 'Already purchased', purchase: existing });
  }

  const commission = Math.round(prompt.price * 0.15);
  const purchase = await Purchase.findOneAndUpdate(
    { buyer: req.user._id, prompt: prompt._id },
    {
      buyer: req.user._id,
      kind: 'prompt',
      prompt: prompt._id,
      creator: prompt.creator,
      pricePaid: prompt.price,
      currency: prompt.currency,
      license: prompt.license,
      provider: 'dev',
      status: 'paid',
      commissionRate: 0.15,
      creatorPayout: prompt.price - commission,
    },
    { upsert: true, new: true }
  );

  await Promise.all([
    AIPrompt.updateOne({ _id: prompt._id }, { $inc: { sales: 1 } }),
    User.updateOne(
      { _id: prompt.creator },
      { $inc: { totalEarnings: purchase.creatorPayout } }
    ),
    Transaction.create({
      user: prompt.creator,
      kind: 'purchase',
      amount: purchase.creatorPayout,
      currency: purchase.currency,
      provider: 'internal',
      providerRef: `dev-${purchase._id}`,
      relatedPurchase: purchase._id,
      description: 'Prompt sale (DEV mock)',
    }),
  ]);

  res.status(201).json({ message: 'Mock purchase complete', purchase });
});
