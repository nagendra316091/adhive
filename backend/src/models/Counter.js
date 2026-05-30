const mongoose = require('mongoose');

// Atomic sequence generator. One document per logical counter.
//
// Use case: invoice numbers must be unique + sequential for tax compliance
// (no skips, no duplicates). A naive count() approach has race conditions
// when two purchases land in the same millisecond — this guarantees
// strict monotonic IDs via $inc on a unique key.
const counterSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    seq: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Atomically increment + return the new value
counterSchema.statics.next = async function (key) {
  const doc = await this.findOneAndUpdate(
    { key },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return doc.seq;
};

module.exports = mongoose.model('Counter', counterSchema);
