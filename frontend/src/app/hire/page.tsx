'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  Briefcase, ArrowRight, Calendar, DollarSign, Users, Loader2, Plus, Clock,
} from 'lucide-react';
import { FadeIn, Reveal, Stagger, StaggerItem } from '@/components/Motion';
import { GradientMesh } from '@/components/GenerativeArt';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/store/auth';
import type { Brief } from '@/types';

const INDUSTRY_FILTERS: { label: string; value: string | null }[] = [
  { label: 'All', value: null },
  { label: 'Healthcare', value: 'healthcare' },
  { label: 'Restaurant', value: 'restaurant' },
  { label: 'Real Estate', value: 'real-estate' },
  { label: 'Gym & Fitness', value: 'fitness' },
  { label: 'Salon & Spa', value: 'salon-spa' },
  { label: 'Local Business', value: 'local-business' },
];

const STATUS_LABEL: Record<string, string> = {
  open: 'Open',
  'proposals-in': 'Proposals coming in',
  hired: 'Hired',
  'in-progress': 'In progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const STATUS_TONE: Record<string, string> = {
  open: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  'proposals-in': 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
};

function fmtBudget(b: Brief['budget']) {
  const min = (b.min / 100).toFixed(0);
  const max = (b.max / 100).toFixed(0);
  if (b.min === b.max) return `$${min}`;
  return `$${min}–$${max}`;
}

function fmtDeadline(d?: string): string | null {
  if (!d) return null;
  const days = Math.ceil((new Date(d).getTime() - Date.now()) / 86400000);
  if (days < 0) return 'Overdue';
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  return `Due in ${days} days`;
}

export default function HirePage() {
  const { user } = useAuth();
  const [briefs, setBriefs] = useState<Brief[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [industry, setIndustry] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const params: Record<string, string | number> = { limit: 60 };
    if (industry) params.industry = industry;
    api
      .get<{ items: Brief[]; total: number }>('/hire/briefs', { params })
      .then(({ data }) => {
        setBriefs(data.items);
        setTotal(data.total);
      })
      .catch((e) => setError(errorMessage(e, 'Failed to load briefs')))
      .finally(() => setLoading(false));
  }, [industry]);

  return (
    <main>
      <section className="relative overflow-hidden border-b border-[rgb(var(--border))]">
        <GradientMesh />
        <div className="container relative py-16 md:py-24">
          <FadeIn className="max-w-3xl">
            <span className="chip mb-4">
              <Briefcase size={14} className="text-brand-500" /> Hire creators · {total > 0 ? `${total} open briefs` : 'live'}
            </span>
            <h1 className="font-display text-4xl md:text-6xl font-bold tracking-tight leading-[1.05]">
              Brands posting briefs.
              <br />
              <span className="bg-gradient-to-r from-brand-500 via-amber-500 to-pink-500 bg-clip-text text-transparent">
                Creators winning work.
              </span>
            </h1>
            <p className="muted mt-5 text-lg max-w-2xl">
              Browse open briefs from brands looking to hire AI creators, designers, and editors.
              Submit a proposal — escrow, milestones, and payouts handled by AdHive AI.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/hire/new" className="btn-primary px-5 py-2.5">
                <Plus size={16} /> Post a brief
              </Link>
              {user && (
                <Link href="/dashboard?tab=hiring" className="btn-outline px-5 py-2.5">
                  My hiring activity
                </Link>
              )}
            </div>
          </FadeIn>

          <FadeIn delay={0.15} className="mt-8 flex flex-wrap gap-2">
            {INDUSTRY_FILTERS.map((f) => (
              <button
                key={f.label}
                onClick={() => setIndustry(f.value)}
                className={`chip transition ${
                  industry === f.value
                    ? 'bg-brand-500 text-white'
                    : 'hover:bg-black/10 dark:hover:bg-white/20'
                }`}
              >
                {f.label}
              </button>
            ))}
          </FadeIn>
        </div>
      </section>

      <section className="container py-12">
        {loading && (
          <div className="flex items-center justify-center py-20 text-[rgb(var(--muted))]">
            <Loader2 className="animate-spin mr-2" size={20} /> Loading briefs…
          </div>
        )}

        {error && (
          <div className="card p-8 text-center border-rose-500/30">
            <p className="text-rose-500 font-medium">{error}</p>
          </div>
        )}

        {!loading && !error && briefs.length === 0 && (
          <div className="card p-12 text-center">
            <p className="muted">No open briefs for this filter — be the first to post one.</p>
            <Link href="/hire/new" className="btn-primary mt-4 inline-flex">
              <Plus size={14} /> Post a brief
            </Link>
          </div>
        )}

        {!loading && !error && briefs.length > 0 && (
          <Stagger className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {briefs.map((b) => (
              <StaggerItem key={b._id}>
                <Link
                  href={`/hire/${b.slug}`}
                  className="card p-6 h-full block group hover:shadow-xl hover:-translate-y-1 transition"
                >
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <span className={`chip capitalize ${STATUS_TONE[b.status] || ''}`}>
                      {STATUS_LABEL[b.status] || b.status}
                    </span>
                    <span className="chip capitalize text-xs">{b.industry.replace(/-/g, ' ')}</span>
                  </div>

                  <h3 className="font-display font-bold text-lg leading-snug line-clamp-2">{b.title}</h3>
                  <p className="muted text-sm mt-2 line-clamp-2">
                    {b.brief.replace(/[#*_`>]/g, '').slice(0, 180)}
                  </p>

                  <div className="mt-5 pt-4 border-t border-[rgb(var(--border))] grid grid-cols-3 gap-2 text-xs">
                    <div className="flex items-center gap-1 muted">
                      <DollarSign size={12} className="text-brand-500" />
                      <span className="text-[rgb(var(--fg))] font-medium">{fmtBudget(b.budget)}</span>
                    </div>
                    {b.deadline && (
                      <div className="flex items-center gap-1 muted">
                        <Calendar size={12} className="text-brand-500" />
                        <span>{fmtDeadline(b.deadline)}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1 muted">
                      <Users size={12} className="text-brand-500" />
                      <span>
                        <span className="text-[rgb(var(--fg))] font-medium">{b.proposalCount}</span> proposals
                      </span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between text-xs muted">
                    <span>by {b.buyer?.name || 'A brand'}</span>
                    <span className="flex items-center gap-1 text-brand-600 dark:text-brand-400 group-hover:gap-2 transition-all">
                      View brief <ArrowRight size={12} />
                    </span>
                  </div>
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
        )}

        <Reveal className="mt-16 text-center">
          <div className="card inline-block p-8 max-w-xl">
            <Briefcase className="text-brand-500 mx-auto mb-3" size={28} />
            <h2 className="font-display text-2xl font-bold">Need creative made for you?</h2>
            <p className="muted text-sm mt-2">
              Post a brief. Get proposals from vetted creators within 24 hours. Pay through escrow —
              funds only release when you approve the work.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link href="/hire/new" className="btn-primary">
                Post a brief <ArrowRight size={16} />
              </Link>
              <Link href="/how-it-works" className="btn-outline">How it works</Link>
            </div>
          </div>
        </Reveal>
      </section>
    </main>
  );
}
