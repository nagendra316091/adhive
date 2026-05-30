// Socket.io setup for AdHive AI.
//
// Authentication: clients pass their JWT via auth.token on connection.
// We verify ONCE at connect time (don't re-verify per message — too costly,
// and refresh tokens are out of scope until phase 6).
//
// Per-user registry: a single process-local Map keyed by userId → Set of
// socket IDs. (One user can have multiple tabs.) For horizontal scaling
// later we'd swap to the Redis adapter, but in-memory is fine for now.
//
// Admin presence: admins also join the `admins` room so server-side events
// (new signup, new sale) can broadcast there for the live ops dashboard.

const { Server } = require('socket.io');
const { verifyToken } = require('../utils/jwt');
const User = require('../models/User');
const { Conversation, Message } = require('../models/Message');

// userId (string) → { name, email, role, sockets: Set<socketId> }
const userSockets = new Map();
let _io = null;

function track(userId, socketId, profile) {
  const key = String(userId);
  if (!userSockets.has(key)) userSockets.set(key, { ...profile, sockets: new Set() });
  userSockets.get(key).sockets.add(socketId);
}
function untrack(userId, socketId) {
  const key = String(userId);
  const entry = userSockets.get(key);
  if (!entry) return;
  entry.sockets.delete(socketId);
  if (entry.sockets.size === 0) userSockets.delete(key);
}

function isOnline(userId) {
  return userSockets.has(String(userId));
}

// Snapshot the current online list (excluding admins) for the admin panel.
function onlineUsersSnapshot() {
  const items = [];
  for (const [_id, entry] of userSockets.entries()) {
    if (entry.role === 'admin') continue;
    items.push({ _id, name: entry.name, email: entry.email, role: entry.role });
  }
  return items;
}

function emitToUser(io, userId, event, payload) {
  const entry = userSockets.get(String(userId));
  if (!entry || entry.sockets.size === 0) return false;
  for (const sid of entry.sockets) io.to(sid).emit(event, payload);
  return true;
}

// Broadcast to every connected admin socket.
function emitToAdmins(event, payload) {
  if (!_io) return false;
  _io.to('admins').emit(event, payload);
  return true;
}

// Push a presence update (count + list) to the admins room. Called on every
// non-admin connect/disconnect.
function broadcastPresence() {
  if (!_io) return;
  const online = onlineUsersSnapshot();
  _io.to('admins').emit('admin:presence:update', {
    count: online.length,
    online,
  });
}

function attachSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL?.split(',') ?? '*',
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  });
  _io = io;

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('No token'));
      const decoded = verifyToken(token);
      const user = await User.findById(decoded.id).select('_id name email role isBanned');
      if (!user) return next(new Error('User not found'));
      if (user.isBanned) return next(new Error('Banned'));
      socket.data.user = {
        _id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
      };
      next();
    } catch (e) {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const u = socket.data.user;
    const userId = u._id;
    track(userId, socket.id, { name: u.name, email: u.email, role: u.role });

    socket.join(`user:${userId}`);
    if (u.role === 'admin') {
      socket.join('admins');
      // Send the joining admin the current snapshot immediately
      const online = onlineUsersSnapshot();
      socket.emit('admin:presence:update', { count: online.length, online });
    } else {
      broadcastPresence();
    }

    // ── Chat ─────────────────────────────────────────────────────────────
    socket.on('thread:join', (threadId) => {
      if (!threadId) return;
      Conversation.findById(threadId)
        .then((c) => {
          if (c && c.participants.some((p) => String(p) === userId)) {
            socket.join(`thread:${threadId}`);
          }
        })
        .catch(() => {/* ignore */});
    });

    socket.on('thread:leave', (threadId) => {
      if (threadId) socket.leave(`thread:${threadId}`);
    });

    socket.on('message:send', async ({ to, text }, ack) => {
      try {
        if (!to || !text) return ack?.({ ok: false, error: 'to and text required' });
        if (text.length > 4000) return ack?.({ ok: false, error: 'message too long' });

        let convo = await Conversation.findOne({
          participants: { $all: [userId, to], $size: 2 },
        });
        if (!convo) convo = await Conversation.create({ participants: [userId, to] });

        const msg = await Message.create({
          conversation: convo._id,
          sender: userId,
          text,
          readBy: [userId],
        });
        convo.lastMessage = text;
        convo.lastMessageAt = new Date();
        await convo.save();

        const payload = {
          _id: msg._id,
          conversation: convo._id,
          sender: { _id: userId, name: u.name },
          text,
          createdAt: msg.createdAt,
        };
        io.to(`thread:${convo._id}`).emit('message:new', payload);
        io.to(`user:${to}`).emit('message:incoming', { ...payload, threadId: convo._id });

        ack?.({ ok: true, message: payload });
      } catch (e) {
        ack?.({ ok: false, error: e.message });
      }
    });

    socket.on('disconnect', () => {
      untrack(userId, socket.id);
      if (u.role !== 'admin') broadcastPresence();
    });
  });

  return io;
}

module.exports = attachSocket;
module.exports.emitToUser = emitToUser;
module.exports.emitToAdmins = emitToAdmins;
module.exports.isOnline = isOnline;
module.exports.onlineUsersSnapshot = onlineUsersSnapshot;
