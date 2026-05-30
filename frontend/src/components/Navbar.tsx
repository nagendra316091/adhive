'use client';
import Link from 'next/link';
import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Moon, Sun, Sparkles, LogOut, LayoutDashboard, Upload as UploadIcon, ShieldCheck, Search } from 'lucide-react';
import { useAuth } from '@/store/auth';
import { useRouter } from 'next/navigation';
import { NotificationBell } from '@/components/NotificationBell';

export function Navbar() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const { user, logout } = useAuth();
  const router = useRouter();

  useEffect(() => setMounted(true), []);

  const handleLogout = () => {
    const name = user?.name?.split(' ')[0] || 'there';
    logout();
    toast.success(`Signed out — see you soon, ${name}`);
    router.push('/');
  };

  return (
    <header className="sticky top-0 z-50 border-b border-[rgb(var(--border))]/60 bg-[rgb(var(--bg))]/75 backdrop-blur-xl">
      <div className="container flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-display text-xl font-bold">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-amber-500 text-white">
            <Sparkles size={18} />
          </span>
          AdHive <span className="text-brand-600 dark:text-brand-400">AI</span>
        </Link>

        <nav className="hidden md:flex items-center gap-6 text-sm">
          {user ? (
            <>
              <Link href="/marketplace" className="hover:text-brand-500 transition">Marketplace</Link>
              <Link href="/prompts" className="hover:text-brand-500 transition">Prompts</Link>
              <Link href="/packs" className="hover:text-brand-500 transition">Packs</Link>
              <Link href="/hire" className="hover:text-brand-500 transition">Hire</Link>
              <Link href="/studio" className="hover:text-brand-500 transition">Studio</Link>
              <Link href="/messages" className="hover:text-brand-500 transition">Messages</Link>
              <Link href="/pricing" className="hover:text-brand-500 transition">Pricing</Link>
            </>
          ) : (
            <>
              <Link href="/prompts" className="hover:text-brand-500 transition">AI Prompts</Link>
              <Link href="/packs" className="hover:text-brand-500 transition">Packs</Link>
              <Link href="/hire" className="hover:text-brand-500 transition">Hire</Link>
              <Link href="/categories" className="hover:text-brand-500 transition">Catalog</Link>
              <Link href="/how-it-works" className="hover:text-brand-500 transition">How it works</Link>
              <Link href="/pricing" className="hover:text-brand-500 transition">Pricing</Link>
            </>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {user && (
            <button
              onClick={() => router.push('/marketplace')}
              className="hidden md:inline-flex btn-ghost"
              aria-label="Search"
            >
              <Search size={18} />
            </button>
          )}
          {mounted && (
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="btn-ghost"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
            </button>
          )}
          {user && <NotificationBell />}
          {user ? (
            <>
              <Link href="/upload" className="btn-outline hidden sm:inline-flex">
                <UploadIcon size={16} /> Upload
              </Link>
              <Link href="/dashboard" className="btn-ghost hidden sm:inline-flex">
                <LayoutDashboard size={16} />
              </Link>
              {user.role === 'admin' && (
                <Link href="/admin" className="btn-ghost hidden sm:inline-flex" title="Admin">
                  <ShieldCheck size={16} />
                </Link>
              )}
              <button onClick={handleLogout} className="btn-ghost" aria-label="Sign out" title="Sign out">
                <LogOut size={16} />
              </button>
              <Link href="/dashboard" className="ml-1 inline-flex h-9 w-9 rounded-full bg-gradient-to-br from-brand-500 to-purple-500 text-white items-center justify-center font-medium">
                {user.name?.[0]?.toUpperCase()}
              </Link>
            </>
          ) : (
            <>
              <Link href="/login" className="btn-ghost">Log in</Link>
              <Link href="/register" className="btn-primary">Get started</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
