const mongoose = require('mongoose');
const CampaignPack = require('../models/CampaignPack');
const Purchase = require('../models/Purchase');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const Ad = require('../models/Ad');
const AIPrompt = require('../models/AIPrompt');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// Strip the items[] array (the gated payload that contains downloadable URLs)
// unless requester owns / has purchased / is admin.
function sanitizePack(packDoc, viewer, owns = false) {
  const p = packDoc.toObject ? packDoc.toObject() : packDoc;
  const isOwner = viewer && String(p.creator?._id || p.creator) === String(viewer._id);
  const isAdmin = viewer?.role === 'admin';
  if (owns || isOwner || isAdmin) return p;
  // Hide download URLs — keep labels/types so the UI can show "what's inside"
  if (Array.isArray(p.items)) {
    p.items = p.items.map((it) => ({
      kind: it.kind,
      label: it.label,
      fileType: it.fileType,
    }));
  }
  return p;
}

exports.listPacks = asyncHandler(async (req, res) => {
  const { q, industry, minPrice, maxPrice, rating, creator, sort, page, limit } = req.query;

  const filter = { status: 'approved' };
  if (q) filter.$text = { $search: q };
  if (industry) filter.industry = industry;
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
    CampaignPack.find(filter)
      .sort(sortBy)
      .skip(skip)
      .limit(limit)
      .populate('creator', 'name avatar isVerified avgRating')
      .lean(),
    CampaignPack.countDocuments(filter),
  ]);

  res.json({
    items: items.map((p) => sanitizePack(p, req.user)),
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
  });
});

exports.getPack = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const query = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { slug: id };
  const pack = await CampaignPack.findOne(query).populate(
    'creator',
    'name avatar bio isVerified avgRating headline'
  );
  if (!pack) throw new ApiError(404, 'Pack not found');

  CampaignPack.updateOne({ _id: pack._id }, { $inc: { views: 1 } }).catch(() => {});

  let owns = false;
  if (req.user) {
    const p = await Purchase.findOne({
      buyer: req.user._id,
      pack: pack._id,
      status: 'paid',
    });
    owns = !!p;
  }

  res.json({ pack: sanitizePack(pack, req.user, owns), owns });
});

exports.createPack = asyncHandler(async (req, res) => {
  // Validate that any ad/prompt items the creator referenced actually exist
  // and (when not admin) belong to them — prevents building a pack from
  // other people's work.
  const itemRefIds = req.body.items?.filter((i) => i.refId).map((i) => i.refId) || [];
  if (itemRefIds.length) {
    const isAdmin = req.user.role === 'admin';
    for (const item of req.body.items) {
      if (!item.refId) continue;
      const Model = item.kind === 'prompt' ? AIPrompt : Ad;
      const refDoc = await Model.findById(item.refId).select('creator');
      if (!refDoc) {
        throw new ApiError(400, `Referenced ${item.kind} ${item.refId} not found`);
      }
      if (!isAdmin && String(refDoc.creator) !== String(req.user._id)) {
        throw new ApiError(403, `You do not own ${item.kind} ${item.refId}`);
      }
    }
  }

  // Auto-compute contentSummary if not provided: group items by fileType/kind
  let contentSummary = req.body.contentSummary;
  if (!contentSummary || !contentSummary.length) {
    const buckets = {};
    for (const it of req.body.items) {
      const key =
        it.kind === 'prompt' ? 'AI prompts' :
        it.kind === 'ad' ? 'Ads' :
        ({
          image: 'Posters',
          video: 'Reels & videos',
          document: 'Documents',
          archive: 'Asset bundles',
          other: 'Files',
        }[it.fileType] || 'Files');
      buckets[key] = (buckets[key] || 0) + 1;
    }
    contentSummary = Object.entries(buckets).map(([label, count]) => ({
      icon: label.includes('prompt') ? 'wand' : label.includes('Reel') || label.includes('video') ? 'video' : 'image',
      label,
      count,
    }));
  }

  const pack = await CampaignPack.create({
    ...req.body,
    contentSummary,
    creator: req.user._id,
    status: req.user.role === 'admin' ? 'approved' : 'pending',
  });

  res.status(201).json({ pack });
});

exports.updatePack = asyncHandler(async (req, res) => {
  const pack = await CampaignPack.findById(req.params.id);
  if (!pack) throw new ApiError(404, 'Pack not found');
  const isOwner = String(pack.creator) === String(req.user._id);
  const isAdmin = req.user.role === 'admin';
  if (!isOwner && !isAdmin) throw new ApiError(403, 'Not allowed');

  const ADMIN_ONLY = ['status', 'rejectionReason', 'isFeatured', 'isTrending', 'badge'];
  const body = { ...req.body };
  if (!isAdmin) {
    for (const f of ADMIN_ONLY) delete body[f];
  }

  const SENSITIVE = ['title', 'description', 'items', 'coverImage', 'price'];
  const touchedSensitive = SENSITIVE.some((f) => body[f] !== undefined);

  Object.assign(pack, body);
  if (touchedSensitive && !isAdmin) pack.status = 'pending';

  await pack.save();
  res.json({ pack });
});

