const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    plan: { type: String, enum: ['free', 'basic', 'pro', 'agency'], required: true },
    billingCycle: { type: String, enum: ['monthly', 'yearly'], default: 'monthly' },
    stripeSubscriptionId: String,
    stripeCustomerId: String,
    status: {
      type: String,
      enum: ['active', 'past_due', 'canceled', 'incomplete', 'trialing'],
      default: 'incomplete',
      index: true,
    },
    currentPeriodEnd: Date,
    cancelAtPeriodEnd: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Subscription', subscriptionSchema);
