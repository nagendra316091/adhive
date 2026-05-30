const mongoose = require('mongoose');
const Ad = require('../models/Ad');
const Purchase = require('../models/Purchase');
const SavedItem = require('../models/SavedItem');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// Strip private assets from an ad unless requester is owner / has purchased / has matching subscription.
function sanitizeAd(adDoc, viewer, owns = false) {
  const ad = adDoc.toObject ? adDoc.toObject() : adDoc;
  const isOwner = viewer && String(ad.creator?._id || ad.creator) === String(viewer._id);
  const isAdmin = viewer?.role === 'admin';
  if (owns || isOwner || isAdmin) return ad;
  // Hide gated assets — keep only previews + blurred preview
  delete ad.assets;
  return ad;
}

exports.listAds = asyncHandler(async (req, res) => {
  const { q, category, industry, type, minPrice, maxPrice, rating, creator, sort, page, limit } = req.query;

  const filter = { status: 'approved' };
  if (q) filter.$text = { $search: q };
  if (category) filter.category = category;
  if (industry) filter.industry = industry;
  if (type) filter.type = type;
  if (creator) filter.creator = creator;
  if (rating) filter.avgRating = { $gte: rating };
  // Empty-string price params (e.g. ?minPrice=) must be ignored, not treated
  // as a literal '' against the numeric `price` field (which matches nothing).
  const minP = minPrice !== undefined && minPrice !== '' ? Number(minPrice) : undefined;
  const maxP = maxPrice !== undefined && maxPrice !== '' ? Number(maxPrice) : undefined;
  if (Number.isFinite(minP) || Number.isFinite(maxP)) {
    filter.price = {};
    if (Number.isFinite(minP)) filter.price.$gte = minP;
    if (Number.isFinite(maxP)) filter.price.$lte = maxP;
  }

  const sortMap = {
    newest: { createdAt: -1 },
    trending: { views: -1, purchases: -1 },
    'top-rated': { avgRating: -1, ratingCount: -1 },
    'price-asc': { price: 1 },
    'price-desc': { price: -1 },
  };
  const sortBy = sortMap[sort] || sortMap.newest;

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Ad.find(filter)
      .sort(sortBy)
      .skip(skip)
      .limit(limit)
      .populate('creator', 'name avatar isVerified avgRating')
      .populate('category', 'name slug')
      .lean(),
    Ad.countDocuments(filter),
  ]);

  res.json({
    items: items.map((a) => sanitizeAd(a, req.user)),
    page,
    limit,
    total,
    pages: Math.ceil(total / limit),
  });
});

exports.getAd = asyncHandler(async (req, res) => {
  const ad = await Ad.findById(req.params.id)
    .populate('creator', 'name avatar bio isVerified avgRating socials')
    .populate('category', 'name slug');
  if (!ad) throw new ApiError(404, 'Ad not found');

  Ad.updateOne({ _id: ad._id }, { $inc: { views: 1 } }).catch(() => {});

  let owns = false;
  if (req.user) {
    const p = await Purchase.findOne({ buyer: req.user._id, ad: ad._id, status: 'paid' });
    owns = !!p;
  }

  res.json({ ad: sanitizeAd(ad, req.user, owns), owns });
});

exports.createAd = asyncHandler(async (req, res) => {
  const files = req.files || {};
  const previewFiles = files.previews || [];
  const assetFiles = files.assets || [];

  if (!previewFiles.length) throw new ApiError(400, 'At least one preview image is required');

  const toAsset = (f) => ({
    url: f.path,
    publicId: f.filename,
    type: f.mimetype.startsWith('video/') ? 'video' : f.mimetype.startsWith('image/') ? 'image' : 'file',
    format: f.mimetype,
    bytes: f.size,
    width: f.width,
    height: f.height,
  });

  const ad = await Ad.create({
    ...req.body,
    creator: req.user._id,
    previews: previewFiles.map(toAsset),
    assets: assetFiles.map(toAsset),
    blurredPreview: previewFiles[0].path, // frontend applies blur CSS
    // auto-approve admin uploads; everything else needs moderation
    status: req.user.role === 'admin' ? 'approved' : 'pending',
  });

  res.status(201).json({ ad });
});

exports.updateAd = asyncHandler(async (req, res) => {
  const ad = await Ad.findById(req.params.id);
  if (!ad) throw new ApiError(404, 'Ad not found');
  if (String(ad.creator) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new ApiError(403, 'Not allowed');
  }
  Object.assign(ad, req.body);
  await ad.save();
  res.json({ ad });
});

exports.deleteAd = asyncHandler(async (req, res) => {
  const ad = await Ad.findById(req.params.id);
  if (!ad) throw new ApiError(404, 'Ad not found');
  if (String(ad.creator) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new ApiError(403, 'Not allowed');
  }
  await ad.deleteOne();
  res.json({ message: 'Deleted' });
});

exports.trending = asyncHandler(async (_req, res) => {
  const ads = await Ad.find({ status: 'approved' })
    .sort({ views: -1, purchases: -1 })
    .limit(12)
    .populate('creator', 'name avatar isVerified')
    .lean();
  res.json({ items: ads.map((a) => sanitizeAd(a, null)) });
});

exports.featured = asyncHandler(async (_req, res) => {
  const ads = await Ad.find({ status: 'approved', isFeatured: true })
    .limit(12)
    .populate('creator', 'name avatar isVerified')
    .lean();
  res.json({ items: ads.map((a) => sanitizeAd(a, null)) });
});

exports.download = asyncHandler(async (req, res) => {
  const ad = await Ad.findById(req.params.id);
  if (!ad) throw new ApiError(404, 'Ad not found');
  const isOwner = String(ad.creator) === String(req.user._id);
  let allowed = isOwner || req.user.role === 'admin' || ad.accessTier === 'free';

  if (!allowed) {
    const purchase = await Purchase.findOne({ buyer: req.user._id, ad: ad._id, status: 'paid' });
    if (purchase) {
      allowed = true;
      purchase.downloadCount += 1;
      purchase.lastDownloadedAt = new Date();
      await purchase.save();
    }
  }

  if (!allowed) throw new ApiError(402, 'Purchase required');
  res.json({ assets: ad.assets });
});

exports.toggleSave = asyncHandler(async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) throw new ApiError(400, 'Invalid id');
  const existing = await SavedItem.findOne({ user: req.user._id, ad: req.params.id });
  if (existing) {
    await existing.deleteOne();
    await Ad.updateOne({ _id: req.params.id }, { $inc: { favoritesCount: -1 } });
    return res.json({ saved: false });
  }
  await SavedItem.create({ user: req.user._id, ad: req.params.id });
  await Ad.updateOne({ _id: req.params.id }, { $inc: { favoritesCount: 1 } });
  res.json({ saved: true });
});

exports.mySavedAds = asyncHandler(async (req, res) => {
  const items = await SavedItem.find({ user: req.user._id })
    .populate({ path: 'ad', populate: { path: 'creator', select: 'name avatar isVerified' } })
    .lean();
  res.json({ items: items.map((i) => sanitizeAd(i.ad, req.user)) });
});
