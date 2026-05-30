'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/store/auth';
import toast from 'react-hot-toast';
import { BadgeCheck, MessageCircle, Star, UserPlus } from 'lucide-react';
import { formatCents, formatLocation } from '@/lib/utils';

export default function CreatorProfilePage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [data, setData] = useState<any>(null);
  const [following, setFollowing] = useState(false);

  useEffect(() => {
    api.get(`/users/${id}`).then(({ data }) => {
      setData(data);
      setFollowing(!!data.isFollowing);
    });
  }, [id]);

  const follow = async () => {
    try {
      const { data } = await api.post(`/users/${id}/follow`);
      setFollowing(data.following);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const startHire = () => {
    if (!user) return toast.error('Login to send a hire request');
    toast('Hire flow stub — POST /api/hire to create a request');
  };

  if (!data) return <div className="container py-16"><div className="skeleton h-64" /></div>;

  const u = data.user;

  return (
    <div className="container py-10">
      <div className="card p-8 flex flex-col md:flex-row gap-6 items-start">
        {u.avatar ? (
          <Image src={u.avatar} alt="" width={120} height={120} className="rounded-3xl" />
        ) : (
          <div className="h-28 w-28 rounded-3xl bg-brand-500/20" />
        )}
        <div className="flex-1">
          <h1 className="font-display text-3xl font-bold flex items-center gap-2">
            {u.name}
            {u.isVerified && <BadgeCheck className="text-brand-500" />}
          </h1>
          <p className="muted">{u.headline}</p>
          {u.bio && <p className="mt-3">{u.bio}</p>}
          <div className="flex flex-wrap gap-4 text-sm muted mt-3">
            <span className="flex items-center gap-1"><Star size={14} /> {u.avgRating?.toFixed(1) || '—'} ({u.ratingCount})</span>
            <span>{u.followersCount} followers</span>
            {formatLocation(u.city, u.country, u.location) && (
              <span>📍 {formatLocation(u.city, u.country, u.location)}</span>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={follow} className={following ? 'btn-outline' : 'btn-primary'}>
            <UserPlus size={16} /> {following ? 'Following' : 'Follow'}
          </button>
          <button onClick={startHire} className="btn-outline">
            <MessageCircle size={16} /> Hire
          </button>
        </div>
      </div>

      <h2 className="font-display text-2xl font-bold mt-12 mb-6">Portfolio</h2>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {(data.portfolio || []).map((ad: any) => (
          <Link key={ad._id} href={`/ads/${ad._id}`} className="card overflow-hidden hover:shadow-lg transition">
            <div className="aspect-[4/3] bg-black/5 dark:bg-white/5">
              {ad.previews?.[0]?.url && <img src={ad.previews[0].url} alt="" className="h-full w-full object-cover" />}
            </div>
            <div className="p-4">
              <div className="font-medium line-clamp-1">{ad.title}</div>
              <div className="text-xs muted flex justify-between mt-1">
                <span>{formatCents(ad.price)}</span>
                <span className="flex items-center gap-1"><Star size={12} /> {ad.avgRating?.toFixed(1) || '—'}</span>
              </div>
            </div>
          </Link>
        ))}
        {(!data.portfolio || data.portfolio.length === 0) && (
          <div className="col-span-full card p-12 text-center muted">No ads in portfolio yet.</div>
        )}
      </div>
    </div>
  );
}
