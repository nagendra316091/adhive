'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  Bot, Star, Lock, Unlock, Copy, Check, Loader2, ArrowRight,
  Image as ImageIcon, Video, MessageSquare, Hash, Sparkles, ShieldCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api, errorMessage } from '@/lib/api';
import { formatCents } from '@/lib/utils';
import { useAuth } from '@/store/auth';
import { FadeIn, Reveal } from '@/components/Motion';
import { GradientMesh } from '@/components/GenerativeArt';
import type { AIPrompt, PromptTool, PromptCategory } from '@/types';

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

const CATEGORY_ICON: Record<PromptCategory, typeof MessageSquare> = {
  image: ImageIcon,
  video: Video,
  copy: MessageSquare,
  hashtags: Hash,
  storyboard: Sparkles,
};

export default function PromptDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [prompt, setPrompt] = useState<AIPrompt | null>(null);
  const [owns, setOwns] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [buying, setBuying] = useState(false);
  const [copied, setCopied] = useState(false);

  // Fetch on mount + when slug changes
  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .get<{ prompt: AIPrompt; owns: boolean }>(`/prompts/${slug}`)
      .then(({ data }) => {
        setPrompt(data.prompt);
        setOwns(data.owns);
      })
      .catch((e) => setError(errorMessage(e, 'Could not load prompt')))
      .finally(() => setLoading(false));
  }, [slug]);

  // If the user is the creator, treat as owned (so they can see their own promptText)
  const isCreator = !!(user && prompt && user._id === prompt.creator?._id);
  const unlocked = owns || isCreator;

  async function handlePurchase() {
    if (!user) {
      router.push(`/login?next=/prompts/${slug}`);
      return;
    }
    if (!prompt) return;
    setBuying(true);
    try {
      // DEV MODE: use the dev-mock-purchase endpoint so the flow works without
      // real Stripe keys. In production, swap to /payments/checkout-prompt
      // which returns a Stripe Checkout URL.
      await api.post(`/prompts/${prompt._id}/dev-purchase`);
      // Re-fetch to get the unlocked promptText
      const { data } = await api.get<{ prompt: AIPrompt; owns: boolean }>(`/prompts/${slug}`);
      setPrompt(data.prompt);
      setOwns(data.owns);
      toast.success('Unlocked! Prompt is now available below.');
    } catch (e) {
      toast.error(errorMessage(e, 'Purchase failed'));
    } finally {
      setBuying(false);
    }
  }

  function handleCopy() {
    if (!prompt?.promptText) return;
    navigator.clipboard.writeText(prompt.promptText);
    setCopied(true);
    toast.success('Prompt copied to clipboard');
    setTimeout(() => setCopied(false), 2000);
  }

  if (loading) {
    return (
      <main className="container py-32 flex items-center justify-center">
        <Loader2 className="animate-spin mr-2" size={20} />
        <span className="muted">Loading prompt…</span>
      </main>
    );
  }

  if (error || !prompt) {
    return (
      <main className="container py-32">
        <div className="card p-12 text-center max-w-lg mx-auto">
          <h1 className="font-display text-2xl font-bold">Prompt not found</h1>
          <p className="muted mt-2">{error || 'This prompt may have been removed or is pending approval.'}</p>
          <Link href="/prompts" className="btn-primary mt-6 inline-flex">Back to AI Prompts</Link>
        </div>
      </main>
    );
  }

  const CategoryIcon = CATEGORY_ICON[prompt.category];

  return (
    <main>
      <section className="relative overflow-hidden border-b border-[rgb(var(--border))]">
        <GradientMesh />
        <div className="container relative py-12 md:py-16">
          <FadeIn>
            <Link href="/prompts" className="text-sm muted hover:text-brand-500 mb-4 inline-block">
              ← All prompts
            </Link>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className={`chip bg-gradient-to-r ${TOOL_TONE[prompt.tool]} text-white border-0`}>
                <Bot size={12} /> {TOOL_LABEL[prompt.tool]}
              </span>
              <span className="chip capitalize">
                <CategoryIcon size={12} /> {prompt.category}
              </span>
              <span className="chip capitalize">{prompt.difficulty}</span>
              <span className="chip capitalize">{prompt.industry.replace(/-/g, ' ')}</span>
            </div>
            <h1 className="font-display text-3xl md:text-5xl font-bold tracking-tight leading-tight max-w-3xl">
              {prompt.title}
            </h1>
            <p className="muted mt-4 max-w-2xl">{prompt.description}</p>
          </FadeIn>
        </div>
      </section>

      <section className="container py-12">
        <div className="grid lg:grid-cols-3 gap-8 items-start">
          <div className="lg:col-span-2 space-y-8">
            <Reveal>
              <div className="card overflow-hidden">
                <div className="px-6 py-4 border-b border-[rgb(var(--border))] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {unlocked ? (
                      <>
                        <Unlock size={16} className="text-emerald-500" />
                        <h2 className="font-semibold">Full prompt</h2>
                      </>
                    ) : (
                      <>
                        <Lock size={16} className="text-[rgb(var(--muted))]" />
                        <h2 className="font-semibold">Locked preview</h2>
                      </>
                    )}
                  </div>
                  {unlocked && (
                    <button
                      onClick={handleCopy}
                      className="btn-ghost text-sm"
                      aria-label="Copy prompt"
                    >
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  )}
                </div>
                <div className="p-6">
                  <pre className="font-mono text-sm leading-relaxed whitespace-pre-wrap break-words">
                    {unlocked ? prompt.promptText : prompt.previewText}
                  </pre>
                </div>
                {!unlocked && (
                  <div className="px-6 py-4 bg-black/[0.03] dark:bg-white/[0.03] border-t border-[rgb(var(--border))] text-sm muted">
                    Buy this prompt to reveal the full text and copy it to clipboard.
                  </div>
                )}
              </div>
            </Reveal>

            {prompt.exampleOutputs?.length > 0 && (
              <Reveal>
                <h2 className="font-display text-xl font-bold mb-4">Example outputs</h2>
                <div className="grid grid-cols-2 gap-4">
                  {prompt.exampleOutputs.map((ex, i) => (
                    <div key={i} className="relative aspect-[4/5] rounded-2xl overflow-hidden border border-[rgb(var(--border))]">
                      <Image
                        src={ex.url}
                        alt={ex.caption || `Example ${i + 1}`}
                        fill
                        sizes="(max-width: 768px) 50vw, 300px"
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
              </Reveal>
            )}

            {prompt.tags?.length > 0 && (
              <Reveal>
                <h2 className="font-display text-xl font-bold mb-4">Tags</h2>
                <div className="flex flex-wrap gap-2">
                  {prompt.tags.map((t) => (
                    <span key={t} className="chip">#{t}</span>
                  ))}
                </div>
              </Reveal>
            )}
          </div>

          <aside className="space-y-6 lg:sticky lg:top-24">
            <Reveal>
              <div className="card p-6">
                <div className="font-display text-3xl font-bold">
                  {formatCents(prompt.price)}
                  <span className="text-sm muted font-sans font-normal ml-2">INR</span>
                </div>

                {unlocked ? (
                  <>
                    <div className="mt-4 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 p-4 text-sm flex items-start gap-3">
                      <ShieldCheck size={18} className="shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold">You own this prompt</div>
                        <div className="opacity-80 mt-1">Copy and use it freely under the {prompt.license} license.</div>
                      </div>
                    </div>
                    {(prompt.category === 'copy' || prompt.category === 'hashtags' || prompt.category === 'image') && (
                      <Link
                        href={{
                          pathname: '/studio',
                          query: {
                            tool: prompt.category === 'image' ? 'image' : prompt.category === 'hashtags' ? 'caption' : 'copy',
                            promptId: prompt._id,
                            promptTitle: prompt.title,
                          },
                        }}
                        className="btn-primary w-full mt-3 py-2.5"
                      >
                        <Sparkles size={14} /> Run this prompt in Studio
                      </Link>
                    )}
                  </>
                ) : (
                  <button
                    onClick={handlePurchase}
                    disabled={buying}
                    className="btn-primary w-full mt-5 py-3"
                  >
                    {buying ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <>
                        <Unlock size={16} /> Unlock for {formatCents(prompt.price)}
                      </>
                    )}
                  </button>
                )}

                <div className="mt-5 text-xs muted space-y-1">
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={12} /> {prompt.license[0].toUpperCase() + prompt.license.slice(1)} license
                  </div>
                  <div className="flex items-center gap-2">
                    <Unlock size={12} /> Instant access, copy unlimited
                  </div>
                </div>

                {!user && !unlocked && (
                  <p className="text-xs muted mt-4 text-center">
                    <Link href={`/login?next=/prompts/${slug}`} className="text-brand-500 hover:underline">Log in</Link> or{' '}
                    <Link href={`/register?next=/prompts/${slug}`} className="text-brand-500 hover:underline">sign up</Link> to purchase
                  </p>
                )}
              </div>
            </Reveal>

            <Reveal delay={0.1}>
              <div className="card p-6">
                <div className="text-xs uppercase tracking-widest muted mb-3">Stats</div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <div className="flex items-center gap-1">
                      <Star size={14} className="text-amber-500 fill-amber-500" />
                      <span className="font-display font-bold">{prompt.avgRating.toFixed(1)}</span>
                    </div>
                    <div className="muted text-xs mt-0.5">{prompt.ratingCount} ratings</div>
                  </div>
                  <div>
                    <div className="font-display font-bold">{prompt.sales}</div>
                    <div className="muted text-xs mt-0.5">copies sold</div>
                  </div>
                </div>
              </div>
            </Reveal>

            {prompt.creator && (
              <Reveal delay={0.15}>
                <Link href={`/creator/${prompt.creator._id}`} className="card p-6 block hover:shadow-lg transition">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-full bg-gradient-to-br from-brand-500 to-amber-500 grid place-items-center text-white font-display font-bold text-lg overflow-hidden shrink-0">
                      {prompt.creator.avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={prompt.creator.avatar} alt={prompt.creator.name} className="h-full w-full object-cover" />
                      ) : (
                        prompt.creator.name?.[0]?.toUpperCase()
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold truncate">{prompt.creator.name}</div>
                      {prompt.creator.headline && (
                        <div className="muted text-xs truncate">{prompt.creator.headline}</div>
                      )}
                    </div>
                    <ArrowRight size={16} className="text-[rgb(var(--muted))] shrink-0" />
                  </div>
                </Link>
              </Reveal>
            )}
          </aside>
        </div>
      </section>
    </main>
  );
}
