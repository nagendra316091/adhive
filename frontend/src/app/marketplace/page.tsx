'use client';
// Marketplace browse page. Production-grade filter UI:
//   - Left sidebar with collapsible sections (sticky on desktop, drawer on mobile)
//   - Applied-filter chips bar at top of results
//   - Sort + result count in the results header
//   - Price range with preset chips AND numeric inputs
//   - Reset-all button at top of the sidebar
//
// Anonymous browsing allowed. Sign-in only required at action time
// (buy/download/save) — handled at the action layer.

import { useEffect, useState, useCallback, useMemo } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { AdCard, AdCardSkeleton } from '@/components/AdCard';
import type { Ad, Category } from '@/types';
import {
  Search, SlidersHorizontal, X, ChevronDown, RotateCcw,
  Filter as FilterIcon, ImageIcon, Video, FileImage, Layers, Wand2,
} from 'lucide-react';

const TYPES: { id: string; label: string; icon?: any }[] = [
  { id: 'image',          label: 'Image',         icon: ImageIcon },
  { id: 'video',          label: 'Video',         icon: Video },
  { id: 'reel',           label: 'Reel',          icon: Video },
  { id: 'poster',         label: 'Poster',        icon: FileImage },
  { id: 'canva',          label: 'Canva',         icon: Layers },
  { id: 'psd',            label: 'PSD',           icon: Layers },
  { id: 'zip',            label: 'Bundle (zip)',  icon: Layers },
  { id: 'ai-prompt-pack', label: 'Prompt pack',   icon: Wand2 },
  { id: 'campaign',       label: 'Campaign',      icon: Layers },
];

const INDUSTRIES = [
  'general', 'healthcare', 'restaurant', 'real-estate', 'fashion',
  'social-media', 'ai-generated', 'ecommerce', 'fitness', 'education',
  'finance', 'travel',
];

const SORTS = [
  { id: 'newest',     label: 'Newest' },
  { id: 'trending',   label: 'Trending' },
  { id: 'top-rated',  label: 'Top rated' },
  { id: 'price-asc',  label: 'Price: low → high' },
  { id: 'price-desc', label: 'Price: high → low' },
];

// Display prices in INR (paise in DB → rupees in UI). 1 rupee = 100 paise.
const PRICE_PRESETS: { id: string; label: string; min?: string; max?: string }[] = [
  { id: 'any',   label: 'Any' },
  { id: 'free',  label: 'Free',                min: '0',     max: '0' },
  { id: 'lt500', label: 'Under ₹500',          min: '1',     max: '49999' },
  { id: 'mid',   label: '₹500 – ₹2,000',       min: '50000', max: '200000' },
  { id: 'hi',    label: '₹2,000 – ₹10,000',    min: '200000', max: '1000000' },
  { id: 'pro',   label: '₹10,000+',            min: '1000000' },
];

type FilterState = {
  type: string;
  industry: string;
  category: string;
  sort: string;
  minPrice: string;
  maxPrice: string;
};

