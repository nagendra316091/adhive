const HireRequest = require('../models/HireRequest');
const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

exports.create = asyncHandler(async (req, res) => {
  const { creatorId, projectTitle, brief, budget, deadline } = req.body;
  if (!creatorId) throw new ApiError(400, 'creatorId required');
  const hr = await HireRequest.create({
    client: req.user._id,
    creator: creatorId,
    projectTitle,
    brief,
    budget,
    deadline,
  });
  await Notification.create({
    user: creatorId,
    type: 'hire',
    title: 'New hire request',
    body: `${req.user.name} wants to hire you for "${projectTitle}"`,
    link: `/dashboard/hires/${hr._id}`,
    meta: { hireId: hr._id },
  });
  res.status(201).json({ request: hr });
});

exports.myIncoming = asyncHandler(async (req, res) => {
  const items = await HireRequest.find({ creator: req.user._id })
    .populate('client', 'name avatar')
    .sort({ createdAt: -1 });
  res.json({ items });
});

exports.myOutgoing = asyncHandler(async (req, res) => {
  const items = await HireRequest.find({ client: req.user._id })
    .populate('creator', 'name avatar')
    .sort({ createdAt: -1 });
  res.json({ items });
});

exports.updateStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const hr = await HireRequest.findById(req.params.id);
  if (!hr) throw new ApiError(404, 'Not found');
  const isCreator = String(hr.creator) === String(req.user._id);
  const isClient = String(hr.client) === String(req.user._id);
  if (!isCreator && !isClient) throw new ApiError(403, 'Not allowed');

  const allowed = isCreator
    ? ['accepted', 'declined', 'in_progress', 'delivered']
    : ['cancelled', 'completed'];
  if (!allowed.includes(status)) throw new ApiError(400, 'Invalid status transition');

  hr.status = status;
  await hr.save();
  res.json({ request: hr });
});
