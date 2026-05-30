'use client';
// Creator dashboard. Earnings + ops layout — the creator's job is to ship
// work and get paid. Visual cues:
//   - Dense KPI strip (today / week / month / unpaid) with tabular-nums
//   - Live active-work column showing milestones in progress
//   - Listing performance table (sortable)
//   - Recent sales feed
//   - Quick upload buttons in a sticky sidebar
//
// Distinct from BuyerDashboard which is gradient + discovery-forward.

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { api } from '@/lib/api';
import { formatCents } from '@/lib/utils';
import type { User } from '@/types';
import {
  DollarSign, TrendingUp, Wallet, Hourglass, Sparkles, Package, Upload as UploadIcon,
  Briefcase, ArrowRight, Eye, ShoppingBag, AlertCircle, CheckCircle2, Loader2,
  Trophy, Bot, Activity,
} from 'lucide-react';

export function CreatorDashboard({ user }: { user: User }) {
  const [sales, setSales] = useState<any[]>([]);
  const [ads, setAds] = useState<any[]>([]);
  const [prompts, setPrompts] = useState<any[]>([]);
  const [packs, setPacks] = useState<any[]>([]);
  const [milestones, setMilestones] = useState<any[]>([]);
  const [payoutsStatus, setPayoutsStatus] = useState<any>(null);
  const [unpaid, setUnpaid] = useState<any>(null);

  useEffect(() => {
    Promise.all([
      api.get('/purchases/creator/sales').then((r) => r.data.items).catch(() => []),
      api.get(`/ads?creator=${user._id}&limit=50`).then((r) => r.data.items).catch(() => []),
      api.get(`/prompts?creator=${user._id}&limit=50`).then((r) => r.data.items).catch(() => []),
      api.get(`/packs?creator=${user._id}&limit=50`).then((r) => r.data.items).catch(() => []),
      api.get('/hire/milestones/me').then((r) => r.data.items).catch(() => []),
      api.get('/payments/connect/status').then((r) => r.data).catch(() => null),
      api.get('/payments/payouts/unpaid').then((r) => r.data).catch(() => null),
    ]).then(([s, a, p, k, m, ps, up]) => {
      setSales(s);
      setAds(a);
      setPrompts(p);
      setPacks(k);
      setMilestones(m.filter((x: any) => ['funded', 'submitted', 'revisions-requested', 'pending'].includes(x.status) && String(x.creator?._id || x.creator) === String(user._id)));
      setPayoutsStatus(ps);
      setUnpaid(up);
    });
  }, [user._id]);

  // Compute today/week/month earnings
  const now = Date.now();
  const day = 86400000;
  const sum = (arr: any[]) => arr.reduce((s, x) => s + (x.creatorPayout || 0), 0);
  const todayEarnings = sum(sales.filter((s) => now - new Date(s.createdAt).getTime() < day));
  const weekEarnings = sum(sales.filter((s) => now - new Date(s.createdAt).getTime() < 7 * day));
  const monthEarnings = sum(sales.filter((s) => now - new Date(s.createdAt).getTime() < 30 * day));

  const totalListings = ads.length + prompts.length + packs.length;
  const pendingListings = [...ads, ...prompts, ...packs].filter((x: any) => x.status === 'pending').length;

  return (
    <div className="container py-8 max-w-6xl">
      {/* Header — workshop feel, not gradient */}
      <div className="flex items-end justify-between flex-wrap gap-4 mb-6 pb-6 border-b border-[rgb(var(--border))]">
        <div>
          <div className="text-[10px] uppercase tracking-widest muted flex items-center gap-1.5">
            <Activity size={11} /> Creator studio
          </div>
          <h1 className="font-display text-2xl md:text-3xl font-bold mt-1">
            {user.name}
            {user.isVerified && (
              <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-600 align-middle">VERIFIED</span>
            )}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/upload/prompt" className="btn bg-fuchsia-600 text-white hover:bg-fuchsia-500 text-sm py-2">
            <Sparkles size={14} /> New prompt
          </Link>
          <Link href="/upload/pack" className="btn bg-amber-600 text-white hover:bg-amber-500 text-sm py-2">
            <Package size={14} /> New pack
          </Link>
          <Link href="/upload" className="btn-outline text-sm py-2">
            <UploadIcon size={14} /> Upload ad
          </Link>
        </div>
      </div>

      {/* Earnings KPI strip — tabular numbers, dense */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <Kpi icon={Hourglass}  label="Today"        value={formatCents(todayEarnings)}  tone="amber" />
        <Kpi icon={TrendingUp} label="This week"    value={formatCents(weekEarnings)}   tone="emerald" />
        <Kpi icon={DollarSign} label="This month"   value={formatCents(monthEarnings)}  tone="brand" />
        <Kpi icon={Wallet}     label="Unpaid"
          value={unpaid ? formatCents(unpaid.totalCents) : '—'}
          tone={(unpaid?.totalCents || 0) > 0 ? 'sky' : 'slate'}
          link="/dashboard?tab=payouts"
        />
      </div>

      {/* Connect onboarding nudge if not ready */}
      {payoutsStatus && !payoutsStatus.payoutsEnabled && (unpaid?.totalCents || 0) > 0 && (
        <div className="card p-4 mb-6 bg-amber-500/10 border-amber-500/30 flex items-center gap-3">
          <AlertCircle size={18} className="text-amber-600 shrink-0" />
          <div className="flex-1 min-w-0 text-sm">
            <div className="font-medium">You have unpaid earnings but no payout method.</div>
            <div className="muted text-xs">Connect your payout account to receive your weekly payout.</div>
          </div>
          <Link href="/dashboard?tab=payouts" className="btn-primary text-xs py-1.5">
            Set up payouts <ArrowRight size={12} />
          </Link>
        </div>
      )}

      <div className="grid lg:grid-cols-[1fr_320px] gap-6">
        <div className="space-y-6 min-w-0">
          {/* Active work — milestones in progress */}
          {milestones.length > 0 && (
            <section>
              <div className="flex items-end justify-between mb-3">
                <h2 className="font-display text-lg font-bold flex items-center gap-2">
                  <Briefcase size={16} className="text-sky-600" />
                  Active work
                </h2>
                <span className="text-xs muted">{milestones.length} milestone{milestones.length === 1 ? '' : 's'}</span>
              </div>
              <ul className="space-y-2">
                {milestones.slice(0, 4).map((m) => {
                  const cfg: Record<string, { tone: string; label: string; icon: any }> = {
                    pending:               { tone: 'bg-slate-500/10 text-slate-600',   label: 'Awaiting funding',  icon: Hourglass },
                    funded:                { tone: 'bg-sky-500/15 text-sky-600',       label: 'You can start',     icon: ArrowRight },
                    submitted:             { tone: 'bg-amber-500/15 text-amber-600',   label: 'Awaiting review',   icon: Hourglass },
                    'revisions-requested': { tone: 'bg-rose-500/15 text-rose-600',     label: 'Revisions asked',   icon: AlertCircle },
                  };
                  const s = cfg[m.status] || cfg.pending;
                  return (
                    <li key={m._id}>
                      <Link href={`/hire/${m.brief?.slug || m.brief?._id || m.brief}`} className="card p-4 flex items-center gap-3 hover:shadow-lg transition">
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium truncate">{m.title}</div>
                          <div className="text-xs muted truncate">{m.brief?.title || 'Brief'}</div>
                        </div>
                        <span className={`text-[10px] px-2 py-0.5 rounded ${s.tone} whitespace-nowrap`}>
                          {s.label}
                        </span>
                        <div className="font-display font-bold text-sm" style={{ fontVariantNumeric: 'tabular-nums' }}>
                          {formatCents(m.amount)}
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Listing performance */}
          <section>
            <div className="flex items-end justify-between mb-3">
              <h2 className="font-display text-lg font-bold flex items-center gap-2">
                <Trophy size={16} className="text-amber-500" />
                Your listings
              </h2>
              <span className="text-xs muted">
                {totalListings} total {pendingListings > 0 && <span className="text-amber-600">· {pendingListings} pending</span>}
              </span>
            </div>

            {totalListings === 0 ? (
              <div className="card p-8 text-center">
                <Bot className="mx-auto text-brand-500 mb-2" size={28} />
                <p className="muted text-sm">Nothing listed yet. Upload your first asset to start earning.</p>
                <div className="mt-4 flex justify-center gap-2 flex-wrap">
                  <Link href="/upload/prompt" className="btn-primary text-sm">Submit a prompt</Link>
                  <Link href="/upload" className="btn-outline text-sm">Upload an ad</Link>
                </div>
              </div>
            ) : (
              <div className="card overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b border-[rgb(var(--border))]">
                    <tr className="text-[10px] muted uppercase tracking-widest">
                      <th className="text-left p-3">Item</th>
                      <th className="text-left p-3">Type</th>
                      <th className="text-right p-3">Price</th>
                      <th className="text-right p-3">Sales</th>
                      <th className="text-right p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ...prompts.map((p) => ({ ...p, _kind: 'prompt', _icon: Sparkles, _color: 'text-fuchsia-500' })),
                      ...packs.map((p) => ({ ...p, _kind: 'pack', _icon: Package, _color: 'text-amber-500' })),
                      ...ads.map((a) => ({ ...a, _kind: 'ad', _icon: ShoppingBag, _color: 'text-brand-500' })),
                    ]
                      .sort((a, b) => (b.sales || b.purchases || 0) - (a.sales || a.purchases || 0))
                      .slice(0, 8)
                      .map((item: any) => {
                        const Icon = item._icon;
                        const statusTone = item.status === 'approved' ? 'text-emerald-600'
                          : item.status === 'pending' ? 'text-amber-600'
                          : item.status === 'rejected' ? 'text-rose-600' : 'muted';
                        return (
                          <tr key={`${item._kind}-${item._id}`} className="border-b border-[rgb(var(--border))] last:border-0">
                            <td className="p-3">
                              <div className="flex items-center gap-2 min-w-0">
                                <Icon size={14} className={`${item._color} shrink-0`} />
                                <span className="truncate">{item.title}</span>
                              </div>
                            </td>
                            <td className="p-3 text-xs muted capitalize">{item._kind}</td>
                            <td className="p-3 text-right font-display font-bold" style={{ fontVariantNumeric: 'tabular-nums' }}>
                              ${(item.price / 100).toFixed(0)}
                            </td>
                            <td className="p-3 text-right muted" style={{ fontVariantNumeric: 'tabular-nums' }}>
                              {item.sales ?? item.purchases ?? 0}
                            </td>
                            <td className={`p-3 text-right text-xs capitalize ${statusTone}`}>
                              {item.status}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Recent sales feed */}
          <section>
            <h2 className="font-display text-lg font-bold mb-3 flex items-center gap-2">
              <DollarSign size={16} className="text-emerald-500" />
              Recent sales
            </h2>
            {sales.length === 0 ? (
              <div className="card p-6 text-center muted text-sm">
                No sales yet. Promoted listings get featured spots — keep submitting.
              </div>
            ) : (
              <ul className="card divide-y divide-[rgb(var(--border))] overflow-hidden">
                {sales.slice(0, 6).map((s) => (
                  <li key={s._id} className="px-4 py-3 flex items-center gap-3">
                    <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm truncate">
                        <span className="font-medium">{s.buyer?.name}</span>
                        <span className="muted"> bought </span>
                        <span className="font-medium">{s.ad?.title || s.prompt?.title || s.pack?.title || s.kind}</span>
                      </div>
                      <div className="text-xs muted">{new Date(s.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
                    </div>
                    <div className="font-display font-bold text-emerald-600 text-sm" style={{ fontVariantNumeric: 'tabular-nums' }}>
                      +{formatCents(s.creatorPayout || 0, s.currency)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Sticky sidebar — quick actions */}
        <aside className="space-y-3 lg:sticky lg:top-24 self-start">
          <div className="card p-4">
            <div className="text-[10px] uppercase tracking-widest muted mb-3">Quick actions</div>
            <div className="space-y-1.5">
              <Link href="/upload/prompt" className="flex items-center gap-2 text-sm px-2 py-1.5 rounded hover:bg-fuchsia-500/10 transition">
                <Sparkles size={14} className="text-fuchsia-500" /> Submit a prompt
              </Link>
              <Link href="/upload/pack" className="flex items-center gap-2 text-sm px-2 py-1.5 rounded hover:bg-amber-500/10 transition">
                <Package size={14} className="text-amber-500" /> Build a pack
              </Link>
              <Link href="/upload" className="flex items-center gap-2 text-sm px-2 py-1.5 rounded hover:bg-brand-500/10 transition">
                <UploadIcon size={14} className="text-brand-500" /> Upload an ad
              </Link>
              <Link href="/hire" className="flex items-center gap-2 text-sm px-2 py-1.5 rounded hover:bg-sky-500/10 transition">
                <Briefcase size={14} className="text-sky-500" /> Browse open briefs
              </Link>
              <Link href="/studio" className="flex items-center gap-2 text-sm px-2 py-1.5 rounded hover:bg-purple-500/10 transition">
                <Bot size={14} className="text-purple-500" /> Open AI Studio
              </Link>
            </div>
          </div>

          <div className="card p-4">
            <div className="text-[10px] uppercase tracking-widest muted mb-3 flex items-center gap-1.5">
              <Eye size={11} /> Where to spend time
            </div>
            <ul className="space-y-2 text-xs muted">
              <li>🎯 Listings with cover images sell <strong className="text-[rgb(var(--fg))]">3.2×</strong> more.</li>
              <li>⚡ Briefs with 3+ proposals are usually awarded within 48h.</li>
              <li>💎 Featured packs earn <strong className="text-[rgb(var(--fg))]">6×</strong> the regular avg.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Kpi({ icon: Icon, label, value, tone, link }: { icon: any; label: string; value: any; tone: string; link?: string }) {
  const toneCfg: Record<string, { bg: string; ring: string; text: string }> = {
    amber:   { bg: 'from-amber-500/10 to-transparent',   ring: 'ring-amber-500/20',   text: 'text-amber-600' },
    emerald: { bg: 'from-emerald-500/10 to-transparent', ring: 'ring-emerald-500/20', text: 'text-emerald-600' },
    brand:   { bg: 'from-brand-500/10 to-transparent',   ring: 'ring-brand-500/20',   text: 'text-brand-600' },
    sky:     { bg: 'from-sky-500/10 to-transparent',     ring: 'ring-sky-500/20',     text: 'text-sky-600' },
    slate:   { bg: 'from-slate-500/10 to-transparent',   ring: 'ring-slate-500/20',   text: 'text-slate-600' },
  };
  const t = toneCfg[tone] || toneCfg.slate;
  const inner = (
    <div className={`rounded-lg border border-[rgb(var(--border))] bg-gradient-to-br ${t.bg} ring-1 ${t.ring} p-4 h-full`}>
      <Icon className={t.text} size={14} />
      <div className="font-display text-2xl font-bold mt-2" style={{ fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em' }}>
        {value}
      </div>
      <div className="text-[10px] muted uppercase tracking-widest mt-1">{label}</div>
    </div>
  );
  return link ? <Link href={link} className="block hover:opacity-90 transition">{inner}</Link> : inner;
}
