'use client';
// Live marketplace sections injected into the homepage so visitors land on
// real creator content (not just marketing copy). Fetches:
//   - Trending AI prompts (top 8)
//   - Featured/recent industry packs (top 6)
//   - Top creators by rating (top 6)
//
// Each section gracefully hides if the API returns nothing — so a fresh
// install with empty DB doesn't show empty grids on the homepage.

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { api } from '@/lib/api';
import { formatCents } from '@/lib/utils';
import { Section } from '@/components/Section';
import { Stagger, StaggerItem } from '@/components/Motion';
import {
  Wand2, Package, Sparkles, ArrowRight, BadgeCheck, Star, Users,
  TrendingUp,
} from 'lucide-react';

type Prompt = {
  _id: string; slug: string; title: string; previewText: string;
  tool: string; industry: string; price: number; currency: string;
  sales?: number; avgRating?: number;
  exampleOutputs?: { url: string }[];
  creator?: { name: string; avatar?: string; isVerified?: boolean };
};
type Pack = {
  _id: string; slug: string; title: string; description: string;
  industry: string; coverImage: string; price: number; currency: string;
  sales?: number; badge?: string;
  creator?: { name: string; avatar?: string; isVerified?: boolean };
};
type Creator = {
  _id: string; name: string; avatar?: string; headline?: string;
  isVerified?: boolean; avgRating?: number; followersCount?: number;
};

export function LiveMarketplaceTeaser() {
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [packs, setPacks] = useState<Pack[]>([]);
  const [creators, setCreators] = useState<Creator[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/prompts', { params: { limit: 8, sort: 'trending' } }).then((r) => r.data.items || []).catch(() => []),
      api.get('/packs', { params: { limit: 6 } }).then((r) => r.data.items || []).catch(() => []),
      api.get('/users/creators', { params: { limit: 6 } }).then((r) => r.data.items || []).catch(() => []),
    ]).then(([p, k, c]) => {
      setPrompts(p);
      setPacks(k);
      setCreators(c);
    }).finally(() => setLoading(false));
  }, []);

  // Don't render the whole block while loading — keeps the homepage from
  // flashing empty grids between the hero and the rest of the marketing copy.
  if (loading) {
    return (
      <div className="container py-12">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="card overflow-hidden">
              <div className="aspect-[4/3] skeleton" />
              <div className="p-4 space-y-2">
                <div className="h-4 w-3/4 skeleton" />
                <div className="h-3 w-1/2 skeleton" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      {/* ── Trending Prompts ──────────────────────────────────────────── */}
      {prompts.length > 0 && (
        <Section
          title={<><TrendingUp className="inline -mt-1 mr-2 text-fuchsia-500" size={28} /> Trending AI prompts</>}
          subtitle="Battle-tested prompts from real creators — buy, run, ship."
          cta={<Link href="/prompts" className="text-sm text-brand-500 hover:underline inline-flex items-center gap-1">Browse all <ArrowRight size={14} /></Link>}
        >
          <Stagger className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {prompts.slice(0, 8).map((p) => (
              <StaggerItem key={p._id}>
                <PromptCard prompt={p} />
              </StaggerItem>
            ))}
          </Stagger>
        </Section>
      )}

      {/* ── Featured Packs ────────────────────────────────────────────── */}
      {packs.length > 0 && (
        <Section
          title={<><Package className="inline -mt-1 mr-2 text-amber-500" size={28} /> Industry packs ready to ship</>}
          subtitle="30-day campaign kits for healthcare, restaurants, gyms, real estate, and more."
          cta={<Link href="/packs" className="text-sm text-brand-500 hover:underline inline-flex items-center gap-1">All packs <ArrowRight size={14} /></Link>}
        >
          <Stagger className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {packs.slice(0, 6).map((p) => (
              <StaggerItem key={p._id}>
                <PackCard pack={p} />
              </StaggerItem>
            ))}
          </Stagger>
        </Section>
      )}

      {/* ── Top Creators ──────────────────────────────────────────────── */}
      {creators.length > 0 && (
        <Section
          title={<><Users className="inline -mt-1 mr-2 text-brand-500" size={28} /> Top AI creators</>}
          subtitle="Hire vetted AI artists, prompt engineers, and ad-agency studios."
          cta={<Link href="/creator" className="text-sm text-brand-500 hover:underline inline-flex items-center gap-1">Browse creators <ArrowRight size={14} /></Link>}
        >
          <Stagger className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {creators.slice(0, 6).map((c) => (
              <StaggerItem key={c._id}>
                <CreatorCard creator={c} />
              </StaggerItem>
            ))}
          </Stagger>
        </Section>
      )}
    </>
  );
}

