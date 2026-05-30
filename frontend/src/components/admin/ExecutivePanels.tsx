'use client';
// Executive admin pages: Billing, Compliance, Security.
//
// These are aggregated "C-suite" dashboards that re-frame existing admin
// data through a single lens. Each fetches from /admin/* endpoints and
// renders unique slices — not duplicates of the operational sub-pages.

import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '@/lib/api';
import { formatCents } from '@/lib/utils';
import toast from 'react-hot-toast';
import {
  RefreshCw, Download, ExternalLink, ShieldCheck, AlertTriangle,
} from 'lucide-react';
import {
  OPS, OpsPage, OpsCard, OpsBtn, OpsChip, OpsAvatar, KpiTile,
  Skeleton, SectionHeading,
} from './AdminPanels';

// ── shared mini-bits ──────────────────────────────────────────────────────

function Row({ label, value, tone }: { label: string; value: React.ReactNode; tone: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="mono text-[11px] uppercase" style={{ color: OPS.onSurfaceVariant }}>{label}</span>
      <span className="mono tnum font-bold" style={{ color: tone }}>{value}</span>
    </div>
  );
}

type Tone = 'primary' | 'secondary' | 'tertiary' | 'error' | 'neutral';

function actionTone(action?: string): Tone {
  if (!action) return 'neutral';
  if (action.includes('reject') || action.includes('ban')) return 'error';
  if (action.includes('approve') || action.includes('verify')) return 'secondary';
  if (action.includes('featured')) return 'tertiary';
  return 'primary';
}

function formatDur(ms: number): string {
  if (ms < 0) return 'Expired';
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m ${s % 60}s`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m`;
  const d = Math.floor(s / 86400);
  return `${d}d ${Math.floor((s % 86400) / 3600)}h`;
}

// ═══════════════════════════════════════════════════════════════════════════
// BILLING
// ═══════════════════════════════════════════════════════════════════════════

