'use client';
// Stitch-style ops console shell.
//
// Header surfaces every action:
//  - Top tabs (Network/Billing/Compliance/Security) route to sub-pages
//  - Bell: real-time admin activity, action filter, mark-all-reviewed
//  - Settings: explicit Light/Dark buttons for public site theme, live-toast
//    mute, API health, danger-zone clear-cache
//  - Help: keyboard shortcuts grid, version info, support links
//  - Avatar: profile section + session info + sign out
//  - System Status pill: live API health + uptime + manual refresh
//
// Admin shell is intentionally dark only (the Stitch design is dark-first).
// The Settings menu toggles the PUBLIC site theme.

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useAuth } from '@/store/auth';
import { api, errorMessage } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import toast from 'react-hot-toast';
import {
  LayoutDashboard, Gavel, FileCheck2, Users, ScrollText, Wallet,
  Bell, Settings, HelpCircle, LogOut, ExternalLink, Sun, Moon,
  ShieldCheck, BookOpen, Github, RefreshCw, Activity, ChevronRight,
  Filter, Check, X, Mail, Volume2, VolumeX, Keyboard, Info, Eye,
  Trash2, AlertTriangle, User as UserIcon, Sparkles,
} from 'lucide-react';

const OPS = {
  surface:           '#131315',
  surfaceLow:        '#1c1b1d',
  surfaceContainer:  '#201f22',
  surfaceHigh:       '#2a2a2c',
  surfaceHighest:    '#353437',
  onSurface:         '#e5e1e4',
  onSurfaceVariant:  '#bec8d2',
  outlineVariant:    '#3e4850',
  primary:           '#89ceff',
  onPrimary:         '#00344d',
  secondary:         '#4edea3',
  tertiary:          '#fbabff',
  error:             '#ffb4ab',
} as const;

const APP_VERSION = 'v2.4.0';
const SUPPORT_EMAIL = 'support@adhive.io';

type NavItem = { href: string; label: string; icon: any };
const SIDEBAR: NavItem[] = [
  { href: '/admin',              label: 'Dashboard',    icon: LayoutDashboard },
  { href: '/admin/moderation',   label: 'Moderation',   icon: Gavel },
  { href: '/admin/verification', label: 'Verification', icon: FileCheck2 },
  { href: '/admin/users',        label: 'Users',        icon: Users },
  { href: '/admin/audit',        label: 'Audit log',    icon: ScrollText },
  { href: '/admin/transactions', label: 'Transactions', icon: Wallet },
];