function PromptCard({ prompt }: { prompt: Prompt }) {
  const cover = prompt.exampleOutputs?.[0]?.url;
  return (
    <Link href={`/prompts/${prompt.slug}`} className="card overflow-hidden block group hover:shadow-lg hover:-translate-y-0.5 transition">
      <div className="relative aspect-[4/3] bg-gradient-to-br from-fuchsia-500/15 to-purple-600/15 overflow-hidden">
        {cover ? (
          <Image src={cover} alt={prompt.title} fill sizes="(max-width: 768px) 100vw, 25vw" className="object-cover group-hover:scale-105 transition duration-500" />
        ) : (
          <div className="absolute inset-0 grid place-items-center">
            <Wand2 size={32} className="text-fuchsia-500/50" />
          </div>
        )}
        <span className="absolute top-2 left-2 chip bg-fuchsia-500/90 text-white capitalize">
          <Sparkles size={11} /> {prompt.tool}
        </span>
      </div>
      <div className="p-4 space-y-2">
        <h3 className="font-medium leading-snug line-clamp-1">{prompt.title}</h3>
        <p className="text-xs muted line-clamp-2">{prompt.previewText}</p>
        <div className="flex items-center justify-between pt-1">
          <span className="font-bold">{formatCents(prompt.price, prompt.currency)}</span>
          <span className="text-xs muted flex items-center gap-2">
            {prompt.avgRating ? <span className="inline-flex items-center gap-0.5"><Star size={11} /> {prompt.avgRating.toFixed(1)}</span> : null}
            {prompt.sales ? <span>{prompt.sales} sold</span> : null}
          </span>
        </div>
      </div>
    </Link>
  );
}

function PackCard({ pack }: { pack: Pack }) {
  return (
    <Link href={`/packs/${pack.slug}`} className="card overflow-hidden block group hover:shadow-lg hover:-translate-y-0.5 transition">
      <div className="relative aspect-[16/10] bg-black/5 dark:bg-white/5 overflow-hidden">
        {pack.coverImage && (
          <Image src={pack.coverImage} alt={pack.title} fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover group-hover:scale-105 transition duration-500" />
        )}
        {pack.badge && (
          <span className="absolute top-2 left-2 chip bg-amber-500 text-white">{pack.badge}</span>
        )}
        <span className="absolute top-2 right-2 chip bg-black/60 text-white capitalize">{pack.industry?.replace(/-/g, ' ')}</span>
      </div>
      <div className="p-4 space-y-2">
        <h3 className="font-medium leading-snug line-clamp-1">{pack.title}</h3>
        <p className="text-xs muted line-clamp-2">{pack.description}</p>
        <div className="flex items-center justify-between pt-1">
          <span className="font-bold">{formatCents(pack.price, pack.currency)}</span>
          {pack.sales ? <span className="text-xs muted">{pack.sales} sold</span> : null}
        </div>
      </div>
    </Link>
  );
}

function CreatorCard({ creator }: { creator: Creator }) {
  return (
    <Link href={`/creator/${creator._id}`} className="card p-5 block group hover:shadow-lg hover:-translate-y-0.5 transition">
      <div className="flex items-center gap-3">
        {creator.avatar ? (
          <Image src={creator.avatar} alt={creator.name} width={56} height={56} className="rounded-full" />
        ) : (
          <div className="h-14 w-14 rounded-full bg-gradient-to-br from-brand-500 to-purple-500 grid place-items-center text-white text-xl font-bold">
            {creator.name?.[0]?.toUpperCase()}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h3 className="font-medium truncate">{creator.name}</h3>
            {creator.isVerified && <BadgeCheck size={14} className="text-brand-500 shrink-0" />}
          </div>
          {creator.headline && <p className="text-xs muted truncate">{creator.headline}</p>}
          <div className="text-xs muted mt-1 flex items-center gap-3">
            {creator.avgRating ? <span className="inline-flex items-center gap-0.5"><Star size={11} /> {creator.avgRating.toFixed(1)}</span> : null}
            {creator.followersCount ? <span>{creator.followersCount.toLocaleString()} followers</span> : null}
          </div>
        </div>
      </div>
    </Link>
  );
}
