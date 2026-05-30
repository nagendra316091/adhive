const Review = require('../models/Review');
const Ad = require('../models/Ad');
const Purchase = require('../models/Purchase');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

async function recomputeAdRating(adId) {
  const agg = await Review.aggregate([
    { $match: { ad: new (require('mongoose').Types.ObjectId)(String(adId)) } },
    { $group: { _id: '$ad', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  const r = agg[0] || { avg: 0, count: 0 };
  await Ad.updateOne({ _id: adId }, { avgRating: Math.round(r.avg * 10) / 10, ratingCount: r.count });
}

exports.createReview = asyncHandler(async (req, res) => {
  const { adId, rating, comment } = req.body;
  // Require purchase before review
  const owns = await Purchase.exists({ buyer: req.user._id, ad: adId, status: 'paid' });
  if (!owns) throw new ApiError(403, 'You must purchase this ad before reviewing it');
  const review = await Review.findOneAndUpdate(
    { ad: adId, reviewer: req.user._id },
    { ad: adId, reviewer: req.user._id, rating, comment },
    { upsert: true, new: true }
  );
  await recomputeAdRating(adId);
  res.status(201).json({ review });
});

exports.listForAd = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ ad: req.params.adId })
    .sort({ createdAt: -1 })
    .populate('reviewer', 'name avatar');
  res.json({ items: reviews });
});

exports.deleteReview = asyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id);
  if (!review) throw new ApiError(404, 'Review not found');
  if (String(review.reviewer) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new ApiError(403, 'Not allowed');
  }
  const adId = review.ad;
  await review.deleteOne();
  await recomputeAdRating(adId);
  res.json({ message: 'Deleted' });
});
