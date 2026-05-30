'use client';
// Prompts catalog with the same sticky pattern as /marketplace:
//  - Fixed Navbar (handled in PublicChrome)
//  - Sticky sub-header (title + search + sort + result count)
//  - Sticky filter sidebar
//  - Only the prompt grid scrolls

import Link from 'next/link';
import { useEffect, useMemo, useState, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Bot, ArrowRight, Sparkles, Image as ImageIcon, Video, MessageSquare,
  Wand2, Star, Lock, Hash, Loader2, Search, SlidersHorizontal, X,
  ChevronDown, RotateCcw, Filter as FilterIcon,
} from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { formatCents } from '@/lib/utils';
import type { AIPrompt, PromptTool, PromptCategory } from '@/types';

const TOOLS: { id: string; label: string }[] = [
  { id: 'chatgpt',    label: 'ChatGPT' },
  { id: 'midjourney', label: 'Midjourney' },
  { id: 'kling',      label: 'Kling AI' },
  { id: 'runway',     label: 'Runway' },
  { id: 'canva-ai',   label: 'Canva AI' },
  { id: 'sora',       label: 'Sora' },
  { id: 'other',      label: 'Other' },
];

const CATEGORIES: { id: string; label: string }[] = [
  { id: 'image',      label: 'Image' },
  { id: 'video',      label: 'Video' },
  { id: 'copy',       label: 'Ad copy' },
  { id: 'hashtags',   label: 'Hashtags' },
  { id: 'storyboard', label: 'Storyboard' },
];

const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'];

const INDUSTRIES = [
  'general', 'healthcare', 'restaurant', 'real-estate', 'fashion',
  'social-media', 'ai-generated', 'ecommerce', 'fitness', 'education',
  'finance', 'travel', 'salon-spa', 'local-business',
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
  { id: 'any',   label: 'Any' },
  { id: 'free',  label: 'Free',                min: '0',     max: '0' },
  { id: 'lt500', label: 'Under ₹500',          min: '1',     max: '49999' },
  { id: 'mid',   label: '₹500 – ₹2,000',       min: '50000', max: '200000' },
  { id: 'hi',    label: '₹2,000 – ₹10,000',    min: '200000', max: '1000000' },
  { id: 'pro',   label: '₹10,000+',            min: '1000000' },
];

const TOOL_TONE: Record<PromptTool, string> = {
  'chatgpt': 'from-emerald-500 to-teal-600',
  'midjourney': 'from-fuchsia-500 to-pink-600',
  'kling': 'from-sky-500 to-cyan-600',
  'runway': 'from-amber-500 to-orange-600',
  'canva-ai': 'from-indigo-500 to-purple-600',
  'sora': 'from-rose-500 to-red-600',
  'other': 'from-stone-500 to-stone-700',
};

const CATEGORY_ICON: Record<PromptCategory, typeof Wand2> = {
  image: ImageIcon, video: Video, copy: MessageSquare, hashtags: Hash, storyboard: Sparkles,
};

const DIFFICULTY_TONE: Record<string, string> = {
  beginner: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  intermediate: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  advanced: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
};

type FilterState = {
  tool: string;
  category: string;
  difficulty: string;
  industry: string;
  sort: string;
  minPrice: string;
  maxPrice: string;
};

