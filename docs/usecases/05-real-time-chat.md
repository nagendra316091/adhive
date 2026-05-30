# 5 — Real-time chat between two windows

**Phase:** 5 (Socket.io chat + notifications) · **Effort:** ~2 minutes

## What this tests

- WebSocket-based real-time delivery
- JWT auth at socket-connect time
- Thread room broadcasting (both participants subscribe to `thread:{id}`)
- Inbox preview updates via `message:incoming` to the user's room
- Persistent `Notification` row + bell badge update for offline / off-thread users

## Prereqs

- Window A: **buyer@adhive.io / Buyer@123**
- Window B (incognito): **creator@adhive.io / Creator@123**
- A shared conversation exists. If you ran Flow 3 already, there's one
  from the proposal flow. Otherwise, from Window A:
  ```bash
  curl -X POST http://localhost:5000/api/messages \
    -H "Authorization: Bearer <buyer-token>" \
    -H "Content-Type: application/json" \
    -d '{"to":"<creator-user-id>","text":"Hi"}'
  ```

## Steps

1. Window A → **`/messages`** → click the conversation
2. Window B → **`/messages`** → same conversation
3. Both windows now on `/messages/[id]` and subscribed to the thread room
4. In **Window A**, type a message → press Enter (or click Send)
5. **Watch Window B**: the message appears within ~100ms, no refresh needed
6. Now type a reply in Window B → Window A receives it instantly
7. Notice the styling:
   - Your own messages: brand-color bubble (right-aligned)
   - Their messages: gray bubble (left-aligned)
   - Timestamps under each bubble

## Off-thread notifications

8. In Window A, navigate AWAY from the thread (go to `/dashboard`)
9. In Window B, send another message
10. **Window A's notification bell** in the navbar bumps the unread count
11. Click the bell → see "New message from Aria Levin" with a click-through
    to `/messages/[id]`

## Cross-flow: hiring events

If you ran Flow 3, the bell already has notifications from:
- `proposal-received` (buyer side)
- `proposal-accepted` (creator side)
- `milestone-funded`, `milestone-submitted`, `milestone-revision`, `milestone-released`

Click any to deep-link to the relevant `/hire/[slug]` or `/messages/[id]`.

## Expected outcome

- Sockets connect on login (or page load if token in localStorage) — see
  network tab: `ws://localhost:5000/socket.io/?EIO=4&transport=websocket`
- `message:send` from client → server persists `Message` + `Conversation`
  → broadcasts `message:new` to thread room + `message:incoming` to recipient's user room + creates `Notification` row
- On disconnect, the per-user socket map cleans up (multi-tab supported —
  one user can have N sockets across tabs)

## API + socket events exercised

```
HTTP:
  GET  /api/messages/conversations             inbox
  GET  /api/messages/conversations/:id          thread + mark-read
  POST /api/messages                            HTTP fallback send

Socket:
  thread:join         joins thread:{id} room (after participant check)
  thread:leave        leaves it
  message:send (ack)  persist + broadcast
  message:new         received in-thread
  message:incoming    received on user-room (inbox preview)
  notification:new    bell badge update
```

## Negative tests worth running

- Open `/messages/[id]` of a thread you're NOT a participant in → **HTTP 403**
- `thread:join` for a thread you don't belong to → silently ignored (server
  checks participation before joining the room)
- Stale token on socket connect → connection rejected at the auth middleware
