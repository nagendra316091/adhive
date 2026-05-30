const mongoose = require('mongoose');

// Append-only log of administrative actions. One row per write performed
// by an admin (or system actor) — captured by `middleware/audit.js` for
// the admin routes. Snapshots before/after state so we can answer:
//   - who did what + when
//   - what changed
//   - undo if needed (manual ops, not automatic)
//
// Indexes are tuned for the common access pattern: "show me the last N
// actions, optionally filtered by admin or target."
const auditLogSchema = new mongoose.Schema(
  {
    admin: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // e.g. 'user.ban', 'prompt.approve', 'pack.reject', 'verification.approve'
    action: { type: String, required: true, index: true },
    // Free-form target reference, usually 'collection:id' so we can search
    target: { type: String, index: true },
    // Snapshot of the relevant fields BEFORE the change; null when the
    // action created the record from scratch.
    before: { type: mongoose.Schema.Types.Mixed },
    // Snapshot AFTER the change; null when the action deleted the record.
    after: { type: mongoose.Schema.Types.Mixed },
    // Any extra context — reject reason, ban duration, etc.
    meta: { type: mongoose.Schema.Types.Mixed },
    // Best-effort IP from x-forwarded-for / req.ip
    ip: String,
    userAgent: String,
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
