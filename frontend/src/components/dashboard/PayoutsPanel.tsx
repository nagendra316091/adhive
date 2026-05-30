'use client';
// Creator payouts panel — extracted from the legacy dashboard tab system.
// Reached via /dashboard?tab=payouts. Also linked from the CreatorDashboard's
// unpaid-earnings tile, and from the onboarding-required nudge banner.

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import {
  Wallet, Loader2, CheckCircle2, Clock, AlertCircle, ExternalLink, Sparkles,
} from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { formatCents } from '@/lib/utils';

export function PayoutsPanel() {
  const [status, setStatus] = useState<any>(null);
  const [unpaid, setUnpaid] = useState<any>(null);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [working, setWorking] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [s, u, p] = await Promise.all([
        api.get('/payments/connect/status'),
        api.get('/payments/payouts/unpaid'),
        api.get('/payments/payouts/me'),
      ]);
      setStatus(s.data);
      setUnpaid(u.data);
      setPayouts(p.data.items);
    } catch (e) { toast.error(errorMessage(e)); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const startOnboarding = async () => {
    setWorking('onboard');
    try {
      const { data } = await api.post('/payments/connect/onboarding-link');
      if (data.provider === 'stripe') {
        window.location.href = data.url;
      } else {
        await api.post('/payments/connect/dev-complete');
        toast.success('Payouts enabled (dev mock)');
        await load();
      }
    } catch (e) { toast.error(errorMessage(e)); }
    finally { setWorking(null); }
  };

  if (!status) {
    return (
      <div className="flex items-center justify-center py-16 muted">
        <Loader2 className="animate-spin mr-2" size={18} /> Loading payouts…
      </div>
    );
  }

  const statusUi: Record<string, { icon: any; tone: string; label: string }> = {
    none:       { icon: AlertCircle,  tone: 'bg-amber-500/10 text-amber-600',     label: 'Not configured' },
    onboarding: { icon: Clock,        tone: 'bg-sky-500/10 text-sky-600',         label: 'Onboarding pending' },
    ready:      { icon: CheckCircle2, tone: 'bg-emerald-500/10 text-emerald-600', label: 'Ready for payouts' },
    restricted: { icon: AlertCircle,  tone: 'bg-rose-500/10 text-rose-600',       label: 'Restricted by Stripe' },
  };
  const SI = statusUi[status.status] || statusUi.none;

  return (
    <div className="space-y-5">
      <h1 className="font-display text-2xl font-bold">Payouts</h1>

      <div className="card p-5 flex items-start gap-4 flex-wrap">
        <div className={`h-10 w-10 rounded-full grid place-items-center ${SI.tone}`}>
          <SI.icon size={18} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="font-semibold">{SI.label}</div>
          <div className="muted text-sm mt-0.5">
            {status.provider === 'mock'
              ? 'Stripe Connect isn\'t configured server-side — using dev mock so the flow is testable without real keys.'
              : 'Payouts are processed weekly via Stripe Connect Standard, every Monday around 02:00 UTC.'}
          </div>
        </div>
        {!status.payoutsEnabled && (
          <button onClick={startOnboarding} disabled={working === 'onboard'} className="btn-primary">
            {working === 'onboard' ? <Loader2 size={14} className="animate-spin" /> : <Wallet size={14} />}
            Set up payouts
          </button>
        )}
      </div>

      {unpaid && (
        <div className="grid md:grid-cols-3 gap-3">
          <div className="card p-5">
            <div className="text-xs uppercase tracking-widest muted">Unpaid earnings</div>
            <div className="font-display text-3xl font-bold mt-2 bg-gradient-to-br from-brand-500 to-amber-500 bg-clip-text text-transparent" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatCents(unpaid.totalCents, unpaid.currency)}
            </div>
            <div className="muted text-xs mt-2">
              From {unpaid.purchaseCount} {unpaid.purchaseCount === 1 ? 'sale' : 'sales'}
              {unpaid.milestoneCount > 0 ? ` + ${unpaid.milestoneCount} milestone${unpaid.milestoneCount === 1 ? '' : 's'}` : ''}
            </div>
          </div>
          <div className="card p-5">
            <div className="text-xs uppercase tracking-widest muted">Lifetime payouts</div>
            <div className="font-display text-3xl font-bold mt-2" style={{ fontVariantNumeric: 'tabular-nums' }}>{payouts.length}</div>
            <div className="muted text-xs mt-2">Across all weekly cycles</div>
          </div>
          <div className="card p-5">
            <div className="text-xs uppercase tracking-widest muted">Next payout</div>
            <div className="font-display text-lg font-bold mt-2">
              {status.payoutsEnabled ? 'Next Monday' : 'Set up payouts first'}
            </div>
            <div className="muted text-xs mt-2">
              {status.payoutsEnabled
                ? 'Funds release weekly via Stripe Connect.'
                : 'Onboarding takes ~3 minutes.'}
            </div>
          </div>
        </div>
      )}

      <div>
        <div className="text-sm font-medium muted mb-2">Payout history</div>
        {payouts.length === 0 ? (
          <div className="card p-12 text-center muted text-sm">
            No payouts yet. Your first one runs when unpaid earnings cross $10.
          </div>
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-[rgb(var(--border))]">
                <tr>{['Period', 'Amount', 'Provider', 'Status', ''].map((h) => (
                  <th key={h} className="text-left p-4 font-medium muted text-xs uppercase tracking-wider">{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {payouts.map((p) => (
                  <tr key={p._id} className="border-b border-[rgb(var(--border))] last:border-0">
                    <td className="p-4">{new Date(p.weekRange.start).toLocaleDateString()} → {new Date(p.weekRange.end).toLocaleDateString()}</td>
                    <td className="p-4 font-display font-bold" style={{ fontVariantNumeric: 'tabular-nums' }}>{formatCents(p.amount, p.currency)}</td>
                    <td className="p-4"><span className="chip text-xs">{p.provider}</span></td>
                    <td className="p-4">
                      <span className={`chip text-xs capitalize ${p.status === 'paid' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : ''}`}>{p.status}</span>
                    </td>
                    <td className="p-4">
                      {p.status === 'paid' && (
                        <a
                          href={`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'}/payments/invoices/payout/${p._id}`}
                          target="_blank" rel="noreferrer"
                          className="text-brand-500 text-sm inline-flex items-center gap-1"
                        >
                          <ExternalLink size={14} /> Statement
                        </a>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="pt-2">
        <Link href="/dashboard" className="text-sm muted hover:text-brand-500 inline-flex items-center gap-1">
          ← Back to dashboard
        </Link>
      </div>
    </div>
  );
}
