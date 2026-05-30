'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { api } from '@/lib/api';
import { Section } from '@/components/Section';
import { BadgeCheck, Star } from 'lucide-react';

export default function CreatorsPage() {
  const [items, setItems] = useState<any[]>([]);
  useEffect(() => {
    api.get('/users/creators?limit=24').then(({ data }) => setItems(data.items));
  }, []);

  return (
    <Section title="Featured creators & agencies" subtitle="Hire the talent shipping the world's best ads.">
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((c) => (
          <Link key={c._id} href={`/creator/${c._id}`} className="card p-6 hover:shadow-lg transition flex gap-4">
            {c.avatar ? (
              <Image src={c.avatar} alt="" width={64} height={64} className="rounded-2xl" />
            ) : (
              <div className="h-16 w-16 rounded-2xl bg-brand-500/20" />
            )}
            <div className="flex-1">
              <div className="font-medium flex items-center gap-1">
                {c.name}
                {c.isVerified && <BadgeCheck size={14} className="text-brand-500" />}
              </div>
              <div className="text-xs muted capitalize">{c.role}</div>
              <p className="text-sm muted line-clamp-2 mt-1">{c.headline || c.bio}</p>
              <div className="flex gap-3 mt-2 text-xs muted">
                <span className="flex items-center gap-1"><Star size={12} /> {c.avgRating?.toFixed(1) || '—'}</span>
                <span>{c.followersCount} followers</span>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </Section>
  );
}
