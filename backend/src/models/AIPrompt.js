const mongoose = require('mongoose');

const aiPromptSchema = new mongoose.Schema(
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

    // The actual prompt text — GATED. Never returned in responses unless caller has unlocked it.
    promptText: { type: String, required: true, maxlength: 8000 },
    // Public preview shown to non-buyers (first chunk + "...").
    // Auto-filled from promptText by the pre('save') hook if omitted.
    previewText: { type: String, maxlength: 600, default: '' },

    tool: {
      type: String,
      enum: ['chatgpt', 'midjourney', 'kling', 'runway', 'canva-ai', 'sora', 'other'],
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: ['image', 'video', 'copy', 'hashtags', 'storyboard'],
      required: true,
      index: true,
    },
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
        'salon-spa',
        'local-business',
      ],
      default: 'general',
      index: true,
    },
    difficulty: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced'],
      default: 'intermediate',
    },
    tags: [{ type: String, lowercase: true, trim: true }],

    // Example outputs (Cloudinary URLs) — shown to all viewers
    exampleOutputs: [
      {
        url: { type: String, required: true },
        type: { type: String, enum: ['image', 'video'], default: 'image' },
        caption: String,
        _id: false,
      },
    ],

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

    // Denormalized stats
    sales: { type: Number, default: 0 },
    views: { type: Number, default: 0 },
    avgRating: { type: Number, default: 0 },
    ratingCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Full-text search across title, description, tags
aiPromptSchema.index({ title: 'text', description: 'text', tags: 'text' });

// Slug generation — mirrors Ad model pattern
aiPromptSchema.pre('save', function (next) {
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
  // Auto-generate previewText if not supplied: first 60 chars of promptText + ellipsis
  if (!this.previewText && this.promptText) {
    this.previewText = this.promptText.slice(0, 60).trim() + '...';
  }
  next();
});

module.exports = mongoose.model('AIPrompt', aiPromptSchema);
