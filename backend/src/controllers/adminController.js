const User = require('../models/User');
const Ad = require('../models/Ad');
const AIPrompt = require('../models/AIPrompt');
const CampaignPack = require('../models/CampaignPack');
const Brief = require('../models/Brief');
const Purchase = require('../models/Purchase');
const Transaction = require('../models/Transaction');
const Subscription = require('../models/Subscription');
const Verification = require('../models/Verification');
const AuditLog = require('../models/AuditLog');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { logAudit } = require('../middleware/audit');
const { onlineUsersSnapshot } = require('../socket');

exports.stats = asyncHandler(async (_req, res) => {
  const [
    users, ads, sales, gmvAgg, activeSubs,
    bannedUsers, verifiedUsers, adminUsers,
    pendingKyc, pendingAds, pendingPrompts, pendingPacks,
    refundedCount,
  ] = await Promise.all([
    User.countDocuments(),
    Ad.countDocuments(),
    Purchase.countDocuments({ status: 'paid' }),
    Purchase.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: null, total: { $sum: '$pricePaid' } } }]),
    Subscription.countDocuments({ status: 'active' }),
    User.countDocuments({ isBanned: true }),
    User.countDocuments({ isVerified: true }),
    User.countDocuments({ role: 'admin' }),
    Verification.countDocuments({ status: 'pending' }),
    Ad.countDocuments({ status: 'pending' }),
    AIPrompt.countDocuments({ status: 'pending' }),
    CampaignPack.countDocuments({ status: 'pending' }),
    Purchase.countDocuments({ status: 'refunded' }),
  ]);
  res.json({
    users,
    ads,
    sales,
    gmvCents: gmvAgg[0]?.total || 0,
    activeSubscriptions: activeSubs,
    bannedUsers,
    verifiedUsers,
    adminUsers,
    pendingKyc,
    pending: { ads: pendingAds, prompts: pendingPrompts, packs: pendingPacks },
    refundedTotal: refundedCount,
  });
});

exports.listUsers = asyncHandler(async (req, res) => {
  const page = Number(req.query.page) || 1;
  const limit = Math.min(Number(req.query.limit) || 30, 100);
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.q) filter.$or = [{ name: new RegExp(req.query.q, 'i') }, { email: new RegExp(req.query.q, 'i') }];
  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) });
});

exports.toggleBan = asyncHandler(async (req, res) => {
  const u = await User.findById(req.params.id);
  if (!u) throw new ApiError(404, 'User not found');
  const before = { isBanned: u.isBanned };
  u.isBanned = !u.isBanned;
  await u.save();
  logAudit(req, u.isBanned ? 'user.ban' : 'user.unban', `User:${u._id}`, {
    before, after: { isBanned: u.isBanned },
  });
  res.json({ user: u.toPublicJSON() });
});

exports.toggleVerified = asyncHandler(async (req, res) => {
  const u = await User.findById(req.params.id);
  if (!u) throw new ApiError(404, 'User not found');
  const before = { isVerified: u.isVerified };
  u.isVerified = !u.isVerified;
  await u.save();
  logAudit(req, u.isVerified ? 'user.verify' : 'user.unverify', `User:${u._id}`, {
    before, after: { isVerified: u.isVerified },
  });
  res.json({ user: u.toPublicJSON() });
});

exports.pendingAds = asyncHandler(async (_req, res) => {
  const items = await Ad.find({ status: 'pending' })
    .populate('creator', 'name avatar email')
    .populate('category', 'name')
    .sort({ createdAt: 1 });
  res.json({ items });
});

exports.moderateAd = asyncHandler(async (req, res) => {
  const { action, reason, featured } = req.body;
  const ad = await Ad.findById(req.params.id);
  if (!ad) throw new ApiError(404, 'Ad not found');
  const before = { status: ad.status, isFeatured: ad.isFeatured };
  if (action === 'approve') {
    ad.status = 'approved';
    ad.rejectionReason = undefined;
  } else if (action === 'reject') {
    ad.status = 'rejected';
    ad.rejectionReason = reason || 'Rejected by moderator';
  }
  if (typeof featured === 'boolean') ad.isFeatured = featured;
  await ad.save();
  logAudit(req, `ad.${action}`, `Ad:${ad._id}`, {
    before, after: { status: ad.status, isFeatured: ad.isFeatured }, meta: { reason },
  });
  res.json({ ad });
});

// ── Generic moderation for prompts / packs (same shape as moderateAd) ───
const MODERATION_MODELS = { prompt: AIPrompt, pack: CampaignPack, ad: Ad };

exports.listPending = asyncHandler(async (req, res) => {
  const { kind } = req.params;
  const Model = MODERATION_MODELS[kind];
  if (!Model) throw new ApiError(400, 'Unknown moderation kind');
  const items = await Model.find({ status: 'pending' })
    .sort({ createdAt: 1 })
    .populate('creator', 'name avatar email isVerified')
    .lean();
  res.json({ items });
});

exports.moderate = asyncHandler(async (req, res) => {
  const { kind, id } = req.params;
  const { action, reason, featured, trending } = req.body;
  const Model = MODERATION_MODELS[kind];
  if (!Model) throw new ApiError(400, 'Unknown moderation kind');
  const doc = await Model.findById(id);
  if (!doc) throw new ApiError(404, `${kind} not found`);

  const before = { status: doc.status, isFeatured: doc.isFeatured, isTrending: doc.isTrending };
  if (action === 'approve') {
    doc.status = 'approved';
    doc.rejectionReason = undefined;
  } else if (action === 'reject') {
    doc.status = 'rejected';
    doc.rejectionReason = reason || 'Rejected by moderator';
  }
  if (typeof featured === 'boolean') doc.isFeatured = featured;
  if (typeof trending === 'boolean') doc.isTrending = trending;
  await doc.save();
  logAudit(req, `${kind}.${action}`, `${Model.modelName}:${doc._id}`, {
    before, after: { status: doc.status, isFeatured: doc.isFeatured, isTrending: doc.isTrending }, meta: { reason },
  });
  res.json({ item: doc });
});

