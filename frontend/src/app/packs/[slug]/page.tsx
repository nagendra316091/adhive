'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  Package, Star, Download, Unlock, Lock, Loader2, ArrowRight,
  Stethoscope, Utensils, Dumbbell, Building2, Scissors, Briefcase,
  Image as ImageIcon, Video, FileText, Hash, ShieldCheck, Wand2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api, errorMessage } from '@/lib/api';
import { formatCents } from '@/lib/utils';
import { useAuth } from '@/store/auth';
import { FadeIn, Reveal } from '@/components/Motion';
import { GradientMesh } from '@/components/GenerativeArt';
import type { CampaignPack } from '@/types';

const INDUSTRY_META: Record<string, { icon: typeof Stethoscope; tone: string; label: string }> = {
  'healthcare': { icon: Stethoscope, tone: 'from-emerald-500 to-teal-600', label: 'Healthcare' },
  'restaurant': { icon: Utensils, tone: 'from-amber-500 to-orange-600', label: 'Restaurant' },
  'fitness': { icon: Dumbbell, tone: 'from-rose-500 to-pink-600', label: 'Gym & Fitness' },
  'real-estate': { icon: Building2, tone: 'from-sky-500 to-cyan-600', label: 'Real Estate' },
  'salon-spa': { icon: Scissors, tone: 'from-fuchsia-500 to-purple-600', label: 'Salon & Spa' },
  'local-business': { icon: Briefcase, tone: 'from-stone-600 to-stone-800', label: 'Local Business' },
};
const FALLBACK_META = { icon: Package, tone: 'from-stone-500 to-stone-700', label: 'Other' };

const SUMMARY_ICON: Record<string, typeof ImageIcon> = {
  image: ImageIcon,
  video: Video,
  document: FileText,
  hash: Hash,
  wand: Wand2,
};

const ITEM_KIND_ICON: Record<string, typeof ImageIcon> = {
  ad: ImageIcon,
  prompt: Wand2,
  file: FileText,
};

type DownloadItem =
  | { kind: 'file'; label: string; url: string; fileType?: string }
  | { kind: 'ad'; label: string; slug?: string; assets: { url: string; type?: string }[] }
  | { kind: 'prompt'; label: string; slug?: string; promptText?: string };

