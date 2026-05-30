'use client';
// Packs catalog with the same sticky pattern as /marketplace and /prompts.

import Link from 'next/link';
import { useEffect, useMemo, useState, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Stethoscope, Utensils, Dumbbell, Building2, Scissors, Briefcase,
  Package, Image as ImageIcon, Video, Hash, FileText,
  Download, Star, ArrowRight, Search, SlidersHorizontal, X,
  ChevronDown, RotateCcw, Filter as FilterIcon,
} from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { formatCents } from '@/lib/utils';
import type { CampaignPack } from '@/types';

const INDUSTRY_META: Record<string, { icon: typeof Stethoscope; tone: string; label: string }> = {
  'healthcare':     { icon: Stethoscope, tone: 'from-emerald-500 to-teal-600',  label: 'Healthcare' },
  'restaurant':     { icon: Utensils,    tone: 'from-amber-500 to-orange-600',  label: 'Restaurant' },
  'fitness':        { icon: Dumbbell,    tone: 'from-rose-500 to-pink-600',     label: 'Gym & Fitness' },
  'real-estate':    { icon: Building2,   tone: 'from-sky-500 to-cyan-600',      label: 'Real Estate' },
  'salon-spa':      { icon: Scissors,    tone: 'from-fuchsia-500 to-purple-600', label: 'Salon & Spa' },
  'local-business': { icon: Briefcase,   tone: 'from-stone-600 to-stone-800',   label: 'Local Business' },
};

const FALLBACK_META = { icon: Package, tone: 'from-stone-500 to-stone-700', label: 'Other' };

const SUMMARY_ICON: Record<string, typeof ImageIcon> = {
  image: ImageIcon, video: Video, document: FileText, hash: Hash, wand: Package,
};

const INDUSTRIES: { id: string; label: string }[] = [
  { id: 'healthcare',     label: 'Healthcare' },
  { id: 'restaurant',     label: 'Restaurant' },
  { id: 'fitness',        label: 'Gym & Fitness' },
  { id: 'real-estate',    label: 'Real Estate' },
  { id: 'salon-spa',      label: 'Salon & Spa' },
  { id: 'local-business', label: 'Local Business' },
  { id: 'fashion',        label: 'Fashion' },
  { id: 'social-media',   label: 'Social Media' },
  { id: 'ecommerce',      label: 'E-commerce' },
  { id: 'education',      label: 'Education' },
  { id: 'finance',        label: 'Finance' },
  { id: 'travel',         label: 'Travel' },
];

const LICENSES: { id: string; label: string }[] = [
  { id: 'personal',   label: 'Personal' },
  { id: 'commercial', label: 'Commercial' },
  { id: 'extended',   label: 'Extended' },
];

const SORTS = [
  { id: 'newest',       label: 'Newest' },
  { id: 'trending',     label: 'Trending' },
  { id: 'top-rated',    label: 'Top rated' },
  { id: 'best-selling', label: 'Best selling' },
  { id: 'price-asc',    label: 'Price: low → high' },
  { id: 'price-desc',   label: 'Price: high → low' },
];

const PRICE_PRESETS = [
  { id: 'any',    label: 'Any' },
  { id: 'free',   label: 'Free',                min: '0',     max: '0' },
  { id: 'lt2500', label: 'Under ₹2,500',        min: '1',      max: '249999' },
  { id: 'mid',    label: '₹2,500 – ₹10,000',    min: '250000', max: '1000000' },
  { id: 'hi',     label: '₹10,000 – ₹50,000',   min: '1000000', max: '5000000' },
  { id: 'pro',    label: '₹50,000+',            min: '5000000' },
];

const BADGE_TONE: Record<string, string> = {
  Bestseller: 'bg-amber-500 text-white',
  Trending:   'bg-rose-500 text-white',
  New:        'bg-brand-500 text-white',
};

type FilterState = {
  industry: string;
  license: string;
  sort: string;
  minPrice: string;
  maxPrice: string;
};