exports.deletePack = asyncHandler(async (req, res) => {
  const pack = await CampaignPack.findById(req.params.id);
  if (!pack) throw new ApiError(404, 'Pack not found');
  if (String(pack.creator) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new ApiError(403, 'Not allowed');
  }
  await pack.deleteOne();
  res.json({ message: 'Deleted' });
});

// Returns the pack's items (with download URLs) — verifies caller has bought it.
// In a real Cloudinary-backed flow this is where you would mint signed URLs
// with a short TTL. For Phase 2 we return the raw URLs since assets are public
// picsum/Unsplash links in dev.
exports.download = asyncHandler(async (req, res) => {
  const pack = await CampaignPack.findById(req.params.id);
  if (!pack) throw new ApiError(404, 'Pack not found');

  const isOwner = String(pack.creator) === String(req.user._id);
  const isAdmin = req.user.role === 'admin';

  let allowed = isOwner || isAdmin;
  let purchase = null;
  if (!allowed) {
    purchase = await Purchase.findOne({
      buyer: req.user._id,
      pack: pack._id,
      status: 'paid',
    });
    allowed = !!purchase;
  }
  if (!allowed) throw new ApiError(402, 'Purchase required to download this pack');

  if (purchase) {
    purchase.downloadCount += 1;
    purchase.lastDownloadedAt = new Date();
    await purchase.save();
  }

  // Resolve items: file → direct URL; ad/prompt → look up real asset URLs
  const resolved = await Promise.all(
    pack.items.map(async (it) => {
      if (it.kind === 'file') {
        return { kind: 'file', label: it.label, url: it.fileUrl, fileType: it.fileType };
      }
      if (it.kind === 'ad') {
        const ad = await Ad.findById(it.refId).select('title previews assets slug').lean();
        return {
          kind: 'ad',
          label: it.label || ad?.title,
          slug: ad?.slug,
          assets: ad?.assets || ad?.previews || [],
        };
      }
      if (it.kind === 'prompt') {
        const prompt = await AIPrompt.findById(it.refId).select('title slug promptText').lean();
        return {
          kind: 'prompt',
          label: it.label || prompt?.title,
          slug: prompt?.slug,
          // ⚠ This endpoint reveals the bundled prompts' full text — that's
          // expected: the buyer paid for the whole pack.
          promptText: prompt?.promptText,
        };
      }
      return { kind: it.kind, label: it.label };
    })
  );

  res.json({ items: resolved });
});

// DEV-ONLY mock purchase (mirrors prompt flow). Production uses Stripe.
exports.devMockPurchase = asyncHandler(async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    throw new ApiError(404, 'Not found');
  }
  const pack = await CampaignPack.findById(req.params.id);
  if (!pack) throw new ApiError(404, 'Pack not found');
  if (String(pack.creator) === String(req.user._id)) {
    throw new ApiError(400, 'You already own this pack (you are the creator)');
  }

  const existing = await Purchase.findOne({ buyer: req.user._id, pack: pack._id });
  if (existing && existing.status === 'paid') {
    return res.json({ message: 'Already purchased', purchase: existing });
  }

  const commission = Math.round(pack.price * 0.15);
  const purchase = await Purchase.findOneAndUpdate(
    { buyer: req.user._id, pack: pack._id },
    {
      buyer: req.user._id,
      kind: 'pack',
      pack: pack._id,
      creator: pack.creator,
      pricePaid: pack.price,
      currency: pack.currency,
      license: pack.license,
      provider: 'dev',
      status: 'paid',
      commissionRate: 0.15,
      creatorPayout: pack.price - commission,
    },
    { upsert: true, new: true }
  );

  await Promise.all([
    CampaignPack.updateOne({ _id: pack._id }, { $inc: { sales: 1 } }),
    User.updateOne(
      { _id: pack.creator },
      { $inc: { totalEarnings: purchase.creatorPayout } }
    ),
    Transaction.create({
      user: pack.creator,
      kind: 'purchase',
      amount: purchase.creatorPayout,
      currency: purchase.currency,
      provider: 'internal',
      providerRef: `dev-${purchase._id}`,
      relatedPurchase: purchase._id,
      description: 'Pack sale (DEV mock)',
    }),
  ]);

  res.status(201).json({ message: 'Mock purchase complete', purchase });
});

// Packs the caller has bought
exports.myOwned = asyncHandler(async (req, res) => {
  const purchases = await Purchase.find({
    buyer: req.user._id,
    pack: { $exists: true },
    status: 'paid',
  })
    .sort({ createdAt: -1 })
    .populate({
      path: 'pack',
      populate: { path: 'creator', select: 'name avatar isVerified' },
    })
    .lean();

  res.json({
    items: purchases
      .filter((p) => p.pack)
      .map((p) => ({ ...p.pack, purchasedAt: p.createdAt })),
  });
});
