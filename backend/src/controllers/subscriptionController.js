const Subscription = require('../models/Subscription');
const asyncHandler = require('../utils/asyncHandler');

exports.mySubscription = asyncHandler(async (req, res) => {
  const sub = await Subscription.findOne({ user: req.user._id, status: { $in: ['active', 'trialing'] } });
  res.json({ subscription: sub });
});

exports.listPlans = (_req, res) => {
  res.json({
    plans: [
      { id: 'free', name: 'Free', price: 0, features: ['Browse marketplace', 'Save 5 favorites', 'Buy single ads'] },
      { id: 'basic', name: 'Basic', price: 999, billing: 'monthly', features: ['Everything in Free', 'Unlimited favorites', '10 premium downloads/mo', 'Standard license'] },
      { id: 'pro', name: 'Pro', price: 2999, billing: 'monthly', features: ['Everything in Basic', 'Unlimited premium downloads', 'Commercial license', 'AI prompt packs included'] },
      { id: 'agency', name: 'Agency', price: 9999, billing: 'monthly', features: ['Everything in Pro', '5 team seats', 'Extended license', 'Priority support', 'Featured listings'] },
    ],
  });
};
