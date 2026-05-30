'use client';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'framer-motion';
import { Heart, Star, Eye, BadgeCheck, Sparkles } from 'lucide-react';
import { formatCents } from '@/lib/utils';
import type { Ad } from '@/types';
import { api } from '@/lib/api';
import { useState } from 'react';
import toast from 'react-hot-toast';

export function AdCard({ ad }: { ad: Ad }) {
  const [saved, setSaved] = useState(false);
  const preview = ad.previews?.[0]?.url;

  const toggleSave = async (e: React.MouseEvent) => {
    e.preventDefault();
    try {
      const { data } = await api.post(`/ads/${ad._id}/save`);
      setSaved(data.saved);
      toast.success(data.saved ? 'Saved' : 'Removed');
    } catch {
      toast.error('Login required');
    }
  };

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
      className="card overflow-hidden group"
    >
      <Link href={`/ads/${ad._id}`} className="block">
        <div className="relative aspect-[4/3] overflow-hidden bg-black/5 dark:bg-white/5">
          {preview && (
            <Image
              src={preview}
              alt={ad.title}
              fill
              sizes="(max-width: 768px) 100vw, 33vw"
              className="object-cover group-hover:scale-105 transition duration-500"
            />
          )}
          <div className="absolute top-2 left-2 flex gap-1">
            {ad.isAiGenerated && (
              <span className="chip bg-purple-500/90 text-white">
                <Sparkles size={12} /> AI
              </span>
            )}
            {ad.isFeatured && <span className="chip bg-amber-500/90 text-white">Featured</span>}
          </div>
          <button
            onClick={toggleSave}
            className="absolute top-2 right-2 grid h-8 w-8 place-items-center rounded-full bg-white/80 dark:bg-black/40 backdrop-blur hover:scale-110 transition"
            aria-label="Save"
          >
            <Heart size={16} className={saved ? 'fill-red-500 text-red-500' : ''} />
          </button>
        </div>

        <div className="p-4 space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-medium leading-snug line-clamp-1">{ad.title}</h3>
            <span className="font-bold whitespace-nowrap">{formatCents(ad.price, ad.currency)}</span>
          </div>
          <div className="flex items-center justify-between text-xs muted">
            <span className="flex items-center gap-1.5">
              {ad.creator?.avatar ? (
                <Image src={ad.creator.avatar} alt="" width={20} height={20} className="rounded-full" />
              ) : (
                <span className="h-5 w-5 rounded-full bg-brand-500/20 inline-block" />
              )}
              {ad.creator?.name}
              {ad.creator?.isVerified && <BadgeCheck size={14} className="text-brand-500" />}
            </span>
            <span className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1"><Star size={12} /> {ad.avgRating?.toFixed(1) || '—'}</span>
              <span className="inline-flex items-center gap-1"><Eye size={12} /> {ad.views || 0}</span>
            </span>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

export function AdCardSkeleton() {
  return (
    <div className="card overflow-hidden">
      <div className="aspect-[4/3] skeleton" />
      <div className="p-4 space-y-3">
        <div className="h-4 w-3/4 skeleton" />
        <div className="h-3 w-1/2 skeleton" />
      </div>
    </div>
  );
}
