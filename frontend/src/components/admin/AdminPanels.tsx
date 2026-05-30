'use client';
// All admin panel components live here. Each route under /admin/* renders
// the matching panel as its only child — the shell (layout) provides the
// sidebar + header. Visual treatment: tighter density, monospace tabular
// figures for numbers, slate accent for the destructive side.

import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { getSocket } from '@/lib/socket';
import { formatCents } from '@/lib/utils';
import toast from 'react-hot-toast';
import {
  Users, Loader2, Check, X, Star, UserPlus, CreditCard,
  ShieldCheck, Server, AlertTriangle, MoreVertical, ArrowRight,
  Search, Filter, Download, RefreshCw,
} from 'lucide-react';

// Material You-ish dark palette from the Stitch design
export const OPS = {
  surface:           '#131315',
  surfaceLowest:     '#0e0e10',
  surfaceLow:        '#1c1b1d',
  surfaceContainer:  '#201f22',
  surfaceHigh:       '#2a2a2c',
  surfaceHighest:    '#353437',
  onSurface:         '#e5e1e4',
  onSurfaceVariant:  '#bec8d2',
  outline:           '#88929b',
  outlineVariant:    '#3e4850',
  primary:           '#89ceff',     // sky — live/connectivity
  primaryContainer:  '#0ea5e9',
  onPrimary:         '#00344d',
  secondary:         '#4edea3',     // emerald — money positive
  secondaryContainer:'#00a572',
  onSecondaryContainer: '#00311f',
  tertiary:          '#fbabff',     // fuchsia — user growth
  tertiaryContainer: '#eb5eff',
  onTertiary:        '#580065',
  error:             '#ffb4ab',     // rose — refunds/errors
} as const;

type ModKind = 'prompt' | 'pack' | 'ad';

// ── Ops helpers ──────────────────────────────────────────────────────────

export function Skeleton() {
  return (
    <div className="flex items-center justify-center py-12" style={{ color: OPS.onSurfaceVariant }}>
      <Loader2 className="animate-spin mr-2" size={16} /> Loading…
    </div>
  );
}

export function SectionHeading({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3 mb-4">
      <h1 className="text-[20px] font-semibold tracking-tight" style={{ color: OPS.onSurface }}>{children}</h1>
      {action}
    </div>
  );
}

// Outer wrapper used by every non-overview admin page.
export function OpsPage({ children }: { children: React.ReactNode }) {
  return (
    <div className="p-5 space-y-4" style={{ background: OPS.surface, color: OPS.onSurface, minHeight: '100%' }}>
      {children}
    </div>
  );
}

export function OpsCard({ title, action, children, className = '', noPadding }: {
  title?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  noPadding?: boolean;
}) {
  return (
    <div
      className={`rounded-lg border overflow-hidden ${className}`}
      style={{ background: OPS.surfaceLow, borderColor: OPS.outlineVariant }}
    >
      {title && (
        <div
          className="px-4 py-3 border-b flex items-center justify-between gap-3"
          style={{ background: OPS.surfaceContainer, borderColor: OPS.outlineVariant }}
        >
          <span className="mono text-[11px] uppercase font-bold" style={{ color: OPS.onSurface }}>{title}</span>
          {action}
        </div>
      )}
      <div className={noPadding ? '' : 'p-4'}>{children}</div>
    </div>
  );
}

function OpsInput({ icon: Icon, ...props }: { icon?: any } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="relative inline-flex items-center" style={{ width: props.style?.width || '100%', maxWidth: 280 }}>
      {Icon && <Icon size={14} className="absolute left-2.5 pointer-events-none" style={{ color: OPS.onSurfaceVariant }} />}
      <input
        {...props}
        className={`w-full text-[12px] rounded border h-8 ${Icon ? 'pl-8' : 'pl-3'} pr-3 outline-none focus:ring-1 ${props.className || ''}`}
        style={{
          background: OPS.surfaceLowest,
          borderColor: OPS.outlineVariant,
          color: OPS.onSurface,
          ...props.style,
        }}
      />
    </div>
  );
}

export function OpsBtn({
  tone = 'ghost', size = 'sm', icon: Icon, children, disabled, onClick, type, title, href,
}: {
  tone?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md';
  icon?: any;
  children?: React.ReactNode;
  disabled?: boolean;
  onClick?: () => void;
  type?: 'button' | 'submit';
  title?: string;
  href?: string;
}) {
  const palette: Record<string, { bg: string; fg: string; border: string }> = {
    primary:   { bg: OPS.primary,        fg: OPS.onPrimary,            border: OPS.primary },
    secondary: { bg: OPS.secondaryContainer, fg: OPS.onSecondaryContainer, border: OPS.secondaryContainer },
    danger:    { bg: '#93000a',          fg: '#ffdad6',                border: '#93000a' },
    ghost:     { bg: 'transparent',      fg: OPS.onSurfaceVariant,     border: OPS.outlineVariant },
  };
  const c = palette[tone];
  const className = `inline-flex items-center gap-1.5 rounded mono uppercase font-semibold transition-colors ${
    size === 'sm' ? 'text-[11px] h-7 px-2.5' : 'text-[12px] h-8 px-3'
  } disabled:opacity-50 disabled:cursor-not-allowed`;
  const style: React.CSSProperties = { background: c.bg, color: c.fg, border: `1px solid ${c.border}` };
  if (href) {
    return (
      <a href={href} title={title} className={className} style={style}>
        {Icon && <Icon size={size === 'sm' ? 12 : 14} />}
        {children}
      </a>
    );
  }
  return (
    <button
      type={type || 'button'}
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={className}
      style={style}
    >
      {Icon && <Icon size={size === 'sm' ? 12 : 14} />}
      {children}
    </button>
  );
}

export function OpsChip({ tone, children }: { tone: 'primary' | 'secondary' | 'tertiary' | 'error' | 'neutral'; children: React.ReactNode }) {
  const palette = {
    primary:   { bg: 'rgba(137, 206, 255, 0.15)',  fg: OPS.primary },
    secondary: { bg: 'rgba(78, 222, 163, 0.15)',   fg: OPS.secondary },
    tertiary:  { bg: 'rgba(235, 94, 255, 0.15)',   fg: OPS.tertiary },
    error:     { bg: 'rgba(255, 180, 171, 0.15)',  fg: OPS.error },
    neutral:   { bg: OPS.surfaceHigh,              fg: OPS.onSurfaceVariant },
  }[tone];
  return (
    <span
      className="inline-flex items-center px-1.5 py-0.5 rounded mono text-[10px] uppercase font-semibold"
      style={{ background: palette.bg, color: palette.fg }}
    >
      {children}
    </span>
  );
}

