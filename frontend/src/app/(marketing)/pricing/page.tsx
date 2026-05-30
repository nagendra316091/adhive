'use client';
import { useEffect, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Section } from '@/components/Section';
import type { Plan } from '@/types';
import { Loader2 } from 'lucide-react';
import { formatCents } from '@/lib/utils';

export default function PricingPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    api.get('/subscriptions/plans').then(({ data }) => setPlans(data.plans));
  }, []);

  const subscribe = async (planId: string) => {
    if (planId === 'free') return router.push('/register');
    if (!user) return router.push(`/login?next=/pricing`);
    setLoadingId(planId);
    try {
      const { data } = await api.post('/payments/subscribe', { plan: planId });
      window.location.href = data.url;
    } catch (e) {
      toast.error(errorMessage(e));
      setLoadingId(null);
    }
  };

  return (
    <Section title="Choose your plan" subtitle="Cancel anytime. All plans include unlimited browsing.">
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {plans.map((p) => (
          <div key={p.id} className={`card p-6 relative ${p.id === 'pro' ? 'ring-2 ring-brand-500' : ''}`}>
            {p.id === 'pro' && <span className="absolute -top-3 left-6 chip bg-brand-500 text-white">Most popular</span>}
            <h3 className="font-semibold text-lg">{p.name}</h3>
            <div className="mt-3 mb-5">
              <span className="text-4xl font-display font-bold">{formatCents(p.price)}</span>
              <span className="muted text-sm">/mo</span>
            </div>
            <ul className="space-y-2 text-sm">
              {p.features.map((f) => <li key={f} className="flex gap-2"><span className="text-brand-500">✓</span> {f}</li>)}
            </ul>
            <button
              onClick={() => subscribe(p.id)}
              disabled={loadingId === p.id}
              className={`mt-6 w-full ${p.id === 'pro' ? 'btn-primary' : 'btn-outline'}`}
            >
              {loadingId === p.id ? <Loader2 size={16} className="animate-spin" /> : null}
              {p.id === 'free' ? 'Start free' : `Subscribe to ${p.name}`}
            </button>
          </div>
        ))}
      </div>
    </Section>
  );
}
