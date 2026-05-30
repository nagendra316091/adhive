'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Loader2, Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, errorMessage } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="container py-20 max-w-md">
      <Link href="/login" className="text-sm muted hover:text-brand-500 inline-flex items-center gap-1 mb-4">
        <ArrowLeft size={14} /> Back to login
      </Link>

      <div className="card p-8">
        <Mail className="text-brand-500 mb-3" size={28} />
        <h1 className="font-display text-2xl font-bold">Forgot your password?</h1>
        <p className="muted mt-2 text-sm">
          Enter your email and we'll send a reset link. The link expires in 1 hour.
        </p>

        {sent ? (
          <div className="mt-6 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 p-4 text-sm flex items-start gap-3">
            <CheckCircle2 size={18} className="shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">Check your inbox</div>
              <div className="opacity-80 mt-1">
                If <span className="font-medium">{email}</span> is registered, we sent a reset link.
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block">
              <div className="text-sm font-medium mb-1.5">Email</div>
              <input
                type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                required className="input" placeholder="you@example.com"
              />
            </label>
            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              {submitting ? <Loader2 size={16} className="animate-spin" /> : <Mail size={16} />}
              {submitting ? 'Sending…' : 'Send reset link'}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
