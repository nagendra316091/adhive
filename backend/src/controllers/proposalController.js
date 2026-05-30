const Brief = require('../models/Brief');
const Proposal = require('../models/Proposal');
const Milestone = require('../models/Milestone');
const { notify, fromReq } = require('../services/notificationService');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

exports.listProposals = asyncHandler(async (req, res) => {
  const brief = await Brief.findById(req.params.briefId);
  if (!brief) throw new ApiError(404, 'Brief not found');
  // Only the buyer or admin can see the full proposal list
  const isBuyer = String(brief.buyer) === String(req.user._id);
  const isAdmin = req.user.role === 'admin';
  if (!isBuyer && !isAdmin) throw new ApiError(403, 'Not allowed');

  const items = await Proposal.find({ brief: brief._id })
    .sort({ createdAt: -1 })
    .populate('creator', 'name avatar headline isVerified avgRating ratingCount')
    .lean();
  res.json({ items });
});

exports.submitProposal = asyncHandler(async (req, res) => {
  const brief = await Brief.findById(req.params.briefId);
  if (!brief) throw new ApiError(404, 'Brief not found');
  if (!['open', 'proposals-in'].includes(brief.status)) {
    throw new ApiError(400, 'This brief is no longer accepting proposals');
  }
  if (String(brief.buyer) === String(req.user._id)) {
    throw new ApiError(400, 'You cannot propose on your own brief');
  }
  // Private briefs: only invited creators
  if (brief.visibility === 'private') {
    const invited = brief.invitedCreators.some(
      (c) => String(c) === String(req.user._id)
    );
    if (!invited) throw new ApiError(403, 'You were not invited to this brief');
  }
  // One proposal per creator per brief — enforce here for a friendly error
  // (the unique index would throw an E11000 otherwise).
  const existing = await Proposal.findOne({ brief: brief._id, creator: req.user._id });
  if (existing && existing.status !== 'withdrawn') {
    throw new ApiError(409, 'You have already submitted a proposal');
  }

  let proposal;
  if (existing) {
    Object.assign(existing, req.body, { status: 'submitted' });
    proposal = await existing.save();
  } else {
    proposal = await Proposal.create({
      ...req.body,
      brief: brief._id,
      creator: req.user._id,
    });
  }

  // Bump status + counter on the brief
  await Brief.updateOne(
    { _id: brief._id, status: 'open' },
    { status: 'proposals-in' }
  );
  await Brief.updateOne({ _id: brief._id }, { $inc: { proposalCount: 1 } });

  // Notify the buyer that a proposal arrived
  notify(fromReq(req), {
    user: brief.buyer,
    type: 'proposal-received',
    title: `New proposal from ${req.user.name}`,
    body: `For "${brief.title}" — ${proposal.estimatedDays} days, $${(proposal.totalPrice / 100).toFixed(0)}`,
    link: `/hire/${brief.slug}`,
    meta: { briefId: brief._id, proposalId: proposal._id },
  });

  res.status(201).json({ proposal });
});

exports.withdrawProposal = asyncHandler(async (req, res) => {
  const proposal = await Proposal.findById(req.params.id);
  if (!proposal) throw new ApiError(404, 'Proposal not found');
  if (String(proposal.creator) !== String(req.user._id)) {
    throw new ApiError(403, 'Not allowed');
  }
  if (proposal.status !== 'submitted') {
    throw new ApiError(400, `Cannot withdraw a ${proposal.status} proposal`);
  }
  proposal.status = 'withdrawn';
  await proposal.save();
  res.json({ proposal });
});

exports.acceptProposal = asyncHandler(async (req, res) => {
  const proposal = await Proposal.findById(req.params.id).populate('brief');
  if (!proposal) throw new ApiError(404, 'Proposal not found');
  const brief = proposal.brief;
  if (!brief) throw new ApiError(404, 'Brief not found');
  if (String(brief.buyer) !== String(req.user._id)) {
    throw new ApiError(403, 'Only the buyer can accept proposals');
  }
  if (proposal.status !== 'submitted') {
    throw new ApiError(400, `Cannot accept a ${proposal.status} proposal`);
  }
  if (['hired', 'in-progress', 'completed', 'cancelled'].includes(brief.status)) {
    throw new ApiError(400, `Brief is already in status '${brief.status}'`);
  }

  // Mark winning proposal accepted; others rejected
  proposal.status = 'accepted';
  await proposal.save();
  await Proposal.updateMany(
    { brief: brief._id, _id: { $ne: proposal._id }, status: 'submitted' },
    { status: 'rejected' }
  );

  // Spawn Milestone documents from the proposal's milestone breakdown
  const milestoneDocs = proposal.milestones.map((m, i) => ({
    brief: brief._id,
    proposal: proposal._id,
    buyer: brief.buyer,
    creator: proposal.creator,
    order: i,
    title: m.title,
    description: m.description,
    amount: m.amount,
    currency: proposal.currency,
    daysAfterStart: m.daysAfterStart,
    status: 'pending',
  }));
  const milestones = await Milestone.insertMany(milestoneDocs);

  // Promote brief to hired
  brief.status = 'hired';
  brief.hiredCreator = proposal.creator;
  brief.hiredProposal = proposal._id;
  await brief.save();

  // Notify winner + tell all losers
  const io = fromReq(req);
  notify(io, {
    user: proposal.creator,
    type: 'proposal-accepted',
    title: 'Your proposal was accepted! 🎉',
    body: `${brief.title} — ${milestones.length} milestone${milestones.length === 1 ? '' : 's'} to deliver`,
    link: `/hire/${brief.slug}`,
    meta: { briefId: brief._id, proposalId: proposal._id },
  });
  const losers = await Proposal.find({
    brief: brief._id,
    _id: { $ne: proposal._id },
    status: 'rejected',
  }).select('creator');
  for (const l of losers) {
    notify(io, {
      user: l.creator,
      type: 'proposal-rejected',
      title: 'Proposal not selected',
      body: `The buyer for "${brief.title}" chose another creator.`,
      link: `/hire`,
      meta: { briefId: brief._id },
    });
  }

  res.json({ proposal, milestones });
});

exports.rejectProposal = asyncHandler(async (req, res) => {
  const proposal = await Proposal.findById(req.params.id).populate('brief', 'buyer');
  if (!proposal) throw new ApiError(404, 'Proposal not found');
  if (String(proposal.brief.buyer) !== String(req.user._id)) {
    throw new ApiError(403, 'Only the buyer can reject proposals');
  }
  if (proposal.status !== 'submitted') {
    throw new ApiError(400, `Cannot reject a ${proposal.status} proposal`);
  }
  proposal.status = 'rejected';
  await proposal.save();
  res.json({ proposal });
});

// All proposals the caller has submitted, for their dashboard
exports.myProposals = asyncHandler(async (req, res) => {
  const items = await Proposal.find({ creator: req.user._id })
    .sort({ createdAt: -1 })
    .populate({ path: 'brief', populate: { path: 'buyer', select: 'name avatar' } })
    .lean();
  res.json({ items });
});
