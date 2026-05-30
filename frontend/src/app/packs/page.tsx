'use client';
import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import {
  Stethoscope, Utensils, Dumbbell, Building2, Scissors, Briefcase,
  Package, Image as ImageIcon, Video, Hash, FileText,
  Download, Star, ArrowRight, Loader2,
} from 'lucide-react';
import { FadeIn, Reveal, Stagger, StaggerItem } from '@/components/Motion';
import { GradientMesh } from '@/components/GenerativeArt';
import { api, errorMessage } from '@/lib/api';
import type { CampaignPack } from '@/types';

// Industry → icon + gradient tone for the card cover
const INDUSTRY_META: Record<string, { icon: typeof Stethoscope; tone: string; label: string }> = {
  'healthcare': { icon: Stethoscope, tone: 'from-emerald-500 to-teal-600', label: 'Healthcare' },
  'restaurant': { icon: Utensils, tone: 'from-amber-500 to-orange-600', label: 'Restaurant' },
  'fitness': { icon: Dumbbell, tone: 'from-rose-500 to-pink-600', label: 'Gym & Fitness' },
  'real-estate': { icon: Building2, tone: 'from-sky-500 to-cyan-600', label: 'Real Estate' },
  'salon-spa': { icon: Scissors, tone: 'from-fuchsia-500 to-purple-600', label: 'Salon & Spa' },
  'local-business': { icon: Briefcase, tone: 'from-stone-600 to-stone-800', label: 'Local Business' },
};

const FALLBACK_META = { icon: Package, tone: 'from-stone-500 to-stone-700', label: 'Other' };

// Icon resolver for the contentSummary rows
const SUMMARY_ICON: Record<string, typeof ImageIcon> = {
  image: ImageIcon,
  video: Video,
  document: FileText,
  hash: Hash,
  wand: Package,
};

const FILTERS: { label: string; value: string | null }[] = [
  { label: 'All', value: null },
  { label: 'Healthcare', value: 'healthcare' },
  { label: 'Restaurant', value: 'restaurant' },
  { label: 'Gym & Fitness', value: 'fitness' },
  { label: 'Real Estate', value: 'real-estate' },
  { label: 'Salon & Spa', value: 'salon-spa' },
  { label: 'Local Business', value: 'local-business' },
];

const BADGE_TONE: Record<string, string> = {
  Bestseller: 'bg-amber-500 text-white',
  Trending: 'bg-rose-500 text-white',
  New: 'bg-brand-500 text-white',
};

