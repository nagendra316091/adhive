const Purchase = require('../models/Purchase');
const asyncHandler = require('../utils/asyncHandler');

exports.myPurchases = asyncHandler(async (req, res) => {
  const items = await Purchase.find({ buyer: req.user._id, status: 'paid' })
    .populate({ path: 'ad', select: 'title previews price slug type' })
    .populate('creator', 'name avatar')
    .sort({ createdAt: -1 });
  res.json({ items });
});

exports.creatorSales = asyncHandler(async (req, res) => {
  const items = await Purchase.find({ creator: req.user._id, status: 'paid' })
    .populate({ path: 'ad', select: 'title previews price slug' })
    .populate('buyer', 'name avatar')
    .sort({ createdAt: -1 });
  res.json({ items });
});