export default function PromptsPage() {
  const router = useRouter();
  const params = useSearchParams();

  const [prompts, setPrompts] = useState<AIPrompt[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState(params.get('q') || '');
  const [filters, setFilters] = useState<FilterState>({
    tool:       params.get('tool')       || '',
    category:   params.get('category')   || '',
    difficulty: params.get('difficulty') || '',
    industry:   params.get('industry')   || '',
    sort:       params.get('sort')       || 'newest',
    minPrice:   params.get('minPrice')   || '',
    maxPrice:   params.get('maxPrice')   || '',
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
      const { data } = await api.get<{ items: AIPrompt[]; total: number }>('/prompts', { params: cleanParams });
      setPrompts(data.items);
      setTotal(data.total);
    } catch (e) {
      setError(errorMessage(e, 'Failed to load prompts'));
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
    router.replace(`/prompts${sp.toString() ? `?${sp.toString()}` : ''}`);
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
    const fresh: FilterState = { tool: '', category: '', difficulty: '', industry: '', sort: 'newest', minPrice: '', maxPrice: '' };
    setFilters(fresh);
    router.replace('/prompts');
  };

  const activeChips = useMemo(() => {
    const chips: { key: keyof FilterState | 'q'; label: string }[] = [];
    if (q) chips.push({ key: 'q', label: `“${q}”` });
    if (filters.tool)       chips.push({ key: 'tool',       label: TOOLS.find((t) => t.id === filters.tool)?.label || filters.tool });
    if (filters.category)   chips.push({ key: 'category',   label: CATEGORIES.find((c) => c.id === filters.category)?.label || filters.category });
    if (filters.difficulty) chips.push({ key: 'difficulty', label: filters.difficulty });
    if (filters.industry)   chips.push({ key: 'industry',   label: filters.industry.replace(/-/g, ' ') });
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

      <FilterSection title="AI Tool">
        <RadioList
          options={[{ id: '', label: 'All tools' }, ...TOOLS]}
          value={filters.tool}
          onChange={(v) => update({ tool: v })}
        />
      </FilterSection>

      <FilterSection title="Category">
        <RadioList
          options={[{ id: '', label: 'All categories' }, ...CATEGORIES]}
          value={filters.category}
          onChange={(v) => update({ category: v })}
        />
      </FilterSection>

      <FilterSection title="Difficulty">
        <RadioList
          options={[{ id: '', label: 'Any difficulty' }, ...DIFFICULTIES.map((d) => ({ id: d, label: d }))]}
          value={filters.difficulty}
          onChange={(v) => update({ difficulty: v })}
        />
      </FilterSection>

      <FilterSection title="Industry">
        <RadioList
          options={[{ id: '', label: 'All industries' }, ...INDUSTRIES.map((i) => ({ id: i, label: i.replace(/-/g, ' ') }))]}
          value={filters.industry}
          onChange={(v) => update({ industry: v })}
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
            <Bot size={16} className="text-brand-500 hidden sm:inline-block" />
            AI Prompts
          </h1>
          <div className="hidden sm:block text-xs muted shrink-0">
            {loading ? <span className="inline-block h-3 w-16 skeleton" /> : <><strong className="text-[rgb(var(--fg))]">{total}</strong> {total === 1 ? 'prompt' : 'prompts'}{q && <> for &ldquo;<span className="text-[rgb(var(--fg))]">{q}</span>&rdquo;</>}</>}
          </div>
          <div className="flex-1" />
          <SortDropdown value={filters.sort} onChange={(v) => update({ sort: v })} />
        </div>
      </div>

      <div className="container py-5">
        <div className="grid lg:grid-cols-[260px_1fr] gap-6 items-start">
          {/* Sticky sidebar */}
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

          {/* Results */}
          <div className="min-w-0">
            {/* Mobile filter trigger */}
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

            {/* Active chips */}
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

            {/* Grid */}
            {error ? (
              <div className="card p-8 text-center border-rose-500/30">
                <p className="text-rose-500 font-medium">{error}</p>
                <p className="muted text-sm mt-2">Make sure the backend is running on port 5000.</p>
              </div>
            ) : loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {Array.from({ length: 9 }).map((_, i) => (
                  <div key={i} className="card p-6 space-y-3">
                    <div className="h-6 w-32 skeleton" />
                    <div className="h-5 w-3/4 skeleton" />
                    <div className="h-20 w-full skeleton" />
                  </div>
                ))}
              </div>
            ) : prompts.length === 0 ? (
              <div className="card p-16 text-center">
                <div className="mx-auto h-12 w-12 rounded-full bg-black/5 dark:bg-white/5 grid place-items-center mb-3">
                  <Search size={20} className="muted" />
                </div>
                <p className="font-medium">No prompts match these filters.</p>
                {activeChips.length > 0 && (
                  <button onClick={resetAll} className="btn-outline text-sm mt-5">
                    <RotateCcw size={14} /> Clear all filters
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {prompts.map((p) => {
                  const CategoryIcon = CATEGORY_ICON[p.category] || Wand2;
                  return (
                    <Link
                      key={p._id}
                      href={`/prompts/${p.slug}`}
                      className="card p-6 h-full block group hover:shadow-xl hover:-translate-y-1 transition relative overflow-hidden"
                    >
                      <div className={`absolute -top-12 -right-12 h-32 w-32 rounded-full bg-gradient-to-br ${TOOL_TONE[p.tool]} opacity-15 blur-2xl group-hover:opacity-30 transition`} />

                      <div className="relative flex items-center justify-between gap-3 mb-4">
                        <span className={`chip bg-gradient-to-r ${TOOL_TONE[p.tool]} text-white border-0`}>
                          {TOOLS.find((t) => t.id === p.tool)?.label || p.tool}
                        </span>
                        <span className={`chip text-xs ${DIFFICULTY_TONE[p.difficulty]}`}>{p.difficulty}</span>
                      </div>

                      <h3 className="font-display font-bold text-lg leading-snug line-clamp-2">{p.title}</h3>

                      <div className="mt-4 relative">
                        <div className="text-xs muted mb-1 flex items-center gap-1 capitalize">
                          <CategoryIcon size={12} /> Preview · {p.industry.replace(/-/g, ' ')}
                        </div>
                        <div className="font-mono text-xs leading-relaxed line-clamp-3 p-3 rounded-lg bg-black/[0.03] dark:bg-white/[0.03] border border-[rgb(var(--border))] relative">
                          {p.previewText}
                          <div className="absolute bottom-2 right-2 flex items-center gap-1 text-[10px] muted">
                            <Lock size={10} /> Locked
                          </div>
                        </div>
                      </div>

                      <div className="mt-5 flex items-center justify-between text-sm">
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-1">
                            <Star size={14} className="text-amber-500 fill-amber-500" />
                            <span className="font-medium">{p.avgRating.toFixed(1)}</span>
                          </div>
                          <span className="muted text-xs">{p.sales} sold</span>
                        </div>
                        <div className="font-display font-bold text-lg">{formatCents(p.price)}</div>
                      </div>

                      <div className="mt-3 text-xs muted">
                        by <span className="text-[rgb(var(--fg))] font-medium">{p.creator?.name || 'Unknown'}</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}

            {/* Sell CTA */}
            <div className="mt-12 text-center">
              <div className="card inline-block p-8 max-w-xl">
                <Sparkles className="text-brand-500 mx-auto mb-3" size={28} />
                <h2 className="font-display text-2xl font-bold">Sell your own prompts</h2>
                <p className="muted text-sm mt-2">
                  Earn 85% on every sale. List unlimited prompts, ship instantly, get paid weekly via Stripe.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <Link href="/upload/prompt" className="btn-primary">
                    Submit a prompt <ArrowRight size={16} />
                  </Link>
                  <Link href="/how-it-works" className="btn-outline">How it works</Link>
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
                Show {total} {total === 1 ? 'prompt' : 'prompts'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ── Reusable building blocks (mirror the marketplace) ─────────────────────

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
    <input
      type="number"
      inputMode="numeric"
      min={0}
      step={1}
      className="input text-sm h-9 py-1.5"
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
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
