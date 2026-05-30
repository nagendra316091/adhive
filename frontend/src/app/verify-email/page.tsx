'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { CheckCircle2, XCircle, Loader2, MailCheck } from 'lucide-react';
import { api, errorMessage } from '@/lib/api';

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<main className="container py-32 text-center muted">Loading…</main>}>
      <Inner />
    </Suspense>
  );
}

function Inner() {
  const params = useSearchParams();
  const token = params.get('token');
  const [state, setState] = useState<'pending' | 'ok' | 'fail'>('pending');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setState('fail');
      setMessage('No verification token in URL.');
      return;
    }
    api.get(`/auth/verify-email?token=${encodeURIComponent(token)}`)
      .then(() => {
        setState('ok');
        setMessage('Your email is verified.');
      })
      .catch((e) => {
        setState('fail');
        setMessage(errorMessage(e, 'Token is invalid or expired.'));
      });
  }, [token]);

  return (
    <main className="container py-20 max-w-md">
      <div className="card p-10 text-center">
        {state === 'pending' && (
          <>
            <Loader2 className="mx-auto text-brand-500 animate-spin mb-3" size={36} />
            <h1 className="font-display text-2xl font-bold">Verifying your email…</h1>
          </>
        )}
        {state === 'ok' && (
          <>
            <CheckCircle2 className="mx-auto text-emerald-500 mb-3" size={36} />
            <h1 className="font-display text-2xl font-bold">Email verified 🎉</h1>
            <p className="muted mt-2">{message}</p>
            <Link href="/dashboard?welcome=1" className="btn-primary mt-6 inline-flex">
              Continue to dashboard
            </Link>
          </>
        )}
        {state === 'fail' && (
          <>
            <XCircle className="mx-auto text-rose-500 mb-3" size={36} />
            <h1 className="font-display text-2xl font-bold">Verification failed</h1>
            <p className="muted mt-2">{message}</p>
            <Link href="/login" className="btn-outline mt-6 inline-flex">Back to login</Link>
          </>
        )}
      </div>
      <div className="mt-6 text-center text-xs muted flex items-center justify-center gap-1.5">
        <MailCheck size={12} /> Didn't get the email? Sign up again and we'll resend.
      </div>
    </main>
  );
}
