const mongoose = require('mongoose');

const assetSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: String,
    type: { type: String, enum: ['image', 'video', 'file'], default: 'image' },
    format: String,
    width: Number,
    height: Number,
    bytes: Number,
  },
  { _id: false }
);

const adSchema = new mongoose.Schema(
  {
    creator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, unique: true, index: true },
    description: { type: String, required: true, maxlength: 5000 },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    industry: {
      type: String,
      enum: [
        'general',
        'healthcare',
        'restaurant',
        'real-estate',
        'fashion',
        'social-media',
        'ai-generated',
        'ecommerce',
        'fitness',
        'education',
        'finance',
        'travel',
      ],
      default: 'general',
      index: true,
    },
    type: {
      type: String,
      enum: ['image', 'video', 'reel', 'poster', 'canva', 'psd', 'zip', 'ai-prompt-pack', 'campaign'],
      required: true,
      index: true,
    },
    tags: [{ type: String, lowercase: true, trim: true }],
    previews: [assetSchema], // public preview thumbnails
    blurredPreview: { type: String, default: '' }, // locked preview shown to non-buyers
    assets: [assetSchema], // gated; only delivered to buyers/subscribers
    price: { type: Number, required: true, min: 0 }, // USD cents
    currency: { type: String, default: 'USD' },
    license: {
      type: String,
      enum: ['personal', 'commercial', 'extended', 'exclusive'],
      default: 'commercial',
    },
    accessTier: {
      type: String,
      enum: ['free', 'paid', 'subscription'],
      default: 'paid',
      index: true,
    },
    minPlan: { type: String, enum: ['free', 'basic', 'pro', 'agency'], default: 'free' },
    // discovery + monetization
    isFeatured: { type: Boolean, default: false, index: true },
    isTrending: { type: Boolean, default: false, index: true },
    isAiGenerated: { type: Boolean, default: false, index: true },
    aiPromptIncluded: { type: Boolean, default: false },
    // moderation
    status: {
      type: String,
      enum: ['draft', 'pending', 'approved', 'rejected', 'archived'],
      default: 'pending',
      index: true,
    },
    rejectionReason: String,
    // stats
    views: { type: Number, default: 0 },
    purchases: { type: Number, default: 0 },
    avgRating: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
    favoritesCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

adSchema.index({ title: 'text', description: 'text', tags: 'text' });

adSchema.pre('save', function (next) {
  if (this.isModified('title') || !this.slug) {
    this.slug =
      this.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')
        .slice(0, 80) +
      '-' +
      this._id.toString().slice(-6);
  }
  next();
});

module.exports = mongoose.model('Ad', adSchema);
