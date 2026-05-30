const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: [
        'purchase', 'review', 'hire', 'message', 'system', 'payout', 'subscription',
        // Phase 3 hiring lifecycle
        'proposal-received', 'proposal-accepted', 'proposal-rejected',
        'milestone-funded', 'milestone-submitted', 'milestone-revision', 'milestone-released',
        // Phase 5 chat
        'message-new',
        // Phase 1+2 marketplace
        'sale',
      ],
      required: true,
    },
    title: { type: String, required: true },
    body: String,
    link: String,
    read: { type: Boolean, default: false, index: true },
    meta: { type: mongoose.Schema.Types.Mixed },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Notification', notificationSchema);
