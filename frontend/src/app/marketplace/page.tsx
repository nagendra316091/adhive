'use client';
import { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { AdCard, AdCardSkeleton } from '@/components/AdCard';
import type { Ad, Category } from '@/types';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useAuth } from '@/store/auth';

const TYPES = ['image', 'video', 'reel', 'poster', 'canva', 'psd', 'zip', 'ai-prompt-pack', 'campaign'];
const INDUSTRIES = [
  'general', 'healthcare', 'restaurant', 'real-estate', 'fashion',
  'social-media', 'ai-generated', 'ecommerce', 'fitness', 'education', 'finance', 'travel',
];
const SORTS = [
  { id: 'newest', label: 'Newest' },
  { id: 'trending', label: 'Trending' },
  { id: 'top-rated', label: 'Top rated' },
  { id: 'price-asc', label: 'Price ↑' },
  { id: 'price-desc', label: 'Price ↓' },
];

export default function MarketplacePage() {
  const router = useRouter();
  const params = useSearchParams();
  const { user } = useAuth();

  const [ads, setAds] = useState<Ad[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState(params.get('q') || '');
  const [filters, setFilters] = useState({
    type: params.get('type') || '',
    industry: params.get('industry') || '',
    category: params.get('category') || '',
    sort: params.get('sort') || 'newest',
    minPrice: '',
    maxPrice: '',
  });

  // Anonymous browsing is allowed (consistent with /prompts, /packs, /hire).
  // Sign-in is only required to buy/download — handled at the action layer.
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/ads', {
        params: { q, ...filters, limit: 24 },
      });
      setAds(data.items);
    } finally {
      setLoading(false);
    }
  }, [q, filters]);

  useEffect(() => {
    api.get('/categories').then(({ data }) => setCategories(data.items));
  }, []);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const update = (key: string, value: string) => {
    setFilters((f) => ({ ...f, [key]: value }));
    const sp = new URLSearchParams(params);
    if (value) sp.set(key, value); else sp.delete(key);
    router.replace(`/marketplace?${sp.toString()}`);
  };

  return (
    <div className="container py-10">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="font-display text-4xl font-bold">Marketplace</h1>
          <p className="muted mt-1">Discover premium ads from creators worldwide.</p>
        </div>
        <div className="relative flex-1 max-w-md">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 muted" />
          <input
            className="input pl-9"
            placeholder="Search ads, tags, creators…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>

      <div className="grid lg:grid-cols-[260px_1fr] gap-8">
        {/* Filters */}
        <aside className="space-y-6 sticky top-20 self-start">
          <div className="card p-4">
            <h3 className="font-semibold mb-3 flex items-center gap-2 text-sm">
              <SlidersHorizontal size={14} /> Filters
            </h3>

            <FilterGroup
              label="Sort"
              value={filters.sort}
              onChange={(v) => update('sort', v)}
              options={SORTS.map((s) => ({ id: s.id, label: s.label }))}
            />
            <FilterGroup
              label="Type"
              value={filters.type}
              onChange={(v) => update('type', v)}
              options={[{ id: '', label: 'All' }, ...TYPES.map((t) => ({ id: t, label: t }))]}
            />
            <FilterGroup
              label="Industry"
              value={filters.industry}
              onChange={(v) => update('industry', v)}
              options={[{ id: '', label: 'All' }, ...INDUSTRIES.map((i) => ({ id: i, label: i }))]}
            />
            <FilterGroup
              label="Category"
              value={filters.category}
              onChange={(v) => update('category', v)}
              options={[{ id: '', label: 'All' }, ...categories.map((c) => ({ id: c._id, label: c.name }))]}
            />

            <div className="mt-4">
              <div className="text-xs font-medium uppercase tracking-wider muted mb-2">Price (USD)</div>
              <div className="flex gap-2">
                <input
                  className="input"
                  placeholder="Min"
                  type="number"
                  value={filters.minPrice}
                  onChange={(e) => update('minPrice', e.target.value)}
                />
                <input
                  className="input"
                  placeholder="Max"
                  type="number"
                  value={filters.maxPrice}
                  onChange={(e) => update('maxPrice', e.target.value)}
                />
              </div>
            </div>
          </div>
        </aside>

        {/* Results */}
        <div>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {loading
              ? Array.from({ length: 9 }).map((_, i) => <AdCardSkeleton key={i} />)
              : ads.length
              ? ads.map((ad) => <AdCard key={ad._id} ad={ad} />)
              : (
                <div className="col-span-full card p-12 text-center">
                  <p className="muted">No ads match your filters yet.</p>
                </div>
              )}
          </div>
        </div>
      </div>
    </div>
  );
}

function FilterGroup({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { id: string; label: string }[];
}) {
  return (
    <div className="mt-4">
      <div className="text-xs font-medium uppercase tracking-wider muted mb-2">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o.id}
            onClick={() => onChange(o.id)}
            className={`text-xs px-2.5 py-1 rounded-full border transition ${
              value === o.id
                ? 'border-brand-500 bg-brand-500/10 text-brand-500'
                : 'border-[rgb(var(--border))] hover:bg-black/5 dark:hover:bg-white/5'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
