const mongoose = require('mongoose');

const deliverableSchema = new mongoose.Schema(
  {
    label: { type: String, required: true },
    type: String,
  },
  { _id: false }
);
const attachmentSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    label: String,
  },
  { _id: false }
);

// A buyer-posted hiring brief. Creators submit Proposals against it.
// Once a proposal is accepted, the brief transitions to in-progress and
// Milestone records are spawned from the accepted proposal.
const briefSchema = new mongoose.Schema(
  {
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    slug: { type: String, unique: true, index: true },
    brief: { type: String, required: true, maxlength: 8000 }, // markdown supported

    industry: {
      type: String,
      enum: [
        'general', 'healthcare', 'restaurant', 'real-estate', 'fashion',
        'social-media', 'fitness', 'salon-spa', 'local-business', 'ecommerce',
        'education', 'finance', 'travel', 'ai-generated',
      ],
      default: 'general',
      index: true,
    },

    budget: {
      min: { type: Number, required: true, min: 0 }, // cents
      max: { type: Number, required: true, min: 0 }, // cents
      currency: { type: String, default: 'USD' },
    },
    deadline: Date,
    deliverables: { type: [deliverableSchema], default: [] },
    attachments: { type: [attachmentSchema], default: [] },

    status: {
      type: String,
      enum: ['open', 'proposals-in', 'hired', 'in-progress', 'completed', 'cancelled', 'disputed'],
      default: 'open',
      index: true,
    },
    hiredCreator: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    hiredProposal: { type: mongoose.Schema.Types.ObjectId, ref: 'Proposal' },

    visibility: { type: String, enum: ['public', 'private'], default: 'public', index: true },
    // For private briefs — only these creators see + can apply
    invitedCreators: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

    // Denormalized counters (avoid counting proposals on every list query)
    proposalCount: { type: Number, default: 0 },
    views: { type: Number, default: 0 },
  },
  { timestamps: true }
);

briefSchema.index({ title: 'text', brief: 'text' });

briefSchema.pre('save', function (next) {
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
  // budget.max must be >= budget.min
  if (this.budget && this.budget.max < this.budget.min) {
    return next(new Error('budget.max must be >= budget.min'));
  }
  next();
});

module.exports = mongoose.model('Brief', briefSchema);
