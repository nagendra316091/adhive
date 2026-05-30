'use client';
// Unified user dashboard.
//
// Every user is both a buyer and a creator. The dashboard renders two views,
// swapped via ?as=buyer|creator. Default is the Buyer view (browse-first);
// the Creator view shows earnings + listings + active work. Admins are
// bounced to /admin instead.

import { Suspense, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/store/auth';
import { BuyerDashboard } from '@/components/dashboard/BuyerDashboard';
import { CreatorDashboard } from '@/components/dashboard/CreatorDashboard';
import { PayoutsPanel } from '@/components/dashboard/PayoutsPanel';
import { ShoppingBag, Activity, Loader2, UserCog, ArrowRight } from 'lucide-react';

export default function DashboardPage() {
  return (
    <Suspense fallback={<div className="container py-32 text-center muted"><Loader2 className="animate-spin mx-auto" /></div>}>
      <Inner />
    </Suspense>
  );
}

function Inner() {
  const { user } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const tab = params.get('tab');
  const asOverride = params.get('as') as 'buyer' | 'creator' | null;

  useEffect(() => {
    if (user === null) router.replace('/login?next=/dashboard');
    if (user && user.role === 'admin') router.replace('/admin');
  }, [user, router]);

  if (!user || user.role === 'admin') return null;

  const view: 'buyer' | 'creator' = asOverride || 'buyer';

  if (tab === 'payouts') {
    return (
      <div className="container py-8 max-w-6xl">
        <PayoutsPanel />
      </div>
    );
  }

  return (
    <>
      <ViewSwitcher activeView={view} />
      <ProfileCompletionBanner user={user} />
      {view === 'creator' ? <CreatorDashboard user={user} /> : <BuyerDashboard user={user} />}
    </>
  );
}

// Surfaces a banner if mandatory profile fields are unfilled — the same set
// used by /dashboard/settings (avatar, headline, bio, country).
function ProfileCompletionBanner({ user }: { user: any }) {
  const missing: string[] = [];
  if (!user.avatar)                      missing.push('photo');
  if (!user.headline)                    missing.push('headline');
  if (!user.bio || user.bio.length < 30) missing.push('bio');
  if (!user.country)                     missing.push('country');
  if (missing.length === 0) return null;

  return (
    <div className="container max-w-6xl pt-4">
      <Link
        href="/dashboard/settings"
        className="card p-4 flex items-center gap-3 bg-gradient-to-br from-amber-500/5 to-brand-500/5 border-amber-500/30 hover:shadow-md transition"
      >
        <div className="h-10 w-10 rounded-full bg-amber-500/20 grid place-items-center shrink-0">
          <UserCog size={18} className="text-amber-600" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold">Complete your profile</div>
          <div className="text-xs muted">
            Missing: <span className="text-[rgb(var(--fg))]">{missing.join(' · ')}</span>.
            Buyers trust complete profiles 3× more, and you need this to get verified.
          </div>
        </div>
        <ArrowRight size={16} className="text-brand-500 shrink-0" />
      </Link>
    </div>
  );
}

function ViewSwitcher({ activeView }: { activeView: 'buyer' | 'creator' }) {
  return (
    <div className="container pt-6 max-w-6xl">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="text-[10px] uppercase tracking-widest muted">Viewing as:</div>
        <div className="inline-flex rounded-full border border-[rgb(var(--border))] bg-[rgb(var(--card))] p-0.5">
          <ViewToggle active={activeView === 'buyer'}   href="/dashboard?as=buyer"   icon={ShoppingBag} label="Buyer"   tone="emerald" />
          <ViewToggle active={activeView === 'creator'} href="/dashboard?as=creator" icon={Activity}    label="Creator" tone="brand" />
        </div>
      </div>
    </div>
  );
}

function ViewToggle({ active, href, icon: Icon, label, tone }: { active: boolean; href: string; icon: any; label: string; tone: 'emerald' | 'brand' }) {
  const onClass = tone === 'emerald'
    ? 'bg-emerald-500 text-white shadow-sm'
    : 'bg-brand-500 text-white shadow-sm';
  return (
    <Link
      href={href}
      className={`px-3 py-1 rounded-full text-xs font-medium transition inline-flex items-center gap-1.5 ${
        active ? onClass : 'muted hover:text-[rgb(var(--fg))]'
      }`}
    >
      <Icon size={12} /> {label}
    </Link>
  );
}