export default function PacksPage() {
  const [packs, setPacks] = useState<CampaignPack[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeIndustry, setActiveIndustry] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const params: Record<string, string | number> = { limit: 60 };
    if (activeIndustry) params.industry = activeIndustry;
    api
      .get<{ items: CampaignPack[]; total: number }>('/packs', { params })
      .then(({ data }) => {
        setPacks(data.items);
        setTotal(data.total);
      })
      .catch((e) => setError(errorMessage(e, 'Failed to load packs')))
      .finally(() => setLoading(false));
  }, [activeIndustry]);

  return (
    <main>
      <section className="relative overflow-hidden border-b border-[rgb(var(--border))]">
        <GradientMesh />
        <div className="container relative py-16 md:py-24">
          <FadeIn className="max-w-3xl">
            <span className="chip mb-4">
              <Package size={14} className="text-brand-500" /> Industry Packs · {total > 0 ? `${total} kits` : 'live catalog'}
            </span>
            <h1 className="font-display text-4xl md:text-6xl font-bold tracking-tight leading-[1.05]">
              30 days of content.
              <br />
              <span className="bg-gradient-to-r from-brand-500 via-amber-500 to-pink-500 bg-clip-text text-transparent">
                One download.
              </span>
            </h1>
            <p className="muted mt-5 text-lg max-w-2xl">
              Industry-specific campaign kits with posters, reels, captions, and hashtags —
              built for the small businesses that ship ads on Instagram every week.
            </p>
          </FadeIn>

          <FadeIn delay={0.15} className="mt-8 flex flex-wrap gap-2">
            {FILTERS.map((f) => (
              <button
                key={f.label}
                onClick={() => setActiveIndustry(f.value)}
                className={`chip transition ${
                  activeIndustry === f.value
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
            <Loader2 className="animate-spin mr-2" size={20} /> Loading packs…
          </div>
        )}

        {error && (
          <div className="card p-8 text-center border-rose-500/30">
            <p className="text-rose-500 font-medium">{error}</p>
            <p className="muted text-sm mt-2">Make sure the backend is running on port 5000.</p>
          </div>
        )}

        {!loading && !error && packs.length === 0 && (
          <div className="card p-12 text-center">
            <p className="muted">No packs found for this filter.</p>
          </div>
        )}

        {!loading && !error && packs.length > 0 && (
          <Stagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {packs.map((p) => {
              const meta = INDUSTRY_META[p.industry] || FALLBACK_META;
              const Icon = meta.icon;
              return (
                <StaggerItem key={p._id}>
                  <Link
                    href={`/packs/${p.slug}`}
                    className="card overflow-hidden h-full block group hover:shadow-2xl hover:-translate-y-1 transition"
                  >
                    <div className={`relative h-32 bg-gradient-to-br ${meta.tone} p-5 flex items-end justify-between overflow-hidden`}>
                      <div className="absolute -bottom-6 -right-6 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
                      <Icon className="text-white/90" size={36} />
                      {p.badge && BADGE_TONE[p.badge] && (
                        <span className={`chip ${BADGE_TONE[p.badge]} text-xs font-bold border-0`}>
                          {p.badge}
                        </span>
                      )}
                    </div>

                    <div className="p-6">
                      <div className="text-xs muted uppercase tracking-widest">{meta.label}</div>
                      <h3 className="font-display font-bold text-lg mt-1 leading-snug line-clamp-2">{p.title}</h3>

                      <div className="mt-4 grid grid-cols-2 gap-2">
                        {p.contentSummary.slice(0, 4).map((c) => {
                          const SIcon = SUMMARY_ICON[c.icon || 'image'] || ImageIcon;
                          return (
                            <div key={c.label} className="flex items-center gap-2 text-xs muted">
                              <SIcon size={14} className="text-brand-500 shrink-0" />
                              <span>
                                <span className="font-medium text-[rgb(var(--fg))]">{c.count}</span> {c.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>

                      <div className="mt-5 pt-4 border-t border-[rgb(var(--border))] flex items-center justify-between">
                        <div className="flex items-center gap-3 text-sm">
                          <div className="flex items-center gap-1">
                            <Star size={14} className="text-amber-500 fill-amber-500" />
                            <span className="font-medium">{p.avgRating.toFixed(1)}</span>
                          </div>
                          <span className="muted text-xs">{p.sales} sold</span>
                        </div>
                        <div className="font-display font-bold text-xl">
                          ${(p.price / 100).toFixed(0)}
                        </div>
                      </div>

                      <div className="mt-4 inline-flex items-center gap-1 text-sm text-brand-600 dark:text-brand-400 group-hover:gap-2 transition-all">
                        <Download size={14} /> Instant download <ArrowRight size={14} />
                      </div>
                    </div>
                  </Link>
                </StaggerItem>
              );
            })}
          </Stagger>
        )}

        <Reveal className="mt-16">
          <div className="card relative overflow-hidden p-10 md:p-12 text-center bg-gradient-to-br from-brand-600 via-emerald-600 to-amber-600 text-white border-0">
            <div className="absolute inset-0 opacity-20 bg-grid-fade" />
            <div className="relative">
              <h2 className="font-display text-2xl md:text-4xl font-bold">Build a pack, earn forever.</h2>
              <p className="mt-3 opacity-90 max-w-xl mx-auto">
                Top creators on AdHive AI earn $4-12k/month bundling their best work into industry packs.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link href="/upload/pack" className="btn bg-white text-brand-700 hover:bg-white/90">
                  Build a pack <ArrowRight size={16} />
                </Link>
                <Link href="/how-it-works" className="btn border border-white/40 text-white hover:bg-white/10">
                  See how it works
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </main>
  );
}
