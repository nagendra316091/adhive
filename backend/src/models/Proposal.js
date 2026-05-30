const mongoose = require('mongoose');

const milestoneDraftSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, maxlength: 140 },
    description: { type: String, maxlength: 2000 },
    amount: { type: Number, required: true, min: 0 }, // cents
    daysAfterStart: { type: Number, min: 0, default: 0 },
  },
  { _id: false }
);

// A creator's pitch against a Brief. Includes a milestone breakdown that
// becomes real Milestone documents when the buyer accepts the proposal.
const proposalSchema = new mongoose.Schema(
  {
    brief: { type: mongoose.Schema.Types.ObjectId, ref: 'Brief', required: true, index: true },
    creator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    message: { type: String, required: true, maxlength: 5000 },

    totalPrice: { type: Number, required: true, min: 0 }, // cents
    currency: { type: String, default: 'USD' },
    estimatedDays: { type: Number, required: true, min: 1 },

    // Milestone breakdown as proposed — buyer can see this before accepting.
    // On accept, we mirror each entry into a real Milestone document.
    milestones: { type: [milestoneDraftSchema], default: [] },

    status: {
      type: String,
      enum: ['submitted', 'accepted', 'rejected', 'withdrawn'],
      default: 'submitted',
      index: true,
    },
  },
  { timestamps: true }
);

// One proposal per (brief, creator) — can be withdrawn + resubmitted by
// removing the old row first.
proposalSchema.index({ brief: 1, creator: 1 }, { unique: true });

proposalSchema.pre('save', function (next) {
  if (this.milestones && this.milestones.length) {
    const sum = this.milestones.reduce((a, m) => a + m.amount, 0);
    if (sum !== this.totalPrice) {
      return next(
        new Error(
          `milestone amounts (${sum}) must sum to totalPrice (${this.totalPrice})`
        )
      );
    }
  }
  next();
});

module.exports = mongoose.model('Proposal', proposalSchema);
