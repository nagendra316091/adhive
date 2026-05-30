'use client';

// Singleton Socket.io client.
//
// The connection is initialized once on login (via the auth store), then
// reused across the whole app. Components subscribe to events via
// `getSocket()?.on(...)` and clean up in their effect's return.
//
// Disconnect is deliberate on logout; on token change we tear down + rebuild
// so the server-side auth middleware reverifies cleanly.

import { io, type Socket } from 'socket.io-client';

let socket: Socket | null = null;

const SOCKET_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api')
  .replace(/\/api\/?$/, ''); // strip trailing /api so we hit the root

export function initSocket(token: string): Socket {
  if (socket?.connected && socket.auth && (socket.auth as any).token === token) {
    return socket;
  }
  // Disconnect any stale socket first
  socket?.disconnect();
  socket = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 1000,
  });
  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

export function disconnectSocket() {
  socket?.disconnect();
  socket = null;
}
