'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Image from 'next/image';
import { api, errorMessage } from '@/lib/api';
import { formatCents, timeAgo } from '@/lib/utils';
import type { Ad } from '@/types';
import { useAuth } from '@/store/auth';
import toast from 'react-hot-toast';
import { BadgeCheck, Download, Heart, Lock, ShoppingCart, Star, Sparkles, Loader2 } from 'lucide-react';

export default function AdDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [ad, setAd] = useState<Ad | null>(null);
  const [owns, setOwns] = useState(false);
  const [reviews, setReviews] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [buyLoading, setBuyLoading] = useState(false);
  const [activePreview, setActivePreview] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const [adRes, rRes] = await Promise.all([api.get(`/ads/${id}`), api.get(`/reviews/ad/${id}`)]);
        setAd(adRes.data.ad);
        setOwns(adRes.data.owns);
        setReviews(rRes.data.items);
      } catch (e) {
        toast.error(errorMessage(e));
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const handleBuy = async () => {
    if (!user) return router.push(`/login?next=/ads/${id}`);
    setBuyLoading(true);
    try {
      const { data } = await api.post('/payments/checkout', { adId: id });
      window.location.href = data.url;
    } catch (e) {
      toast.error(errorMessage(e));
      setBuyLoading(false);
    }
  };

  const handleDownload = async () => {
    try {
      const { data } = await api.get(`/ads/${id}/download`);
      data.assets.forEach((a: any) => window.open(a.url, '_blank'));
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  if (loading) return <div className="container py-16"><div className="skeleton h-96" /></div>;
  if (!ad) return <div className="container py-16 text-center muted">Ad not found.</div>;

  const preview = ad.previews?.[activePreview]?.url;

  return (
    <div className="container py-10">
      <div className="grid lg:grid-cols-[1.4fr_1fr] gap-10">
        {/* Gallery */}
        <div>
          <div className="card overflow-hidden">
            <div className="relative aspect-[4/3] bg-black/5 dark:bg-white/5">
              {preview && (
                <Image src={preview} alt={ad.title} fill className="object-cover" sizes="(max-width: 1024px) 100vw, 60vw" />
              )}
            </div>
          </div>
          {ad.previews?.length > 1 && (
            <div className="mt-3 flex gap-2 overflow-x-auto">
              {ad.previews.map((p, i) => (
                <button
                  key={i}
                  onClick={() => setActivePreview(i)}
                  className={`relative h-20 w-28 flex-shrink-0 rounded-lg overflow-hidden border ${
                    activePreview === i ? 'border-brand-500' : 'border-[rgb(var(--border))]'
                  }`}
                >
                  <Image src={p.url} alt="" fill className="object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* Locked / preview-only message */}
          {!owns && ad.accessTier !== 'free' && (
            <div className="card p-4 mt-6 flex items-start gap-3">
              <Lock className="mt-0.5 text-brand-500" size={18} />
              <div className="text-sm">
                <strong>Locked content.</strong>{' '}
                <span className="muted">Purchase or subscribe to unlock the full source files and editable assets.</span>
              </div>
            </div>
          )}

          {/* Description */}
          <div className="card p-6 mt-6">
            <h2 className="font-semibold text-lg mb-3">About this ad</h2>
            <p className="whitespace-pre-line muted">{ad.description}</p>
            <div className="flex flex-wrap gap-1.5 mt-4">
              {ad.tags?.map((t) => <span key={t} className="chip">#{t}</span>)}
            </div>
          </div>

          {/* Reviews */}
          <div className="card p-6 mt-6">
            <h2 className="font-semibold text-lg mb-4">Reviews ({reviews.length})</h2>
            {reviews.length === 0 ? (
              <p className="muted text-sm">No reviews yet. Buyers can leave a review after purchase.</p>
            ) : (
              <ul className="space-y-4">
                {reviews.map((r) => (
                  <li key={r._id} className="border-b border-[rgb(var(--border))] last:border-0 pb-4 last:pb-0">
                    <div className="flex items-center gap-2">
                      <strong className="text-sm">{r.reviewer?.name}</strong>
                      <span className="text-xs muted">{timeAgo(r.createdAt)}</span>
                      <span className="ml-auto flex items-center gap-1 text-amber-500 text-sm">
                        <Star size={14} fill="currentColor" /> {r.rating}
                      </span>
                    </div>
                    {r.comment && <p className="text-sm mt-1 muted">{r.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Side panel */}
        <aside className="space-y-6">
          <div className="card p-6">
            <div className="flex items-center gap-1 text-xs">
              {ad.isAiGenerated && <span className="chip bg-purple-500/10 text-purple-500"><Sparkles size={12} /> AI</span>}
              <span className="chip">{ad.type}</span>
              <span className="chip capitalize">{ad.industry?.replace('-', ' ')}</span>
            </div>
            <h1 className="font-display text-2xl md:text-3xl font-bold mt-3">{ad.title}</h1>
            <div className="mt-3 flex items-center gap-3 text-sm">
              <span className="flex items-center gap-1 text-amber-500">
                <Star size={14} fill="currentColor" /> {ad.avgRating?.toFixed(1) || '—'} ({ad.ratingCount})
              </span>
              <span className="muted">·</span>
              <span className="muted">{ad.purchases} sold</span>
            </div>

            <div className="mt-6">
              <div className="text-4xl font-display font-bold">{formatCents(ad.price, ad.currency)}</div>
              <div className="text-xs muted">License: {ad.license}</div>
            </div>

            <div className="mt-6 space-y-2">
              {owns ? (
                <button onClick={handleDownload} className="btn-primary w-full">
                  <Download size={16} /> Download files
                </button>
              ) : ad.accessTier === 'free' ? (
                <button onClick={handleDownload} className="btn-primary w-full">
                  <Download size={16} /> Get free download
                </button>
              ) : (
                <button onClick={handleBuy} disabled={buyLoading} className="btn-primary w-full">
                  {buyLoading ? <Loader2 size={16} className="animate-spin" /> : <ShoppingCart size={16} />}
                  Buy now
                </button>
              )}
              <button
                onClick={async () => {
                  try {
                    const { data } = await api.post(`/ads/${ad._id}/save`);
                    toast.success(data.saved ? 'Saved to wishlist' : 'Removed');
                  } catch {
                    toast.error('Login required');
                  }
                }}
                className="btn-outline w-full"
              >
                <Heart size={16} /> Save to wishlist
              </button>
            </div>
          </div>

          {/* Creator card */}
          <div className="card p-6">
            <h3 className="text-xs uppercase tracking-wider muted mb-3">Creator</h3>
            <div className="flex items-center gap-3">
              {ad.creator?.avatar ? (
                <Image src={ad.creator.avatar} alt="" width={48} height={48} className="rounded-full" />
              ) : (
                <div className="h-12 w-12 rounded-full bg-brand-500/20" />
              )}
              <div>
                <div className="font-medium flex items-center gap-1">
                  {ad.creator?.name}
                  {ad.creator?.isVerified && <BadgeCheck size={14} className="text-brand-500" />}
                </div>
                <div className="text-xs muted">{ad.creator?.headline || ad.creator?.bio?.slice(0, 60)}</div>
              </div>
            </div>
            <button
              onClick={() => router.push(`/creator/${ad.creator?._id}`)}
              className="btn-outline w-full mt-4 text-sm"
            >
              View portfolio
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
