const Brief = require('../models/Brief');
const Milestone = require('../models/Milestone');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const { notify, fromReq } = require('../services/notificationService');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// Internal: bump the brief to in-progress on first funded milestone, and to
// completed when every milestone is released.
async function syncBriefStatus(briefId) {
  const milestones = await Milestone.find({ brief: briefId }).select('status').lean();
  if (!milestones.length) return;
  const allReleased = milestones.every((m) => m.status === 'released' || m.status === 'cancelled');
  const anyActive = milestones.some((m) =>
    ['funded', 'submitted', 'revisions-requested', 'approved'].includes(m.status)
  );
  let next = null;
  if (allReleased) next = 'completed';
  else if (anyActive) next = 'in-progress';
  if (next) {
    await Brief.updateOne({ _id: briefId }, { status: next });
  }
}

// Buyer/creator can both view a milestone (it's their shared workspace)
function assertParticipant(milestone, user) {
  const isBuyer = String(milestone.buyer) === String(user._id);
  const isCreator = String(milestone.creator) === String(user._id);
  const isAdmin = user.role === 'admin';
  if (!isBuyer && !isCreator && !isAdmin) {
    throw new ApiError(403, 'Not a participant on this milestone');
  }
  return { isBuyer, isCreator, isAdmin };
}

exports.getMilestone = asyncHandler(async (req, res) => {
  const milestone = await Milestone.findById(req.params.id)
    .populate('buyer', 'name avatar')
    .populate('creator', 'name avatar headline avgRating');
  if (!milestone) throw new ApiError(404, 'Milestone not found');
  assertParticipant(milestone, req.user);
  res.json({ milestone });
});

// All milestones on a brief — both sides of the engagement can view
exports.listForBrief = asyncHandler(async (req, res) => {
  const brief = await Brief.findById(req.params.briefId);
  if (!brief) throw new ApiError(404, 'Brief not found');
  const isBuyer = String(brief.buyer) === String(req.user._id);
  const isCreator =
    brief.hiredCreator && String(brief.hiredCreator) === String(req.user._id);
  const isAdmin = req.user.role === 'admin';
  if (!isBuyer && !isCreator && !isAdmin) {
    throw new ApiError(403, 'Not a participant on this brief');
  }

  const items = await Milestone.find({ brief: brief._id })
    .sort({ order: 1 })
    .lean();
  res.json({ items });
});

// Fund a milestone (move escrow). Production: creates a Stripe PaymentIntent.
// Dev: just transitions status, records an internal Transaction.
exports.fundMilestone = asyncHandler(async (req, res) => {
  const milestone = await Milestone.findById(req.params.id);
  if (!milestone) throw new ApiError(404, 'Milestone not found');
  const { isBuyer } = assertParticipant(milestone, req.user);
  if (!isBuyer) throw new ApiError(403, 'Only the buyer can fund a milestone');
  if (milestone.status !== 'pending') {
    throw new ApiError(400, `Cannot fund a milestone in status '${milestone.status}'`);
  }

  // PROD path: would create stripe.paymentIntents.create({ amount, currency,
  // application_fee_amount, transfer_data: { destination: creatorStripeAcct }})
  // and confirm via the frontend. For Phase 3 dev, mark funded directly.
  if (process.env.NODE_ENV === 'production' && !req.body.devBypass) {
    throw new ApiError(501, 'Real Stripe funding not yet wired — see Phase 7');
  }

  milestone.status = 'funded';
  milestone.fundedAt = new Date();
  milestone.provider = 'dev';
  milestone.stripePaymentIntentId = `dev-pi-${milestone._id}`;
  await milestone.save();

  await Transaction.create({
    user: milestone.buyer,
    kind: 'purchase',
    amount: -milestone.amount,
    currency: milestone.currency,
    provider: 'internal',
    providerRef: `dev-escrow-${milestone._id}`,
    description: `Escrow: ${milestone.title} (DEV)`,
  });

  await syncBriefStatus(milestone.brief);

  // Tell the creator their escrow is funded — they can start work
  notify(fromReq(req), {
    user: milestone.creator,
    type: 'milestone-funded',
    title: 'Milestone funded — you can start',
    body: `${milestone.title} ($${(milestone.amount / 100).toFixed(0)} in escrow)`,
    link: `/hire/milestones/${milestone._id}`,
    meta: { milestoneId: milestone._id, briefId: milestone.brief },
  });

  res.json({ milestone });
});

// Creator submits deliverables for review
exports.submitMilestone = asyncHandler(async (req, res) => {
  const milestone = await Milestone.findById(req.params.id);
  if (!milestone) throw new ApiError(404, 'Milestone not found');
  const { isCreator } = assertParticipant(milestone, req.user);
  if (!isCreator) throw new ApiError(403, 'Only the assigned creator can submit work');
  if (!['funded', 'revisions-requested'].includes(milestone.status)) {
    throw new ApiError(400, `Cannot submit a milestone in status '${milestone.status}'`);
  }

  // Append new deliverables (don't replace — revision iterations stay visible)
  for (const d of req.body.deliverables) {
    milestone.deliverables.push({ url: d.url, label: d.label, submittedAt: new Date() });
  }
  milestone.status = 'submitted';
  milestone.submittedAt = new Date();
  await milestone.save();

  // Tell the buyer there's something to review
  notify(fromReq(req), {
    user: milestone.buyer,
    type: 'milestone-submitted',
    title: 'Work submitted — your review',
    body: `${milestone.title} (${milestone.deliverables.length} ${milestone.deliverables.length === 1 ? 'item' : 'items'})`,
    link: `/hire/milestones/${milestone._id}`,
    meta: { milestoneId: milestone._id, briefId: milestone.brief },
  });

  res.json({ milestone });
});

