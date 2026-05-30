'use client';
import { Suspense, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2, Key, ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/store/auth';

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<main className="container py-32 text-center muted">Loading…</main>}>
      <Inner />
    </Suspense>
  );
}

function Inner() {
  const params = useSearchParams();
  const router = useRouter();
  const { setSession } = useAuth();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return toast.error('Password must be at least 8 characters');
    if (password !== confirm) return toast.error('Passwords do not match');

    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/reset-password', { token, password });
      setSession(data.token, data.user);
      toast.success('Password updated — you are logged in');
      router.push('/dashboard');
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  };

  if (!token) {
    return (
      <main className="container py-20 max-w-md">
        <div className="card p-8 text-center">
          <h1 className="font-display text-2xl font-bold">Missing reset token</h1>
          <p className="muted mt-2 text-sm">Open the link from your password-reset email.</p>
          <Link href="/forgot-password" className="btn-primary mt-6 inline-flex">Send a new link</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="container py-20 max-w-md">
      <Link href="/login" className="text-sm muted hover:text-brand-500 inline-flex items-center gap-1 mb-4">
        <ArrowLeft size={14} /> Back to login
      </Link>

      <div className="card p-8">
        <Key className="text-brand-500 mb-3" size={28} />
        <h1 className="font-display text-2xl font-bold">Choose a new password</h1>
        <p className="muted mt-2 text-sm">At least 8 characters.</p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block">
            <div className="text-sm font-medium mb-1.5">New password</div>
            <input
              type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              required minLength={8} className="input"
              autoComplete="new-password"
            />
          </label>
          <label className="block">
            <div className="text-sm font-medium mb-1.5">Confirm password</div>
            <input
              type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)}
              required minLength={8} className="input"
              autoComplete="new-password"
            />
          </label>
          <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
            {submitting ? <Loader2 size={16} className="animate-spin" /> : <Key size={16} />}
            {submitting ? 'Saving…' : 'Reset password'}
          </button>
        </form>
      </div>
    </main>
  );
}
