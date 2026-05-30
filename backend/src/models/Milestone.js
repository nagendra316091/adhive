const mongoose = require('mongoose');

const deliverableSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    label: String,
    submittedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);
const revisionSchema = new mongoose.Schema(
  {
    note: { type: String, required: true, maxlength: 2000 },
    requestedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

// A single payment milestone in an accepted Proposal. Holds escrow state +
// deliverables + revision requests. The status transitions are the heart
// of the hiring flow:
//
//   pending → funded → submitted → approved → released
//                            └──→ revisions-requested → submitted ...
const milestoneSchema = new mongoose.Schema(
  {
    brief: { type: mongoose.Schema.Types.ObjectId, ref: 'Brief', required: true, index: true },
    proposal: { type: mongoose.Schema.Types.ObjectId, ref: 'Proposal', required: true, index: true },
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    creator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    order: { type: Number, default: 0 }, // 0-indexed within the proposal
    title: { type: String, required: true, maxlength: 140 },
    description: { type: String, maxlength: 2000 },
    amount: { type: Number, required: true, min: 0 }, // cents
    currency: { type: String, default: 'INR' },
    daysAfterStart: { type: Number, default: 0 },

    status: {
      type: String,
      enum: [
        'pending',              // not yet funded
        'funded',               // buyer paid, escrow held — creator can start
        'submitted',            // creator delivered, awaiting buyer review
        'revisions-requested',  // buyer asked for changes; back to submitted on next submit
        'approved',             // buyer accepted; payout will release
        'released',             // payout transferred to creator (or dev: marked released)
        'cancelled',            // refunded to buyer
      ],
      default: 'pending',
      index: true,
    },

    // Escrow / payment refs
    fundedAt: Date,
    submittedAt: Date,
    approvedAt: Date,
    releasedAt: Date,
    cancelledAt: Date,
    // Stripe Payment Intent that holds escrow funds (null in dev mode)
    stripePaymentIntentId: String,
    provider: { type: String, enum: ['stripe', 'razorpay', 'dev'], default: 'dev' },

    // Commission tracking — snapshotted at release so changing the platform
    // rate later doesn't rewrite history.
    commissionRate: { type: Number, default: 0.15 },
    commissionAmount: Number,
    creatorPayout: Number,

    // Creator's submitted work for this milestone
    deliverables: { type: [deliverableSchema], default: [] },
    // Buyer's revision asks
    revisionRequests: { type: [revisionSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Milestone', milestoneSchema);
