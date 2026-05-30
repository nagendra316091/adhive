# Phase 5 — Real-time chat + notifications

**Effort:** 1.5–2 weeks · **Depends on:** phase 3 (hiring is the main use case for chat)

## Goal

Right now `messageRoutes.js` exists but Socket.io isn't wired up. Add real
real-time chat (for hiring workspaces + creator/buyer DMs) and replace the
placeholder notification system with real push (in-app + email).

## What you ship

- Socket.io attached to the existing Express HTTP server with JWT auth
- Real-time chat in the hiring milestone workspace + on creator profiles
- Per-user notifications stored in DB + pushed via socket + emailed if
  user is offline > 10 min
- Unread badge in navbar
- "Mark all read", filter by type

## What you don't ship

- Voice/video calls
- Group chats (multiple buyers + 1 creator)
- Public chat rooms / Discord-style channels
- Read receipts for v1 (just "sent" status)

## Architecture

```
client (Socket.io-client)
    │
    │ ws://api/socket — auth: { token: JWT }
    │
    ▼
[ socketAuthMiddleware ]
    │  on success: socket.userId = decoded.id
    ▼
[ ChatNamespace: /chat ]
    │
    ├── socket.on('message:send', { to, body, threadId })
    │        ↓ persist Message + emit to recipient sockets
    ├── socket.on('typing', { threadId })
    ├── socket.on('thread:join', { threadId })
    └── disconnect: mark offline timestamp on User
```

## Schemas

Existing `Message` model: extend with `threadId` (so messages group into
threads) and `readAt`.

```js
// backend/src/models/Thread.js (NEW)
{
  participants: [{ type: ObjectId, ref: 'User', required: true }],
  // Type drives UI affordances (hiring threads have approve buttons, etc.)
  type: { type: String, enum: ['dm', 'hiring'], required: true },
  hiringRequest: { type: ObjectId, ref: 'HiringRequest' }, // when type='hiring'
  lastMessage: { type: ObjectId, ref: 'Message' },
  lastMessageAt: { type: Date, index: true },
  // Per-user unread counts (denormalized)
  unread: { type: Map, of: Number, default: {} },
}

// backend/src/models/Notification.js (replace placeholder if exists)
{
  user: { type: ObjectId, ref: 'User', required: true, index: true },
  type: {
    type: String,
    enum: [
      'sale', 'review', 'follow',
      'proposal-received', 'proposal-accepted', 'milestone-funded',
      'milestone-submitted', 'milestone-approved',
      'message', 'admin',
    ],
    required: true,
  },
  title: String,
  body: String,
  link: String, // where to navigate on click
  metadata: Object,
  readAt: Date,
  createdAt: { type: Date, default: Date.now, index: true },
}
```

## Backend changes

- New file: `backend/src/socket/index.js` — wires Socket.io to the HTTP
  server (need to refactor `server.js` to expose the http.Server so
  Socket.io can attach)
- New file: `backend/src/socket/chatNamespace.js`
- New file: `backend/src/services/notificationService.js` —
  `notifyUser(userId, notif)` that:
  1. Writes to DB
  2. Emits over socket if user has live connection
  3. Queues email if user offline > 10 min OR notification type is in
     "always email" list (sales, milestones)

## Frontend

- New: `frontend/src/lib/socket.ts` — initialize Socket.io client, hold
  connection in Zustand store
- New: `frontend/src/components/ChatWindow.tsx` — used in hiring workspace
  AND in creator-profile "Contact creator" CTA
- New: `frontend/src/components/NotificationBell.tsx` — replaces nothing
  currently; mount in Navbar (logged-in only); polls + listens via socket
- `frontend/src/app/messages/page.tsx` — DMs inbox
- `frontend/src/app/messages/[threadId]/page.tsx` — thread view

## Acceptance criteria

- [ ] Two browser windows logged in as different users — a message in one
      appears in the other within 1s without page refresh
- [ ] Typing indicator works
- [ ] When buyer approves a milestone, creator sees a toast + the
      notification appears in the bell
- [ ] If creator is offline for 10+ min, they get an email about the
      approval (use nodemailer; phase 6 wires SMTP properly)
- [ ] Refreshing the page restores chat scroll position and unread counts

## Common pitfalls

- **JWT verification on socket connect, not on every message.** Reject the
  connection if invalid. Refresh tokens are tricky in long-lived sockets —
  for v1, just reconnect on token refresh.
- **Don't store the socket reference globally on User.** Use a per-process
  Map keyed by userId. For horizontal scaling later, use Redis pub/sub.
- **Sticky sessions matter on Render/Railway.** Or use the Redis adapter
  from day 1.
- **Don't send notifications synchronously inside request handlers** —
  fire-and-forget into a queue (Bull/BullMQ + Redis). For v1, an
  in-process queue is fine.
