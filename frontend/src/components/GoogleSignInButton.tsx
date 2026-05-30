'use client';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';

// Google "G" mark — simplified inline SVG so we don't pull in an icon font.
function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34.2 6.1 29.4 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.2-.1-2.4-.4-3.5z"/>
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8c1.8-4.3 6-7.5 11.1-7.5 3 0 5.8 1.1 7.9 3l5.7-5.7C34.2 6.1 29.4 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/>
      <path fill="#4CAF50" d="M24 44c5.3 0 10-2 13.6-5.4l-6.3-5.3c-2 1.4-4.5 2.2-7.3 2.2-5.2 0-9.7-3.3-11.3-7.9l-6.5 5C9.4 39.7 16.1 44 24 44z"/>
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.3-2.4 4.3-4.5 5.6l6.3 5.3C39.2 38.4 44 32 44 24c0-1.2-.1-2.4-.4-3.5z"/>
    </svg>
  );
}

export function GoogleSignInButton() {
  const [enabled, setEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    api.get<{ google: boolean }>('/auth/providers')
      .then(({ data }) => setEnabled(data.google))
      .catch(() => setEnabled(false));
  }, []);

  // When OAuth isn't configured server-side, show a disabled button
  // explaining how to enable it — better than silently hiding.
  if (enabled === null) {
    return (
      <button type="button" disabled className="btn-outline w-full opacity-50">
        <GoogleIcon /> Continue with Google
      </button>
    );
  }

  if (!enabled) {
    return (
      <div className="text-xs muted text-center px-3 py-2 rounded-lg border border-dashed border-[rgb(var(--border))]">
        <span className="opacity-70">Google sign-in is disabled in this environment.</span>
      </div>
    );
  }

  const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api');
  return (
    <a href={`${apiBase}/auth/google`} className="btn-outline w-full">
      <GoogleIcon /> Continue with Google
    </a>
  );
}