type TopTab = { label: string; href: string };
const TOP_TABS: TopTab[] = [
  { label: 'Network',    href: '/admin' },
  { label: 'Billing',    href: '/admin/billing' },
  { label: 'Compliance', href: '/admin/compliance' },
  { label: 'Security',   href: '/admin/security' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname() || '';

  useEffect(() => {
    if (user === null) router.replace('/login?next=/admin');
    if (user && user.role !== 'admin') router.replace('/dashboard');
  }, [user, router]);

  // Confirm sign out + toast + redirect.
  const handleSignOut = () => {
    if (!confirm('Sign out of the admin console?')) return;
    logout();
    toast.success('Signed out');
    router.push('/login');
  };

  if (!user) {
    return (
      <div className="min-h-screen grid place-items-center text-sm" style={{ background: OPS.surface, color: OPS.onSurfaceVariant }}>
        Checking permissions…
      </div>
    );
  }
  if (user.role !== 'admin') return null;

  const initial = user.name?.[0]?.toUpperCase() || 'A';

  return (
    <div className="dark admin-ops min-h-screen" style={{ background: OPS.surface, color: OPS.onSurface }}>
      {/* ── Top header ────────────────────────────────────────────────── */}
      <header
        className="flex justify-between items-center px-5 w-full sticky top-0 z-50 h-14 border-b"
        style={{ background: OPS.surface, borderColor: OPS.outlineVariant }}
      >
        <div className="flex items-center gap-6">
          <Link href="/admin" className="text-[20px] font-semibold tracking-tight" style={{ color: OPS.primary }}>
            AdHive AI
          </Link>
          <nav className="hidden md:flex gap-1 items-center">
            {TOP_TABS.map((t) => {
              const active = t.href === '/admin' ? pathname === '/admin' : pathname.startsWith(t.href);
              return (
                <Link
                  key={t.label}
                  href={t.href}
                  className="text-[14px] font-semibold px-2 py-1 rounded transition-colors"
                  style={
                    active
                      ? { color: OPS.primary, borderBottom: `2px solid ${OPS.primary}`, borderRadius: 0, paddingBottom: 2 }
                      : { color: OPS.onSurfaceVariant }
                  }
                  onMouseEnter={(e) => { if (!active) (e.currentTarget as HTMLElement).style.background = OPS.surfaceHigh; }}
                  onMouseLeave={(e) => { if (!active) (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                >
                  {t.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <Link
            href="/upload"
            className="px-4 py-1.5 rounded text-[13px] font-semibold active:scale-95 transition-transform"
            style={{ background: OPS.primary, color: OPS.onPrimary }}
          >
            Create Campaign
          </Link>
          <NotificationsBell />
          <SettingsMenu />
          <HelpMenu />
          <AvatarMenu user={user} initial={initial} onSignOut={handleSignOut} />
        </div>
      </header>

      <div className="flex">
        {/* ── Sidebar ─────────────────────────────────────────────────── */}
        <aside
          className="fixed left-0 top-14 h-[calc(100vh-3.5rem)] w-[240px] border-r flex flex-col py-5"
          style={{ background: OPS.surfaceContainer, borderColor: OPS.outlineVariant }}
        >
          <div className="px-4 mb-6">
            <Link href="/admin" className="flex items-center gap-3">
              <div className="w-8 h-8 rounded grid place-items-center font-bold" style={{ background: OPS.primary, color: OPS.onPrimary }}>
                A
              </div>
              <div>
                <div className="text-[16px] font-bold leading-tight">AdHive Ops</div>
                <div className="mono text-[11px] uppercase opacity-70" style={{ color: OPS.onSurfaceVariant }}>{APP_VERSION} · stable</div>
              </div>
            </Link>
          </div>

          <nav className="flex-1 px-2 space-y-1">
            {SIDEBAR.map((n) => {
              const active = pathname === n.href;
              const Icon = n.icon;
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  className="group flex items-center gap-2 px-3 py-2 rounded-lg transition-all"
                  style={
                    active
                      ? { background: '#00a572', color: '#00311f' }
                      : { color: OPS.onSurfaceVariant }
                  }
                  onMouseEnter={(e) => { if (!active) (e.currentTarget as HTMLElement).style.background = OPS.surfaceHigh; }}
                  onMouseLeave={(e) => { if (!active) (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
                >
                  <Icon size={18} />
                  <span className="mono text-[11px] uppercase">{n.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="px-4 mt-auto">
            <SystemStatusPill />
            <div className="space-y-1 mt-3">
              <Link
                href="/"
                className="group flex items-center gap-2 px-3 py-2 rounded-lg transition-colors"
                style={{ color: OPS.onSurfaceVariant }}
                onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.background = OPS.surfaceHigh}
                onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.background = 'transparent'}
              >
                <ExternalLink size={14} />
                <span className="mono text-[11px] uppercase">Public site</span>
              </Link>
              <button
                onClick={handleSignOut}
                className="group w-full flex items-center gap-2 px-3 py-2 rounded-lg transition-colors"
                style={{ color: OPS.onSurfaceVariant }}
                onMouseEnter={(e) => (e.currentTarget as HTMLElement).style.background = OPS.surfaceHigh}
                onMouseLeave={(e) => (e.currentTarget as HTMLElement).style.background = 'transparent'}
              >
                <LogOut size={14} />
                <span className="mono text-[11px] uppercase">Sign out</span>
              </button>
            </div>
          </div>
        </aside>

        <div className="ml-[240px] flex-1 min-w-0 min-h-[calc(100vh-3.5rem)]">
          {children}
        </div>
      </div>
    </div>
  );
}

// ── Reusable popover machinery ─────────────────────────────────────────

function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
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
  return { open, setOpen, ref };
}

function PopoverShell({
  pRef, children, width = 360, align = 'right',
}: { pRef: React.RefObject<HTMLDivElement>; children: React.ReactNode; width?: number; align?: 'left' | 'right' }) {
  return (
    <div
      ref={pRef as any}
      className="absolute top-full mt-2 rounded-lg border z-50 overflow-hidden"
      style={{
        background: OPS.surfaceContainer,
        borderColor: OPS.outlineVariant,
        width,
        [align]: 0,
        boxShadow: '0 20px 40px -12px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,255,255,0.02)',
      } as React.CSSProperties}
    >
      {children}
    </div>
  );
}

function PopoverHeader({ title, sub, action }: { title: string; sub?: string; action?: React.ReactNode }) {
  return (
    <div className="px-4 py-3 border-b flex items-start justify-between gap-3" style={{ borderColor: OPS.outlineVariant, background: OPS.surfaceLow }}>
      <div className="min-w-0">
        <div className="mono text-[11px] uppercase font-bold" style={{ color: OPS.onSurface }}>{title}</div>
        {sub && <div className="text-[12px] mt-0.5" style={{ color: OPS.onSurfaceVariant }}>{sub}</div>}
      </div>
      {action}
    </div>
  );
}

function PopoverItem({ icon: Icon, label, sub, onClick, href, tone, danger, rightSlot }: {
  icon?: any; label: string; sub?: string; onClick?: () => void; href?: string; tone?: string; danger?: boolean; rightSlot?: React.ReactNode;
}) {
  const fg = danger ? OPS.error : tone || OPS.onSurface;
  const body = (
    <>
      {Icon && <Icon size={14} style={{ color: fg, opacity: 0.85 }} />}
      <div className="flex-1 min-w-0 text-left">
        <div className="text-[13px]" style={{ color: fg }}>{label}</div>
        {sub && <div className="text-[11px] truncate" style={{ color: OPS.onSurfaceVariant }}>{sub}</div>}
      </div>
      {rightSlot || (href ? <ChevronRight size={12} style={{ color: OPS.onSurfaceVariant, opacity: 0.5 }} /> : null)}
    </>
  );
  const className = 'w-full flex items-center gap-3 px-4 py-2.5 transition-colors';
  const hover = (on: boolean) => (e: any) => (e.currentTarget.style.background = on ? OPS.surfaceHigh : 'transparent');
  if (href) {
    return (
      <Link href={href} className={className} onMouseEnter={hover(true)} onMouseLeave={hover(false)}>
        {body}
      </Link>
    );
  }
  return (
    <button className={className} onClick={onClick} onMouseEnter={hover(true)} onMouseLeave={hover(false)}>
      {body}
    </button>
  );
}

function HeaderIcon({ icon: Icon, badge, onClick, title, active }: { icon: any; badge?: string | number; onClick: () => void; title: string; active?: boolean }) {
  return (
    <button
      onClick={onClick}
      className="relative w-8 h-8 rounded grid place-items-center transition-colors"
      title={title}
      style={{ background: active ? OPS.surfaceHigh : 'transparent', color: active ? OPS.primary : OPS.onSurfaceVariant }}
      onMouseEnter={(e) => { if (!active) e.currentTarget.style.background = OPS.surfaceHigh; }}
      onMouseLeave={(e) => { if (!active) e.currentTarget.style.background = 'transparent'; }}
    >
      <Icon size={18} />
      {badge !== undefined && badge !== '' && Number(badge) > 0 && (
        <span
          className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] rounded-full text-[10px] font-bold grid place-items-center px-1"
          style={{ background: OPS.tertiary, color: '#580065' }}
        >
          {Number(badge) > 99 ? '99+' : badge}
        </span>
      )}
    </button>
  );
}

// ── Bell ───────────────────────────────────────────────────────────────

const BELL_ACK_KEY = 'adhive_admin_bell_ack';

type Tone = 'primary' | 'secondary' | 'tertiary' | 'error' | 'neutral';
type AuditEntry = { _id: string; action: string; admin?: { name?: string }; target?: string; createdAt: string };

function actionTone(action?: string): Tone {
  if (!action) return 'neutral';
  if (action.includes('reject') || action.includes('ban')) return 'error';
  if (action.includes('approve') || action.includes('verify')) return 'secondary';
  if (action.includes('featured')) return 'tertiary';
  return 'primary';
}

function toneColor(t: Tone): string {
  return ({
    primary: OPS.primary, secondary: OPS.secondary, tertiary: OPS.tertiary, error: OPS.error, neutral: OPS.onSurfaceVariant,
  } as Record<Tone, string>)[t];
}

function NotificationsBell() {
  const { open, setOpen, ref } = usePopover();
  const [items, setItems] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [filter, setFilter] = useState<'all' | 'approve' | 'reject' | 'ban' | 'verify'>('all');
  const [ackTs, setAckTs] = useState<number>(() => {
    if (typeof window === 'undefined') return 0;
    return Number(localStorage.getItem(BELL_ACK_KEY) || '0');
  });
  const [liveBump, setLiveBump] = useState(0);

  const load = () => {
    setLoading(true);
    api.get('/admin/audit-log?limit=20')
      .then(({ data }) => setItems(data.items || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => { if (open) load(); }, [open]);

  // Live socket events bump the unread count even when popover is closed.
  useEffect(() => {
    const s = getSocket();
    if (!s) return;
    const bump = () => setLiveBump((n) => n + 1);
    s.on('admin:user:new', bump);
    s.on('admin:purchase:new', bump);
    return () => {
      s.off('admin:user:new', bump);
      s.off('admin:purchase:new', bump);
    };
  }, []);

  // Periodic background poll so the count stays fresh even without socket events.
  useEffect(() => {
    const t = setInterval(() => {
      api.get('/admin/audit-log?limit=20')
        .then(({ data }) => setItems(data.items || []))
        .catch(() => { /* ignore */ });
    }, 60_000);
    return () => clearInterval(t);
  }, []);

  const unread = items.filter((i) => new Date(i.createdAt).getTime() > ackTs).length + liveBump;
  const filtered = filter === 'all'
    ? items
    : items.filter((i) => (i.action || '').includes(filter));

  const markAllReviewed = () => {
    const ts = Date.now();
    setAckTs(ts);
    setLiveBump(0);
    if (typeof window !== 'undefined') localStorage.setItem(BELL_ACK_KEY, String(ts));
    toast.success('Marked all as reviewed');
  };

  const FILTERS: { id: typeof filter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'approve', label: 'Approvals' },
    { id: 'reject', label: 'Rejections' },
    { id: 'ban', label: 'Bans' },
    { id: 'verify', label: 'Verifications' },
  ];

  return (
    <div className="relative" ref={ref}>
      <HeaderIcon icon={Bell} title="Notifications" badge={unread > 0 ? String(unread) : undefined} onClick={() => setOpen(!open)} active={open} />
      {open && (
        <PopoverShell pRef={ref} width={420}>
          <PopoverHeader
            title="Notifications"
            sub={`${items.length} recent admin events · ${unread} unread`}
            action={
              <button
                onClick={markAllReviewed}
                disabled={unread === 0}
                className="mono text-[10px] uppercase px-2 py-1 rounded disabled:opacity-40"
                style={{ color: OPS.primary, border: `1px solid ${OPS.outlineVariant}` }}
              >
                Mark all reviewed
              </button>
            }
          />
          {/* Filter chips */}
          <div className="px-4 py-2 border-b flex items-center gap-1 overflow-x-auto" style={{ borderColor: OPS.outlineVariant, background: OPS.surfaceLow }}>
            <Filter size={12} style={{ color: OPS.onSurfaceVariant, marginRight: 4, flexShrink: 0 }} />
            {FILTERS.map((f) => {
              const active = filter === f.id;
              return (
                <button
                  key={f.id}
                  onClick={() => setFilter(f.id)}
                  className="mono text-[10px] uppercase px-2 py-1 rounded-full whitespace-nowrap transition-colors"
                  style={{
                    background: active ? OPS.primary : 'transparent',
                    color: active ? OPS.onPrimary : OPS.onSurfaceVariant,
                    border: `1px solid ${active ? OPS.primary : OPS.outlineVariant}`,
                  }}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {loading ? (
              <div className="px-4 py-8 text-center text-[12px]" style={{ color: OPS.onSurfaceVariant }}>Loading…</div>
            ) : filtered.length === 0 ? (
              <div className="px-4 py-8 text-center text-[12px]" style={{ color: OPS.onSurfaceVariant }}>
                {items.length === 0 ? 'No activity yet.' : 'No events match this filter.'}
              </div>
            ) : (
              <ul className="divide-y" style={{ borderColor: OPS.outlineVariant }}>
                {filtered.map((e) => {
                  const isUnread = new Date(e.createdAt).getTime() > ackTs;
                  const tone = toneColor(actionTone(e.action));
                  return (
                    <li
                      key={e._id}
                      className="px-4 py-3 relative"
                      style={{ borderColor: OPS.outlineVariant }}
                      onMouseEnter={(ev: any) => (ev.currentTarget.style.background = OPS.surfaceHigh)}
                      onMouseLeave={(ev: any) => (ev.currentTarget.style.background = 'transparent')}
                    >
                      {isUnread && (
                        <span
                          className="absolute left-1.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full"
                          style={{ background: OPS.tertiary }}
                        />
                      )}
                      <div className="flex items-start gap-2.5">
                        <span
                          className="mono text-[10px] uppercase px-1.5 py-0.5 rounded shrink-0 font-semibold"
                          style={{ background: 'rgba(255,255,255,0.05)', color: tone }}
                        >
                          {e.action}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[12px] truncate">
                            <strong>{e.admin?.name || 'Admin'}</strong>
                            <span style={{ color: OPS.onSurfaceVariant }}> · {e.target || '—'}</span>
                          </div>
                          <div className="mono text-[10px] mt-0.5" style={{ color: OPS.onSurfaceVariant }}>
                            {new Date(e.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <div className="border-t" style={{ borderColor: OPS.outlineVariant }}>
            <PopoverItem icon={ScrollText} label="Open full audit log" href="/admin/audit" />
          </div>
        </PopoverShell>
      )}
    </div>
  );
}

// ── Settings ───────────────────────────────────────────────────────────

const TOAST_MUTE_KEY = 'adhive_admin_toast_mute';
const SHORTCUTS_KEY  = 'adhive_admin_shortcuts_on';

function SettingsMenu() {
  const { open, setOpen, ref } = usePopover();
  const { theme, setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [healthy, setHealthy] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);
  const [latency, setLatency] = useState<number | null>(null);
  const [muteToasts, setMuteToasts] = useState(false);
  const [shortcuts, setShortcuts] = useState(true);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      setMuteToasts(localStorage.getItem(TOAST_MUTE_KEY) === '1');
      setShortcuts(localStorage.getItem(SHORTCUTS_KEY) !== '0');
    }
  }, []);

  const checkHealth = async () => {
    setChecking(true);
    const t0 = performance.now();
    try {
      const { data } = await api.get('/health' as any);
      const ms = Math.round(performance.now() - t0);
      setLatency(ms);
      const ok = data?.status === 'ok';
      setHealthy(ok);
      toast.success(`API healthy · ${ms}ms`);
    } catch (e) {
      setHealthy(false);
      setLatency(null);
      toast.error(errorMessage(e, 'API unreachable'));
    } finally {
      setChecking(false);
    }
  };

  const setMute = (v: boolean) => {
    setMuteToasts(v);
    if (typeof window !== 'undefined') localStorage.setItem(TOAST_MUTE_KEY, v ? '1' : '0');
    toast.success(v ? 'Live event toasts muted' : 'Live event toasts on');
  };

  const setShortcutsOn = (v: boolean) => {
    setShortcuts(v);
    if (typeof window !== 'undefined') localStorage.setItem(SHORTCUTS_KEY, v ? '1' : '0');
  };

  const clearLocalCache = () => {
    if (!confirm('Clear local UI preferences (theme, mute, ack timestamps)? You will stay signed in.')) return;
    if (typeof window === 'undefined') return;
    const keep = localStorage.getItem('adhive_token');
    const session = localStorage.getItem('adhive_auth');
    localStorage.clear();
    if (keep) localStorage.setItem('adhive_token', keep);
    if (session) localStorage.setItem('adhive_auth', session);
    toast.success('Local UI preferences cleared');
    setOpen(false);
  };

  const activeTheme = mounted ? (theme === 'system' ? resolvedTheme : theme) : 'light';

  return (
    <div className="relative" ref={ref}>
      <HeaderIcon icon={Settings} title="Settings" onClick={() => setOpen(!open)} active={open} />
      {open && (
        <PopoverShell pRef={ref} width={380}>
          <PopoverHeader title="Settings" sub="Console preferences and diagnostics" />

          {/* Theme */}
          <div className="px-4 py-3 border-b" style={{ borderColor: OPS.outlineVariant }}>
            <div className="mono text-[10px] uppercase mb-2" style={{ color: OPS.onSurfaceVariant }}>Public site theme</div>
            <div className="grid grid-cols-2 gap-2">
              <ThemeBtn icon={Sun} label="Light" active={activeTheme === 'light'} onClick={() => setTheme('light')} />
              <ThemeBtn icon={Moon} label="Dark"  active={activeTheme === 'dark'}  onClick={() => setTheme('dark')} />
            </div>
            <div className="text-[11px] mt-2 flex items-start gap-1.5" style={{ color: OPS.onSurfaceVariant }}>
              <Info size={11} className="mt-0.5 shrink-0" />
              <span>Admin console is dark by design. This setting controls the public site only.</span>
            </div>
          </div>

          {/* Live event toasts */}
          <div className="px-4 py-3 border-b" style={{ borderColor: OPS.outlineVariant }}>
            <ToggleRow
              icon={muteToasts ? VolumeX : Volume2}
              label="Live event toasts"
              sub={muteToasts ? 'Muted — events still appear in feed' : 'On — toast for each signup/sale'}
              value={!muteToasts}
              onChange={(v) => setMute(!v)}
            />
            <ToggleRow
              icon={Keyboard}
              label="Keyboard shortcuts"
              sub="Enable ⌘K, G+D, etc. (preview)"
              value={shortcuts}
              onChange={setShortcutsOn}
            />
          </div>

          {/* Diagnostics */}
          <div className="px-4 py-3 border-b" style={{ borderColor: OPS.outlineVariant }}>
            <div className="mono text-[10px] uppercase mb-2" style={{ color: OPS.onSurfaceVariant }}>Diagnostics</div>
            <button
              onClick={checkHealth}
              disabled={checking}
              className="w-full flex items-center justify-between px-3 py-2 rounded border transition-colors disabled:opacity-50"
              style={{ borderColor: OPS.outlineVariant, color: OPS.onSurface, background: OPS.surfaceLow }}
              onMouseEnter={(e) => (e.currentTarget.style.background = OPS.surfaceHigh)}
              onMouseLeave={(e) => (e.currentTarget.style.background = OPS.surfaceLow)}
            >
              <div className="flex items-center gap-2">
                {checking ? <RefreshCw size={14} className="animate-spin" /> : <Activity size={14} />}
                <span className="text-[13px]">Check API health</span>
              </div>
              <span className="mono text-[11px] tnum" style={{ color: healthy === null ? OPS.onSurfaceVariant : healthy ? OPS.secondary : OPS.error }}>
                {healthy === null ? 'Not checked' : healthy ? `OK · ${latency}ms` : 'DOWN'}
              </span>
            </button>
          </div>

          {/* Danger */}
          <PopoverItem icon={Trash2} label="Clear local UI preferences" sub="Theme, mute, ack timestamps" onClick={clearLocalCache} danger />
        </PopoverShell>
      )}
    </div>
  );
}

function ThemeBtn({ icon: Icon, label, active, onClick }: { icon: any; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-1 py-3 rounded border transition-all"
      style={{
        background: active ? OPS.primary : OPS.surfaceLow,
        borderColor: active ? OPS.primary : OPS.outlineVariant,
        color: active ? OPS.onPrimary : OPS.onSurface,
      }}
    >
      <Icon size={16} />
      <span className="mono text-[11px] uppercase font-semibold">{label}</span>
      {active && <Check size={11} style={{ marginTop: -2 }} />}
    </button>
  );
}

function ToggleRow({ icon: Icon, label, sub, value, onChange }: {
  icon: any; label: string; sub?: string; value: boolean; onChange: (v: boolean) => void;
}) {
  return (
    <button
      onClick={() => onChange(!value)}
      className="w-full flex items-center gap-3 py-2 transition-colors text-left"
    >
      <Icon size={14} style={{ color: OPS.onSurfaceVariant }} />
      <div className="flex-1 min-w-0">
        <div className="text-[13px]" style={{ color: OPS.onSurface }}>{label}</div>
        {sub && <div className="text-[11px]" style={{ color: OPS.onSurfaceVariant }}>{sub}</div>}
      </div>
      <span
        className="relative inline-block w-8 h-4 rounded-full transition-colors shrink-0"
        style={{ background: value ? OPS.secondary : OPS.outlineVariant }}
      >
        <span
          className="absolute top-0.5 left-0.5 w-3 h-3 rounded-full transition-transform"
          style={{ background: '#fff', transform: value ? 'translateX(16px)' : 'translateX(0)' }}
        />
      </span>
    </button>
  );
}

// ── Help ───────────────────────────────────────────────────────────────

const SHORTCUTS: { keys: string[]; desc: string }[] = [
  { keys: ['G', 'D'],   desc: 'Go to Dashboard' },
  { keys: ['G', 'M'],   desc: 'Go to Moderation' },
  { keys: ['G', 'U'],   desc: 'Go to Users' },
  { keys: ['G', 'A'],   desc: 'Go to Audit log' },
  { keys: ['G', 'T'],   desc: 'Go to Transactions' },
  { keys: ['⌘', 'K'],   desc: 'Command palette (soon)' },
  { keys: ['?'],        desc: 'Open this help menu' },
  { keys: ['Esc'],      desc: 'Close popover' },
];

function HelpMenu() {
  const { open, setOpen, ref } = usePopover();

  // ? opens help
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '?' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [setOpen]);

  return (
    <div className="relative" ref={ref}>
      <HeaderIcon icon={HelpCircle} title="Help (press ?)" onClick={() => setOpen(!open)} active={open} />
      {open && (
        <PopoverShell pRef={ref} width={400}>
          <PopoverHeader title="Help & shortcuts" sub="Press ? anywhere to open this menu" />

          {/* Shortcuts grid */}
          <div className="px-4 py-3 border-b" style={{ borderColor: OPS.outlineVariant }}>
            <div className="mono text-[10px] uppercase mb-2" style={{ color: OPS.onSurfaceVariant }}>Keyboard shortcuts</div>
            <div className="space-y-1.5">
              {SHORTCUTS.map((s, i) => (
                <div key={i} className="flex items-center justify-between gap-2">
                  <span className="text-[12px]" style={{ color: OPS.onSurface }}>{s.desc}</span>
                  <span className="flex gap-1">
                    {s.keys.map((k, j) => (
                      <kbd
                        key={j}
                        className="mono text-[10px] px-1.5 py-0.5 rounded border"
                        style={{ background: OPS.surfaceLow, borderColor: OPS.outlineVariant, color: OPS.onSurface, minWidth: 18, textAlign: 'center' }}
                      >
                        {k}
                      </kbd>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Resources */}
          <div className="py-1 border-b" style={{ borderColor: OPS.outlineVariant }}>
            <PopoverItem icon={BookOpen} label="Platform docs" sub="How AdHive works" href="/how-it-works" />
            <PopoverItem icon={Eye} label="View as a buyer" sub="Open public marketplace" href="/marketplace" />
            <PopoverItem icon={Mail} label="Contact support" sub={SUPPORT_EMAIL} onClick={() => { window.location.href = `mailto:${SUPPORT_EMAIL}?subject=AdHive%20Admin`; }} />
            <PopoverItem icon={Github} label="Project repo" sub="Configure repo URL in /admin" onClick={() => toast('Repo URL not configured', { icon: 'ℹ️' })} />
          </div>

          {/* About */}
          <div className="px-4 py-3">
            <div className="mono text-[10px] uppercase mb-1.5" style={{ color: OPS.onSurfaceVariant }}>About</div>
            <div className="flex items-center justify-between text-[12px]">
              <span style={{ color: OPS.onSurfaceVariant }}>Build</span>
              <span className="mono tnum" style={{ color: OPS.onSurface }}>{APP_VERSION}</span>
            </div>
            <div className="flex items-center justify-between text-[12px] mt-1">
              <span style={{ color: OPS.onSurfaceVariant }}>Channel</span>
              <span className="mono uppercase" style={{ color: OPS.secondary }}>Stable</span>
            </div>
          </div>
        </PopoverShell>
      )}
    </div>
  );
}

// ── Avatar ─────────────────────────────────────────────────────────────

function AvatarMenu({ user, initial, onSignOut }: { user: any; initial: string; onSignOut: () => void }) {
  const { open, setOpen, ref } = usePopover();
  const [tokenInfo, setTokenInfo] = useState<{ exp?: number; iat?: number } | null>(null);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const t = localStorage.getItem('adhive_token');
    if (!t) return;
    try {
      const payload = JSON.parse(atob(t.split('.')[1]));
      setTokenInfo({ exp: payload.exp, iat: payload.iat });
    } catch {/* ignore */}
  }, [open]);

  const expiresIn = tokenInfo?.exp ? tokenInfo.exp * 1000 - Date.now() : null;
  const expLabel = expiresIn === null ? '—' : expiresIn < 0 ? 'Expired' : formatDuration(expiresIn);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="w-8 h-8 rounded-full border grid place-items-center text-[12px] font-bold transition-transform active:scale-95"
        style={{
          background: open ? OPS.primary : OPS.surfaceHigh,
          borderColor: open ? OPS.primary : OPS.outlineVariant,
          color: open ? OPS.onPrimary : OPS.primary,
        }}
      >
        {initial}
      </button>
      {open && (
        <PopoverShell pRef={ref} width={360}>
          {/* Identity card */}
          <div className="px-4 py-4 border-b" style={{ borderColor: OPS.outlineVariant, background: OPS.surfaceLow }}>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full grid place-items-center font-bold text-[18px] shrink-0" style={{ background: OPS.primary, color: OPS.onPrimary }}>
                {initial}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-bold truncate">{user.name}</div>
                <div className="text-[12px] truncate" style={{ color: OPS.onSurfaceVariant }}>{user.email}</div>
              </div>
              <span
                className="mono text-[10px] uppercase px-1.5 py-0.5 rounded shrink-0 font-semibold"
                style={{ background: 'rgba(137, 206, 255, 0.15)', color: OPS.primary }}
              >
                Admin
              </span>
            </div>
            {/* Session info */}
            <div className="mt-3 pt-3 border-t grid grid-cols-2 gap-2" style={{ borderColor: OPS.outlineVariant }}>
              <div>
                <div className="mono text-[10px] uppercase" style={{ color: OPS.onSurfaceVariant }}>Session expires</div>
                <div className="mono text-[11px] tnum mt-0.5" style={{ color: expiresIn && expiresIn < 0 ? OPS.error : OPS.onSurface }}>{expLabel}</div>
              </div>
              <div>
                <div className="mono text-[10px] uppercase" style={{ color: OPS.onSurfaceVariant }}>Account ID</div>
                <div className="mono text-[11px] tnum mt-0.5 truncate" style={{ color: OPS.onSurface }}>{String(user._id).slice(-8)}</div>
              </div>
            </div>
          </div>

          {/* Quick links */}
          <div className="py-1 border-b" style={{ borderColor: OPS.outlineVariant }}>
            <PopoverItem icon={LayoutDashboard} label="Admin dashboard" sub="Live ops overview" href="/admin" />
            <PopoverItem icon={UserIcon} label="Your public profile" sub="As buyers see you" href="/dashboard" />
            <PopoverItem icon={Users} label="Manage users" sub="Verify, ban, search" href="/admin/users" />
            <PopoverItem icon={Sparkles} label="Switch to public site" sub="Browse as a customer" href="/" />
          </div>

          {/* Danger */}
          <PopoverItem icon={LogOut} label="Sign out" sub="Returns to login page" onClick={onSignOut} danger />
        </PopoverShell>
      )}
    </div>
  );
}

// ── Sidebar System Status pill ──────────────────────────────────────────

function SystemStatusPill() {
  const { open, setOpen, ref } = usePopover();
  const [state, setState] = useState<{ api: boolean | null; uptime?: number; ts?: number; latency?: number }>({ api: null });
  const [checking, setChecking] = useState(false);

  const check = async () => {
    setChecking(true);
    const t0 = performance.now();
    try {
      const { data } = await api.get('/health' as any);
      setState({
        api: data?.status === 'ok',
        uptime: data?.uptime,
        ts: data?.ts,
        latency: Math.round(performance.now() - t0),
      });
    } catch {
      setState({ api: false });
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    check();
    const t = setInterval(check, 30_000);
    return () => clearInterval(t);
  }, []);

  const ok = state.api === true;

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="w-full border py-2 rounded mono text-[11px] uppercase flex items-center justify-center gap-2 transition-colors"
        style={{
          background: OPS.surfaceHighest,
          borderColor: OPS.outlineVariant,
          color: OPS.onSurfaceVariant,
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = OPS.surfaceHigh)}
        onMouseLeave={(e) => (e.currentTarget.style.background = OPS.surfaceHighest)}
      >
        <span className="relative inline-flex" style={{ color: ok ? OPS.secondary : OPS.error }}>
          <span className={`${ok ? 'pulse-ring' : ''} relative w-1.5 h-1.5 rounded-full`} style={{ background: ok ? OPS.secondary : OPS.error }} />
        </span>
        System Status
      </button>
      {open && (
        <div
          className="absolute bottom-full mb-2 left-0 right-0 rounded-lg border overflow-hidden"
          style={{
            background: OPS.surfaceContainer,
            borderColor: OPS.outlineVariant,
            boxShadow: '0 20px 40px -12px rgba(0,0,0,0.7)',
            minWidth: 280,
          }}
        >
          <PopoverHeader title="System health" sub={ok ? 'All systems operational' : state.api === false ? 'API unreachable' : 'Checking…'} />
          <div className="p-3 space-y-2 text-[12px]">
            <Row label="API" tone={ok ? OPS.secondary : OPS.error} value={ok ? `Online · ${state.latency}ms` : state.api === false ? 'Down' : '—'} />
            {state.uptime !== undefined && (
              <Row label="Uptime" tone={OPS.onSurface} value={formatUptime(state.uptime)} />
            )}
            <Row label="Frontend" tone={OPS.secondary} value="Online" />
            <Row label="Build" tone={OPS.onSurface} value={APP_VERSION} />
            <Row label="Last check" tone={OPS.onSurfaceVariant} value={state.ts ? new Date(state.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—'} />
          </div>
          <div className="border-t" style={{ borderColor: OPS.outlineVariant }}>
            <button
              onClick={check}
              disabled={checking}
              className="w-full px-3 py-2 mono text-[11px] uppercase transition-colors flex items-center justify-center gap-2"
              style={{ color: OPS.onSurfaceVariant }}
              onMouseEnter={(e) => (e.currentTarget.style.background = OPS.surfaceHigh)}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
            >
              <RefreshCw size={12} className={checking ? 'animate-spin' : ''} />
              {checking ? 'Checking…' : 'Refresh now'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value, tone }: { label: string; value: React.ReactNode; tone: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="mono text-[11px] uppercase" style={{ color: OPS.onSurfaceVariant }}>{label}</span>
      <span className="mono text-[11px] tnum" style={{ color: tone }}>{value}</span>
    </div>
  );
}

function formatUptime(seconds: number): string {
  if (seconds < 60) return `${Math.floor(seconds)}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${Math.floor(seconds % 60)}s`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
  return `${Math.floor(seconds / 86400)}d ${Math.floor((seconds % 86400) / 3600)}h`;
}

function formatDuration(ms: number): string {
  if (ms < 0) return 'Expired';
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  const d = Math.floor(s / 86400);
  return `${d}d ${Math.floor((s % 86400) / 3600)}h`;
}