export function OpsAvatar({ id, name, url, size = 28 }: { id?: string; name?: string; url?: string; size?: number }) {
  const color = pickAvatarColor(id);
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt="" className="rounded shrink-0 object-cover" style={{ width: size, height: size }} />
    );
  }
  return (
    <div
      className="rounded grid place-items-center font-bold shrink-0"
      style={{ width: size, height: size, background: OPS.surfaceHighest, color, fontSize: size * 0.42 }}
    >
      {name?.[0]?.toUpperCase() || '?'}
    </div>
  );
}


// ── Live realtime types ─────────────────────────────────────────────────

type LiveUser = { _id: string; name: string; email: string; role?: string };
type LiveSignup = { _id: string; name: string; email: string; createdAt: string };
type LivePurchase = {
  _id: string;
  kind: string;
  pricePaid: number;
  creatorPayout?: number;
  currency: string;
  itemTitle: string;
  buyer: { _id: string; name: string; email: string } | null;
  creator: { _id: string; name: string; email: string } | null;
  createdAt: string;
};

// ── Overview (Stitch ops console) ───────────────────────────────────────

export function OverviewPanel() {
  // Live socket-driven state
  const [online, setOnline] = useState<LiveUser[]>([]);
  const [signups, setSignups] = useState<LiveSignup[]>([]);
  const [purchases, setPurchases] = useState<LivePurchase[]>([]);
  const [connected, setConnected] = useState(false);
  const [flashSignupIds, setFlashSignupIds] = useState<Set<string>>(new Set());
  const [flashPurchaseIds, setFlashPurchaseIds] = useState<Set<string>>(new Set());

  // Snapshot analytics
  const [ov, setOv] = useState<any>(null);
  const [top, setTop] = useState<any[]>([]);
  const [tr, setTr] = useState<any>(null);
  const [active, setActive] = useState<any>(null);
  const [recent, setRecent] = useState<any[]>([]);

  useEffect(() => {
    api.get('/admin/live/snapshot').then(({ data }) => {
      setOnline(data.online?.items || []);
      setSignups(data.recentSignups || []);
      setPurchases(data.recentPurchases || []);
    }).catch((e) => toast.error(errorMessage(e)));

    Promise.all([
      api.get('/admin/analytics/overview'),
      api.get('/admin/analytics/top-creators?range=30d'),
      api.get('/admin/analytics/take-rate?range=30d'),
      api.get('/admin/analytics/active'),
      api.get('/admin/audit-log?limit=8'),
    ]).then(([o, t, r, a, l]) => {
      setOv(o.data); setTop(t.data.items); setTr(r.data); setActive(a.data); setRecent(l.data.items);
    }).catch((e) => toast.error(errorMessage(e)));

    const s = getSocket();
    if (!s) return;
    setConnected(s.connected);

    const onConn = () => setConnected(true);
    const onDis = () => setConnected(false);
    const onPresence = (p: { count: number; online: LiveUser[] }) => setOnline(p.online || []);
    const muted = () => typeof window !== 'undefined' && localStorage.getItem('adhive_admin_toast_mute') === '1';
    const onSignup = (u: LiveSignup) => {
      setSignups((cur) => [u, ...cur.filter((x) => x._id !== u._id)].slice(0, 20));
      setFlashSignupIds((cur) => new Set([...Array.from(cur), u._id]));
      setTimeout(() => {
        setFlashSignupIds((cur) => {
          const n = new Set(cur);
          n.delete(u._id);
          return n;
        });
      }, 4200);
      if (!muted()) toast.success(`New signup · ${u.name}`);
    };
    const onPurchase = (p: LivePurchase) => {
      setPurchases((cur) => [p, ...cur.filter((x) => x._id !== p._id)].slice(0, 20));
      setFlashPurchaseIds((cur) => new Set([...Array.from(cur), p._id]));
      setTimeout(() => {
        setFlashPurchaseIds((cur) => {
          const n = new Set(cur);
          n.delete(p._id);
          return n;
        });
      }, 4200);
      if (!muted()) toast.success(`New sale · ${p.itemTitle}`);
    };

    s.on('connect', onConn);
    s.on('disconnect', onDis);
    s.on('admin:presence:update', onPresence);
    s.on('admin:user:new', onSignup);
    s.on('admin:purchase:new', onPurchase);
    return () => {
      s.off('connect', onConn);
      s.off('disconnect', onDis);
      s.off('admin:presence:update', onPresence);
      s.off('admin:user:new', onSignup);
      s.off('admin:purchase:new', onPurchase);
    };
  }, []);

  const refundRate = ov && ov.purchases30 > 0 ? ((ov.refunded30 / ov.purchases30) * 100).toFixed(2) : '0.0';
  const latestSignup = signups[0];
  const onlineCount = online.length;

  // Ticker items derived from real data
  const ticker = [
    { label: 'GMV · 30d', value: ov ? formatCents(ov.gmv30Cents) : '—', tone: OPS.secondary },
    { label: 'MRR', value: ov ? formatCents(ov.mrrCents) : '—', tone: OPS.primary },
    { label: 'Signups · 30d', value: ov ? String(ov.signups30) : '—', tone: OPS.tertiary },
    { label: 'Purchases · 30d', value: ov ? String(ov.purchases30) : '—', tone: OPS.secondary },
    { label: 'Refund rate', value: `${refundRate}%`, tone: Number(refundRate) > 1 ? OPS.error : OPS.onSurfaceVariant },
  ];

  return (
    <>
      {/* 1. LIVE RIBBON ───────────────────────────────────────────── */}
      <div
        className="sticky top-14 z-40 h-8 flex items-center px-4 overflow-hidden border-b"
        style={{ background: OPS.surfaceLow, borderColor: OPS.outlineVariant }}
      >
        <div className="flex items-center gap-2 mr-6 shrink-0">
          <span className="relative inline-flex" style={{ color: connected ? OPS.secondary : OPS.outline }}>
            <span className={`${connected ? 'pulse-ring' : ''} relative w-1.5 h-1.5 rounded-full`} style={{ background: connected ? OPS.secondary : OPS.outline }} />
          </span>
          <span className="mono text-[11px] font-bold" style={{ color: connected ? OPS.secondary : OPS.outline }}>
            {connected ? 'LIVE' : 'OFFLINE'}
          </span>
        </div>
        <div className="flex gap-4 items-center shrink-0 border-r pr-4 mr-4" style={{ borderColor: OPS.outlineVariant, color: OPS.onSurfaceVariant }}>
          <span className="mono text-[11px] tnum">
            <strong style={{ color: OPS.onSurface }}>{onlineCount}</strong> Online Now
          </span>
          {latestSignup && (
            <span className="mono text-[11px]">
              Latest: <strong style={{ color: OPS.onSurface }}>{latestSignup.name.split(' ').slice(0, 2).join(' ')}</strong>
            </span>
          )}
        </div>
        <div className="flex-1 overflow-hidden relative">
          <div className="ops-marquee" style={{ color: OPS.onSurfaceVariant }}>
            {[...ticker, ...ticker].map((t, i) => (
              <span key={i} className="mono text-[11px] mx-6 inline-block">
                {t.label.toUpperCase()}:{' '}
                <strong className="tnum" style={{ color: t.tone }}>{t.value}</strong>
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="p-5 space-y-3" style={{ background: OPS.surface }}>
        {/* 2. PRIMARY KPI TILES ──────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <KpiTile
            label="GMV (30d)"
            value={ov ? formatCents(ov.gmv30Cents) : '—'}
            trend="+12%"
            trendUp
            bar={78}
            barTone={OPS.secondary}
          />
          <KpiTile
            label="MRR"
            value={ov ? formatCents(ov.mrrCents) : '—'}
            trend="+5%"
            trendUp
            bar={62}
            barTone={OPS.primary}
          />
          <KpiTile
            label="Signups (30d)"
            value={ov ? ov.signups30.toLocaleString() : '—'}
            trend="Stable"
            bar={45}
            barTone={OPS.tertiary}
          />
          <KpiTile
            label="Purchases (30d)"
            value={ov ? ov.purchases30.toLocaleString() : '—'}
            trend={ov && ov.purchases30 > 1000 ? '+1.2k ↑' : '—'}
            trendUp
            bar={90}
            barTone={OPS.secondary}
          />
        </div>

        {/* 3. SECONDARY TILES ────────────────────────────────────── */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <SecondaryTile label="Live Prompts" value={ov?.counts?.prompts ?? '—'} tone={OPS.primary} />
          <SecondaryTile label="Live Packs" value={ov?.counts?.packs ?? '—'} tone={OPS.tertiary} />
          <SecondaryTile label="Live Ads" value={ov?.counts?.ads ?? '—'} tone={OPS.secondary} />
          <SecondaryTile label="Refund Rate" value={`${refundRate}%`} tone={Number(refundRate) > 1 ? OPS.error : OPS.onSurfaceVariant} />
        </div>

        {/* 4. ANALYSIS ROW ───────────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          {/* Take rate donut */}
          <div className="rounded-lg border p-5 flex flex-col h-[280px]" style={{ background: OPS.surfaceLow, borderColor: OPS.outlineVariant }}>
            <h3 className="mono text-[11px] uppercase mb-4" style={{ color: OPS.onSurfaceVariant }}>Take Rate Breakdown</h3>
            <div className="flex-1 flex items-center justify-center relative">
              <div
                className="w-32 h-32 rounded-full"
                style={{
                  border: '12px solid',
                  borderColor: `${OPS.primary} ${OPS.secondary} ${OPS.tertiary} ${OPS.outlineVariant}`,
                }}
              />
              <div className="absolute flex flex-col items-center">
                <span className="text-[20px] font-semibold tnum">
                  {tr ? `${(tr.takeRate * 100).toFixed(1)}%` : '—'}
                </span>
                <span className="text-[10px] uppercase" style={{ color: OPS.onSurfaceVariant }}>avg</span>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 mt-4 text-[11px] mono uppercase" style={{ color: OPS.onSurfaceVariant }}>
              <div className="flex items-center gap-1"><div className="w-2 h-2" style={{ background: OPS.primary }} /> Ads</div>
              <div className="flex items-center gap-1"><div className="w-2 h-2" style={{ background: OPS.secondary }} /> Market</div>
              <div className="flex items-center gap-1"><div className="w-2 h-2" style={{ background: OPS.tertiary }} /> VIP</div>
            </div>
          </div>

          {/* Active users bars */}
          <div className="rounded-lg border p-5 flex flex-col h-[280px]" style={{ background: OPS.surfaceLow, borderColor: OPS.outlineVariant }}>
            <h3 className="mono text-[11px] uppercase mb-4" style={{ color: OPS.onSurfaceVariant }}>Active Users (7d)</h3>
            <div className="flex-1 flex flex-col justify-end gap-2">
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] mono uppercase" style={{ color: OPS.onSurfaceVariant }}>
                  <span>Sellers</span>
                  <span className="tnum" style={{ color: OPS.onSurface }}>{active ? active.activeSellers.toLocaleString() : '—'}</span>
                </div>
                <div className="w-full h-3 rounded-full overflow-hidden" style={{ background: OPS.outlineVariant }}>
                  <div className="h-full" style={{ background: OPS.secondary, width: '65%' }} />
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] mono uppercase" style={{ color: OPS.onSurfaceVariant }}>
                  <span>Buyers</span>
                  <span className="tnum" style={{ color: OPS.onSurface }}>{active ? active.activeBuyers.toLocaleString() : '—'}</span>
                </div>
                <div className="w-full h-3 rounded-full overflow-hidden" style={{ background: OPS.outlineVariant }}>
                  <div className="h-full" style={{ background: OPS.primary, width: '85%' }} />
                </div>
              </div>
            </div>
            <div className="mt-6 pt-4 border-t text-center" style={{ borderColor: OPS.outlineVariant }}>
              <span className="mono text-[11px]" style={{ color: OPS.secondary }}>+18% growth WoW</span>
            </div>
          </div>

          {/* System activity feed */}
          <div className="rounded-lg border flex flex-col h-[280px]" style={{ background: OPS.surfaceLow, borderColor: OPS.outlineVariant }}>
            <div className="p-5 border-b flex justify-between items-center" style={{ borderColor: OPS.outlineVariant }}>
              <h3 className="mono text-[11px] uppercase" style={{ color: OPS.onSurfaceVariant }}>System Activity</h3>
              <MoreVertical size={16} style={{ color: OPS.onSurfaceVariant, opacity: 0.5 }} />
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              {recent.length === 0 ? (
                <div className="text-[12px]" style={{ color: OPS.onSurfaceVariant }}>No activity yet.</div>
              ) : (
                recent.slice(0, 6).map((e: any) => {
                  const tone = e.action?.includes('reject') || e.action?.includes('ban') ? OPS.error
                    : e.action?.includes('approve') || e.action?.includes('verify') ? OPS.secondary
                    : OPS.primary;
                  const Icon = e.action?.includes('reject') || e.action?.includes('ban') ? AlertTriangle
                    : e.action?.includes('approve') || e.action?.includes('verify') ? ShieldCheck
                    : Server;
                  return (
                    <div key={e._id} className="flex items-start gap-3">
                      <Icon size={16} style={{ color: tone, marginTop: 2 }} />
                      <div className="min-w-0">
                        <div className="text-[12px] truncate">
                          <span className="font-bold">{e.admin?.name || 'Admin'}</span>
                          <span style={{ color: OPS.onSurfaceVariant }}> · {e.action}</span>
                        </div>
                        <div className="text-[10px] mono" style={{ color: OPS.onSurfaceVariant, opacity: 0.7 }}>
                          {new Date(e.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          {e.target ? ` · ${e.target}` : ''}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* 5. LIVE PANEL CENTERPIECE ─────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 h-[420px]">
          {/* Online Now */}
          <LivePanelCard
            title="Online Now"
            badge={String(onlineCount)}
            badgeTone={{ bg: OPS.primaryContainer, fg: '#003751' }}
            empty="No users currently online."
            items={online}
            renderItem={(u: LiveUser) => (
              <div key={u._id} className="flex items-center gap-3 p-2 rounded transition-colors cursor-pointer hover:bg-[#353437]">
                <div className="w-8 h-8 rounded-full grid place-items-center font-bold shrink-0" style={{ background: OPS.surfaceHighest, color: pickAvatarColor(u._id) }}>
                  {u.name?.[0]?.toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-bold truncate">{u.name}</div>
                  <div className="text-[11px] truncate" style={{ color: OPS.onSurfaceVariant }}>{u.email}</div>
                </div>
                <span className="relative inline-flex shrink-0" style={{ color: OPS.secondary }}>
                  <span className="pulse-ring relative w-2 h-2 rounded-full" style={{ background: OPS.secondary }} />
                </span>
              </div>
            )}
          />

          {/* Recent Signups */}
          <LivePanelCard
            title="Recent Signups"
            icon={<UserPlus size={18} style={{ color: OPS.onSurfaceVariant }} />}
            empty="No signups yet."
            items={signups}
            renderItem={(s: LiveSignup) => {
              const isFlash = flashSignupIds.has(s._id);
              return (
                <div
                  key={s._id}
                  className={`flex items-center gap-3 p-2 rounded transition-colors ${isFlash ? 'ring-flash-fuchsia' : ''}`}
                  style={isFlash ? { background: 'rgba(235, 94, 255, 0.08)' } : undefined}
                >
                  <div
                    className="w-8 h-8 rounded-full grid place-items-center font-bold shrink-0"
                    style={{ background: isFlash ? OPS.tertiary : OPS.surfaceHighest, color: isFlash ? OPS.onTertiary : OPS.onSurface }}
                  >
                    {s.name?.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13px] font-bold truncate">{s.name}</div>
                    <div className="text-[11px] truncate" style={{ color: OPS.onSurfaceVariant }}>{s.email}</div>
                  </div>
                  <span className="text-[10px] mono tnum shrink-0" style={{ color: isFlash ? OPS.tertiary : OPS.onSurfaceVariant }}>
                    {relativeTime(s.createdAt)}
                  </span>
                </div>
              );
            }}
          />

          {/* Live Transactions */}
          <LivePanelCard
            title="Live Transactions"
            icon={<CreditCard size={18} style={{ color: OPS.secondary }} />}
            empty="No transactions yet."
            items={purchases}
            renderItem={(p: LivePurchase) => {
              const isFlash = flashPurchaseIds.has(p._id);
              return (
                <div
                  key={p._id}
                  className={`flex items-start gap-3 p-2 rounded ${isFlash ? 'ring-flash-emerald' : ''}`}
                  style={isFlash ? { background: 'rgba(78, 222, 163, 0.10)' } : undefined}
                >
                  <div
                    className="px-1.5 py-0.5 rounded text-[9px] font-bold mono mt-0.5 shrink-0 uppercase"
                    style={{ background: 'rgba(78, 222, 163, 0.18)', color: OPS.secondary }}
                  >
                    {p.kind}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="mono font-bold tnum" style={{ color: OPS.secondary }}>
                      +{formatCents(p.pricePaid, p.currency)}
                    </div>
                    <div className="text-[11px] truncate">
                      <span style={{ color: OPS.onSurfaceVariant }}>{cap(p.kind)}: </span>
                      <strong style={{ color: OPS.onSurface }}>{p.itemTitle}</strong>
                    </div>
                    {p.buyer && (
                      <div className="text-[10px] truncate" style={{ color: OPS.onSurfaceVariant }}>
                        {p.buyer.name} ({p.buyer.email}){p.creator ? ` → ${p.creator.name}` : ''}
                      </div>
                    )}
                  </div>
                  <span className="text-[10px] mono tnum shrink-0" style={{ color: isFlash ? OPS.secondary : OPS.onSurfaceVariant }}>
                    {relativeTime(p.createdAt)}
                  </span>
                </div>
              );
            }}
          />
        </div>

        {/* 6. TOP CREATORS TABLE ─────────────────────────────────── */}
        <div className="rounded-lg border overflow-hidden" style={{ background: OPS.surfaceLow, borderColor: OPS.outlineVariant }}>
          <div className="p-5 border-b flex justify-between items-center" style={{ background: OPS.surfaceContainer, borderColor: OPS.outlineVariant }}>
            <h3 className="mono text-[11px] uppercase font-bold" style={{ color: OPS.onSurface }}>Top Performing Creators (30d)</h3>
            <button className="mono text-[11px] flex items-center gap-1 hover:underline" style={{ color: OPS.primary }}>
              View All <ArrowRight size={14} />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr style={{ background: OPS.surfaceLowest, borderBottom: `1px solid ${OPS.outlineVariant}` }}>
                  <th className="p-3 mono text-[11px] uppercase" style={{ color: OPS.onSurfaceVariant, opacity: 0.7 }}>Creator</th>
                  <th className="p-3 mono text-[11px] uppercase" style={{ color: OPS.onSurfaceVariant, opacity: 0.7 }}>Net Earnings</th>
                  <th className="p-3 mono text-[11px] uppercase" style={{ color: OPS.onSurfaceVariant, opacity: 0.7 }}>Sales</th>
                  <th className="p-3 mono text-[11px] uppercase text-right" style={{ color: OPS.onSurfaceVariant, opacity: 0.7 }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {top.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="p-6 text-center text-[12px]" style={{ color: OPS.onSurfaceVariant }}>
                      No creators in this window yet.
                    </td>
                  </tr>
                ) : top.map((t: any) => (
                  <tr
                    key={t._id || t.user?._id}
                    className="group transition-colors"
                    style={{ borderTop: `1px solid ${OPS.outlineVariant}` }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = OPS.surfaceHigh)}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-7 h-7 rounded grid place-items-center text-[11px] font-bold overflow-hidden shrink-0"
                          style={{ background: OPS.surfaceHighest, color: pickAvatarColor(t.user?._id || t._id) }}
                        >
                          {t.user?.avatar ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={t.user.avatar} alt="" className="h-full w-full object-cover" />
                          ) : t.user?.name?.[0]?.toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[13px] font-bold truncate">{t.user?.name}</div>
                          <div className="text-[11px] truncate" style={{ color: OPS.onSurfaceVariant }}>{t.user?.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="p-3 mono tnum font-bold" style={{ color: OPS.onSurface }}>{formatCents(t.netCents)}</td>
                    <td className="p-3 mono tnum">{t.sales}</td>
                    <td className="p-3 text-right">
                      <button className="opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: OPS.onSurfaceVariant }}>
                        <ArrowRight size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}

// ── Stitch helpers ──────────────────────────────────────────────────────

export function KpiTile({ label, value, trend, trendUp, bar, barTone }: {
  label: string; value: React.ReactNode; trend?: string; trendUp?: boolean; bar?: number; barTone?: string;
}) {
  return (
    <div
      className="border p-4 rounded-lg transition-colors"
      style={{ background: OPS.surfaceLow, borderColor: OPS.outlineVariant }}
      onMouseEnter={(e) => (e.currentTarget.style.background = OPS.surfaceHigh)}
      onMouseLeave={(e) => (e.currentTarget.style.background = OPS.surfaceLow)}
    >
      <div className="flex justify-between items-start mb-2">
        <span className="mono text-[11px] uppercase" style={{ color: OPS.onSurfaceVariant, opacity: 0.7 }}>{label}</span>
        {trend && (
          <span className="mono text-[11px] tnum" style={{ color: trendUp ? OPS.secondary : OPS.onSurfaceVariant }}>
            {trend}{trendUp ? ' ↑' : ''}
          </span>
        )}
      </div>
      <div className="text-[36px] leading-[40px] font-bold tnum tracking-tight">{value}</div>
      {bar !== undefined && (
        <div className="w-full h-1 rounded-full mt-2 overflow-hidden" style={{ background: OPS.outlineVariant }}>
          <div className="h-full" style={{ background: barTone || OPS.secondary, width: `${bar}%` }} />
        </div>
      )}
    </div>
  );
}

function SecondaryTile({ label, value, tone }: { label: string; value: React.ReactNode; tone: string }) {
  return (
    <div
      className="border px-4 py-3 rounded flex items-center justify-between"
      style={{ background: OPS.surfaceContainer, borderColor: OPS.outlineVariant }}
    >
      <span className="mono text-[11px] uppercase" style={{ color: OPS.onSurfaceVariant }}>{label}</span>
      <span className="text-[16px] font-semibold tnum" style={{ color: tone }}>{value}</span>
    </div>
  );
}

function LivePanelCard<T>({
  title, badge, badgeTone, icon, empty, items, renderItem,
}: {
  title: string;
  badge?: string;
  badgeTone?: { bg: string; fg: string };
  icon?: React.ReactNode;
  empty: string;
  items: T[];
  renderItem: (item: T) => React.ReactNode;
}) {
  return (
    <div className="rounded-lg border flex flex-col overflow-hidden" style={{ background: OPS.surfaceLow, borderColor: OPS.outlineVariant }}>
      <div className="p-3 border-b flex justify-between items-center" style={{ background: OPS.surfaceContainer, borderColor: OPS.outlineVariant }}>
        <span className="mono text-[11px] uppercase font-bold">{title}</span>
        {badge && (
          <span
            className="px-1.5 py-0.5 rounded text-[10px] tnum"
            style={{ background: badgeTone?.bg || OPS.primaryContainer, color: badgeTone?.fg || '#003751' }}
          >
            {badge}
          </span>
        )}
        {icon}
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {items.length === 0 ? (
          <div className="text-[12px] p-3" style={{ color: OPS.onSurfaceVariant }}>{empty}</div>
        ) : (
          items.map(renderItem)
        )}
      </div>
    </div>
  );
}

function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 60_000) return 'Just now';
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export function pickAvatarColor(id?: string): string {
  if (!id) return OPS.primary;
  const palette = [OPS.primary, OPS.secondary, OPS.tertiary];
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return palette[h % palette.length];
}

function cap(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ── Moderation ────────────────────────────────────────────────────────────

export function ModerationPanel() {
  const [kind, setKind] = useState<ModKind>('prompt');
  const [items, setItems] = useState<any[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/admin/moderation/${kind}/pending`);
      setItems(data.items);
      setSelected(new Set());
    } catch (e) { toast.error(errorMessage(e)); }
    finally { setLoading(false); }
  }, [kind]);
  useEffect(() => { load(); }, [load]);

  const toggle = (id: string) => setSelected((cur) => {
    const next = new Set(cur);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const toggleAll = () => setSelected((cur) =>
    cur.size === items.length ? new Set() : new Set(items.map((i) => i._id))
  );

  const bulkAct = async (action: 'approve' | 'reject') => {
    if (selected.size === 0) return toast.error('Select items first');
    if (action === 'reject' && !rejectReason) return toast.error('Add a reason before rejecting');
    setWorking(true);
    try {
      const { data } = await api.post(`/admin/moderation/${kind}/bulk`, {
        ids: Array.from(selected), action, reason: rejectReason,
      });
      toast.success(`${action}: ${data.modified} ${kind}${data.modified === 1 ? '' : 's'}`);
      setRejectReason('');
      await load();
    } catch (e) { toast.error(errorMessage(e)); }
    finally { setWorking(false); }
  };

  const singleAct = async (id: string, action: 'approve' | 'reject') => {
    setWorking(true);
    try {
      await api.patch(`/admin/moderation/${kind}/${id}/moderate`, {
        action, reason: action === 'reject' ? (rejectReason || 'Did not meet quality bar') : undefined,
      });
      setItems((cur) => cur.filter((i) => i._id !== id));
      setSelected((cur) => { const n = new Set(cur); n.delete(id); return n; });
      toast.success(`${action}d`);
    } catch (e) { toast.error(errorMessage(e)); }
    finally { setWorking(false); }
  };

  const toggleFeatured = async (id: string, current: boolean) => {
    try {
      await api.patch(`/admin/moderation/${kind}/${id}/featured`, { isFeatured: !current });
      setItems((cur) => cur.map((i) => i._id === id ? { ...i, isFeatured: !current } : i));
      toast.success(current ? 'Unfeatured' : 'Featured');
    } catch (e) { toast.error(errorMessage(e)); }
  };

  return (
    <OpsPage>
      <SectionHeading
        action={
          <div className="flex items-center gap-2">
            <span className="mono text-[11px] uppercase" style={{ color: OPS.onSurfaceVariant }}>
              {items.length} pending · {selected.size} selected
            </span>
            <OpsBtn icon={RefreshCw} onClick={load} title="Refresh">Refresh</OpsBtn>
          </div>
        }
      >
        Moderation Queue
      </SectionHeading>

      {/* Kind filter */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="mono text-[11px] uppercase mr-1" style={{ color: OPS.onSurfaceVariant }}>Kind:</span>
        {(['prompt', 'pack', 'ad'] as ModKind[]).map((k) => {
          const active = kind === k;
          return (
            <button
              key={k}
              onClick={() => setKind(k)}
              className="mono text-[11px] uppercase px-3 py-1 rounded-full border transition-colors"
              style={
                active
                  ? { background: OPS.primary, color: OPS.onPrimary, borderColor: OPS.primary }
                  : { background: 'transparent', color: OPS.onSurfaceVariant, borderColor: OPS.outlineVariant }
              }
            >
              {k}s
            </button>
          );
        })}
      </div>

      {/* Bulk action bar */}
      <OpsCard noPadding>
        <div className="p-3 flex items-center gap-2 flex-wrap">
          <OpsBtn onClick={toggleAll}>
            {selected.size === items.length && items.length > 0 ? 'Deselect all' : 'Select all'}
          </OpsBtn>
          <OpsInput
            placeholder="Reject reason (required to reject)"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            style={{ maxWidth: 320 }}
          />
          <div className="flex-1" />
          <OpsBtn
            tone="secondary"
            icon={working ? Loader2 : Check}
            onClick={() => bulkAct('approve')}
            disabled={working || selected.size === 0}
          >
            Approve {selected.size > 0 ? `(${selected.size})` : ''}
          </OpsBtn>
          <OpsBtn
            tone="danger"
            icon={working ? Loader2 : X}
            onClick={() => bulkAct('reject')}
            disabled={working || selected.size === 0}
          >
            Reject {selected.size > 0 ? `(${selected.size})` : ''}
          </OpsBtn>
        </div>
      </OpsCard>

      {/* Queue list */}
      {loading ? <Skeleton /> : items.length === 0 ? (
        <OpsCard>
          <div className="text-center text-[13px] py-10" style={{ color: OPS.onSurfaceVariant }}>
            Nothing pending. Queue is clear.
          </div>
        </OpsCard>
      ) : (
        <div className="rounded-lg border overflow-hidden" style={{ background: OPS.surfaceLow, borderColor: OPS.outlineVariant }}>
          <ul className="divide-y" style={{ borderColor: OPS.outlineVariant }}>
            {items.map((it) => (
              <li key={it._id} className="px-4 py-3 flex items-start gap-3" style={{ borderColor: OPS.outlineVariant }}>
                <input
                  type="checkbox"
                  checked={selected.has(it._id)}
                  onChange={() => toggle(it._id)}
                  className="mt-1.5 accent-sky-400"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="text-[13px] font-bold truncate">{it.title}</div>
                    {it.isFeatured && <OpsChip tone="tertiary"><Star size={9} className="mr-0.5" /> Featured</OpsChip>}
                  </div>
                  <div className="mono text-[11px] mt-1" style={{ color: OPS.onSurfaceVariant }}>
                    by {it.creator?.name} · {it.industry || it.tool || it.category?.name || ''}
                    {' · '}{new Date(it.createdAt).toLocaleDateString()}
                  </div>
                  {(it.description || it.previewText) && (
                    <div className="text-[12px] mt-1.5 line-clamp-2" style={{ color: OPS.onSurfaceVariant }}>
                      {it.description || it.previewText}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => singleAct(it._id, 'approve')}
                    disabled={working}
                    className="p-1.5 rounded transition-colors hover:bg-[#2a2a2c]"
                    style={{ color: OPS.secondary }}
                    title="Approve"
                  >
                    <Check size={14} />
                  </button>
                  <button
                    onClick={() => singleAct(it._id, 'reject')}
                    disabled={working}
                    className="p-1.5 rounded transition-colors hover:bg-[#2a2a2c]"
                    style={{ color: OPS.error }}
                    title="Reject"
                  >
                    <X size={14} />
                  </button>
                  <button
                    onClick={() => toggleFeatured(it._id, !!it.isFeatured)}
                    className="p-1.5 rounded transition-colors hover:bg-[#2a2a2c]"
                    style={{ color: it.isFeatured ? OPS.tertiary : OPS.onSurfaceVariant }}
                    title={it.isFeatured ? 'Unfeature' : 'Feature'}
                  >
                    <Star size={14} fill={it.isFeatured ? OPS.tertiary : 'none'} />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </OpsPage>
  );
}

// ── Verification ──────────────────────────────────────────────────────────

export function VerificationPanel() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/verification?status=pending');
      setItems(data.items);
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const review = async (id: string, action: 'approve' | 'reject') => {
    setWorking(true);
    try {
      const reason = action === 'reject' ? window.prompt('Reason for rejection?') : null;
      if (action === 'reject' && !reason) { setWorking(false); return; }
      await api.patch(`/admin/verification/${id}/review`, { action, rejectionReason: reason });
      setItems((cur) => cur.filter((i) => i._id !== id));
      toast.success(`${action}d`);
    } catch (e) { toast.error(errorMessage(e)); }
    finally { setWorking(false); }
  };

  return (
    <OpsPage>
      <SectionHeading
        action={
          <div className="flex items-center gap-2">
            <span className="mono text-[11px] uppercase" style={{ color: OPS.onSurfaceVariant }}>
              {items.length} pending
            </span>
            <OpsBtn icon={RefreshCw} onClick={load}>Refresh</OpsBtn>
          </div>
        }
      >
        Creator Verification Queue
      </SectionHeading>

      {loading ? <Skeleton /> : items.length === 0 ? (
        <OpsCard>
          <div className="text-center text-[13px] py-10" style={{ color: OPS.onSurfaceVariant }}>
            No pending KYC submissions.
          </div>
        </OpsCard>
      ) : (
        <ul className="space-y-3">
          {items.map((v) => (
            <li
              key={v._id}
              className="rounded-lg border p-5"
              style={{ background: OPS.surfaceLow, borderColor: OPS.outlineVariant }}
            >
              <div className="flex items-start gap-4 flex-wrap">
                <OpsAvatar id={v.user?._id} name={v.user?.name} url={v.user?.avatar} size={44} />
                <div className="flex-1 min-w-0">
                  <div className="text-[14px]">
                    <span className="font-bold">{v.user?.name}</span>
                    <span style={{ color: OPS.onSurfaceVariant }}> · {v.user?.email}</span>
                  </div>
                  <div className="mono text-[11px] mt-1.5" style={{ color: OPS.onSurfaceVariant }}>
                    LEGAL: <span style={{ color: OPS.onSurface }}>{v.legalName}</span>
                    {v.country && <> · COUNTRY: <span style={{ color: OPS.onSurface }}>{v.country}</span></>}
                  </div>
                  {v.pitch && (
                    <p className="text-[12px] mt-2 italic" style={{ color: OPS.onSurfaceVariant }}>
                      &ldquo;{v.pitch}&rdquo;
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px]">
                    {v.portfolioUrls?.map((u: string, i: number) => (
                      <a key={i} href={u} target="_blank" rel="noreferrer" className="hover:underline truncate max-w-xs" style={{ color: OPS.primary }}>
                        portfolio →
                      </a>
                    ))}
                    {v.idDocumentUrl && (
                      <a href={v.idDocumentUrl} target="_blank" rel="noreferrer" className="hover:underline" style={{ color: OPS.tertiary }}>
                        🆔 ID document
                      </a>
                    )}
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <OpsBtn tone="secondary" icon={Check} onClick={() => review(v._id, 'approve')} disabled={working}>
                    Approve
                  </OpsBtn>
                  <OpsBtn tone="danger" icon={X} onClick={() => review(v._id, 'reject')} disabled={working}>
                    Reject
                  </OpsBtn>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </OpsPage>
  );
}

// ── Users ─────────────────────────────────────────────────────────────────

export function UsersPanel() {
  const [users, setUsers] = useState<any[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/admin/users?q=${encodeURIComponent(q)}`);
      setUsers(data.items);
    } finally { setLoading(false); }
  }, [q]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);

  const toggleBan = async (id: string, currentlyBanned: boolean) => {
    if (!confirm(currentlyBanned ? 'Unban this user?' : 'Ban this user? They will be signed out and blocked from logging back in.')) return;
    try {
      const { data } = await api.patch(`/admin/users/${id}/ban`);
      setUsers((us) => us.map((u) => (u._id === id ? data.user : u)));
      toast.success(data.user.isBanned ? 'User banned' : 'User unbanned');
    } catch (e) { toast.error(errorMessage(e)); }
  };

  const toggleVerified = async (id: string) => {
    try {
      const { data } = await api.patch(`/admin/users/${id}/verified`);
      setUsers((us) => us.map((u) => (u._id === id ? data.user : u)));
      toast.success(data.user.isVerified ? 'Verified' : 'Unverified');
    } catch (e) { toast.error(errorMessage(e)); }
  };

  return (
    <OpsPage>
      <SectionHeading
        action={
          <div className="flex items-center gap-2">
            <OpsInput
              icon={Search}
              placeholder="Search name or email…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              style={{ width: 240 }}
            />
            <OpsBtn icon={RefreshCw} onClick={load}>Refresh</OpsBtn>
          </div>
        }
      >
        Users
      </SectionHeading>

      {loading ? <Skeleton /> : (
        <OpsCard noPadding>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr style={{ background: OPS.surfaceLowest, borderBottom: `1px solid ${OPS.outlineVariant}` }}>
                  {['User', 'Email', 'Role', 'Status', 'Joined', 'Actions'].map((h) => (
                    <th key={h} className="p-3 mono text-[11px] uppercase" style={{ color: OPS.onSurfaceVariant, opacity: 0.7 }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-[12px]" style={{ color: OPS.onSurfaceVariant }}>
                      No users match.
                    </td>
                  </tr>
                ) : users.map((u) => (
                  <tr
                    key={u._id}
                    style={{ borderTop: `1px solid ${OPS.outlineVariant}` }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = OPS.surfaceHigh)}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <td className="p-3">
                      <div className="flex items-center gap-3">
                        <OpsAvatar id={u._id} name={u.name} url={u.avatar} size={28} />
                        <div className="text-[13px] font-bold truncate">{u.name}</div>
                      </div>
                    </td>
                    <td className="p-3 mono text-[12px] truncate" style={{ color: OPS.onSurfaceVariant, maxWidth: 240 }}>{u.email}</td>
                    <td className="p-3">
                      <OpsChip tone={u.role === 'admin' ? 'primary' : 'neutral'}>{u.role}</OpsChip>
                    </td>
                    <td className="p-3">
                      <div className="flex items-center gap-1.5">
                        {u.isBanned
                          ? <OpsChip tone="error">Banned</OpsChip>
                          : <OpsChip tone="secondary">Active</OpsChip>}
                        {u.isVerified && <OpsChip tone="primary">Verified</OpsChip>}
                      </div>
                    </td>
                    <td className="p-3 mono text-[11px] tnum" style={{ color: OPS.onSurfaceVariant }}>
                      {new Date(u.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                    </td>
                    <td className="p-3">
                      <div className="flex gap-1.5">
                        <OpsBtn icon={ShieldCheck} onClick={() => toggleVerified(u._id)} title={u.isVerified ? 'Unverify' : 'Verify'}>
                          {u.isVerified ? 'Unverify' : 'Verify'}
                        </OpsBtn>
                        <OpsBtn
                          tone={u.isBanned ? 'secondary' : 'danger'}
                          onClick={() => toggleBan(u._id, u.isBanned)}
                          title={u.isBanned ? 'Unban' : 'Ban'}
                        >
                          {u.isBanned ? 'Unban' : 'Ban'}
                        </OpsBtn>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </OpsCard>
      )}
    </OpsPage>
  );
}

// ── Audit log ─────────────────────────────────────────────────────────────

export function AuditPanel() {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/audit-log?limit=100');
      setItems(data.items);
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const filtered = filter
    ? items.filter((i) =>
        (i.action || '').toLowerCase().includes(filter.toLowerCase()) ||
        (i.admin?.name || '').toLowerCase().includes(filter.toLowerCase()) ||
        (i.target || '').toLowerCase().includes(filter.toLowerCase())
      )
    : items;

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `adhive-audit-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <OpsPage>
      <SectionHeading
        action={
          <div className="flex items-center gap-2">
            <OpsInput
              icon={Filter}
              placeholder="Filter by action / admin / target"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              style={{ width: 280 }}
            />
            <OpsBtn icon={Download} onClick={exportJson} disabled={filtered.length === 0}>Export</OpsBtn>
            <OpsBtn icon={RefreshCw} onClick={load}>Refresh</OpsBtn>
          </div>
        }
      >
        Audit Log
      </SectionHeading>

      {loading ? <Skeleton /> : filtered.length === 0 ? (
        <OpsCard>
          <div className="text-center text-[13px] py-10" style={{ color: OPS.onSurfaceVariant }}>
            {items.length === 0 ? 'No audit log entries yet.' : 'No entries match the filter.'}
          </div>
        </OpsCard>
      ) : (
        <OpsCard noPadding>
          <ul className="divide-y mono text-[12px]" style={{ borderColor: OPS.outlineVariant }}>
            {filtered.map((e) => {
              const tone: 'secondary' | 'error' | 'primary' | 'tertiary' | 'neutral' =
                e.action?.includes('reject') || e.action?.includes('ban') ? 'error'
                : e.action?.includes('approve') || e.action?.includes('verify') ? 'secondary'
                : e.action?.includes('featured') ? 'tertiary'
                : 'primary';
              return (
                <li
                  key={e._id}
                  className="px-4 py-2.5 grid grid-cols-[auto_1fr_auto] gap-3 items-start"
                  style={{ borderColor: OPS.outlineVariant }}
                  onMouseEnter={(ev) => (ev.currentTarget.style.background = OPS.surfaceHigh)}
                  onMouseLeave={(ev) => (ev.currentTarget.style.background = 'transparent')}
                >
                  <OpsChip tone={tone}>{e.action}</OpsChip>
                  <div className="min-w-0">
                    <div className="text-[13px]" style={{ fontFamily: 'var(--font-hanken)' }}>
                      <span className="font-bold">{e.admin?.name || 'Admin'}</span>
                      <span style={{ color: OPS.onSurfaceVariant }}> on </span>
                      <span style={{ color: OPS.onSurfaceVariant }}>{e.target || '—'}</span>
                    </div>
                    {(e.meta || e.before || e.after) && (
                      <details className="mt-1">
                        <summary
                          className="cursor-pointer text-[10px]"
                          style={{ color: OPS.onSurfaceVariant, fontFamily: 'var(--font-hanken)' }}
                        >
                          Details
                        </summary>
                        <pre
                          className="text-[10px] mt-1.5 whitespace-pre-wrap break-words p-2 rounded"
                          style={{ background: OPS.surfaceLowest, color: OPS.onSurfaceVariant }}
                        >
                          {JSON.stringify({ before: e.before, after: e.after, meta: e.meta }, null, 2)}
                        </pre>
                      </details>
                    )}
                  </div>
                  <div className="text-[10px] tnum whitespace-nowrap shrink-0" style={{ color: OPS.onSurfaceVariant, fontFamily: 'var(--font-hanken)' }}>
                    {new Date(e.createdAt).toLocaleString(undefined, {
                      month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        </OpsCard>
      )}
    </OpsPage>
  );
}

// ── Transactions ──────────────────────────────────────────────────────────

export function TransactionsPanel() {
  const [tx, setTx] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [kind, setKind] = useState<'all' | 'purchase' | 'payout' | 'refund'>('all');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/admin/transactions');
      setTx(data.items);
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const filtered = tx
    .filter((t) => kind === 'all' || t.kind === kind)
    .filter((t) => {
      if (!filter) return true;
      const q = filter.toLowerCase();
      return (
        (t.user?.name || '').toLowerCase().includes(q) ||
        (t.user?.email || '').toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.providerRef || '').toLowerCase().includes(q)
      );
    });

  const totalIn = filtered.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const totalOut = filtered.filter((t) => t.amount < 0).reduce((s, t) => s + t.amount, 0);

  const exportCsv = () => {
    const header = 'date,user,email,kind,amount,currency,provider,ref,description\n';
    const rows = filtered.map((t) =>
      [
        new Date(t.createdAt).toISOString(),
        t.user?.name || '',
        t.user?.email || '',
        t.kind || '',
        (t.amount / 100).toFixed(2),
        t.currency || 'USD',
        t.provider || '',
        t.providerRef || '',
        (t.description || '').replace(/,/g, ';'),
      ].join(',')
    ).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `adhive-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <OpsPage>
      <SectionHeading
        action={
          <div className="flex items-center gap-2">
            <OpsInput
              icon={Search}
              placeholder="User, email, description, ref…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              style={{ width: 280 }}
            />
            <OpsBtn icon={Download} onClick={exportCsv} disabled={filtered.length === 0}>Export CSV</OpsBtn>
            <OpsBtn icon={RefreshCw} onClick={load}>Refresh</OpsBtn>
          </div>
        }
      >
        Transactions Ledger
      </SectionHeading>

      {/* Summary tiles + kind filter */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <SecondaryTile label="Entries" value={filtered.length} tone={OPS.primary} />
        <SecondaryTile label="Inflow" value={formatCents(totalIn)} tone={OPS.secondary} />
        <SecondaryTile label="Outflow" value={formatCents(Math.abs(totalOut))} tone={OPS.error} />
        <SecondaryTile label="Net" value={formatCents(totalIn + totalOut)} tone={totalIn + totalOut >= 0 ? OPS.secondary : OPS.error} />
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <span className="mono text-[11px] uppercase mr-1" style={{ color: OPS.onSurfaceVariant }}>Kind:</span>
        {(['all', 'purchase', 'payout', 'refund'] as const).map((k) => {
          const active = kind === k;
          return (
            <button
              key={k}
              onClick={() => setKind(k)}
              className="mono text-[11px] uppercase px-3 py-1 rounded-full border transition-colors"
              style={
                active
                  ? { background: OPS.primary, color: OPS.onPrimary, borderColor: OPS.primary }
                  : { background: 'transparent', color: OPS.onSurfaceVariant, borderColor: OPS.outlineVariant }
              }
            >
              {k}
            </button>
          );
        })}
      </div>

      {/* Table */}
      {loading ? <Skeleton /> : (
        <OpsCard noPadding>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr style={{ background: OPS.surfaceLowest, borderBottom: `1px solid ${OPS.outlineVariant}` }}>
                  {['User', 'Kind', 'Amount', 'Description', 'Provider', 'When'].map((h) => (
                    <th key={h} className="p-3 mono text-[11px] uppercase" style={{ color: OPS.onSurfaceVariant, opacity: 0.7 }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-6 text-center text-[12px]" style={{ color: OPS.onSurfaceVariant }}>
                      No transactions match.
                    </td>
                  </tr>
                ) : filtered.map((t) => (
                  <tr
                    key={t._id}
                    style={{ borderTop: `1px solid ${OPS.outlineVariant}` }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = OPS.surfaceHigh)}
                    onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                  >
                    <td className="p-3">
                      <div className="text-[13px] font-bold truncate">{t.user?.name || '—'}</div>
                      <div className="mono text-[11px] truncate" style={{ color: OPS.onSurfaceVariant }}>{t.user?.email}</div>
                    </td>
                    <td className="p-3 capitalize">
                      <OpsChip tone={
                        t.kind === 'refund' ? 'error' :
                        t.kind === 'payout' ? 'tertiary' :
                        'primary'
                      }>{t.kind}</OpsChip>
                    </td>
                    <td className="p-3 mono tnum font-bold" style={{ color: t.amount < 0 ? OPS.error : OPS.secondary }}>
                      {t.amount < 0 ? '−' : '+'}{formatCents(Math.abs(t.amount), t.currency)}
                    </td>
                    <td className="p-3 text-[12px] truncate" style={{ color: OPS.onSurfaceVariant, maxWidth: 280 }}>{t.description || '—'}</td>
                    <td className="p-3 mono text-[11px]" style={{ color: OPS.onSurfaceVariant }}>{t.provider}</td>
                    <td className="p-3 mono text-[11px] tnum whitespace-nowrap" style={{ color: OPS.onSurfaceVariant }}>
                      {new Date(t.createdAt).toLocaleString(undefined, {
                        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </OpsCard>
      )}
    </OpsPage>
  );
}
