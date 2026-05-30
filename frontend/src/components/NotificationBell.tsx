'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bell, Check, Loader2 } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import { useAuth } from '@/store/auth';

type Notif = {
  _id: string;
  type: string;
  title: string;
  body?: string;
  link?: string;
  read: boolean;
  createdAt: string;
};

export function NotificationBell() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notif[]>([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  // Click-outside to close
  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (!open) return;
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  // Initial unread count fetch
  useEffect(() => {
    if (!user) return;
    api.get<{ count: number }>('/notifications/unread-count')
      .then(({ data }) => setUnread(data.count))
      .catch(() => {/* ignore */});
  }, [user]);

  // Subscribe to live notifications via socket
  useEffect(() => {
    if (!user) return;
    const s = getSocket();
    if (!s) return;
    const handler = (notif: Notif) => {
      setItems((cur) => [notif, ...cur].slice(0, 50));
      setUnread((c) => c + 1);
    };
    s.on('notification:new', handler);
    return () => { s.off('notification:new', handler); };
  }, [user]);

  const openAndFetch = async () => {
    setOpen(true);
    if (items.length > 0) return; // we already have them from socket
    setLoading(true);
    try {
      const { data } = await api.get<{ items: Notif[] }>('/notifications');
      setItems(data.items);
    } catch (e) {
      console.warn(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setItems((cur) => cur.map((n) => ({ ...n, read: true })));
      setUnread(0);
    } catch {/* ignore */}
  };

  const markOneRead = async (id: string) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setItems((cur) => cur.map((n) => n._id === id ? { ...n, read: true } : n));
      setUnread((c) => Math.max(0, c - 1));
    } catch {/* ignore */}
  };

  if (!user) return null;

  return (
    <div className="relative" ref={popoverRef}>
      <button
        onClick={() => open ? setOpen(false) : openAndFetch()}
        className="btn-ghost relative"
        aria-label="Notifications"
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center px-1 leading-none">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] card overflow-hidden shadow-xl z-50">
          <div className="px-4 py-3 flex items-center justify-between border-b border-[rgb(var(--border))]">
            <div className="font-semibold text-sm">Notifications</div>
            {unread > 0 && (
              <button onClick={markAllRead} className="text-xs muted hover:text-brand-500 transition">
                Mark all read
              </button>
            )}
          </div>

          {loading && (
            <div className="px-4 py-10 text-center muted text-sm flex items-center justify-center gap-2">
              <Loader2 className="animate-spin" size={14} /> Loading…
            </div>
          )}

          {!loading && items.length === 0 && (
            <div className="px-4 py-10 text-center muted text-sm">
              You're all caught up
            </div>
          )}

          {!loading && items.length > 0 && (
            <ul className="max-h-96 overflow-auto divide-y divide-[rgb(var(--border))]">
              {items.map((n) => {
                const content = (
                  <div className="flex items-start gap-3">
                    <div className={`mt-1 h-2 w-2 rounded-full shrink-0 ${n.read ? 'bg-transparent' : 'bg-brand-500'}`} />
                    <div className="flex-1 min-w-0">
                      <div className={`text-sm ${n.read ? 'muted' : 'font-medium'}`}>{n.title}</div>
                      {n.body && (
                        <div className="text-xs muted mt-0.5 line-clamp-2">{n.body}</div>
                      )}
                      <div className="text-[10px] muted mt-1">
                        {new Date(n.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                );
                const onClick = () => { if (!n.read) markOneRead(n._id); setOpen(false); };
                return (
                  <li key={n._id}>
                    {n.link ? (
                      <Link href={n.link} onClick={onClick} className="block px-4 py-3 hover:bg-black/[0.03] dark:hover:bg-white/[0.03] transition">
                        {content}
                      </Link>
                    ) : (
                      <button onClick={onClick} className="w-full text-left block px-4 py-3 hover:bg-black/[0.03] dark:hover:bg-white/[0.03] transition">
                        {content}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