export default function PackDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [pack, setPack] = useState<CampaignPack | null>(null);
  const [owns, setOwns] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [buying, setBuying] = useState(false);
  const [downloadItems, setDownloadItems] = useState<DownloadItem[] | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .get<{ pack: CampaignPack; owns: boolean }>(`/packs/${slug}`)
      .then(({ data }) => {
        setPack(data.pack);
        setOwns(data.owns);
      })
      .catch((e) => setError(errorMessage(e, 'Could not load pack')))
      .finally(() => setLoading(false));
  }, [slug]);

  const isCreator = !!(user && pack && user._id === pack.creator?._id);
  const unlocked = owns || isCreator;

  async function handlePurchase() {
    if (!user) {
      router.push(`/login?next=/packs/${slug}`);
      return;
    }
    if (!pack) return;
    setBuying(true);
    try {
      // DEV path — swap to /payments/checkout-pack for real Stripe
      await api.post(`/packs/${pack._id}/dev-purchase`);
      const { data } = await api.get<{ pack: CampaignPack; owns: boolean }>(`/packs/${slug}`);
      setPack(data.pack);
      setOwns(data.owns);
      toast.success('Unlocked! You can download the pack now.');
    } catch (e) {
      toast.error(errorMessage(e, 'Purchase failed'));
    } finally {
      setBuying(false);
    }
  }

  async function handleDownload() {
    if (!pack) return;
    setDownloading(true);
    try {
      const { data } = await api.post<{ items: DownloadItem[] }>(
        `/packs/${pack._id}/download`
      );
      setDownloadItems(data.items);
      toast.success(`${data.items.length} items ready`);
    } catch (e) {
      toast.error(errorMessage(e, 'Download failed'));
    } finally {
      setDownloading(false);
    }
  }

  if (loading) {
    return (
      <main className="container py-32 flex items-center justify-center">
        <Loader2 className="animate-spin mr-2" size={20} />
        <span className="muted">Loading pack…</span>
      </main>
    );
  }

  if (error || !pack) {
    return (
      <main className="container py-32">
        <div className="card p-12 text-center max-w-lg mx-auto">
          <h1 className="font-display text-2xl font-bold">Pack not found</h1>
          <p className="muted mt-2">{error || 'This pack may have been removed or is pending approval.'}</p>
          <Link href="/packs" className="btn-primary mt-6 inline-flex">Back to Industry Packs</Link>
        </div>
      </main>
    );
  }

  const meta = INDUSTRY_META[pack.industry] || FALLBACK_META;
  const Icon = meta.icon;

  return (
    <main>
      <section className="relative overflow-hidden border-b border-[rgb(var(--border))]">
        <GradientMesh />
        <div className="container relative py-12 md:py-16">
          <FadeIn>
            <Link href="/packs" className="text-sm muted hover:text-brand-500 mb-4 inline-block">
              ← All packs
            </Link>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className={`chip bg-gradient-to-r ${meta.tone} text-white border-0`}>
                <Icon size={12} /> {meta.label}
              </span>
              {pack.badge && <span className="chip bg-amber-500 text-white border-0 text-xs font-bold">{pack.badge}</span>}
              <span className="chip capitalize">{pack.license} license</span>
            </div>
            <h1 className="font-display text-3xl md:text-5xl font-bold tracking-tight leading-tight max-w-3xl">
              {pack.title}
            </h1>
            <p className="muted mt-4 max-w-2xl">{pack.description}</p>
          </FadeIn>
        </div>
      </section>

      <section className="container py-12">
        <div className="grid lg:grid-cols-3 gap-8 items-start">
          <div className="lg:col-span-2 space-y-8">
            {/* Cover */}
            <Reveal>
              <div className="relative aspect-[16/9] rounded-3xl overflow-hidden border border-[rgb(var(--border))]">
                <Image
                  src={pack.coverImage}
                  alt={pack.title}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 800px"
                  className="object-cover"
                />
                <div className={`absolute inset-0 bg-gradient-to-tr ${meta.tone} opacity-15`} />
              </div>
            </Reveal>

            {/* What's inside */}
            <Reveal>
              <h2 className="font-display text-xl font-bold mb-4">What's inside</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {pack.contentSummary.map((c) => {
                  const SIcon = SUMMARY_ICON[c.icon || 'image'] || ImageIcon;
                  return (
                    <div key={c.label} className="card p-4 text-center">
                      <SIcon className="mx-auto text-brand-500 mb-2" size={20} />
                      <div className="font-display font-bold text-2xl">{c.count}</div>
                      <div className="muted text-xs mt-1">{c.label}</div>
                    </div>
                  );
                })}
              </div>
            </Reveal>

            {/* Items list — labels only until unlocked */}
            <Reveal>
              <div className="card overflow-hidden">
                <div className="px-6 py-4 border-b border-[rgb(var(--border))] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {unlocked ? (
                      <>
                        <Unlock size={16} className="text-emerald-500" />
                        <h2 className="font-semibold">{pack.items.length} items included</h2>
                      </>
                    ) : (
                      <>
                        <Lock size={16} className="text-[rgb(var(--muted))]" />
                        <h2 className="font-semibold">{pack.items.length} items · locked preview</h2>
                      </>
                    )}
                  </div>
                  {unlocked && (
                    <button
                      onClick={handleDownload}
                      disabled={downloading}
                      className="btn-primary text-sm"
                    >
                      {downloading ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
                      {downloadItems ? 'Re-download' : 'Get download URLs'}
                    </button>
                  )}
                </div>

                <ul className="divide-y divide-[rgb(var(--border))]">
                  {pack.items.map((it, i) => {
                    const KindIcon = ITEM_KIND_ICON[it.kind] || FileText;
                    return (
                      <li key={i} className="px-6 py-3 flex items-center gap-3 text-sm">
                        <KindIcon size={16} className="text-brand-500 shrink-0" />
                        <span className="flex-1 truncate">{it.label}</span>
                        <span className="text-xs muted capitalize">{it.kind}</span>
                      </li>
                    );
                  })}
                </ul>

                {downloadItems && (
                  <div className="border-t border-[rgb(var(--border))] bg-emerald-500/5">
                    <div className="px-6 py-4 text-sm font-semibold flex items-center gap-2">
                      <ShieldCheck size={16} className="text-emerald-500" />
                      Download links ready
                    </div>
                    <ul className="divide-y divide-[rgb(var(--border))]">
                      {downloadItems.map((d, i) => (
                        <li key={i} className="px-6 py-3 text-sm">
                          <div className="font-medium">{d.label}</div>
                          {d.kind === 'file' && d.url && (
                            <a href={d.url} target="_blank" rel="noreferrer" className="text-brand-500 hover:underline text-xs break-all">
                              {d.url}
                            </a>
                          )}
                          {d.kind === 'ad' && d.assets && d.assets.length > 0 && (
                            <ul className="mt-1 space-y-1">
                              {d.assets.map((a, j) => (
                                <li key={j}>
                                  <a href={a.url} target="_blank" rel="noreferrer" className="text-brand-500 hover:underline text-xs break-all">
                                    {a.url}
                                  </a>
                                </li>
                              ))}
                            </ul>
                          )}
                          {d.kind === 'prompt' && d.promptText && (
                            <pre className="mt-1 font-mono text-xs muted whitespace-pre-wrap p-2 bg-black/[0.03] dark:bg-white/[0.03] rounded">
                              {d.promptText}
                            </pre>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </Reveal>
          </div>

          <aside className="space-y-6 lg:sticky lg:top-24">
            <Reveal>
              <div className="card p-6">
                <div className="font-display text-3xl font-bold">
                  {formatCents(pack.price)}
                  <span className="text-sm muted font-sans font-normal ml-2">INR</span>
                </div>

                {unlocked ? (
                  <div className="mt-4 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 p-4 text-sm flex items-start gap-3">
                    <ShieldCheck size={18} className="shrink-0 mt-0.5" />
                    <div>
                      <div className="font-semibold">You own this pack</div>
                      <div className="opacity-80 mt-1">Click "Get download URLs" to receive all {pack.items.length} items.</div>
                    </div>
                  </div>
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
                        <Unlock size={16} /> Unlock for {formatCents(pack.price)}
                      </>
                    )}
                  </button>
                )}

                <div className="mt-5 text-xs muted space-y-1">
                  <div className="flex items-center gap-2">
                    <Download size={12} /> {pack.items.length} files
                  </div>
                  <div className="flex items-center gap-2">
                    <ShieldCheck size={12} /> {pack.license[0].toUpperCase() + pack.license.slice(1)} license
                  </div>
                </div>

                {!user && !unlocked && (
                  <p className="text-xs muted mt-4 text-center">
                    <Link href={`/login?next=/packs/${slug}`} className="text-brand-500 hover:underline">Log in</Link> or{' '}
                    <Link href={`/register?next=/packs/${slug}`} className="text-brand-500 hover:underline">sign up</Link> to purchase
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
                      <span className="font-display font-bold">{pack.avgRating.toFixed(1)}</span>
                    </div>
                    <div className="muted text-xs mt-0.5">{pack.ratingCount} ratings</div>
                  </div>
                  <div>
                    <div className="font-display font-bold">{pack.sales}</div>
                    <div className="muted text-xs mt-0.5">copies sold</div>
                  </div>
                </div>
              </div>
            </Reveal>

            {pack.creator && (
              <Reveal delay={0.15}>
                <Link href={`/creator/${pack.creator._id}`} className="card p-6 block hover:shadow-lg transition">
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-full bg-gradient-to-br from-brand-500 to-amber-500 grid place-items-center text-white font-display font-bold text-lg overflow-hidden shrink-0">
                      {pack.creator.avatar ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={pack.creator.avatar} alt={pack.creator.name} className="h-full w-full object-cover" />
                      ) : (
                        pack.creator.name?.[0]?.toUpperCase()
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold truncate">{pack.creator.name}</div>
                      {pack.creator.headline && (
                        <div className="muted text-xs truncate">{pack.creator.headline}</div>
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
