const { Conversation, Message } = require('../models/Message');
const { notify, fromReq } = require('../services/notificationService');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// NOTE: persistence-only. Real-time delivery is TODO (socket.io).
async function findOrCreateConversation(a, b) {
  let convo = await Conversation.findOne({ participants: { $all: [a, b], $size: 2 } });
  if (!convo) convo = await Conversation.create({ participants: [a, b] });
  return convo;
}

exports.sendMessage = asyncHandler(async (req, res) => {
  const { to, text } = req.body;
  if (!to || !text) throw new ApiError(400, 'to and text required');
  if (String(to) === String(req.user._id)) throw new ApiError(400, 'Cannot send to yourself');

  const convo = await findOrCreateConversation(req.user._id, to);
  const msg = await Message.create({
    conversation: convo._id, sender: req.user._id, text, readBy: [req.user._id],
  });
  convo.lastMessage = text;
  convo.lastMessageAt = new Date();
  await convo.save();

  // Mirror to socket so the recipient sees it in real time even when the
  // sender used the HTTP fallback (e.g. before sockets connect).
  const io = fromReq(req);
  if (io) {
    const payload = {
      _id: msg._id,
      conversation: convo._id,
      sender: { _id: req.user._id, name: req.user.name },
      text,
      createdAt: msg.createdAt,
    };
    io.to(`thread:${convo._id}`).emit('message:new', payload);
    io.to(`user:${to}`).emit('message:incoming', { ...payload, threadId: convo._id });
  }

  // Persistent notification — visible in the bell even after disconnect
  notify(io, {
    user: to,
    type: 'message-new',
    title: `New message from ${req.user.name}`,
    body: text.slice(0, 140),
    link: `/messages/${convo._id}`,
    meta: { threadId: convo._id },
  });

  res.status(201).json({ message: msg, conversationId: convo._id });
});

exports.myConversations = asyncHandler(async (req, res) => {
  const items = await Conversation.find({ participants: req.user._id })
    .populate('participants', 'name avatar')
    .sort({ updatedAt: -1 });
  res.json({ items });
});

exports.conversationMessages = asyncHandler(async (req, res) => {
  const convo = await Conversation.findById(req.params.id)
    .populate('participants', 'name avatar headline');
  if (!convo) throw new ApiError(404, 'Conversation not found');
  if (!convo.participants.some((p) => String(p._id) === String(req.user._id)))
    throw new ApiError(403, 'Not a participant');

  const items = await Message.find({ conversation: convo._id })
    .sort({ createdAt: 1 })
    .limit(200)
    .lean();

  // Mark all messages from the other participant as read by me
  await Message.updateMany(
    {
      conversation: convo._id,
      sender: { $ne: req.user._id },
      readBy: { $ne: req.user._id },
    },
    { $addToSet: { readBy: req.user._id } }
  );

  res.json({ conversation: convo, items });
});
