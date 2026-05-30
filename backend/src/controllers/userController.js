const User = require('../models/User');
const Ad = require('../models/Ad');
const Follow = require('../models/Follow');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

exports.getPublicProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).lean();
  if (!user) throw new ApiError(404, 'User not found');
  delete user.password;
  delete user.email;
  const [ads, isFollowing] = await Promise.all([
    Ad.find({ creator: user._id, status: 'approved' })
      .sort({ createdAt: -1 })
      .limit(24)
      .select('title slug previews price avgRating purchases')
      .lean(),
    req.user
      ? Follow.exists({ follower: req.user._id, following: user._id })
      : Promise.resolve(null),
  ]);
  res.json({ user, portfolio: ads, isFollowing: !!isFollowing });
});

exports.updateMe = asyncHandler(async (req, res) => {
  const fields = ['name', 'bio', 'headline', 'location', 'city', 'pincode', 'country', 'phone', 'socials', 'skills'];
  const update = {};
  for (const f of fields) if (req.body[f] !== undefined) update[f] = req.body[f];
  // Skills may arrive as a comma-separated string via multipart form
  if (typeof update.skills === 'string') {
    update.skills = update.skills.split(',').map((s) => s.trim()).filter(Boolean);
  }
  // Socials may arrive as JSON string in multipart form
  if (typeof update.socials === 'string') {
    try { update.socials = JSON.parse(update.socials); } catch { /* ignore */ }
  }
  // Normalize country to uppercase 2-letter ISO
  if (update.country) update.country = String(update.country).toUpperCase().slice(0, 2);
  if (req.file) update.avatar = req.file.path;
  const user = await User.findByIdAndUpdate(req.user._id, update, { new: true });
  res.json({ user: user.toPublicJSON() });
});

exports.follow = asyncHandler(async (req, res) => {
  if (String(req.user._id) === req.params.id) throw new ApiError(400, "Can't follow yourself");
  const target = await User.findById(req.params.id);
  if (!target) throw new ApiError(404, 'User not found');
  const existing = await Follow.findOne({ follower: req.user._id, following: target._id });
  if (existing) {
    await existing.deleteOne();
    await Promise.all([
      User.updateOne({ _id: target._id }, { $inc: { followersCount: -1 } }),
      User.updateOne({ _id: req.user._id }, { $inc: { followingCount: -1 } }),
    ]);
    return res.json({ following: false });
  }
  await Follow.create({ follower: req.user._id, following: target._id });
  await Promise.all([
    User.updateOne({ _id: target._id }, { $inc: { followersCount: 1 } }),
    User.updateOne({ _id: req.user._id }, { $inc: { followingCount: 1 } }),
  ]);
  res.json({ following: true });
});

exports.creatorAnalytics = asyncHandler(async (req, res) => {
  const creatorId = req.user._id;
  const [adCount, totalViews, totalPurchases, topAds] = await Promise.all([
    Ad.countDocuments({ creator: creatorId }),
    Ad.aggregate([{ $match: { creator: creatorId } }, { $group: { _id: null, v: { $sum: '$views' } } }]),
    Ad.aggregate([{ $match: { creator: creatorId } }, { $group: { _id: null, p: { $sum: '$purchases' } } }]),
    Ad.find({ creator: creatorId })
      .sort({ purchases: -1, views: -1 })
      .limit(5)
      .select('title purchases views avgRating'),
  ]);
  res.json({
    adCount,
    views: totalViews[0]?.v || 0,
    purchases: totalPurchases[0]?.p || 0,
    earnings: req.user.totalEarnings,
    topAds,
  });
});

exports.listCreators = asyncHandler(async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 12, 60);
  const filter = { role: 'user', isBanned: { $ne: true } };
  // Optional ?q= search for global typeahead (case-insensitive name/headline match)
  if (req.query.q) {
    const re = new RegExp(req.query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: re }, { headline: re }];
  }
  const creators = await User.find(filter)
    .sort({ avgRating: -1, followersCount: -1 })
    .limit(limit)
    .select('name avatar bio headline isVerified avgRating followersCount role');
  res.json({ items: creators });
});
