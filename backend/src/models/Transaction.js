const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    kind: {
      type: String,
      enum: ['purchase', 'subscription', 'payout', 'refund', 'commission'],
      required: true,
    },
    amount: { type: Number, required: true }, // cents, signed
    currency: { type: String, default: 'USD' },
    provider: { type: String, enum: ['stripe', 'razorpay', 'internal'], default: 'stripe' },
    providerRef: String,
    relatedAd: { type: mongoose.Schema.Types.ObjectId, ref: 'Ad' },
    relatedPurchase: { type: mongoose.Schema.Types.ObjectId, ref: 'Purchase' },
    description: String,
    status: { type: String, enum: ['pending', 'completed', 'failed'], default: 'completed' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Transaction', transactionSchema);
