const mongoose = require('mongoose');

const hireRequestSchema = new mongoose.Schema(
  {
    client: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    creator: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    projectTitle: { type: String, required: true },
    brief: { type: String, required: true, maxlength: 5000 },
    budget: { type: Number, required: true }, // cents
    currency: { type: String, default: 'USD' },
    deadline: Date,
    status: {
      type: String,
      enum: ['pending', 'accepted', 'declined', 'in_progress', 'delivered', 'completed', 'cancelled'],
      default: 'pending',
      index: true,
    },
    attachments: [{ url: String, name: String }],
  },
  { timestamps: true }
);

module.exports = mongoose.model('HireRequest', hireRequestSchema);
