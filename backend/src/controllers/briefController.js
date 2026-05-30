const mongoose = require('mongoose');
const Brief = require('../models/Brief');
const Proposal = require('../models/Proposal');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

exports.listBriefs = asyncHandler(async (req, res) => {
  const { q, industry, status, minBudget, maxBudget, buyer, sort, page, limit } = req.query;

  // Public listing only shows public + non-terminal briefs by default.
  // Allow filtering by status if explicitly requested.
  const filter = {};
  if (status) {
    filter.status = status;
  } else {
    filter.status = { $in: ['open', 'proposals-in'] };
  }
  filter.visibility = 'public';

  if (q) filter.$text = { $search: q };
  if (industry) filter.industry = industry;
  if (buyer) filter.buyer = buyer;
  if (minBudget !== undefined) filter['budget.max'] = { $gte: minBudget };
  if (maxBudget !== undefined) filter['budget.min'] = { $lte: maxBudget };

  const sortMap = {
    newest: { createdAt: -1 },
    'budget-asc': { 'budget.min': 1 },
    'budget-desc': { 'budget.max': -1 },
    deadline: { deadline: 1 },
  };
  const sortBy = sortMap[sort] || sortMap.newest;

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Brief.find(filter)
      .sort(sortBy)
      .skip(skip)
      .limit(limit)
      .populate('buyer', 'name avatar isVerified')
      .lean(),
    Brief.countDocuments(filter),
  ]);

  res.json({ items, page, limit, total, pages: Math.ceil(total / limit) });
});

// Briefs the caller is involved in (either posted or proposed on)
exports.myBriefs = asyncHandler(async (req, res) => {
  const asBuyer = await Brief.find({ buyer: req.user._id })
    .sort({ createdAt: -1 })
    .populate('buyer', 'name avatar')
    .populate('hiredCreator', 'name avatar')
    .lean();

  const myProposals = await Proposal.find({ creator: req.user._id })
    .sort({ createdAt: -1 })
    .populate({ path: 'brief', populate: { path: 'buyer', select: 'name avatar' } })
    .lean();

  res.json({
    asBuyer,
    asCreator: myProposals
      .filter((p) => p.brief)
      .map((p) => ({ brief: p.brief, proposal: { ...p, brief: undefined } })),
  });
});

exports.getBrief = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const query = mongoose.Types.ObjectId.isValid(id) ? { _id: id } : { slug: id };
  const brief = await Brief.findOne(query)
    .populate('buyer', 'name avatar bio isVerified avgRating headline')
    .populate('hiredCreator', 'name avatar headline');
  if (!brief) throw new ApiError(404, 'Brief not found');

  // Private brief gate: only buyer, invited creators, or admin
  if (brief.visibility === 'private') {
    const viewer = req.user;
    const isBuyer = viewer && String(brief.buyer._id) === String(viewer._id);
    const isInvited =
      viewer && brief.invitedCreators.some((c) => String(c) === String(viewer._id));
    const isAdmin = viewer?.role === 'admin';
    if (!isBuyer && !isInvited && !isAdmin) {
      throw new ApiError(403, 'This brief is private');
    }
  }

  Brief.updateOne({ _id: brief._id }, { $inc: { views: 1 } }).catch(() => {});

  let myProposal = null;
  if (req.user) {
    myProposal = await Proposal.findOne({
      brief: brief._id,
      creator: req.user._id,
    }).lean();
  }

  res.json({ brief, myProposal });
});

exports.createBrief = asyncHandler(async (req, res) => {
  // Buyers, agencies, and admins can post briefs. Creators can too — they
  // might hire other creators for help.
  const brief = await Brief.create({
    ...req.body,
    buyer: req.user._id,
  });
  res.status(201).json({ brief });
});

exports.updateBrief = asyncHandler(async (req, res) => {
  const brief = await Brief.findById(req.params.id);
  if (!brief) throw new ApiError(404, 'Brief not found');
  if (String(brief.buyer) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new ApiError(403, 'Not allowed');
  }
  // Only allow edits while brief is still open / accepting proposals
  if (!['open', 'proposals-in'].includes(brief.status)) {
    throw new ApiError(400, `Cannot edit a brief in status '${brief.status}'`);
  }
  Object.assign(brief, req.body);
  await brief.save();
  res.json({ brief });
});

exports.cancelBrief = asyncHandler(async (req, res) => {
  const brief = await Brief.findById(req.params.id);
  if (!brief) throw new ApiError(404, 'Brief not found');
  if (String(brief.buyer) !== String(req.user._id) && req.user.role !== 'admin') {
    throw new ApiError(403, 'Not allowed');
  }
  if (['completed', 'cancelled'].includes(brief.status)) {
    throw new ApiError(400, `Brief is already ${brief.status}`);
  }
  // If a proposal has been accepted and milestones are in flight, the buyer
  // can't unilaterally cancel — would need a refund/dispute flow.
  if (['hired', 'in-progress'].includes(brief.status)) {
    throw new ApiError(
      400,
      'Cannot cancel an active engagement — refund any funded milestones first'
    );
  }
  brief.status = 'cancelled';
  await brief.save();

  // Withdraw any pending proposals so creators aren't waiting
  await Proposal.updateMany(
    { brief: brief._id, status: 'submitted' },
    { status: 'withdrawn' }
  );

  res.json({ brief });
});
