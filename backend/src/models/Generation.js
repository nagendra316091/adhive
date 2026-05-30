const mongoose = require('mongoose');

// One row per AI generation call. Powers:
//   - usage meter / quota enforcement
//   - daily budget cap
//   - per-prompt analytics (how often a bought prompt is actually used)
//   - cost / latency observability
const generationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

    type: {
      type: String,
      enum: ['copy', 'image', 'caption', 'script', 'enhance'],
      required: true,
      index: true,
    },
    provider: {
      type: String,
      enum: ['openai', 'replicate', 'mock'],
      required: true,
    },
    model: String, // gpt-4o-mini, sdxl, flux-1-pro, etc.

    // Free-form input/output payloads — kept as Object so we can log any shape
    input: { type: mongoose.Schema.Types.Mixed },
    output: { type: mongoose.Schema.Types.Mixed },

    // Link back to a purchased prompt if the user clicked "Run this prompt in studio"
    promptUsed: { type: mongoose.Schema.Types.ObjectId, ref: 'AIPrompt', index: true },

    // Cost + tokens for observability + daily budget cap
    costCents: { type: Number, default: 0 },
    tokensUsed: { type: Number, default: 0 },
    latencyMs: { type: Number, default: 0 },

    status: {
      type: String,
      enum: ['success', 'failed', 'moderated'],
      default: 'success',
      index: true,
    },
    errorMessage: String,
  },
  { timestamps: true }
);

generationSchema.index({ user: 1, createdAt: -1 });
generationSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Generation', generationSchema);
