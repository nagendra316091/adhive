'use client';
// Production-style header.
//
// Logged out:  [Logo] [Nav links] ─── [Search] [Sign in] [Get started]
// Logged in:   [Logo] [Nav links] ─── [Search] [+ Upload] [🔔] [Avatar▾]
//
// The Avatar menu absorbs every scattered control (Dashboard, Messages, Theme,
// Admin, Sign out, etc.) so the top bar stays focused on browse + primary CTA.
//
// Mobile: hamburger opens a left drawer with the nav links + a quick search.

import Link from 'next/link';
import { useTheme } from 'next-themes';
import { useEffect, useRef, useState, useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import {
  Sparkles, Search, Upload as UploadIcon, ChevronDown, Menu, X,
  Sun, Moon, LayoutDashboard, MessageSquare, Bot, ShieldCheck,
  LogOut, BadgeCheck, Settings, ExternalLink, CreditCard, User as UserIcon,
  UserCog,
} from 'lucide-react';
import { useAuth } from '@/store/auth';
import { NotificationBell } from '@/components/NotificationBell';

type NavLink = { href: string; label: string };

// Top-level destinations a buyer cares about.
const NAV_BUYER: NavLink[] = [
  { href: '/marketplace', label: 'Marketplace' },
  { href: '/prompts',     label: 'Prompts' },
  { href: '/packs',       label: 'Packs' },
  { href: '/hire',        label: 'Hire' },
  { href: '/studio',      label: 'Studio' },
];

// Anonymous visitor sees a slightly different mix — emphasize entry points.
const NAV_ANON: NavLink[] = [
  { href: '/prompts',      label: 'AI Prompts' },
  { href: '/packs',        label: 'Packs' },
  { href: '/hire',         label: 'Hire' },
  { href: '/categories',   label: 'Categories' },
  { href: '/how-it-works', label: 'How it works' },
  { href: '/pricing',      label: 'Pricing' },
];

export function Navbar() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname() || '';
  const [mobileOpen, setMobileOpen] = useState(false);

  // Hide the public navbar on admin pages — admin has its own ops shell.
  if (pathname.startsWith('/admin')) return null;

  const links = user ? NAV_BUYER : NAV_ANON;

  const handleSignOut = () => {
    const name = user?.name?.split(' ')[0] || 'there';
    logout();
    toast.success(`Signed out — see you soon, ${name}`);
    router.push('/');
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 h-16 border-b border-[rgb(var(--border))]/60 bg-[rgb(var(--bg))]/85 backdrop-blur-xl">
      <div className="container flex h-16 items-center gap-3 md:gap-4">
        {/* Mobile hamburger */}
        <button
          onClick={() => setMobileOpen(true)}
          className="md:hidden p-2 -ml-2 rounded hover:bg-black/5 dark:hover:bg-white/5"
          aria-label="Open menu"
        >
          <Menu size={20} />
        </button>

        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 font-display text-lg md:text-xl font-bold shrink-0">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-amber-500 text-white">
            <Sparkles size={18} />
          </span>
          <span className="hidden sm:inline">AdHive <span className="text-brand-600 dark:text-brand-400">AI</span></span>
        </Link>

        {/* Desktop nav — primary destinations */}
        <nav className="hidden lg:flex items-center gap-1 ml-2">
          {links.map((l) => {
            const active = pathname === l.href || (l.href !== '/' && pathname.startsWith(l.href));
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                  active
                    ? 'text-brand-600 dark:text-brand-400 bg-brand-500/10'
                    : 'muted hover:text-[rgb(var(--fg))] hover:bg-black/5 dark:hover:bg-white/5'
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        {/* Search — center-stretched */}
        <div className="flex-1 max-w-md hidden md:block">
          <SearchInput />
        </div>

        {/* Mobile search icon (opens search modal) */}
        <Link
          href="/marketplace"
          className="md:hidden ml-auto p-2 rounded hover:bg-black/5 dark:hover:bg-white/5"
          aria-label="Search"
        >
          <Search size={18} />
        </Link>

        {/* Right cluster */}
        <div className="flex items-center gap-1.5 ml-auto md:ml-0">
          {user ? (
            <>
              {/* Primary CTA */}
              <Link
                href="/upload"
                className="hidden sm:inline-flex items-center gap-1.5 px-3.5 h-9 rounded-lg bg-gradient-to-r from-brand-600 to-brand-500 text-white text-sm font-medium hover:from-brand-500 hover:to-brand-400 transition shadow-sm shadow-brand-500/20"
              >
                <UploadIcon size={14} /> Upload
              </Link>
              <NotificationBell />
              <AvatarMenu user={user} onSignOut={handleSignOut} />
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="px-3.5 h-9 inline-flex items-center text-sm font-medium muted hover:text-[rgb(var(--fg))] rounded-lg transition"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="px-4 h-9 inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-brand-600 to-brand-500 text-white text-sm font-medium hover:from-brand-500 hover:to-brand-400 transition shadow-sm shadow-brand-500/20"
              >
                Get started
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <MobileDrawer
          user={user}
          links={links}
          pathname={pathname}
          onClose={() => setMobileOpen(false)}
          onSignOut={handleSignOut}
        />
      )}
    </header>
  );
}

// ── Global search w/ live autocomplete ────────────────────────────────────

import { api } from '@/lib/api';
import { formatCents } from '@/lib/utils';
import { Wand2, Package as PackageIcon, ShoppingBag, User as UserIconPanel, ArrowRight as ArrowRightIcon, Loader2 } from 'lucide-react';

type SearchResults = {
  q: string;
  prompts: any[];
  packs: any[];
  ads: any[];
  creators: any[];
  total: number;
};

function SearchInput() {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  // ⌘K / Ctrl+K to focus
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Close on click-outside or Esc
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  // Debounced live search — fires after 3 chars, 200ms after the user stops typing
  useEffect(() => {
    const trimmed = q.trim();
    if (trimmed.length < 3) {
      setResults(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const t = setTimeout(() => {
      api.get<SearchResults>('/search', { params: { q: trimmed, limit: 5 } })
        .then(({ data }) => setResults(data))
        .catch(() => setResults(null))
        .finally(() => setLoading(false));
    }, 200);
    return () => clearTimeout(t);
  }, [q]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setOpen(false);
    if (!q.trim()) {
      router.push('/marketplace');
      return;
    }
    router.push(`/marketplace?q=${encodeURIComponent(q.trim())}`);
  };

  const go = (href: string) => {
    setOpen(false);
    setQ('');
    router.push(href);
  };

  const hasAny = results && results.total > 0;
  const showDropdown = open && q.trim().length >= 3;

  return (
    <div className="relative" ref={wrapRef}>
      <form onSubmit={submit}>
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 muted pointer-events-none" />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          type="text"
          placeholder="Search prompts, packs, creators…"
          className="w-full h-9 rounded-lg border border-[rgb(var(--border))] bg-black/[0.02] dark:bg-white/[0.03] pl-9 pr-12 text-sm placeholder:text-[rgb(var(--muted))] focus:bg-[rgb(var(--bg))] focus:border-brand-500/50 focus:outline-none focus:ring-2 focus:ring-brand-500/20 transition"
        />
        <kbd className="hidden lg:inline-flex absolute right-2 top-1/2 -translate-y-1/2 items-center gap-0.5 px-1.5 h-5 rounded border border-[rgb(var(--border))] bg-black/[0.03] dark:bg-white/[0.05] text-[10px] muted font-mono">
          ⌘K
        </kbd>
      </form>

      {showDropdown && (
        <div
          className="absolute left-0 right-0 mt-2 rounded-xl border border-[rgb(var(--border))] bg-[rgb(var(--card))] overflow-hidden z-50"
          style={{ boxShadow: '0 20px 40px -12px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.04)' }}
        >
          {loading && !results ? (
            <div className="px-4 py-6 text-center muted text-sm flex items-center justify-center gap-2">
              <Loader2 size={14} className="animate-spin" /> Searching…
            </div>
          ) : !hasAny ? (
            <div className="px-4 py-6 text-center text-sm">
              <div className="muted">No results for <strong className="text-[rgb(var(--fg))]">&ldquo;{q.trim()}&rdquo;</strong></div>
              <button onClick={() => go(`/marketplace?q=${encodeURIComponent(q.trim())}`)} className="mt-3 text-xs text-brand-500 hover:underline inline-flex items-center gap-1">
                Search marketplace anyway <ArrowRightIcon size={11} />
              </button>
            </div>
          ) : (
            <div className="max-h-[70vh] overflow-y-auto">
              {results!.prompts.length > 0 && (
                <ResultGroup label="AI Prompts" icon={Wand2} accent="text-fuchsia-500">
                  {results!.prompts.map((p) => (
                    <ResultRow
                      key={p._id}
                      onClick={() => go(`/prompts/${p.slug}`)}
                      title={p.title}
                      sub={`${p.tool} · by ${p.creator?.name || 'Unknown'}`}
                      price={formatCents(p.price)}
                    />
                  ))}
                </ResultGroup>
              )}
              {results!.packs.length > 0 && (
                <ResultGroup label="Industry Packs" icon={PackageIcon} accent="text-amber-500">
                  {results!.packs.map((p) => (
                    <ResultRow
                      key={p._id}
                      onClick={() => go(`/packs/${p.slug}`)}
                      title={p.title}
                      sub={`${p.industry?.replace(/-/g, ' ')} · by ${p.creator?.name || 'Unknown'}`}
                      price={formatCents(p.price)}
                    />
                  ))}
                </ResultGroup>
              )}
              {results!.ads.length > 0 && (
                <ResultGroup label="Ads" icon={ShoppingBag} accent="text-brand-500">
                  {results!.ads.map((a) => (
                    <ResultRow
                      key={a._id}
                      onClick={() => go(`/ads/${a._id}`)}
                      title={a.title}
                      sub={`${a.type} · ${a.industry?.replace(/-/g, ' ')}`}
                      price={formatCents(a.price)}
                    />
                  ))}
                </ResultGroup>
              )}
              {results!.creators.length > 0 && (
                <ResultGroup label="Creators" icon={UserIconPanel} accent="text-purple-500">
                  {results!.creators.map((c) => (
                    <ResultRow
                      key={c._id}
                      onClick={() => go(`/creator/${c._id}`)}
                      title={c.name}
                      sub={c.headline || 'Creator'}
                    />
                  ))}
                </ResultGroup>
              )}
            </div>
          )}

          {/* Footer — always present so users can "see all" */}
          <button
            onClick={() => go(`/marketplace?q=${encodeURIComponent(q.trim())}`)}
            className="w-full px-4 py-2.5 border-t border-[rgb(var(--border))] flex items-center justify-between text-sm bg-black/[0.02] dark:bg-white/[0.02] hover:bg-black/[0.04] dark:hover:bg-white/[0.04] transition"
          >
            <span>See all results for <strong>&ldquo;{q.trim()}&rdquo;</strong></span>
            <ArrowRightIcon size={14} className="text-brand-500" />
          </button>
        </div>
      )}
    </div>
  );
}

function ResultGroup({ label, icon: Icon, accent, children }: { label: string; icon: any; accent: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="px-4 py-1.5 text-[10px] uppercase tracking-wider muted flex items-center gap-1.5 bg-black/[0.02] dark:bg-white/[0.02] border-b border-[rgb(var(--border))]/40">
        <Icon size={11} className={accent} /> {label}
      </div>
      <div>{children}</div>
    </div>
  );
}

function ResultRow({ title, sub, price, onClick }: { title: string; sub: string; price?: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="w-full text-left px-4 py-2.5 hover:bg-black/[0.04] dark:hover:bg-white/[0.04] transition flex items-center gap-3"
    >
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium truncate">{title}</div>
        <div className="text-[11px] muted truncate capitalize">{sub}</div>
      </div>
      {price && <div className="text-xs font-bold whitespace-nowrap shrink-0">{price}</div>}
    </button>
  );
}

// ── Avatar dropdown ─────────────────────────────────────────────────────────

function AvatarMenu({ user, onSignOut }: { user: any; onSignOut: () => void }) {
  const [open, setOpen] = useState(false);
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const activeTheme = mounted ? (theme === 'system' ? resolvedTheme : theme) : 'light';
  const initial = user.name?.[0]?.toUpperCase() || 'U';
  const close = () => setOpen(false);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className={`relative inline-flex h-9 items-center gap-1.5 pl-1 pr-1.5 rounded-full border transition ${
          open
            ? 'border-brand-500/50 bg-brand-500/10'
            : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5'
        }`}
        aria-label="Account menu"
      >
        <span className="h-7 w-7 rounded-full bg-gradient-to-br from-brand-500 to-purple-500 text-white grid place-items-center text-xs font-bold">
          {initial}
        </span>
        <ChevronDown size={14} className="muted" />
      </button>

      {open && (
        <div
          className="absolute right-0 mt-2 w-[320px] rounded-xl border border-[rgb(var(--border))] bg-[rgb(var(--card))] shadow-2xl overflow-hidden z-50"
          style={{ boxShadow: '0 20px 40px -12px rgba(0,0,0,0.25), 0 0 0 1px rgba(0,0,0,0.04)' }}
        >
          {/* Identity card */}
          <div className="px-4 py-3.5 border-b border-[rgb(var(--border))] bg-gradient-to-br from-brand-500/5 to-amber-500/5">
            <div className="flex items-center gap-3">
              <span className="h-10 w-10 rounded-full bg-gradient-to-br from-brand-500 to-purple-500 text-white grid place-items-center text-base font-bold shrink-0">
                {initial}
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-sm truncate flex items-center gap-1.5">
                  {user.name}
                  {user.isVerified && <BadgeCheck size={14} className="text-brand-500 shrink-0" />}
                </div>
                <div className="text-xs muted truncate">{user.email}</div>
              </div>
            </div>
            {user.role === 'admin' && (
              <div className="mt-2.5 inline-flex items-center gap-1 text-[10px] uppercase tracking-wider font-bold text-slate-700 dark:text-slate-200 bg-slate-200/60 dark:bg-white/10 px-1.5 py-0.5 rounded">
                <ShieldCheck size={10} /> Admin
              </div>
            )}
          </div>

          {/* Quick links */}
          <div className="py-1.5">
            <MenuRow icon={LayoutDashboard} label="Your dashboard"   href="/dashboard"           onClick={close} />
            <MenuRow icon={UserCog}          label="Edit profile"    sub="Bio, avatar, socials, verification" href="/dashboard/settings" onClick={close} />
            <MenuRow icon={MessageSquare}   label="Messages"        href="/messages"             onClick={close} />
            <MenuRow icon={Bot}              label="AI Studio"       href="/studio"               onClick={close} />
            <MenuRow icon={UserIcon}         label="View public profile" href={`/creator/${user._id}`} onClick={close} />
            <MenuRow icon={CreditCard}       label="Pricing & plans" href="/pricing"             onClick={close} />
          </div>

          {/* Theme picker */}
          <div className="px-3 py-2 border-t border-[rgb(var(--border))]">
            <div className="text-[10px] uppercase tracking-wider muted mb-1.5 px-1">Theme</div>
            <div className="grid grid-cols-2 gap-1 p-0.5 rounded-lg bg-black/[0.04] dark:bg-white/[0.04]">
              <ThemeOption icon={Sun}  label="Light" active={activeTheme === 'light'} onClick={() => setTheme('light')} />
              <ThemeOption icon={Moon} label="Dark"  active={activeTheme === 'dark'}  onClick={() => setTheme('dark')} />
            </div>
          </div>

          {/* Admin shortcut */}
          {user.role === 'admin' && (
            <div className="border-t border-[rgb(var(--border))] py-1.5">
              <MenuRow
                icon={ShieldCheck}
                label="Admin console"
                sub="Real-time ops dashboard"
                href="/admin"
                onClick={close}
                tone="primary"
              />
            </div>
          )}

          {/* Sign out */}
          <div className="border-t border-[rgb(var(--border))] py-1.5">
            <MenuRow icon={LogOut} label="Sign out" onClick={() => { close(); onSignOut(); }} tone="danger" />
          </div>
        </div>
      )}
    </div>
  );
}

function MenuRow({
  icon: Icon, label, sub, href, onClick, tone,
}: {
  icon: any; label: string; sub?: string; href?: string; onClick?: () => void;
  tone?: 'primary' | 'danger';
}) {
  const fg =
    tone === 'danger'  ? 'text-rose-600 dark:text-rose-400' :
    tone === 'primary' ? 'text-brand-600 dark:text-brand-400 font-medium' :
    '';
  const cls = `w-full text-left px-3 py-2 mx-1.5 rounded-lg hover:bg-black/[0.04] dark:hover:bg-white/[0.04] transition flex items-center gap-2.5 ${fg}`;
  const body = (
    <>
      <Icon size={15} className="shrink-0 opacity-80" />
      <div className="flex-1 min-w-0">
        <div className="text-sm">{label}</div>
        {sub && <div className="text-[11px] muted">{sub}</div>}
      </div>
    </>
  );
  if (href) {
    return (
      <Link href={href} onClick={onClick} className={cls}>
        {body}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cls}>
      {body}
    </button>
  );
}

function ThemeOption({
  icon: Icon, label, active, onClick,
}: { icon: any; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center justify-center gap-1.5 h-8 rounded-md text-xs font-medium transition ${
        active
          ? 'bg-[rgb(var(--bg))] shadow-sm text-[rgb(var(--fg))]'
          : 'muted hover:text-[rgb(var(--fg))]'
      }`}
    >
      <Icon size={13} /> {label}
    </button>
  );
}

// ── Mobile drawer ───────────────────────────────────────────────────────────

function MobileDrawer({
  user, links, pathname, onClose, onSignOut,
}: {
  user: any | null;
  links: NavLink[];
  pathname: string;
  onClose: () => void;
  onSignOut: () => void;
}) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    onClose();
    router.push(q.trim() ? `/marketplace?q=${encodeURIComponent(q.trim())}` : '/marketplace');
  };

  return (
    <div className="fixed inset-0 z-50 md:hidden">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="absolute left-0 top-0 h-full w-[88%] max-w-sm bg-[rgb(var(--bg))] border-r border-[rgb(var(--border))] shadow-2xl flex flex-col">
        <div className="flex items-center justify-between px-4 h-14 border-b border-[rgb(var(--border))]">
          <Link href="/" onClick={onClose} className="flex items-center gap-2 font-display text-lg font-bold">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-amber-500 text-white">
              <Sparkles size={15} />
            </span>
            AdHive AI
          </Link>
          <button onClick={onClose} className="p-2 -mr-2 rounded hover:bg-black/5 dark:hover:bg-white/5">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={submit} className="px-4 py-3 border-b border-[rgb(var(--border))]">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 muted pointer-events-none" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search prompts, packs…"
              className="w-full h-10 rounded-lg border border-[rgb(var(--border))] bg-black/[0.02] dark:bg-white/[0.03] pl-9 pr-3 text-sm focus:outline-none focus:border-brand-500/50"
            />
          </div>
        </form>

        <nav className="flex-1 overflow-y-auto py-2">
          {links.map((l) => {
            const active = pathname === l.href || (l.href !== '/' && pathname.startsWith(l.href));
            return (
              <Link
                key={l.href}
                href={l.href}
                onClick={onClose}
                className={`block px-4 py-3 text-sm font-medium border-l-2 ${
                  active
                    ? 'border-brand-500 text-brand-600 dark:text-brand-400 bg-brand-500/5'
                    : 'border-transparent muted hover:text-[rgb(var(--fg))] hover:bg-black/[0.03] dark:hover:bg-white/[0.03]'
                }`}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[rgb(var(--border))] space-y-2">
          {user ? (
            <>
              <Link
                href="/upload"
                onClick={onClose}
                className="w-full inline-flex items-center justify-center gap-1.5 h-10 rounded-lg bg-gradient-to-r from-brand-600 to-brand-500 text-white text-sm font-medium"
              >
                <UploadIcon size={14} /> Upload
              </Link>
              <Link
                href="/dashboard"
                onClick={onClose}
                className="w-full inline-flex items-center justify-center gap-1.5 h-10 rounded-lg border border-[rgb(var(--border))] text-sm font-medium"
              >
                <LayoutDashboard size={14} /> Dashboard
              </Link>
              {user.role === 'admin' && (
                <Link
                  href="/admin"
                  onClick={onClose}
                  className="w-full inline-flex items-center justify-center gap-1.5 h-10 rounded-lg border border-[rgb(var(--border))] text-sm font-medium"
                >
                  <ShieldCheck size={14} /> Admin console
                </Link>
              )}
              <button
                onClick={() => { onClose(); onSignOut(); }}
                className="w-full inline-flex items-center justify-center gap-1.5 h-10 rounded-lg text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
              >
                <LogOut size={14} /> Sign out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                onClick={onClose}
                className="w-full inline-flex items-center justify-center h-10 rounded-lg border border-[rgb(var(--border))] text-sm font-medium"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                onClick={onClose}
                className="w-full inline-flex items-center justify-center h-10 rounded-lg bg-gradient-to-r from-brand-600 to-brand-500 text-white text-sm font-medium"
              >
                Get started
              </Link>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
