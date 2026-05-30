const mongoose = require('mongoose');

// Creator KYC submission. One row per user. The admin queue lists rows in
// `pending` status; on approve we flip the User's `isVerified` flag so the
// blue badge appears on their profile + cards.
const verificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },

    status: {
      type: String,
      enum: ['unsubmitted', 'pending', 'approved', 'rejected'],
      default: 'unsubmitted',
      index: true,
    },

    // What the creator submits
    legalName: String,
    country: String,
    // ID document — in production this points at an authenticated Cloudinary
    // folder. The admin gets a short-lived signed URL via a separate endpoint
    // so the raw URL never lands in general API responses.
    idDocumentUrl: String,
    portfolioUrls: [{ type: String }],
    // Free-form pitch about why they should be verified
    pitch: { type: String, maxlength: 2000 },

    // Admin's notes + review record
    notes: String,
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    rejectionReason: String,
  },
  { timestamps: true }
);

module.exports = mongoose.model('Verification', verificationSchema);
