const mongoose = require('mongoose');

// One row per creator payout. Created by the weekly payout runner; persists
// the transfer reference + the set of purchases that funded it so we can
// regenerate statements/invoices and reconcile against the provider later.
const payoutSchema = new mongoose.Schema(
  {
    creator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true, min: 0 }, // cents (creator's take, net of commission)
    currency: { type: String, default: 'INR' },
    weekRange: {
      start: { type: Date, required: true },
      end: { type: Date, required: true },
    },

    // Transfer provider + reference. 'dev' = mock provider (no real money moved).
    provider: { type: String, enum: ['stripe', 'razorpay', 'dev'], default: 'dev' },
    providerRef: String,                  // Stripe transfer id, Razorpay payout id, etc.

    // Purchases that funded this payout — used for the line-item statement
    purchases: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Purchase' }],

    // Same sequential-invoice pattern as Purchase
    invoiceNumber: { type: String, unique: true, sparse: true },
    invoiceUrl: String, // Cloudinary URL once generated + cached

    status: {
      type: String,
      enum: ['pending', 'processing', 'paid', 'failed'],
      default: 'pending',
      index: true,
    },
    failureReason: String,
  },
  { timestamps: true }
);

module.exports = mongoose.model('Payout', payoutSchema);