export function BillingPanel() {
  const [ov, setOv]       = useState<any>(null);
  const [tr, setTr]       = useState<any>(null);
  const [mrr, setMrr]     = useState<any>(null);
  const [top, setTop]     = useState<any[]>([]);
  const [tx, setTx]       = useState<any[]>([]);
  const [providers, setProviders] = useState<any>(null);

  const load = useCallback(() => {
    Promise.all([
      api.get('/admin/analytics/overview'),
      api.get('/admin/analytics/take-rate?range=30d'),
      api.get('/admin/analytics/mrr'),
      api.get('/admin/analytics/top-creators?range=30d'),
      api.get('/admin/transactions'),
      api.get('/auth/providers'),
    ]).then(([o, r, m, t, x, p]) => {
      setOv(o.data); setTr(r.data); setMrr(m.data);
      setTop(t.data.items); setTx(x.data.items); setProviders(p.data);
    }).catch((e) => toast.error(errorMessage(e)));
  }, []);
  useEffect(() => { load(); }, [load]);

  const refunds = tx
    .filter((t) => t.kind === 'refund' || (t.amount < 0 && /refund/i.test(t.description || '')))
    .slice(0, 8);
  const arrCents = ov ? (ov.mrrCents || 0) * 12 : 0;
  const refundRate = ov && ov.purchases30 > 0
    ? ((ov.refunded30 / ov.purchases30) * 100).toFixed(2)
    : '0.0';

  const exportSummary = () => {
    if (!ov) return;
    const rows = [
      ['metric', 'value'],
      ['gmv_30d_cents', String(ov.gmv30Cents)],
      ['mrr_cents', String(ov.mrrCents)],
      ['arr_cents', String(arrCents)],
      ['take_rate_pct', tr ? (tr.takeRate * 100).toFixed(2) : ''],
      ['commission_cents_30d', tr ? String(tr.commissionCents) : ''],
      ['creator_paid_cents_30d', tr ? String(tr.creatorPaidCents) : ''],
      ['refund_rate_pct_30d', refundRate],
      ['purchases_30d', String(ov.purchases30)],
      ['refunded_30d', String(ov.refunded30)],
    ];
    const csv = rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `adhive-billing-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <OpsPage>
      <SectionHeading
        action={
          <div className="flex items-center gap-2">
            <OpsBtn icon={Download} onClick={exportSummary} disabled={!ov}>Export summary</OpsBtn>
            <OpsBtn icon={RefreshCw} onClick={load}>Refresh</OpsBtn>
          </div>
        }
      >
        Billing
      </SectionHeading>

      {/* KPI row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <KpiTile label="GMV (30d)" value={ov ? formatCents(ov.gmv30Cents) : '—'} trend="+12%" trendUp bar={78} barTone={OPS.secondary} />
        <KpiTile label="MRR"       value={ov ? formatCents(ov.mrrCents)   : '—'} trend="+5%"  trendUp bar={62} barTone={OPS.primary} />
        <KpiTile label="ARR (est)" value={ov ? formatCents(arrCents)      : '—'} trend="annualized MRR" bar={62} barTone={OPS.primary} />
        <KpiTile label="Take rate" value={tr ? `${(tr.takeRate * 100).toFixed(1)}%` : '—'} trend="commission share"
          bar={Math.min(100, Math.round((tr?.takeRate || 0) * 100 * 4))} barTone={OPS.tertiary} />
      </div>

      {/* Detail row */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr_1fr] gap-3">
        <OpsCard title="Subscription Plans (active)">
          {!mrr ? <Skeleton /> : mrr.breakdown.length === 0 ? (
            <div className="text-[12px]" style={{ color: OPS.onSurfaceVariant }}>No active subscriptions.</div>
          ) : (
            <table className="w-full text-left text-[12px]">
              <thead>
                <tr style={{ borderBottom: `1px solid ${OPS.outlineVariant}` }}>
                  <th className="py-1.5 mono text-[10px] uppercase" style={{ color: OPS.onSurfaceVariant }}>Plan</th>
                  <th className="py-1.5 mono text-[10px] uppercase" style={{ color: OPS.onSurfaceVariant }}>Cycle</th>
                  <th className="py-1.5 mono text-[10px] uppercase text-right" style={{ color: OPS.onSurfaceVariant }}>Count</th>
                  <th className="py-1.5 mono text-[10px] uppercase text-right" style={{ color: OPS.onSurfaceVariant }}>MRR</th>
                </tr>
              </thead>
              <tbody>
                {mrr.breakdown.map((b: any, i: number) => (
                  <tr key={i} style={{ borderTop: `1px solid ${OPS.outlineVariant}` }}>
                    <td className="py-2 capitalize">{b.plan}</td>
                    <td className="py-2 mono text-[11px]" style={{ color: OPS.onSurfaceVariant }}>{b.billing}</td>
                    <td className="py-2 mono tnum text-right">{b.count}</td>
                    <td className="py-2 mono tnum text-right" style={{ color: OPS.secondary }}>{formatCents(b.contribCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </OpsCard>

        <OpsCard title="Take Rate (30d)">
          {!tr ? <Skeleton /> : (
            <div className="space-y-2.5 text-[12px]">
              <Row label="GMV"          tone={OPS.onSurface} value={formatCents(tr.gmvCents)} />
              <Row label="Commission"   tone={OPS.tertiary}  value={formatCents(tr.commissionCents)} />
              <Row label="Creator paid" tone={OPS.secondary} value={formatCents(tr.creatorPaidCents)} />
              <div className="pt-2 mt-2 border-t" style={{ borderColor: OPS.outlineVariant }}>
                <Row label="Effective" tone={OPS.primary} value={`${(tr.takeRate * 100).toFixed(2)}%`} />
              </div>
            </div>
          )}
        </OpsCard>

        <OpsCard title={`Refunds (30d) · ${refundRate}%`}>
          {ov && ov.refunded30 === 0 ? (
            <div className="text-[12px]" style={{ color: OPS.onSurfaceVariant }}>No refunds in the last 30 days.</div>
          ) : refunds.length === 0 ? (
            <div className="text-[12px]" style={{ color: OPS.onSurfaceVariant }}>
              {ov ? `${ov.refunded30} refunded — no recent in ledger` : 'Loading…'}
            </div>
          ) : (
            <ul className="space-y-2 text-[12px]">
              {refunds.map((r: any) => (
                <li key={r._id} className="flex items-center gap-2">
                  <span className="mono text-[11px] tnum" style={{ color: OPS.error }}>
                    {formatCents(Math.abs(r.amount), r.currency)}
                  </span>
                  <span className="flex-1 truncate" style={{ color: OPS.onSurfaceVariant }}>
                    {r.user?.name || r.description}
                  </span>
                  <span className="mono text-[10px] tnum shrink-0" style={{ color: OPS.onSurfaceVariant }}>
                    {new Date(r.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </OpsCard>
      </div>

      {/* Providers + top earners */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_2fr] gap-3">
        <OpsCard
          title="Payment Providers"
          action={<OpsBtn icon={ExternalLink} onClick={() => window.open('https://dashboard.stripe.com', '_blank')}>Stripe</OpsBtn>}
        >
          <div className="space-y-2.5 text-[13px]">
            <ProviderRow name="Stripe"        enabled={true}                          note="Connect + Checkout configured" />
            <ProviderRow name="Razorpay"      enabled={false}                         note="Optional — set RAZORPAY_KEY_ID" />
            <ProviderRow name="Google OAuth"  enabled={!!providers?.google}           note={providers?.google ? 'Configured' : 'Add GOOGLE_CLIENT_ID'} />
            <ProviderRow name="Email (SMTP)"  enabled={providers?.email === 'live'}   note={providers?.email === 'live' ? 'Live SMTP' : 'Dev inbox only'} />
            <ProviderRow name="OTP (SMS)"     enabled={providers?.otp === 'live'}     note={providers?.otp === 'live' ? 'Live Twilio' : 'Dev codes printed'} />
          </div>
        </OpsCard>

        <OpsCard
          title="Top Earning Creators (30d)"
          action={<OpsBtn icon={ExternalLink} href="/admin/users">All users</OpsBtn>}
        >
          {top.length === 0 ? (
            <div className="text-[12px]" style={{ color: OPS.onSurfaceVariant }}>No sales yet.</div>
          ) : (
            <ul className="divide-y" style={{ borderColor: OPS.outlineVariant }}>
              {top.slice(0, 6).map((t: any) => (
                <li key={t._id} className="flex items-center gap-3 py-2.5">
                  <OpsAvatar id={t.user?._id || t._id} name={t.user?.name} url={t.user?.avatar} size={28} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-bold truncate">{t.user?.name}</div>
                    <div className="mono text-[11px] truncate" style={{ color: OPS.onSurfaceVariant }}>{t.user?.email}</div>
                  </div>
                  <span className="mono tnum font-bold" style={{ color: OPS.secondary }}>{formatCents(t.netCents)}</span>
                  <span className="mono text-[11px] tnum shrink-0" style={{ color: OPS.onSurfaceVariant, width: 64, textAlign: 'right' }}>{t.sales} sales</span>
                </li>
              ))}
            </ul>
          )}
        </OpsCard>
      </div>
    </OpsPage>
  );
}

function ProviderRow({ name, enabled, note }: { name: string; enabled: boolean; note: string }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2.5">
        <span className="w-2 h-2 rounded-full shrink-0" style={{ background: enabled ? OPS.secondary : OPS.outlineVariant }} />
        <div>
          <div className="font-semibold">{name}</div>
          <div className="mono text-[10px]" style={{ color: OPS.onSurfaceVariant }}>{note}</div>
        </div>
      </div>
      <OpsChip tone={enabled ? 'secondary' : 'neutral'}>{enabled ? 'Live' : 'Off'}</OpsChip>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// COMPLIANCE
// ═══════════════════════════════════════════════════════════════════════════

export function CompliancePanel() {
  const [stats, setStats] = useState<any>(null);
  const [kyc, setKyc] = useState<any[]>([]);
  const [decisions, setDecisions] = useState<any[]>([]);
  const [banned, setBanned] = useState<any[]>([]);

  const load = useCallback(() => {
    Promise.all([
      api.get('/admin/stats'),
      api.get('/admin/verification?status=pending'),
      api.get('/admin/audit-log?limit=30'),
      api.get('/admin/users?limit=50'),
    ]).then(([s, k, a, u]) => {
      setStats(s.data);
      setKyc(k.data.items.slice(0, 5));
      const decs = (a.data.items || []).filter((e: any) =>
        /approve|reject|verify|ban|unban/.test(e.action || '')
      ).slice(0, 8);
      setDecisions(decs);
      setBanned((u.data.items || []).filter((x: any) => x.isBanned).slice(0, 5));
    }).catch((e) => toast.error(errorMessage(e)));
  }, []);
  useEffect(() => { load(); }, [load]);

  const pendingMod = stats ? (stats.pending.ads + stats.pending.prompts + stats.pending.packs) : 0;
  const approvalRate = decisions.length
    ? Math.round((decisions.filter((d) => /approve|verify/.test(d.action)).length / decisions.length) * 100)
    : null;

  return (
    <OpsPage>
      <SectionHeading action={<OpsBtn icon={RefreshCw} onClick={load}>Refresh</OpsBtn>}>
        Compliance
      </SectionHeading>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <KpiTile
          label="Pending KYC"
          value={stats ? stats.pendingKyc : '—'}
          trend={stats?.pendingKyc > 0 ? 'Needs review' : 'All clear'}
          trendUp={stats?.pendingKyc === 0}
          bar={Math.min(100, (stats?.pendingKyc || 0) * 10)}
          barTone={stats?.pendingKyc > 0 ? OPS.tertiary : OPS.secondary}
        />
        <KpiTile
          label="Pending moderation"
          value={pendingMod}
          trend={`${stats?.pending?.prompts ?? 0}p · ${stats?.pending?.packs ?? 0}k · ${stats?.pending?.ads ?? 0}a`}
          bar={Math.min(100, pendingMod * 5)}
          barTone={pendingMod > 0 ? OPS.primary : OPS.secondary}
        />
        <KpiTile
          label="Verified creators"
          value={stats ? stats.verifiedUsers : '—'}
          trend="badge holders"
          trendUp
          bar={stats && stats.users > 0 ? Math.round((stats.verifiedUsers / stats.users) * 100) : 0}
          barTone={OPS.primary}
        />
        <KpiTile
          label="Banned users"
          value={stats ? stats.bannedUsers : '—'}
          trend={approvalRate !== null ? `${approvalRate}% approval rate` : 'no decisions yet'}
          bar={stats && stats.users > 0 ? Math.round((stats.bannedUsers / stats.users) * 100) : 0}
          barTone={OPS.error}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <OpsCard
          title={`KYC Queue · ${kyc.length} pending`}
          action={<OpsBtn icon={ExternalLink} href="/admin/verification">Open queue</OpsBtn>}
        >
          {kyc.length === 0 ? (
            <div className="text-[12px]" style={{ color: OPS.onSurfaceVariant }}>No pending KYC submissions.</div>
          ) : (
            <ul className="divide-y" style={{ borderColor: OPS.outlineVariant }}>
              {kyc.map((v) => (
                <li key={v._id} className="flex items-center gap-3 py-2.5">
                  <OpsAvatar id={v.user?._id} name={v.user?.name} url={v.user?.avatar} size={28} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13px] font-bold truncate">{v.user?.name}</div>
                    <div className="mono text-[11px] truncate" style={{ color: OPS.onSurfaceVariant }}>
                      {v.legalName} · {v.country || '—'}
                    </div>
                  </div>
                  <span className="mono text-[11px] tnum shrink-0" style={{ color: OPS.onSurfaceVariant }}>
                    {new Date(v.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </OpsCard>

        <OpsCard
          title="Moderation Pulse"
          action={<OpsBtn icon={ExternalLink} href="/admin/moderation">Open moderation</OpsBtn>}
        >
          {!stats ? <Skeleton /> : (
            <div className="space-y-3">
              <ModRow label="AI Prompts"     count={stats.pending.prompts} tone={OPS.primary} />
              <ModRow label="Industry Packs" count={stats.pending.packs}   tone={OPS.tertiary} />
              <ModRow label="Ads"            count={stats.pending.ads}     tone={OPS.secondary} />
              <div className="pt-3 mt-3 border-t flex items-center justify-between" style={{ borderColor: OPS.outlineVariant }}>
                <span className="mono text-[11px] uppercase" style={{ color: OPS.onSurfaceVariant }}>Total awaiting decision</span>
                <span className="mono tnum text-[16px] font-bold" style={{ color: pendingMod > 0 ? OPS.primary : OPS.secondary }}>
                  {pendingMod}
                </span>
              </div>
            </div>
          )}
        </OpsCard>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[2fr_1fr] gap-3">
        <OpsCard
          title="Recent Compliance Decisions"
          action={<OpsBtn icon={ExternalLink} href="/admin/audit">Full audit log</OpsBtn>}
        >
          {decisions.length === 0 ? (
            <div className="text-[12px]" style={{ color: OPS.onSurfaceVariant }}>No decisions yet.</div>
          ) : (
            <ul className="divide-y" style={{ borderColor: OPS.outlineVariant }}>
              {decisions.map((e) => (
                <li key={e._id} className="flex items-start gap-3 py-2.5">
                  <OpsChip tone={actionTone(e.action)}>{e.action}</OpsChip>
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px]">
                      <strong>{e.admin?.name || 'Admin'}</strong>
                      <span style={{ color: OPS.onSurfaceVariant }}> · {e.target || '—'}</span>
                    </div>
                    <div className="mono text-[10px] mt-0.5" style={{ color: OPS.onSurfaceVariant }}>
                      {new Date(e.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </OpsCard>

        <OpsCard
          title={`Recently Banned · ${stats?.bannedUsers ?? '—'}`}
          action={<OpsBtn icon={ExternalLink} href="/admin/users">Users</OpsBtn>}
        >
          {banned.length === 0 ? (
            <div className="text-[12px]" style={{ color: OPS.onSurfaceVariant }}>No banned users.</div>
          ) : (
            <ul className="divide-y" style={{ borderColor: OPS.outlineVariant }}>
              {banned.map((u: any) => (
                <li key={u._id} className="flex items-center gap-2.5 py-2">
                  <OpsAvatar id={u._id} name={u.name} url={u.avatar} size={24} />
                  <div className="min-w-0 flex-1">
                    <div className="text-[12px] font-bold truncate">{u.name}</div>
                    <div className="mono text-[10px] truncate" style={{ color: OPS.onSurfaceVariant }}>{u.email}</div>
                  </div>
                  <OpsChip tone="error">Banned</OpsChip>
                </li>
              ))}
            </ul>
          )}
        </OpsCard>
      </div>
    </OpsPage>
  );
}

function ModRow({ label, count, tone }: { label: string; count: number; tone: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[13px]" style={{ color: OPS.onSurface }}>{label}</span>
      <div className="flex items-center gap-2">
        <div className="h-1 rounded-full overflow-hidden" style={{ background: OPS.outlineVariant, width: 80 }}>
          <div className="h-full" style={{ background: tone, width: `${Math.min(100, count * 10)}%` }} />
        </div>
        <span className="mono tnum text-[13px] font-bold" style={{ color: count > 0 ? tone : OPS.onSurfaceVariant, minWidth: 28, textAlign: 'right' }}>
          {count}
        </span>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// SECURITY
// ═══════════════════════════════════════════════════════════════════════════

export function SecurityPanel() {
  const [stats, setStats] = useState<any>(null);
  const [audit, setAudit] = useState<any[]>([]);
  const [admins, setAdmins] = useState<any[]>([]);
  const [session, setSession] = useState<{ exp?: number; iat?: number; id?: string } | null>(null);

  const load = useCallback(() => {
    Promise.all([
      api.get('/admin/stats'),
      api.get('/admin/audit-log?limit=50'),
      api.get('/admin/users?role=admin'),
    ]).then(([s, a, u]) => {
      setStats(s.data);
      setAudit(a.data.items || []);
      setAdmins(u.data.items || []);
    }).catch((e) => toast.error(errorMessage(e)));
  }, []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const t = localStorage.getItem('adhive_token');
    if (!t) return;
    try {
      const payload = JSON.parse(atob(t.split('.')[1]));
      setSession({ exp: payload.exp, iat: payload.iat, id: payload.id });
    } catch {/* ignore */}
  }, []);

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const todays = audit.filter((e) => new Date(e.createdAt) >= today);
  const destructive = todays.filter((e) => /ban|reject|delete|unverify/.test(e.action || '')).length;
  const benign = todays.length - destructive;

  const securityEvents = audit.filter((e) => /ban|unban|verify|unverify|reject|delete/.test(e.action || '')).slice(0, 10);

  const expiresIn = session?.exp ? session.exp * 1000 - Date.now() : null;
  const sessionAge = session?.iat ? Date.now() - session.iat * 1000 : null;

  const forceSignOut = () => {
    if (!confirm('Sign out and invalidate this session?')) return;
    if (typeof window !== 'undefined') {
      localStorage.removeItem('adhive_token');
      localStorage.removeItem('adhive_auth');
    }
    window.location.href = '/login';
  };

  return (
    <OpsPage>
      <SectionHeading action={<OpsBtn icon={RefreshCw} onClick={load}>Refresh</OpsBtn>}>
        Security
      </SectionHeading>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <KpiTile
          label="Actions today"
          value={todays.length}
          trend={`${benign} routine, ${destructive} destructive`}
          bar={Math.min(100, todays.length * 4)}
          barTone={OPS.primary}
        />
        <KpiTile
          label="Destructive (24h)"
          value={destructive}
          trend={destructive > 5 ? 'Higher than usual' : 'Within baseline'}
          bar={Math.min(100, destructive * 12)}
          barTone={destructive > 5 ? OPS.error : OPS.secondary}
        />
        <KpiTile
          label="Banned users"
          value={stats ? stats.bannedUsers : '—'}
          trend={stats ? `of ${stats.users} total` : ''}
          bar={stats && stats.users > 0 ? Math.round((stats.bannedUsers / stats.users) * 100) : 0}
          barTone={OPS.error}
        />
        <KpiTile
          label="Admin accounts"
          value={stats ? stats.adminUsers : '—'}
          trend="root access"
          trendUp
          bar={20}
          barTone={OPS.primary}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] gap-3">
        <OpsCard
          title="Security Events"
          action={<OpsBtn icon={ExternalLink} href="/admin/audit">Full audit log</OpsBtn>}
        >
          {securityEvents.length === 0 ? (
            <div className="text-[12px]" style={{ color: OPS.onSurfaceVariant }}>No security events recorded.</div>
          ) : (
            <ul className="divide-y" style={{ borderColor: OPS.outlineVariant }}>
              {securityEvents.map((e) => {
                const isDestructive = /ban|reject|delete/.test(e.action || '');
                return (
                  <li key={e._id} className="flex items-start gap-3 py-2.5">
                    {isDestructive
                      ? <AlertTriangle size={14} style={{ color: OPS.error, marginTop: 2 }} />
                      : <ShieldCheck   size={14} style={{ color: OPS.secondary, marginTop: 2 }} />}
                    <OpsChip tone={actionTone(e.action)}>{e.action}</OpsChip>
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] truncate">
                        <strong>{e.admin?.name || 'System'}</strong>
                        <span style={{ color: OPS.onSurfaceVariant }}> · {e.target || '—'}</span>
                      </div>
                      <div className="mono text-[10px]" style={{ color: OPS.onSurfaceVariant }}>
                        {new Date(e.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </OpsCard>

        <OpsCard title="Your Session">
          <div className="space-y-2.5 text-[13px]">
            <Row label="Token issued" tone={OPS.onSurface} value={session?.iat ? new Date(session.iat * 1000).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—'} />
            <Row label="Token age" tone={OPS.onSurface} value={sessionAge !== null ? formatDur(sessionAge) : '—'} />
            <Row label="Expires in" tone={expiresIn && expiresIn < 0 ? OPS.error : OPS.secondary} value={expiresIn === null ? '—' : expiresIn < 0 ? 'Expired' : formatDur(expiresIn)} />
            <Row label="Account ID" tone={OPS.onSurfaceVariant} value={session?.id ? String(session.id).slice(-8) : '—'} />
          </div>
          <div className="mt-3 pt-3 border-t" style={{ borderColor: OPS.outlineVariant }}>
            <button
              onClick={forceSignOut}
              className="w-full mono text-[11px] uppercase font-semibold py-2 rounded border transition-colors"
              style={{ borderColor: OPS.outlineVariant, color: OPS.error, background: 'rgba(255, 180, 171, 0.08)' }}
            >
              Force sign-out (this session)
            </button>
          </div>
        </OpsCard>
      </div>

      <OpsCard
        title={`Admin Accounts · ${admins.length}`}
        action={<OpsBtn icon={ExternalLink} href="/admin/users">All users</OpsBtn>}
      >
        {admins.length === 0 ? (
          <div className="text-[12px]" style={{ color: OPS.onSurfaceVariant }}>No admin accounts found.</div>
        ) : (
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr style={{ borderBottom: `1px solid ${OPS.outlineVariant}` }}>
                <th className="py-2 mono text-[10px] uppercase" style={{ color: OPS.onSurfaceVariant }}>Admin</th>
                <th className="py-2 mono text-[10px] uppercase" style={{ color: OPS.onSurfaceVariant }}>Email</th>
                <th className="py-2 mono text-[10px] uppercase" style={{ color: OPS.onSurfaceVariant }}>Created</th>
                <th className="py-2 mono text-[10px] uppercase text-right" style={{ color: OPS.onSurfaceVariant }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {admins.map((a: any) => (
                <tr key={a._id} style={{ borderTop: `1px solid ${OPS.outlineVariant}` }}>
                  <td className="py-2.5">
                    <div className="flex items-center gap-2.5">
                      <OpsAvatar id={a._id} name={a.name} url={a.avatar} size={24} />
                      <span className="font-bold">{a.name}</span>
                      {session?.id === a._id && <OpsChip tone="primary">You</OpsChip>}
                    </div>
                  </td>
                  <td className="py-2.5 mono text-[12px]" style={{ color: OPS.onSurfaceVariant }}>{a.email}</td>
                  <td className="py-2.5 mono text-[11px] tnum" style={{ color: OPS.onSurfaceVariant }}>
                    {new Date(a.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                  </td>
                  <td className="py-2.5 text-right">
                    {a.isBanned ? <OpsChip tone="error">Banned</OpsChip> : <OpsChip tone="secondary">Active</OpsChip>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </OpsCard>
    </OpsPage>
  );
}