export default function PacksPage() {
  const router = useRouter();
  const params = useSearchParams();

  const [packs, setPacks] = useState<CampaignPack[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState(params.get('q') || '');
  const [filters, setFilters] = useState<FilterState>({
    industry: params.get('industry') || '',
    license:  params.get('license')  || '',
    sort:     params.get('sort')     || 'newest',
    minPrice: params.get('minPrice') || '',
    maxPrice: params.get('maxPrice') || '',
  });
  const [drawerOpen, setDrawerOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const cleanParams: Record<string, string> = { limit: '60' };
      if (q) cleanParams.q = q;
      (Object.keys(filters) as (keyof FilterState)[]).forEach((k) => {
        const v = filters[k];
        if (v) cleanParams[k] = v;
      });
      const { data } = await api.get<{ items: CampaignPack[]; total: number }>('/packs', { params: cleanParams });
      setPacks(data.items);
      setTotal(data.total);
    } catch (e) {
      setError(errorMessage(e, 'Failed to load packs'));
    } finally {
      setLoading(false);
    }
  }, [q, filters]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const syncUrl = (next: FilterState, query: string) => {
    const sp = new URLSearchParams();
    if (query) sp.set('q', query);
    Object.entries(next).forEach(([k, v]) => { if (v) sp.set(k, v); });
    router.replace(`/packs${sp.toString() ? `?${sp.toString()}` : ''}`);
  };

  const update = (patch: Partial<FilterState>) => {
    setFilters((f) => {
      const next = { ...f, ...patch };
      syncUrl(next, q);
      return next;
    });
  };

  const updateSearch = (v: string) => {
    setQ(v);
    syncUrl(filters, v);
  };

  const resetAll = () => {
    setQ('');
    const fresh: FilterState = { industry: '', license: '', sort: 'newest', minPrice: '', maxPrice: '' };
    setFilters(fresh);
    router.replace('/packs');
  };

  const activeChips = useMemo(() => {
    const chips: { key: keyof FilterState | 'q'; label: string }[] = [];
    if (q) chips.push({ key: 'q', label: `“${q}”` });
    if (filters.industry) chips.push({ key: 'industry', label: INDUSTRIES.find((i) => i.id === filters.industry)?.label || filters.industry });
    if (filters.license)  chips.push({ key: 'license',  label: LICENSES.find((l) => l.id === filters.license)?.label || filters.license });
    if (filters.minPrice || filters.maxPrice) {
      const min = filters.minPrice ? `$${(Number(filters.minPrice) / 100).toFixed(0)}` : '$0';
      const max = filters.maxPrice ? `$${(Number(filters.maxPrice) / 100).toFixed(0)}` : '∞';
      chips.push({ key: 'minPrice', label: `${min} – ${max}` });
    }
    return chips;
  }, [q, filters]);

  const removeChip = (key: keyof FilterState | 'q') => {
    if (key === 'q') { updateSearch(''); return; }
    if (key === 'minPrice') { update({ minPrice: '', maxPrice: '' }); return; }
    update({ [key]: '' } as Partial<FilterState>);
  };

  const activePricePreset = useMemo(() => {
    const match = PRICE_PRESETS.find((p) =>
      (p.min || '') === filters.minPrice && (p.max || '') === filters.maxPrice
    );
    return match?.id || (filters.minPrice || filters.maxPrice ? 'custom' : 'any');
  }, [filters.minPrice, filters.maxPrice]);

  const FilterContent = (
    <>
      <FilterSection title="Sort by">
        <RadioList options={SORTS} value={filters.sort} onChange={(v) => update({ sort: v })} />
      </FilterSection>

      <FilterSection title="Price">
        <RadioList
          options={PRICE_PRESETS}
          value={activePricePreset}
          onChange={(id) => {
            if (id === 'custom') return;
            const preset = PRICE_PRESETS.find((p) => p.id === id);
            update({ minPrice: preset?.min || '', maxPrice: preset?.max || '' });
          }}
        />
        <div className="mt-3 pt-3 border-t border-[rgb(var(--border))]">
          <div className="text-[10px] uppercase tracking-wider muted mb-1.5">Custom range</div>
          <div className="grid grid-cols-2 gap-2">
            <NumInput placeholder="Min ₹" value={filters.minPrice ? String(Number(filters.minPrice) / 100) : ''} onChange={(v) => update({ minPrice: v ? String(Math.round(Number(v) * 100)) : '' })} />
            <NumInput placeholder="Max ₹" value={filters.maxPrice ? String(Number(filters.maxPrice) / 100) : ''} onChange={(v) => update({ maxPrice: v ? String(Math.round(Number(v) * 100)) : '' })} />
          </div>
        </div>
      </FilterSection>

      <FilterSection title="Industry">
        <RadioList
          options={[{ id: '', label: 'All industries' }, ...INDUSTRIES]}
          value={filters.industry}
          onChange={(v) => update({ industry: v })}
        />
      </FilterSection>

      <FilterSection title="License">
        <RadioList
          options={[{ id: '', label: 'Any license' }, ...LICENSES]}
          value={filters.license}
          onChange={(v) => update({ license: v })}
        />
      </FilterSection>
    </>
  );

  return (
    <>
      {/* Sticky sub-header */}
      <div className="sticky top-16 z-40 border-b border-[rgb(var(--border))]/60 bg-[rgb(var(--bg))]/85 backdrop-blur-xl">
        <div className="container h-14 flex items-center gap-3 md:gap-4">
          <h1 className="font-display text-lg md:text-xl font-bold shrink-0 flex items-center gap-2">
            <Package size={16} className="text-brand-500 hidden sm:inline-block" />
            Industry Packs
          </h1>
          <div className="hidden sm:block text-xs muted shrink-0">
            {loading ? <span className="inline-block h-3 w-16 skeleton" /> : <><strong className="text-[rgb(var(--fg))]">{total}</strong> {total === 1 ? 'pack' : 'packs'}{q && <> for &ldquo;<span className="text-[rgb(var(--fg))]">{q}</span>&rdquo;</>}</>}
          </div>
          <div className="flex-1" />
          <SortDropdown value={filters.sort} onChange={(v) => update({ sort: v })} />
        </div>
      </div>

      <div className="container py-5">
        <div className="grid lg:grid-cols-[260px_1fr] gap-6 items-start">
          <aside
            className="hidden lg:block sticky self-start overflow-y-auto pr-1"
            style={{ top: 'calc(4rem + 3.5rem + 0.75rem)', maxHeight: 'calc(100vh - 4rem - 3.5rem - 1.5rem)' }}
          >
            <div className="card overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3 border-b border-[rgb(var(--border))]">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <SlidersHorizontal size={14} /> Filters
                </div>
                {activeChips.length > 0 && (
                  <button onClick={resetAll} className="text-xs text-brand-500 hover:underline inline-flex items-center gap-1">
                    <RotateCcw size={11} /> Reset
                  </button>
                )}
              </div>
              <div className="divide-y divide-[rgb(var(--border))]">{FilterContent}</div>
            </div>
          </aside>

          <div className="min-w-0">
            <div className="lg:hidden flex items-center gap-2 mb-4">
              <button onClick={() => setDrawerOpen(true)} className="btn-outline text-sm flex-1">
                <FilterIcon size={14} /> Filters
                {activeChips.length > 0 && (
                  <span className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] text-[10px] rounded-full bg-brand-500 text-white px-1">
                    {activeChips.length}
                  </span>
                )}
              </button>
            </div>

            {activeChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mb-4 pb-4 border-b border-[rgb(var(--border))]">
                <span className="text-[10px] uppercase tracking-wider muted mr-1">Active:</span>
                {activeChips.map((c, i) => (
                  <button key={`${c.key}-${i}`} onClick={() => removeChip(c.key)} className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border border-brand-500/40 bg-brand-500/10 text-brand-600 dark:text-brand-400 hover:bg-brand-500/20 transition capitalize">
                    {c.label}<X size={11} />
                  </button>
                ))}
                <button onClick={resetAll} className="text-xs muted hover:text-brand-500 inline-flex items-center gap-1 ml-1">
                  <RotateCcw size={11} /> Clear all
                </button>
              </div>
            )}

            {error ? (
              <div className="card p-8 text-center border-rose-500/30">
                <p className="text-rose-500 font-medium">{error}</p>
                <p className="muted text-sm mt-2">Make sure the backend is running on port 5000.</p>
              </div>
            ) : loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="card overflow-hidden">
                    <div className="h-32 skeleton" />
                    <div className="p-6 space-y-3">
                      <div className="h-4 w-1/3 skeleton" />
                      <div className="h-5 w-3/4 skeleton" />
                      <div className="grid grid-cols-2 gap-2"><div className="h-4 skeleton" /><div className="h-4 skeleton" /></div>
                    </div>
                  </div>
                ))}
              </div>
            ) : packs.length === 0 ? (
              <div className="card p-16 text-center">
                <div className="mx-auto h-12 w-12 rounded-full bg-black/5 dark:bg-white/5 grid place-items-center mb-3">
                  <Search size={20} className="muted" />
                </div>
                <p className="font-medium">No packs match these filters.</p>
                {activeChips.length > 0 && (
                  <button onClick={resetAll} className="btn-outline text-sm mt-5">
                    <RotateCcw size={14} /> Clear all filters
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {packs.map((p) => {
                  const meta = INDUSTRY_META[p.industry] || FALLBACK_META;
                  const Icon = meta.icon;
                  return (
                    <Link key={p._id} href={`/packs/${p.slug}`} className="card overflow-hidden h-full block group hover:shadow-2xl hover:-translate-y-1 transition">
                      <div className={`relative h-32 bg-gradient-to-br ${meta.tone} p-5 flex items-end justify-between overflow-hidden`}>
                        <div className="absolute -bottom-6 -right-6 h-32 w-32 rounded-full bg-white/10 blur-2xl" />
                        <Icon className="text-white/90" size={36} />
                        {p.badge && BADGE_TONE[p.badge] && (
                          <span className={`chip ${BADGE_TONE[p.badge]} text-xs font-bold border-0`}>{p.badge}</span>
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
                                <span><span className="font-medium text-[rgb(var(--fg))]">{c.count}</span> {c.label}</span>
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
                          <div className="font-display font-bold text-xl">{formatCents(p.price)}</div>
                        </div>

                        <div className="mt-4 inline-flex items-center gap-1 text-sm text-brand-600 dark:text-brand-400 group-hover:gap-2 transition-all">
                          <Download size={14} /> Instant download <ArrowRight size={14} />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}

            {/* Build CTA */}
            <div className="mt-12">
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
            </div>
          </div>
        </div>
      </div>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDrawerOpen(false)} />
          <div className="absolute right-0 top-0 h-full w-[88%] max-w-sm bg-[rgb(var(--bg))] border-l border-[rgb(var(--border))] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[rgb(var(--border))] sticky top-0 bg-[rgb(var(--bg))]">
              <div className="flex items-center gap-2 text-sm font-semibold"><SlidersHorizontal size={14} /> Filters</div>
              <div className="flex items-center gap-2">
                {activeChips.length > 0 && <button onClick={resetAll} className="text-xs text-brand-500 hover:underline inline-flex items-center gap-1"><RotateCcw size={11} /> Reset</button>}
                <button onClick={() => setDrawerOpen(false)} className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/5"><X size={18} /></button>
              </div>
            </div>
            <div className="divide-y divide-[rgb(var(--border))]">{FilterContent}</div>
            <div className="p-4 border-t border-[rgb(var(--border))] sticky bottom-0 bg-[rgb(var(--bg))]">
              <button onClick={() => setDrawerOpen(false)} className="btn-primary w-full">
                Show {total} {total === 1 ? 'pack' : 'packs'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ── Reusable building blocks ──────────────────────────────────────────────

function FilterSection({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button onClick={() => setOpen((v) => !v)} className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition">
        <span className="text-xs font-semibold uppercase tracking-wider">{title}</span>
        <ChevronDown size={14} className="muted transition-transform" style={{ transform: open ? 'rotate(180deg)' : 'rotate(0deg)' }} />
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
}

function RadioList({ options, value, onChange }: { options: { id: string; label: string }[]; value: string; onChange: (v: string) => void }) {
  const [expanded, setExpanded] = useState(false);
  const shouldCollapse = options.length > 7;
  const visible = shouldCollapse && !expanded ? options.slice(0, 6) : options;
  return (
    <div className="space-y-0.5">
      {visible.map((o) => {
        const active = value === o.id;
        return (
          <button key={o.id} onClick={() => onChange(o.id)} className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded text-left text-sm transition capitalize ${active ? 'bg-brand-500/10 text-brand-600 dark:text-brand-400 font-medium' : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.04] muted hover:text-[rgb(var(--fg))]'}`}>
            <span className="truncate">{o.label}</span>
            {active && <span className="h-1.5 w-1.5 rounded-full bg-brand-500 shrink-0" />}
          </button>
        );
      })}
      {shouldCollapse && (
        <button onClick={() => setExpanded((v) => !v)} className="text-xs text-brand-500 hover:underline mt-1 px-2">
          {expanded ? 'Show fewer' : `Show all (${options.length})`}
        </button>
      )}
    </div>
  );
}

function NumInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <input type="number" inputMode="numeric" min={0} step={1} className="input text-sm h-9 py-1.5" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
  );
}

function SortDropdown({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="relative inline-block shrink-0">
      <select value={value} onChange={(e) => onChange(e.target.value)} className="text-sm h-9 py-1.5 pr-8 pl-3 appearance-none cursor-pointer rounded-lg border border-[rgb(var(--border))] bg-black/[0.02] dark:bg-white/[0.03] focus:outline-none focus:border-brand-500/50" style={{ minWidth: 150 }}>
        {SORTS.map((s) => <option key={s.id} value={s.id}>Sort: {s.label}</option>)}
      </select>
      <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none muted" />
    </div>
  );
}
