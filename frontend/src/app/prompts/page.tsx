'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Bot, ArrowRight, Sparkles, Image as ImageIcon, Video, MessageSquare, Wand2, Star, Lock, Hash, Loader2 } from 'lucide-react';
import { FadeIn, Reveal, Stagger, StaggerItem } from '@/components/Motion';
import { GradientMesh } from '@/components/GenerativeArt';
import { api, errorMessage } from '@/lib/api';
import type { AIPrompt, PromptTool, PromptCategory } from '@/types';

const TOOLS: { name: string; value: PromptTool | null }[] = [
  { name: 'All', value: null },
  { name: 'ChatGPT', value: 'chatgpt' },
  { name: 'Midjourney', value: 'midjourney' },
  { name: 'Kling AI', value: 'kling' },
  { name: 'Runway', value: 'runway' },
  { name: 'Canva AI', value: 'canva-ai' },
  { name: 'Sora', value: 'sora' },
];

const TOOL_LABEL: Record<PromptTool, string> = {
  'chatgpt': 'ChatGPT',
  'midjourney': 'Midjourney',
  'kling': 'Kling AI',
  'runway': 'Runway',
  'canva-ai': 'Canva AI',
  'sora': 'Sora',
  'other': 'Other',
};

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
  image: ImageIcon,
  video: Video,
  copy: MessageSquare,
  hashtags: Hash,
  storyboard: Sparkles,
};

const DIFFICULTY_TONE: Record<string, string> = {
  beginner: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  intermediate: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  advanced: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
};

export default function PromptsPage() {
  const [prompts, setPrompts] = useState<AIPrompt[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTool, setActiveTool] = useState<PromptTool | null>(null);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError(null);
    const params: Record<string, string | number> = { limit: 60 };
    if (activeTool) params.tool = activeTool;
    api
      .get<{ items: AIPrompt[]; total: number }>('/prompts', { params })
      .then(({ data }) => {
        setPrompts(data.items);
        setTotal(data.total);
      })
      .catch((e) => setError(errorMessage(e, 'Failed to load prompts')))
      .finally(() => setLoading(false));
  }, [activeTool]);

  const counts = useMemo(() => {
    return TOOLS.map((t) => ({
      ...t,
      count: t.value === null ? total : prompts.filter((p) => p.tool === t.value).length,
    }));
  }, [prompts, total]);

  return (
    <main>
      <section className="relative overflow-hidden border-b border-[rgb(var(--border))]">
        <GradientMesh />
        <div className="container relative py-16 md:py-24">
          <FadeIn className="max-w-3xl">
            <span className="chip mb-4">
              <Bot size={14} className="text-brand-500" /> AI Prompt Marketplace · {total > 0 ? `${total} prompts` : 'live catalog'}
            </span>
            <h1 className="font-display text-4xl md:text-6xl font-bold tracking-tight leading-[1.05]">
              Prompts that actually
              <br />
              <span className="bg-gradient-to-r from-brand-500 via-amber-500 to-pink-500 bg-clip-text text-transparent">
                ship ads.
              </span>
            </h1>
            <p className="muted mt-5 text-lg max-w-2xl">
              Battle-tested prompts for Midjourney, ChatGPT, Kling, Runway, Canva AI, and Sora —
              written by working ad creators and tested on real campaigns.
            </p>
          </FadeIn>

          <FadeIn delay={0.15} className="mt-8 flex flex-wrap gap-2">
            {counts.map((t) => (
              <button
                key={t.name}
                onClick={() => setActiveTool(t.value)}
                className={`chip transition ${
                  activeTool === t.value
                    ? 'bg-brand-500 text-white'
                    : 'hover:bg-black/10 dark:hover:bg-white/20'
                }`}
              >
                {t.name}
                <span className="opacity-60 ml-1">{t.count}</span>
              </button>
            ))}
          </FadeIn>
        </div>
      </section>

      <section className="container py-12">
        {loading && (
          <div className="flex items-center justify-center py-20 text-[rgb(var(--muted))]">
            <Loader2 className="animate-spin mr-2" size={20} /> Loading prompts…
          </div>
        )}

        {error && (
          <div className="card p-8 text-center border-rose-500/30">
            <p className="text-rose-500 font-medium">{error}</p>
            <p className="muted text-sm mt-2">Make sure the backend is running on port 5000.</p>
          </div>
        )}

        {!loading && !error && prompts.length === 0 && (
          <div className="card p-12 text-center">
            <p className="muted">No prompts found for this filter.</p>
          </div>
        )}

        {!loading && !error && prompts.length > 0 && (
          <Stagger className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {prompts.map((p) => {
              const CategoryIcon = CATEGORY_ICON[p.category];
              return (
                <StaggerItem key={p._id}>
                  <Link
                    href={`/prompts/${p.slug}`}
                    className="card p-6 h-full block group hover:shadow-xl hover:-translate-y-1 transition relative overflow-hidden"
                  >
                    <div className={`absolute -top-12 -right-12 h-32 w-32 rounded-full bg-gradient-to-br ${TOOL_TONE[p.tool]} opacity-15 blur-2xl group-hover:opacity-30 transition`} />

                    <div className="relative flex items-center justify-between gap-3 mb-4">
                      <span className={`chip bg-gradient-to-r ${TOOL_TONE[p.tool]} text-white border-0`}>
                        {TOOL_LABEL[p.tool]}
                      </span>
                      <span className={`chip text-xs ${DIFFICULTY_TONE[p.difficulty]}`}>
                        {p.difficulty}
                      </span>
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
                      <div className="font-display font-bold text-lg">
                        ${(p.price / 100).toFixed(2)}
                      </div>
                    </div>

                    <div className="mt-3 text-xs muted">
                      by <span className="text-[rgb(var(--fg))] font-medium">{p.creator?.name || 'Unknown'}</span>
                    </div>
                  </Link>
                </StaggerItem>
              );
            })}
          </Stagger>
        )}

        <Reveal className="mt-16 text-center">
          <div className="card inline-block p-8 max-w-xl">
            <Sparkles className="text-brand-500 mx-auto mb-3" size={28} />
            <h2 className="font-display text-2xl font-bold">Sell your own prompts</h2>
            <p className="muted text-sm mt-2">
              Earn 85% on every sale. List unlimited prompts, ship instantly to buyers, get paid weekly via Stripe.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-3">
              <Link href="/upload/prompt" className="btn-primary">
                Submit a prompt <ArrowRight size={16} />
              </Link>
              <Link href="/how-it-works" className="btn-outline">How it works</Link>
            </div>
          </div>
        </Reveal>
      </section>
    </main>
  );
}
