const mongoose = require('mongoose');

const savedItemSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    ad: { type: mongoose.Schema.Types.ObjectId, ref: 'Ad', required: true },
  },
  { timestamps: true }
);
savedItemSchema.index({ user: 1, ad: 1 }, { unique: true });

module.exports = mongoose.model('SavedItem', savedItemSchema);
