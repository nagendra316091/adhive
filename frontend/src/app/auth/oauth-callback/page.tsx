'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, AlertCircle } from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/store/auth';

// Lands here after a successful Google OAuth round-trip. The backend
// redirects us to `/auth/oauth-callback#token=<jwt>` — we yank the token
// out of the hash, fetch /auth/me to hydrate the user, then bounce to
// /dashboard. Using the hash (not query) so the JWT never hits the server.

export default function OAuthCallbackPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const hash = window.location.hash.startsWith('#')
      ? window.location.hash.slice(1)
      : window.location.hash;
    const sp = new URLSearchParams(hash);
    const token = sp.get('token');
    if (!token) {
      setError('No token in URL — sign-in did not complete.');
      return;
    }
    // Clear the hash from history so the token isn't left lying around
    history.replaceState(null, '', window.location.pathname);

    // Use the token to fetch the user, then write the session
    (async () => {
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'}/auth/me`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!res.ok) throw new Error('Could not load profile');
        const { user } = await res.json();
        setSession(token, user);
        router.replace('/dashboard?welcome=1');
      } catch (e: any) {
        setError(e.message || 'Sign-in failed.');
      }
    })();
  }, [router, setSession]);

  return (
    <main className="container py-32 text-center">
      {error ? (
        <div className="card p-10 max-w-md mx-auto">
          <AlertCircle className="mx-auto text-rose-500 mb-3" size={32} />
          <h1 className="font-display text-2xl font-bold">Sign-in failed</h1>
          <p className="muted mt-2 text-sm">{error}</p>
          <a href="/login" className="btn-primary mt-6 inline-flex">Back to login</a>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="animate-spin text-brand-500" size={28} />
          <p className="muted">Signing you in…</p>
        </div>
      )}
    </main>
  );
}
