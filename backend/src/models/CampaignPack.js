const mongoose = require('mongoose');

// An item inside a pack can be:
//  - 'ad'    → a reference to an existing Ad doc (refId set)
//  - 'prompt'→ a reference to an existing AIPrompt doc (refId set)
//  - 'file'  → a raw uploaded asset (fileUrl set, no refId)
const itemSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ['ad', 'prompt', 'file'], required: true },
    refId: { type: mongoose.Schema.Types.ObjectId }, // for kind=ad|prompt
    label: { type: String, required: true, maxlength: 140 },
    fileUrl: String, // for kind=file
    fileType: { type: String, enum: ['image', 'video', 'document', 'archive', 'other'], default: 'image' },
    fileSize: Number, // bytes
  },
  { _id: false }
);

// Denormalized summary used on the listing card (e.g. "12 posters, 6 reels")
const summaryRowSchema = new mongoose.Schema(
  {
    icon: { type: String, default: 'image' }, // lucide icon name resolved on the frontend
    label: { type: String, required: true, maxlength: 60 },
    count: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const campaignPackSchema = new mongoose.Schema(
  {
    creator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, unique: true, index: true },
    description: { type: String, maxlength: 5000, default: '' },

    industry: {
      type: String,
      enum: [
        'general',
        'healthcare',
        'restaurant',
        'real-estate',
        'fashion',
        'social-media',
        'fitness',
        'salon-spa',
        'local-business',
        'ecommerce',
        'education',
        'finance',
        'travel',
        'ai-generated',
      ],
      required: true,
      index: true,
    },

    items: { type: [itemSchema], default: [] },
    coverImage: { type: String, required: true },
    contentSummary: { type: [summaryRowSchema], default: [] },

    // Pricing
    price: { type: Number, required: true, min: 0 }, // USD cents
    currency: { type: String, default: 'USD' },
    license: {
      type: String,
      enum: ['personal', 'commercial', 'extended'],
      default: 'commercial',
    },

    // Moderation
    status: {
      type: String,
      enum: ['draft', 'pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    rejectionReason: String,

    // Discovery / monetization flags
    isFeatured: { type: Boolean, default: false, index: true },
    isTrending: { type: Boolean, default: false, index: true },
    badge: { type: String, enum: ['Bestseller', 'Trending', 'New', ''], default: '' },

    // Denormalized stats
    sales: { type: Number, default: 0 },
    views: { type: Number, default: 0 },
    avgRating: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

campaignPackSchema.index({ title: 'text', description: 'text' });

campaignPackSchema.pre('save', function (next) {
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

module.exports = mongoose.model('CampaignPack', campaignPackSchema);
