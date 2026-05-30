'use client';
import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { Send, Loader2, ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, errorMessage } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import { useAuth } from '@/store/auth';

type Participant = { _id: string; name: string; avatar?: string; headline?: string };
type Conversation = { _id: string; participants: Participant[] };
type Message = {
  _id: string;
  conversation: string;
  sender: { _id: string; name?: string } | string;
  text: string;
  createdAt: string;
};

export default function ThreadPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [convo, setConvo] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const senderId = (m: Message) => typeof m.sender === 'string' ? m.sender : m.sender._id;

  const scrollToBottom = useCallback(() => {
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    api.get<{ conversation: Conversation; items: Message[] }>(`/messages/conversations/${id}`)
      .then(({ data }) => {
        setConvo(data.conversation);
        setMessages(data.items);
        scrollToBottom();
      })
      .catch((e) => toast.error(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [id, user, scrollToBottom]);

  // Join the thread room + subscribe to live messages
  useEffect(() => {
    const s = getSocket();
    if (!s || !id) return;
    // Wait until socket connects before joining, then join
    const join = () => s.emit('thread:join', id);
    if (s.connected) join();
    s.on('connect', join);

    const onNew = (m: Message) => {
      if (String(m.conversation) !== String(id)) return;
      setMessages((cur) => {
        // De-dupe by _id (sometimes both the ack-from-send and the broadcast arrive)
        if (cur.some((x) => x._id === m._id)) return cur;
        return [...cur, m];
      });
      scrollToBottom();
    };
    s.on('message:new', onNew);

    return () => {
      s.off('message:new', onNew);
      s.off('connect', join);
      s.emit('thread:leave', id);
    };
  }, [id, scrollToBottom]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!convo) return;
    const body = text.trim();
    if (!body) return;
    const other = convo.participants.find((p) => p._id !== user!._id);
    if (!other) return toast.error('Cannot determine recipient');

    setSending(true);
    setText('');

    const s = getSocket();
    if (s?.connected) {
      // Send via socket — server will broadcast to thread room (including this client)
      s.emit('message:send', { to: other._id, text: body }, (ack: any) => {
        setSending(false);
        if (!ack?.ok) {
          toast.error(ack?.error || 'Failed to send');
          setText(body); // restore on failure
        }
        // Don't append optimistically — let the socket broadcast handle it
        // (avoids duplicates from de-dupe logic above)
      });
    } else {
      // HTTP fallback if socket not connected
      try {
        const { data } = await api.post('/messages', { to: other._id, text: body });
        setMessages((cur) => [...cur, data.message]);
        scrollToBottom();
      } catch (err) {
        toast.error(errorMessage(err));
        setText(body);
      } finally {
        setSending(false);
      }
    }
  };

  if (!user) {
    return (
      <main className="container py-32 text-center">
        <p className="muted">Log in to see this conversation.</p>
        <Link href={`/login?next=/messages/${id}`} className="btn-primary mt-4 inline-flex">Log in</Link>
      </main>
    );
  }

  const other = convo?.participants.find((p) => p._id !== user._id);

  return (
    <main className="container py-6 max-w-3xl">
      <Link href="/messages" className="text-sm muted hover:text-brand-500 inline-flex items-center gap-1 mb-4">
        <ArrowLeft size={14} /> All conversations
      </Link>

      {loading && (
        <div className="card p-10 text-center muted flex items-center justify-center gap-2">
          <Loader2 className="animate-spin" size={16} /> Loading…
        </div>
      )}

      {!loading && convo && (
        <div className="card overflow-hidden flex flex-col h-[70vh]">
          <header className="px-5 py-3 border-b border-[rgb(var(--border))] flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-gradient-to-br from-brand-500 to-amber-500 grid place-items-center text-white font-display font-bold overflow-hidden">
              {other?.avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={other.avatar} alt={other.name} className="h-full w-full object-cover" />
              ) : other?.name?.[0]?.toUpperCase() || '?'}
            </div>
            <div className="min-w-0">
              <div className="font-semibold truncate">{other?.name || 'Conversation'}</div>
              {other?.headline && <div className="text-xs muted truncate">{other.headline}</div>}
            </div>
          </header>

          <div ref={scrollRef} className="flex-1 overflow-auto px-5 py-5 space-y-3">
            {messages.length === 0 && (
              <div className="text-center muted text-sm py-10">No messages yet — say hello 👋</div>
            )}
            {messages.map((m) => {
              const mine = senderId(m) === user._id;
              return (
                <div key={m._id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${
                    mine
                      ? 'bg-brand-500 text-white rounded-br-md'
                      : 'bg-black/[0.05] dark:bg-white/[0.06] rounded-bl-md'
                  }`}>
                    <div className="whitespace-pre-wrap break-words">{m.text}</div>
                    <div className={`text-[10px] mt-1 ${mine ? 'text-white/70' : 'muted'}`}>
                      {new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <form onSubmit={send} className="border-t border-[rgb(var(--border))] p-3 flex gap-2">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Type a message…"
              className="input flex-1"
              maxLength={4000}
              disabled={sending}
            />
            <button type="submit" disabled={sending || !text.trim()} className="btn-primary px-4">
              {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </form>
        </div>
      )}
    </main>
  );
}
