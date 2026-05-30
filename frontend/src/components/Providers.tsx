'use client';
import { ThemeProvider } from 'next-themes';
import { Toaster } from 'react-hot-toast';
import { useEffect } from 'react';
import { useAuth } from '@/store/auth';

export function Providers({ children }: { children: React.ReactNode }) {
  const hydrateMe = useAuth((s) => s.hydrateMe);
  useEffect(() => {
    hydrateMe();
  }, [hydrateMe]);

  return (
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
      {children}
      <Toaster
        position="top-right"
        toastOptions={{
          style: { background: 'rgb(24 29 26)', color: '#f0ebe0', border: '1px solid rgba(255,255,255,0.08)' },
        }}
      />
    </ThemeProvider>
  );
}