export default function MarketplacePage() {
  const router = useRouter();
  const params = useSearchParams();

  const [ads, setAds] = useState<Ad[]>([]);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState(params.get('q') || '');
  const [filters, setFilters] = useState<FilterState>({
    type:     params.get('type')     || '',
    industry: params.get('industry') || '',
    category: params.get('category') || '',
    sort:     params.get('sort')     || 'newest',
    minPrice: params.get('minPrice') || '',
    maxPrice: params.get('maxPrice') || '',
  });
  const [drawerOpen, setDrawerOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // Only send params that are actually set — keeps the URL clean and avoids
      // the empty-string bug we had earlier.
      const cleanParams: Record<string, string> = { limit: '24' };
      if (q) cleanParams.q = q;
      (Object.keys(filters) as (keyof FilterState)[]).forEach((k) => {
        const v = filters[k];
        if (v) cleanParams[k] = v;
      });
      const { data } = await api.get('/ads', { params: cleanParams });
      setAds(data.items || []);
      setTotal(data.total || 0);
    } finally {
      setLoading(false);
    }
  }, [q, filters]);

  useEffect(() => {
    api.get('/categories').then(({ data }) => setCategories(data.items || []));
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const update = (patch: Partial<FilterState>) => {
    setFilters((f) => {
      const next = { ...f, ...patch };
      const sp = new URLSearchParams();
      if (q) sp.set('q', q);
      Object.entries(next).forEach(([k, v]) => { if (v) sp.set(k, v); });
      router.replace(`/marketplace${sp.toString() ? `?${sp.toString()}` : ''}`);
      return next;
    });
  };

  const updateSearch = (value: string) => {
    setQ(value);
    const sp = new URLSearchParams();
    if (value) sp.set('q', value);
    Object.entries(filters).forEach(([k, v]) => { if (v) sp.set(k, v); });
    router.replace(`/marketplace${sp.toString() ? `?${sp.toString()}` : ''}`);
  };

  const resetAll = () => {
    setQ('');
    setFilters({ type: '', industry: '', category: '', sort: 'newest', minPrice: '', maxPrice: '' });
    router.replace('/marketplace');
  };

  // Compute active filter chips (everything except default sort)
  const activeChips = useMemo(() => {
    const chips: { key: keyof FilterState | 'q'; label: string; value: string }[] = [];
    if (q) chips.push({ key: 'q', label: `“${q}”`, value: q });
    if (filters.type)     chips.push({ key: 'type',     label: TYPES.find((t) => t.id === filters.type)?.label || filters.type, value: filters.type });
    if (filters.industry) chips.push({ key: 'industry', label: filters.industry.replace(/-/g, ' '), value: filters.industry });
    if (filters.category) chips.push({ key: 'category', label: categories.find((c) => c._id === filters.category)?.name || 'Category', value: filters.category });
    if (filters.minPrice || filters.maxPrice) {
      const min = filters.minPrice ? `$${(Number(filters.minPrice) / 100).toFixed(0)}` : '$0';
      const max = filters.maxPrice ? `$${(Number(filters.maxPrice) / 100).toFixed(0)}` : '∞';
      chips.push({ key: 'minPrice', label: `${min} – ${max}`, value: '' });
    }
    return chips;
  }, [q, filters, categories]);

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
      {/* All sections start collapsed — user expands what they need. */}
      <FilterSection title="Sort by">
        <RadioList
          options={SORTS}
          value={filters.sort}
          onChange={(v) => update({ sort: v })}
        />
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
            <NumInput
              placeholder="Min ₹"
              value={filters.minPrice ? String(Number(filters.minPrice) / 100) : ''}
              onChange={(v) => update({ minPrice: v ? String(Math.round(Number(v) * 100)) : '' })}
            />
            <NumInput
              placeholder="Max ₹"
              value={filters.maxPrice ? String(Number(filters.maxPrice) / 100) : ''}
              onChange={(v) => update({ maxPrice: v ? String(Math.round(Number(v) * 100)) : '' })}
            />
          </div>
        </div>
      </FilterSection>

      <FilterSection title="Category">
        <RadioList
          options={[{ id: '', label: 'All categories' }, ...categories.map((c) => ({ id: c._id, label: c.name }))]}
          value={filters.category}
          onChange={(v) => update({ category: v })}
        />
      </FilterSection>

      <FilterSection title="Type">
        <RadioList
          options={[{ id: '', label: 'All types' }, ...TYPES]}
          value={filters.type}
          onChange={(v) => update({ type: v })}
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
      {/* ── Sticky sub-header (sits below the global Navbar) ─────────── */}
      <div className="sticky top-16 z-40 border-b border-[rgb(var(--border))]/60 bg-[rgb(var(--bg))]/85 backdrop-blur-xl">
        <div className="container h-14 flex items-center gap-3 md:gap-4">
          <h1 className="font-display text-lg md:text-xl font-bold shrink-0 flex items-center gap-2">
            <SlidersHorizontal size={16} className="text-brand-500 hidden sm:inline-block" />
            Marketplace
          </h1>
          <div className="hidden sm:block text-xs muted shrink-0">
            {loading ? (
              <span className="inline-block h-3 w-16 skeleton" />
            ) : (
              <><strong className="text-[rgb(var(--fg))]">{total}</strong> {total === 1 ? 'result' : 'results'}{q && <> for &ldquo;<span className="text-[rgb(var(--fg))]">{q}</span>&rdquo;</>}</>
            )}
          </div>
          <div className="flex-1" />
          <SortDropdown value={filters.sort} onChange={(v) => update({ sort: v })} compact />
        </div>
      </div>

      <div className="container py-5">
        <div className="grid lg:grid-cols-[260px_1fr] gap-6 items-start">
          {/* ── Sticky filter sidebar ─────────────────────────────────── */}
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
                  <button
                    onClick={resetAll}
                    className="text-xs text-brand-500 hover:underline inline-flex items-center gap-1"
                    title="Clear all filters"
                  >
                    <RotateCcw size={11} /> Reset
                  </button>
                )}
              </div>
              <div className="divide-y divide-[rgb(var(--border))]">
                {FilterContent}
              </div>
            </div>
          </aside>

          {/* ── Scrollable results column ─────────────────────────────── */}
          <div className="min-w-0">
            {/* Mobile: filters trigger + sort (already-in-sticky-bar on desktop) */}
            <div className="lg:hidden flex items-center gap-2 mb-4">
              <button
                onClick={() => setDrawerOpen(true)}
                className="btn-outline text-sm flex-1"
              >
                <FilterIcon size={14} /> Filters
                {activeChips.length > 0 && (
                  <span className="ml-1 inline-flex items-center justify-center min-w-[18px] h-[18px] text-[10px] rounded-full bg-brand-500 text-white px-1">
                    {activeChips.length}
                  </span>
                )}
              </button>
            </div>

            {/* Active filter chips */}
            {activeChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 mb-4 pb-4 border-b border-[rgb(var(--border))]">
                <span className="text-[10px] uppercase tracking-wider muted mr-1">Active:</span>
                {activeChips.map((c, i) => (
                  <button
                    key={`${c.key}-${i}`}
                    onClick={() => removeChip(c.key)}
                    className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border border-brand-500/40 bg-brand-500/10 text-brand-600 dark:text-brand-400 hover:bg-brand-500/20 transition capitalize"
                  >
                    {c.label}
                    <X size={11} />
                  </button>
                ))}
                <button
                  onClick={resetAll}
                  className="text-xs muted hover:text-brand-500 inline-flex items-center gap-1 ml-1"
                >
                  <RotateCcw size={11} /> Clear all
                </button>
              </div>
            )}

            {/* Grid — this is the only part that should scroll the page */}
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {loading
                ? Array.from({ length: 9 }).map((_, i) => <AdCardSkeleton key={i} />)
                : ads.length
                ? ads.map((ad) => <AdCard key={ad._id} ad={ad} />)
                : (
                  <div className="col-span-full card p-16 text-center">
                    <div className="mx-auto h-12 w-12 rounded-full bg-black/5 dark:bg-white/5 grid place-items-center mb-3">
                      <Search size={20} className="muted" />
                    </div>
                    <p className="font-medium">Nothing matches these filters.</p>
                    <p className="muted text-sm mt-1">Try removing a filter or clearing your search.</p>
                    {activeChips.length > 0 && (
                      <button onClick={resetAll} className="btn-outline text-sm mt-5">
                        <RotateCcw size={14} /> Clear all filters
                      </button>
                    )}
                  </div>
                )}
            </div>
          </div>
        </div>
      </div>

      {/* ── Mobile drawer ─────────────────────────────────────────────── */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setDrawerOpen(false)} />
          <div className="absolute right-0 top-0 h-full w-[88%] max-w-sm bg-[rgb(var(--bg))] border-l border-[rgb(var(--border))] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[rgb(var(--border))] sticky top-0 bg-[rgb(var(--bg))]">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <SlidersHorizontal size={14} /> Filters
              </div>
              <div className="flex items-center gap-2">
                {activeChips.length > 0 && (
                  <button
                    onClick={resetAll}
                    className="text-xs text-brand-500 hover:underline inline-flex items-center gap-1"
                  >
                    <RotateCcw size={11} /> Reset
                  </button>
                )}
                <button onClick={() => setDrawerOpen(false)} className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/5">
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="divide-y divide-[rgb(var(--border))]">
              {FilterContent}
            </div>
            <div className="p-4 border-t border-[rgb(var(--border))] sticky bottom-0 bg-[rgb(var(--bg))]">
              <button onClick={() => setDrawerOpen(false)} className="btn-primary w-full">
                Show {total} {total === 1 ? 'result' : 'results'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// ── Building blocks ───────────────────────────────────────────────────────

function FilterSection({
  title, defaultOpen = false, children,
}: { title: string; defaultOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div>
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition"
      >
        <span className="text-xs font-semibold uppercase tracking-wider">{title}</span>
        <ChevronDown
          size={14}
          className="muted transition-transform"
          style={{ transform: open ? 'rotate(180deg)' : 'rotate(0deg)' }}
        />
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
}

function ChipGrid({
  options, value, onChange,
}: { options: { id: string; label: string }[]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const active = value === o.id;
        return (
          <button
            key={o.id}
            onClick={() => onChange(o.id)}
            className={`text-xs px-2.5 py-1 rounded-full border transition capitalize ${
              active
                ? 'border-brand-500 bg-brand-500 text-white shadow-sm'
                : 'border-[rgb(var(--border))] hover:border-brand-500/40 hover:bg-brand-500/5'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function RadioList({
  options, value, onChange,
}: { options: { id: string; label: string; icon?: any }[]; value: string; onChange: (v: string) => void }) {
  // Show first 6 by default; "Show all" reveals the rest. Skips collapse if ≤7.
  const [expanded, setExpanded] = useState(false);
  const shouldCollapse = options.length > 7;
  const visible = shouldCollapse && !expanded ? options.slice(0, 6) : options;

  return (
    <div className="space-y-0.5">
      {visible.map((o) => {
        const active = value === o.id;
        return (
          <button
            key={o.id}
            onClick={() => onChange(o.id)}
            className={`w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded text-left text-sm transition capitalize ${
              active
                ? 'bg-brand-500/10 text-brand-600 dark:text-brand-400 font-medium'
                : 'hover:bg-black/[0.04] dark:hover:bg-white/[0.04] muted hover:text-[rgb(var(--fg))]'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              {o.icon && <o.icon size={13} className="shrink-0" />}
              <span className="truncate">{o.label}</span>
            </span>
            {active && (
              <span className="h-1.5 w-1.5 rounded-full bg-brand-500 shrink-0" />
            )}
          </button>
        );
      })}
      {shouldCollapse && (
        <button
          onClick={() => setExpanded((v) => !v)}
          className="text-xs text-brand-500 hover:underline mt-1 px-2"
        >
          {expanded ? `Show fewer` : `Show all (${options.length})`}
        </button>
      )}
    </div>
  );
}

function NumInput({
  value, onChange, placeholder,
}: { value: string; onChange: (v: string) => void; placeholder: string }) {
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

function SortDropdown({ value, onChange, compact }: { value: string; onChange: (v: string) => void; compact?: boolean }) {
  return (
    <div className="relative inline-block shrink-0">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="text-sm h-9 py-1.5 pr-8 pl-3 appearance-none cursor-pointer rounded-lg border border-[rgb(var(--border))] bg-black/[0.02] dark:bg-white/[0.03] focus:outline-none focus:border-brand-500/50"
        style={{ minWidth: compact ? 150 : 180 }}
      >
        {SORTS.map((s) => (
          <option key={s.id} value={s.id}>Sort: {s.label}</option>
        ))}
      </select>
      <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none muted" />
    </div>
  );
}