// Bulk approve/reject — accepts an array of ids
exports.moderateBulk = asyncHandler(async (req, res) => {
  const { kind } = req.params;
  const { ids, action, reason } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) throw new ApiError(400, 'ids[] required');
  if (!['approve', 'reject'].includes(action)) throw new ApiError(400, 'action must be approve or reject');
  const Model = MODERATION_MODELS[kind];
  if (!Model) throw new ApiError(400, 'Unknown moderation kind');

  const status = action === 'approve' ? 'approved' : 'rejected';
  const update = { status };
  if (action === 'reject') update.rejectionReason = reason || 'Rejected by moderator';
  else update.$unset = { rejectionReason: 1 };

  const result = await Model.updateMany({ _id: { $in: ids } }, update);
  logAudit(req, `${kind}.${action}.bulk`, `${Model.modelName}:[${ids.length}]`, {
    meta: { ids, reason, matched: result.matchedCount, modified: result.modifiedCount },
  });
  res.json({ matched: result.matchedCount, modified: result.modifiedCount });
});

// Featured/trending toggle without changing status
exports.toggleFeatured = asyncHandler(async (req, res) => {
  const { kind, id } = req.params;
  const { isFeatured, isTrending } = req.body;
  const Model = MODERATION_MODELS[kind];
  if (!Model) throw new ApiError(400, 'Unknown kind');
  const doc = await Model.findById(id);
  if (!doc) throw new ApiError(404, `${kind} not found`);
  const before = { isFeatured: doc.isFeatured, isTrending: doc.isTrending };
  if (typeof isFeatured === 'boolean') doc.isFeatured = isFeatured;
  if (typeof isTrending === 'boolean') doc.isTrending = isTrending;
  await doc.save();
  logAudit(req, `${kind}.featured`, `${Model.modelName}:${doc._id}`, {
    before, after: { isFeatured: doc.isFeatured, isTrending: doc.isTrending },
  });
  res.json({ item: doc });
});

// ── Verification (creator KYC) ───────────────────────────────────────────

exports.listVerifications = asyncHandler(async (req, res) => {
  const status = req.query.status || 'pending';
  const items = await Verification.find({ status })
    .sort({ createdAt: 1 })
    .populate('user', 'name email avatar role headline isVerified')
    .lean();
  res.json({ items });
});

exports.reviewVerification = asyncHandler(async (req, res) => {
  const { action, notes, rejectionReason } = req.body;
  if (!['approve', 'reject'].includes(action)) throw new ApiError(400, 'action must be approve or reject');
  const v = await Verification.findById(req.params.id);
  if (!v) throw new ApiError(404, 'Verification not found');
  const before = { status: v.status };
  v.status = action === 'approve' ? 'approved' : 'rejected';
  v.notes = notes || v.notes;
  v.rejectionReason = action === 'reject' ? (rejectionReason || 'Rejected by moderator') : undefined;
  v.reviewedBy = req.user._id;
  v.reviewedAt = new Date();
  await v.save();

  // Approval flips the user's verified badge
  if (action === 'approve') {
    await User.updateOne({ _id: v.user }, { isVerified: true });
  }

  logAudit(req, `verification.${action}`, `Verification:${v._id}`, {
    before, after: { status: v.status }, meta: { notes, rejectionReason },
  });
  res.json({ verification: v });
});

// ── Audit log viewer ────────────────────────────────────────────────────

exports.auditLog = asyncHandler(async (req, res) => {
  const page = Number(req.query.page) || 1;
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const filter = {};
  if (req.query.admin) filter.admin = req.query.admin;
  if (req.query.action) filter.action = new RegExp(req.query.action, 'i');
  if (req.query.target) filter.target = new RegExp(req.query.target, 'i');

  const [items, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('admin', 'name email')
      .lean(),
    AuditLog.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.ceil(total / limit) });
});

exports.allTransactions = asyncHandler(async (req, res) => {
  const items = await Transaction.find()
    .sort({ createdAt: -1 })
    .limit(200)
    .populate('user', 'name email role');
  res.json({ items });
});

// Live snapshot for the real-time admin dashboard: who is online right now,
// the most recent paid purchases, and the most recent signups. The socket
// stream pushes updates on top of this initial load.
exports.liveSnapshot = asyncHandler(async (_req, res) => {
  const online = onlineUsersSnapshot();
  const [recentSignups, recentPurchases] = await Promise.all([
    User.find({ role: 'user' })
      .sort({ createdAt: -1 })
      .limit(10)
      .select('name email createdAt')
      .lean(),
    Purchase.find({ status: 'paid' })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('buyer', 'name email')
      .populate('creator', 'name email')
      .populate('ad', 'title')
      .populate('prompt', 'title')
      .populate('pack', 'title')
      .lean(),
  ]);
  res.json({
    online: { count: online.length, items: online },
    recentSignups,
    recentPurchases: recentPurchases.map((p) => ({
      _id: String(p._id),
      kind: p.kind,
      pricePaid: p.pricePaid,
      creatorPayout: p.creatorPayout,
      currency: p.currency,
      itemTitle: p.ad?.title || p.prompt?.title || p.pack?.title || `${p.kind} purchase`,
      buyer: p.buyer,
      creator: p.creator,
      createdAt: p.createdAt,
    })),
  });
});
