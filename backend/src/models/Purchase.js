const mongoose = require('mongoose');

const purchaseSchema = new mongoose.Schema(
  {
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    // Discriminator: what was bought. Exactly one of (ad, prompt) is set per row.
    kind: {
      type: String,
      enum: ['ad', 'prompt', 'pack'],
      default: 'ad',
      index: true,
    },
    ad: { type: mongoose.Schema.Types.ObjectId, ref: 'Ad', index: true },
    prompt: { type: mongoose.Schema.Types.ObjectId, ref: 'AIPrompt', index: true },
    pack: { type: mongoose.Schema.Types.ObjectId, ref: 'CampaignPack', index: true },

    creator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    pricePaid: { type: Number, required: true }, // cents
    currency: { type: String, default: 'USD' },
    license: String,
    provider: { type: String, enum: ['stripe', 'razorpay', 'free', 'dev'], default: 'stripe' },
    providerSessionId: String,
    providerPaymentIntentId: String,
    status: {
      type: String,
      enum: ['pending', 'paid', 'refunded', 'failed'],
      default: 'pending',
      index: true,
    },
    commissionRate: { type: Number, default: 0.15 }, // platform cut
    creatorPayout: Number, // cents
    downloadCount: { type: Number, default: 0 },
    lastDownloadedAt: Date,
    // Sequential, never-reused invoice number (e.g. INV-2026-000142)
    invoiceNumber: { type: String, unique: true, sparse: true },
    // Cached PDF URL once generated (Cloudinary in prod, /tmp in dev)
    invoiceUrl: String,
  },
  { timestamps: true }
);

// Partial unique indexes so a buyer can own the same item only once,
// but the constraint only applies when that field is present.
purchaseSchema.index(
  { buyer: 1, ad: 1 },
  { unique: true, partialFilterExpression: { ad: { $exists: true } } }
);
purchaseSchema.index(
  { buyer: 1, prompt: 1 },
  { unique: true, partialFilterExpression: { prompt: { $exists: true } } }
);
purchaseSchema.index(
  { buyer: 1, pack: 1 },
  { unique: true, partialFilterExpression: { pack: { $exists: true } } }
);

module.exports = mongoose.model('Purchase', purchaseSchema);