// Buyer approves → releases payout (dev: marks released + records Transaction)
exports.approveMilestone = asyncHandler(async (req, res) => {
  const milestone = await Milestone.findById(req.params.id);
  if (!milestone) throw new ApiError(404, 'Milestone not found');
  const { isBuyer } = assertParticipant(milestone, req.user);
  if (!isBuyer) throw new ApiError(403, 'Only the buyer can approve a milestone');
  if (milestone.status !== 'submitted') {
    throw new ApiError(400, `Cannot approve a milestone in status '${milestone.status}'`);
  }

  // Snapshot commission at release time so changing the platform rate later
  // doesn't rewrite past payouts
  const commission = Math.round(milestone.amount * milestone.commissionRate);
  milestone.commissionAmount = commission;
  milestone.creatorPayout = milestone.amount - commission;
  milestone.status = 'released';
  milestone.approvedAt = new Date();
  milestone.releasedAt = new Date();
  await milestone.save();

  // PROD: stripe.transfers.create({ amount: creatorPayout, currency, destination: creatorAcct })
  // DEV: just credit the creator's totalEarnings counter
  await Promise.all([
    User.updateOne(
      { _id: milestone.creator },
      { $inc: { totalEarnings: milestone.creatorPayout } }
    ),
    Transaction.create({
      user: milestone.creator,
      kind: 'purchase',
      amount: milestone.creatorPayout,
      currency: milestone.currency,
      provider: 'internal',
      providerRef: `dev-release-${milestone._id}`,
      description: `Milestone released: ${milestone.title} (net of commission)`,
    }),
  ]);

  await syncBriefStatus(milestone.brief);

  // Tell the creator they got paid
  notify(fromReq(req), {
    user: milestone.creator,
    type: 'milestone-released',
    title: 'Payout released 💰',
    body: `${milestone.title} — $${(milestone.creatorPayout / 100).toFixed(0)} net of commission`,
    link: `/hire/milestones/${milestone._id}`,
    meta: { milestoneId: milestone._id, briefId: milestone.brief, amount: milestone.creatorPayout },
  });

  res.json({ milestone });
});

// Buyer asks for changes — moves milestone back to revisions-requested
exports.requestRevision = asyncHandler(async (req, res) => {
  const milestone = await Milestone.findById(req.params.id);
  if (!milestone) throw new ApiError(404, 'Milestone not found');
  const { isBuyer } = assertParticipant(milestone, req.user);
  if (!isBuyer) throw new ApiError(403, 'Only the buyer can request revisions');
  if (milestone.status !== 'submitted') {
    throw new ApiError(
      400,
      `Cannot request revision on a milestone in status '${milestone.status}'`
    );
  }

  milestone.revisionRequests.push({
    note: req.body.note,
    requestedAt: new Date(),
  });
  milestone.status = 'revisions-requested';
  await milestone.save();

  // Tell the creator the buyer wants changes
  notify(fromReq(req), {
    user: milestone.creator,
    type: 'milestone-revision',
    title: 'Revision requested',
    body: `${milestone.title} — "${req.body.note.slice(0, 100)}"`,
    link: `/hire/milestones/${milestone._id}`,
    meta: { milestoneId: milestone._id, briefId: milestone.brief },
  });

  res.json({ milestone });
});

// Cancel + refund a milestone (only allowed pre-submit; refunds escrow)
exports.cancelMilestone = asyncHandler(async (req, res) => {
  const milestone = await Milestone.findById(req.params.id);
  if (!milestone) throw new ApiError(404, 'Milestone not found');
  const { isBuyer, isAdmin } = assertParticipant(milestone, req.user);
  if (!isBuyer && !isAdmin) throw new ApiError(403, 'Only buyer/admin can cancel');
  if (!['pending', 'funded'].includes(milestone.status)) {
    throw new ApiError(400, `Cannot cancel a ${milestone.status} milestone`);
  }

  // Refund the escrow if it was funded
  if (milestone.status === 'funded') {
    await Transaction.create({
      user: milestone.buyer,
      kind: 'refund',
      amount: milestone.amount,
      currency: milestone.currency,
      provider: 'internal',
      providerRef: `dev-refund-${milestone._id}`,
      description: `Escrow refund: ${milestone.title} (DEV)`,
    });
  }

  milestone.status = 'cancelled';
  milestone.cancelledAt = new Date();
  await milestone.save();
  await syncBriefStatus(milestone.brief);
  res.json({ milestone });
});

// All milestones the caller is involved in (for dashboard)
exports.myMilestones = asyncHandler(async (req, res) => {
  const items = await Milestone.find({
    $or: [{ buyer: req.user._id }, { creator: req.user._id }],
  })
    .sort({ updatedAt: -1 })
    .populate('brief', 'title slug')
    .populate('buyer', 'name avatar')
    .populate('creator', 'name avatar')
    .lean();
  res.json({ items });
});
