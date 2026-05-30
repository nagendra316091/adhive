'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MessageCircle, Loader2, Inbox } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import { useAuth } from '@/store/auth';

type Conversation = {
  _id: string;
  participants: { _id: string; name: string; avatar?: string }[];
  lastMessage?: string;
  lastMessageAt?: string;
  updatedAt: string;
};

export default function MessagesPage() {
  const { user } = useAuth();
  const [items, setItems] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{ items: Conversation[] }>('/messages/conversations');
      setItems(data.items);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) load();
  }, [user]);

  // Refresh the inbox preview when a new message arrives (to update lastMessage)
  useEffect(() => {
    const s = getSocket();
    if (!s || !user) return;
    const handler = () => load();
    s.on('message:incoming', handler);
    return () => { s.off('message:incoming', handler); };
  }, [user]);

  if (!user) {
    return (
      <main className="container py-32 text-center">
        <p className="muted">Log in to see your messages.</p>
        <Link href="/login?next=/messages" className="btn-primary mt-4 inline-flex">Log in</Link>
      </main>
    );
  }

  return (
    <main className="container py-10 max-w-3xl">
      <div className="flex items-center gap-2 mb-6">
        <MessageCircle className="text-brand-500" size={22} />
        <h1 className="font-display text-3xl font-bold tracking-tight">Messages</h1>
      </div>

      {loading && (
        <div className="flex items-center justify-center py-20 text-[rgb(var(--muted))]">
          <Loader2 className="animate-spin mr-2" size={20} /> Loading…
        </div>
      )}

      {error && <div className="card p-6 text-rose-500">{error}</div>}

      {!loading && items.length === 0 && (
        <div className="card p-12 text-center">
          <Inbox className="mx-auto text-[rgb(var(--muted))] mb-3" size={32} />
          <p className="muted">No conversations yet.</p>
          <p className="muted text-sm mt-1">Start one from a creator's profile or a hiring brief.</p>
        </div>
      )}

      {!loading && items.length > 0 && (
        <ul className="card divide-y divide-[rgb(var(--border))] overflow-hidden">
          {items.map((c) => {
            const other = c.participants.find((p) => p._id !== user._id) || c.participants[0];
            return (
              <li key={c._id}>
                <Link
                  href={`/messages/${c._id}`}
                  className="px-5 py-4 flex items-center gap-3 hover:bg-black/[0.03] dark:hover:bg-white/[0.03] transition"
                >
                  <div className="h-11 w-11 rounded-full bg-gradient-to-br from-brand-500 to-amber-500 grid place-items-center text-white font-display font-bold overflow-hidden shrink-0">
                    {other?.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={other.avatar} alt={other.name} className="h-full w-full object-cover" />
                    ) : other?.name?.[0]?.toUpperCase() || '?'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-medium truncate">{other?.name || 'Unknown'}</div>
                      <div className="text-xs muted shrink-0">
                        {c.lastMessageAt
                          ? new Date(c.lastMessageAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                          : ''}
                      </div>
                    </div>
                    <div className="text-sm muted truncate">{c.lastMessage || 'No messages yet'}</div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
