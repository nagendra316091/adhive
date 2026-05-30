'use client';
// Buyer dashboard. Discovery-forward layout — the buyer's job is to find
// great creative and unlock it. Visual cues:
//   - Warm gradient hero with personal greeting + spend summary
//   - 3-up "Continue browsing" tiles into Prompts / Packs / Hire
//   - Purchase history with receipt links
//   - Active hiring briefs they posted
//   - Soft "switch to creator mode" pitch in the sidebar
//
// Distinct from CreatorDashboard which is dense + earnings-forward.

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { api } from '@/lib/api';
import { formatCents } from '@/lib/utils';
import type { User } from '@/types';
import {
  Sparkles, Package, Briefcase, Receipt, Wand2,
  ArrowRight, Heart, ShoppingBag, TrendingUp, DollarSign,
} from 'lucide-react';

export function BuyerDashboard({ user }: { user: User }) {
  const [purchases, setPurchases] = useState<any[]>([]);
  const [hires, setHires] = useState<any[]>([]);
  const [trending, setTrending] = useState<any[]>([]);
  const [stats, setStats] = useState({ spend: 0, count: 0, activeHires: 0 });

  useEffect(() => {
    Promise.all([
      api.get('/purchases/me').then((r) => r.data.items).catch(() => []),
      api.get('/hire/briefs/me').then((r) => r.data).catch(() => ({ asBuyer: [] })),
      api.get('/prompts?limit=4&sort=best-selling').then((r) => r.data.items).catch(() => []),
    ]).then(([pur, briefs, top]) => {
      setPurchases(pur);
      const myBriefs = (briefs.asBuyer || []).filter((b: any) => ['open', 'proposals-in', 'hired', 'in-progress'].includes(b.status));
      setHires(myBriefs);
      setTrending(top);
      setStats({
        spend: pur.reduce((s: number, p: any) => s + (p.pricePaid || 0), 0),
        count: pur.length,
        activeHires: myBriefs.length,
      });
    });
  }, []);

  return (
    <div className="container py-8 max-w-6xl">
      {/* Hero greeting */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-500 via-emerald-500 to-amber-500 text-white p-8 md:p-10 mb-6">
        <div className="absolute -top-12 -right-12 h-48 w-48 rounded-full bg-white/10 blur-3xl" />
        <div className="relative">
          <div className="text-xs uppercase tracking-widest opacity-80">
            <ShoppingBag size={12} className="inline mr-1" /> Buyer mode
          </div>
          <h1 className="font-display text-3xl md:text-5xl font-bold mt-2">
            Hey, {user.name.split(' ')[0]} 👋
          </h1>
          <p className="opacity-90 mt-2 max-w-md">
            Find your next campaign. Browse prompts, ready-made packs, or hire a creator for custom work.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/prompts" className="btn bg-white text-brand-700 hover:bg-white/90">
              <Sparkles size={14} /> Browse prompts
            </Link>
            <Link href="/packs" className="btn border border-white/40 text-white hover:bg-white/10">
              <Package size={14} /> Industry packs
            </Link>
            <Link href="/hire/new" className="btn border border-white/40 text-white hover:bg-white/10">
              <Briefcase size={14} /> Post a brief
            </Link>
          </div>
        </div>
      </div>

      {/* Spend tiles */}
      <div className="grid sm:grid-cols-3 gap-3 mb-8">
        <StatTile icon={DollarSign} label="Total spend" value={formatCents(stats.spend)} tone="emerald" />
        <StatTile icon={Receipt}    label="Purchases" value={stats.count} tone="amber" />
        <StatTile icon={Briefcase}  label="Active hires" value={stats.activeHires} tone="sky" />
      </div>

      {/* 3-up Continue browsing */}
      <h2 className="font-display text-xl font-bold mb-3">Continue browsing</h2>
      <div className="grid md:grid-cols-3 gap-4 mb-8">
        <DiscoveryCard
          href="/prompts" icon={Sparkles} title="AI Prompts" tone="from-fuchsia-500 to-purple-600"
          blurb="ChatGPT, Midjourney, Kling, Runway prompts. Battle-tested on real campaigns."
        />
        <DiscoveryCard
          href="/packs" icon={Package} title="Industry Packs" tone="from-amber-500 to-orange-600"
          blurb="30 days of ready-to-ship content for healthcare, restaurant, gym, real estate."
        />
        <DiscoveryCard
          href="/hire" icon={Briefcase} title="Hire a Creator" tone="from-brand-500 to-emerald-600"
          blurb="Post a brief, get proposals from vetted AI creators in under 24 hours."
        />
      </div>

      <div className="grid lg:grid-cols-[1fr_320px] gap-6">
        <div className="space-y-6 min-w-0">
          {/* Purchases */}
          <section>
            <div className="flex items-end justify-between mb-3">
              <h2 className="font-display text-xl font-bold">Your purchases</h2>
              <Link href="/dashboard?tab=purchases" className="text-xs text-brand-600 hover:underline">See all →</Link>
            </div>
            {purchases.length === 0 ? (
              <div className="card p-8 text-center muted">
                Nothing purchased yet — try a prompt under $10 to start.
              </div>
            ) : (
              <ul className="card divide-y divide-[rgb(var(--border))] overflow-hidden">
                {purchases.slice(0, 5).map((p) => (
                  <li key={p._id} className="px-4 py-3 flex items-center gap-3">
                    <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-brand-500/20 to-amber-500/20 grid place-items-center">
                      {p.prompt ? <Wand2 size={16} className="text-fuchsia-500" />
                        : p.pack ? <Package size={16} className="text-amber-500" />
                        : <Sparkles size={16} className="text-brand-500" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">
                        {p.ad?.title || p.prompt?.title || p.pack?.title || `${p.kind} purchase`}
                      </div>
                      <div className="text-xs muted">
                        by {p.creator?.name} · {new Date(p.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-display font-bold">{formatCents(p.pricePaid, p.currency)}</div>
                      <a
                        href={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'}/payments/invoices/purchase/${p._id}`}
                        target="_blank" rel="noreferrer"
                        className="text-[11px] text-brand-600 hover:underline inline-flex items-center gap-0.5"
                      >
                        <Receipt size={10} /> Receipt
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Active hires */}
          {hires.length > 0 && (
            <section>
              <div className="flex items-end justify-between mb-3">
                <h2 className="font-display text-xl font-bold">Your active briefs</h2>
                <Link href="/hire" className="text-xs text-brand-600 hover:underline">All briefs →</Link>
              </div>
              <ul className="space-y-2">
                {hires.slice(0, 3).map((b) => (
                  <li key={b._id}>
                    <Link href={`/hire/${b.slug}`} className="card p-4 block hover:shadow-lg transition flex items-center gap-3">
                      <div className="h-10 w-10 rounded-lg bg-sky-500/10 grid place-items-center shrink-0">
                        <Briefcase size={16} className="text-sky-600" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate">{b.title}</div>
                        <div className="text-xs muted capitalize">{b.status.replace(/-/g, ' ')} · {b.proposalCount} proposals</div>
                      </div>
                      <ArrowRight size={14} className="text-[rgb(var(--muted))]" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Sidebar */}
        <aside className="space-y-4">
          {/* Trending picks */}
          {trending.length > 0 && (
            <div className="card p-4">
              <div className="text-xs uppercase tracking-widest muted mb-3 flex items-center gap-1.5">
                <TrendingUp size={12} className="text-amber-500" /> Trending prompts
              </div>
              <ul className="space-y-2">
                {trending.slice(0, 4).map((t) => (
                  <li key={t._id}>
                    <Link href={`/prompts/${t.slug}`} className="flex items-center gap-2 text-sm hover:bg-black/[0.03] dark:hover:bg-white/[0.03] -mx-2 px-2 py-1.5 rounded transition">
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-gradient-to-r from-fuchsia-500 to-pink-500 text-white capitalize">{t.tool}</span>
                      <span className="flex-1 truncate">{t.title}</span>
                      <span className="text-xs muted font-display font-bold">${(t.price / 100).toFixed(0)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Become a creator */}
          <div className="card p-5 bg-gradient-to-br from-amber-500/10 to-emerald-500/10 border-amber-500/30">
            <div className="flex items-center gap-2 mb-2">
              <Heart size={14} className="text-rose-500" />
              <div className="text-xs uppercase tracking-widest font-medium">Got creative?</div>
            </div>
            <h3 className="font-display font-bold text-lg">Sell on AdHive AI</h3>
            <p className="text-xs muted mt-1.5">
              Buyers, too, can list prompts and packs. Keep <strong className="text-[rgb(var(--fg))]">85%</strong> of every sale.
            </p>
            <Link href="/upload/prompt" className="btn-primary w-full mt-3 text-sm py-2">
              Upload your first prompt <ArrowRight size={14} />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

function StatTile({ icon: Icon, label, value, tone }: { icon: any; label: string; value: any; tone: 'emerald' | 'amber' | 'sky' }) {
  const toneClass: Record<string, string> = {
    emerald: 'from-emerald-500/15 to-emerald-500/5',
    amber:   'from-amber-500/15 to-amber-500/5',
    sky:     'from-sky-500/15 to-sky-500/5',
  };
  const iconClass: Record<string, string> = {
    emerald: 'text-emerald-600',
    amber:   'text-amber-600',
    sky:     'text-sky-600',
  };
  return (
    <div className={`card p-5 bg-gradient-to-br ${toneClass[tone]}`}>
      <Icon className={iconClass[tone]} size={18} />
      <div className="font-display text-3xl font-bold mt-3" style={{ fontVariantNumeric: 'tabular-nums' }}>{value}</div>
      <div className="text-xs muted uppercase tracking-widest mt-1">{label}</div>
    </div>
  );
}

function DiscoveryCard({ href, icon: Icon, title, blurb, tone }: { href: string; icon: any; title: string; blurb: string; tone: string }) {
  return (
    <Link href={href} className="card p-6 block group hover:shadow-xl hover:-translate-y-1 transition relative overflow-hidden">
      <div className={`absolute -top-10 -right-10 h-32 w-32 rounded-full bg-gradient-to-br ${tone} opacity-15 blur-2xl group-hover:opacity-30 transition`} />
      <div className={`h-10 w-10 rounded-xl bg-gradient-to-br ${tone} grid place-items-center text-white mb-4`}>
        <Icon size={18} />
      </div>
      <h3 className="font-display font-bold text-lg">{title}</h3>
      <p className="muted text-sm mt-1.5">{blurb}</p>
      <div className="text-xs text-brand-600 dark:text-brand-400 mt-4 inline-flex items-center gap-1 group-hover:gap-2 transition-all">
        Open <ArrowRight size={12} />
      </div>
    </Link>
  );
}
