// Single entry point for raising notifications.
//
// Every place in the codebase that wants to notify a user calls
//   notify(io, { user, type, title, body, link, meta })
// and this service handles:
//   1. Persisting a Notification document
//   2. Pushing it over the user's socket(s) right now (if online)
//   3. (Future, phase 6) Queueing an email if the user has been offline > 10min
//
// Fire-and-forget by design — callers shouldn't await notification side
// effects on the critical path. Each notify() catches its own errors so
// a notification failure can't break the calling request.

const Notification = require('../models/Notification');
const socketModule = require('../socket');
const User = require('../models/User');
const email = require('./email');

// Which notification types should also trigger an email. These are the
// "you need to know now, even if offline" events. Chat messages are
// deliberately excluded to avoid email spam — those rely on socket push.
const EMAIL_TRIGGERS = new Set([
  'proposal-received',
  'proposal-accepted',
  'milestone-funded',
  'milestone-submitted',
  'milestone-released',
  'sale',
]);


async function notify(io, { user, type, title, body, link, meta }) {
  try {
    const doc = await Notification.create({ user, type, title, body, link, meta });

    if (io && socketModule.emitToUser) {
      // Push to live sockets so the NotificationBell updates instantly.
      socketModule.emitToUser(io, user, 'notification:new', {
        _id: doc._id,
        type, title, body, link, meta,
        createdAt: doc.createdAt,
        read: false,
      });
    }

    // Also email for "always-email" types. Skip if recipient is online —
    // the in-app push already reached them.
    if (EMAIL_TRIGGERS.has(type)) {
      const online = io && socketModule.isOnline && socketModule.isOnline(user);
      if (!online) {
        const recipient = await User.findById(user).select('email name').lean();
        if (recipient?.email) {
          const absLink = link?.startsWith('http')
            ? link
            : link ? `${process.env.CLIENT_URL || ''}${link}` : undefined;
          email.sendTemplate('notification', recipient.email, {
            title, body, link: absLink,
          }).catch((e) => console.warn('[notify] email failed:', e.message));
        }
      }
    }

    return doc;
  } catch (e) {
    console.warn('[notify] failed:', e.message);
    return null;
  }
}

// Convenience: a single io instance gets passed around a lot. Controllers
// that have `req.app.locals.io` use it directly; others (cron jobs etc)
// can use this helper.
function fromReq(req) {
  return req?.app?.locals?.io || null;
}

module.exports = { notify, fromReq };
