'use client';
import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Briefcase, ArrowLeft, Calendar, DollarSign, Users, Clock, Loader2,
  Plus, X, Send, Check, MessageCircle, Lock, Unlock, ShieldCheck,
  ArrowRight, AlertCircle, Image as ImageIcon, Wand2, FileText,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { FadeIn, Reveal } from '@/components/Motion';
import type { Brief, Proposal, Milestone } from '@/types';

const STATUS_LABEL: Record<string, string> = {
  open: 'Accepting proposals',
  'proposals-in': 'Proposals in review',
  hired: 'Hired',
  'in-progress': 'Work in progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  disputed: 'Disputed',
};

const M_STATUS_LABEL: Record<string, string> = {
  pending: 'Not funded',
  funded: 'Funded — creator working',
  submitted: 'Submitted — your review',
  'revisions-requested': 'Revisions requested',
  approved: 'Approved',
  released: 'Released',
  cancelled: 'Cancelled',
};

const M_STATUS_TONE: Record<string, string> = {
  pending: 'bg-stone-500/10 text-stone-600 dark:text-stone-400',
  funded: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
  submitted: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  'revisions-requested': 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
  approved: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  released: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  cancelled: 'bg-stone-500/10 text-stone-500',
};

function fmtBudget(b: Brief['budget']) {
  const min = (b.min / 100).toFixed(0);
  const max = (b.max / 100).toFixed(0);
  if (b.min === b.max) return `$${min}`;
  return `$${min}–$${max}`;
}

function fmtMoney(cents: number) {
  return `$${(cents / 100).toFixed(0)}`;
}

function fmtDeadline(d?: string): string | null {
  if (!d) return null;
  const days = Math.ceil((new Date(d).getTime() - Date.now()) / 86400000);
  if (days < 0) return 'Overdue';
  if (days === 0) return 'Due today';
  return `Due in ${days} days`;
}

export default function BriefDetailPage() {
  const { id: slug } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const [brief, setBrief] = useState<Brief | null>(null);
  const [myProposal, setMyProposal] = useState<Proposal | null>(null);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{ brief: Brief; myProposal: Proposal | null }>(`/hire/briefs/${slug}`);
      setBrief(data.brief);
      setMyProposal(data.myProposal);
      // Buyer & admin can list proposals; hired creator + buyer can see milestones
      const isBuyer = user && String(data.brief.buyer._id) === String(user._id);
      const isHired = user && data.brief.hiredCreator &&
        String((data.brief.hiredCreator as any)._id || data.brief.hiredCreator) === String(user._id);
      const isAdmin = user?.role === 'admin';

      if (isBuyer || isAdmin) {
        try {
          const r = await api.get<{ items: Proposal[] }>(`/hire/briefs/${data.brief._id}/proposals`);
          setProposals(r.data.items);
        } catch {/* ignore — maybe none yet */}
      }
      if (data.brief.status === 'hired' || data.brief.status === 'in-progress' || data.brief.status === 'completed') {
        if (isBuyer || isHired || isAdmin) {
          try {
            const r = await api.get<{ items: Milestone[] }>(`/hire/briefs/${data.brief._id}/milestones`);
            setMilestones(r.data.items);
          } catch {/* ignore */}
        }
      }
    } catch (e) {
      setError(errorMessage(e, 'Could not load brief'));
    } finally {
      setLoading(false);
    }
  }, [slug, user]);

  useEffect(() => { refresh(); }, [refresh]);

  if (loading && !brief) {
    return (
      <main className="container py-32 flex items-center justify-center">
        <Loader2 className="animate-spin mr-2" size={20} />
        <span className="muted">Loading brief…</span>
      </main>
    );
  }

  if (error || !brief) {
    return (
      <main className="container py-32">
        <div className="card p-12 text-center max-w-lg mx-auto">
          <h1 className="font-display text-2xl font-bold">Brief not found</h1>
          <p className="muted mt-2">{error || 'This brief may have been cancelled or is private.'}</p>
          <Link href="/hire" className="btn-primary mt-6 inline-flex">Back to briefs</Link>
        </div>
      </main>
    );
  }

  const isBuyer = !!(user && String(brief.buyer._id) === String(user._id));
  const isHired = !!(user && brief.hiredCreator &&
    String((brief.hiredCreator as any)._id || brief.hiredCreator) === String(user._id));
  const canPropose = user && !isBuyer && !isHired &&
    ['open', 'proposals-in'].includes(brief.status);

  return (
    <main>
      <section className="border-b border-[rgb(var(--border))]">
        <div className="container py-10">
          <FadeIn>
            <Link href="/hire" className="text-sm muted hover:text-brand-500 mb-4 inline-block">
              ← All briefs
            </Link>
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <span className="chip bg-brand-500 text-white border-0 capitalize">
                <Briefcase size={12} /> {STATUS_LABEL[brief.status] || brief.status}
              </span>
              <span className="chip capitalize">{brief.industry.replace(/-/g, ' ')}</span>
              {brief.visibility === 'private' && <span className="chip"><Lock size={10} /> Private</span>}
            </div>
            <h1 className="font-display text-3xl md:text-5xl font-bold tracking-tight leading-tight max-w-3xl">
              {brief.title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-4 text-sm muted">
              <span className="flex items-center gap-1.5">
                <DollarSign size={14} className="text-brand-500" />
                <span className="text-[rgb(var(--fg))] font-medium">{fmtBudget(brief.budget)}</span>
              </span>
              {brief.deadline && (
                <span className="flex items-center gap-1.5">
                  <Calendar size={14} className="text-brand-500" /> {fmtDeadline(brief.deadline)}
                </span>
              )}
              <span className="flex items-center gap-1.5">
                <Users size={14} className="text-brand-500" />
                <span className="text-[rgb(var(--fg))] font-medium">{brief.proposalCount}</span> proposals
              </span>
              <span className="flex items-center gap-1.5">
                Posted by <span className="text-[rgb(var(--fg))] font-medium">{brief.buyer.name}</span>
              </span>
            </div>
          </FadeIn>
        </div>
      </section>

      <section className="container py-10">
        <div className="grid lg:grid-cols-3 gap-8 items-start">
          <div className="lg:col-span-2 space-y-8">
            <Reveal>
              <h2 className="font-display text-xl font-bold mb-3">The brief</h2>
              <div className="card p-6 prose prose-sm dark:prose-invert max-w-none">
                <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed m-0">
                  {brief.brief}
                </pre>
              </div>
            </Reveal>

            {brief.deliverables.length > 0 && (
              <Reveal>
                <h2 className="font-display text-xl font-bold mb-3">Expected deliverables</h2>
                <div className="card divide-y divide-[rgb(var(--border))]">
                  {brief.deliverables.map((d, i) => (
                    <div key={i} className="px-5 py-3 flex items-center gap-3 text-sm">
                      <Check size={14} className="text-brand-500 shrink-0" />
                      <span className="flex-1">{d.label}</span>
                      {d.type && <span className="chip text-xs">{d.type}</span>}
                    </div>
                  ))}
                </div>
              </Reveal>
            )}

            {/* Milestone workspace — once someone's hired */}
            {milestones.length > 0 && (
              <Reveal>
                <h2 className="font-display text-xl font-bold mb-3">Milestone workspace</h2>
                <div className="space-y-4">
                  {milestones.map((m) => (
                    <MilestoneCard
                      key={m._id}
                      m={m}
                      isBuyer={isBuyer}
                      isHired={isHired}
                      onChange={refresh}
                    />
                  ))}
                </div>
              </Reveal>
            )}

            {/* Buyer's proposal review */}
            {isBuyer && proposals.length > 0 && brief.status !== 'hired' && brief.status !== 'in-progress' && brief.status !== 'completed' && (
              <Reveal>
                <h2 className="font-display text-xl font-bold mb-3">{proposals.length} proposals</h2>
                <div className="space-y-4">
                  {proposals.map((p) => (
                    <ProposalCard key={p._id} p={p} isBuyer onChange={refresh} />
                  ))}
                </div>
              </Reveal>
            )}

            {/* Creator: my proposal status */}
            {myProposal && !isBuyer && (
              <Reveal>
                <h2 className="font-display text-xl font-bold mb-3">Your proposal</h2>
                <ProposalCard p={myProposal} isBuyer={false} onChange={refresh} />
              </Reveal>
            )}

            {/* Creator: submit a proposal */}
            {canPropose && !myProposal && (
              <Reveal>
                <ProposalForm briefId={brief._id} onSubmitted={refresh} />
              </Reveal>
            )}

            {!user && ['open', 'proposals-in'].includes(brief.status) && (
              <Reveal>
                <div className="card p-6 text-center">
                  <Briefcase className="mx-auto text-brand-500 mb-2" size={28} />
                  <p className="font-semibold">Want to submit a proposal?</p>
                  <p className="muted text-sm mt-1">Creators and agencies can apply to this brief.</p>
                  <Link href={`/login?next=/hire/${slug}`} className="btn-primary mt-4 inline-flex">Log in to apply</Link>
                </div>
              </Reveal>
            )}
          </div>

          <aside className="space-y-6 lg:sticky lg:top-24">
            <Reveal>
              <Link
                href={`/creator/${brief.buyer._id}`}
                className="card p-5 block hover:shadow-lg transition"
              >
                <div className="text-xs uppercase tracking-widest muted mb-2">Posted by</div>
                <div className="flex items-center gap-3">
                  <div className="h-12 w-12 rounded-full bg-gradient-to-br from-brand-500 to-amber-500 grid place-items-center text-white font-display font-bold text-lg shrink-0 overflow-hidden">
                    {brief.buyer.avatar ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={brief.buyer.avatar} alt={brief.buyer.name} className="h-full w-full object-cover" />
                    ) : (
                      brief.buyer.name?.[0]?.toUpperCase()
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{brief.buyer.name}</div>
                    {brief.buyer.headline && <div className="muted text-xs truncate">{brief.buyer.headline}</div>}
                  </div>
                </div>
              </Link>
            </Reveal>

            {isBuyer && ['open', 'proposals-in'].includes(brief.status) && (
              <Reveal delay={0.1}>
                <div className="card p-5">
                  <div className="text-xs uppercase tracking-widest muted mb-2">Your brief</div>
                  <p className="text-sm muted mb-3">
                    {brief.proposalCount === 0
                      ? 'No proposals yet — most arrive within 24 hours.'
                      : `${brief.proposalCount} ${brief.proposalCount === 1 ? 'proposal' : 'proposals'} so far.`}
                  </p>
                  <CancelBriefButton briefId={brief._id} onCancelled={refresh} />
                </div>
              </Reveal>
            )}

            {brief.hiredCreator && (
              <Reveal delay={0.1}>
                <Link
                  href={`/creator/${(brief.hiredCreator as any)._id || brief.hiredCreator}`}
                  className="card p-5 block hover:shadow-lg transition"
                >
                  <div className="text-xs uppercase tracking-widest muted mb-2">Hired</div>
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 rounded-full bg-gradient-to-br from-emerald-500 to-teal-500 grid place-items-center text-white font-display font-bold text-lg shrink-0">
                      {(brief.hiredCreator as any).name?.[0]?.toUpperCase() || '?'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold truncate">
                        {(brief.hiredCreator as any).name || 'Creator'}
                      </div>
                      {(brief.hiredCreator as any).headline && (
                        <div className="muted text-xs truncate">
                          {(brief.hiredCreator as any).headline}
                        </div>
                      )}
                    </div>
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

// ── Proposal sub-components ──────────────────────────────────────────────

function ProposalCard({
  p, isBuyer, onChange,
}: { p: Proposal; isBuyer: boolean; onChange: () => void }) {
  const [actioning, setActioning] = useState<string | null>(null);

  const accept = async () => {
    setActioning('accept');
    try {
      await api.post(`/hire/proposals/${p._id}/accept`);
      toast.success(`Accepted ${(p.creator as any).name}'s proposal — milestones created`);
      onChange();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally { setActioning(null); }
  };
  const reject = async () => {
    setActioning('reject');
    try {
      await api.post(`/hire/proposals/${p._id}/reject`);
      toast.success('Proposal rejected');
      onChange();
    } catch (e) { toast.error(errorMessage(e)); }
    finally { setActioning(null); }
  };
  const withdraw = async () => {
    setActioning('withdraw');
    try {
      await api.post(`/hire/proposals/${p._id}/withdraw`);
      toast.success('Proposal withdrawn');
      onChange();
    } catch (e) { toast.error(errorMessage(e)); }
    finally { setActioning(null); }
  };

  const statusTone: Record<string, string> = {
    submitted: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
    accepted: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    rejected: 'bg-stone-500/10 text-stone-500',
    withdrawn: 'bg-stone-500/10 text-stone-500',
  };

  return (
    <div className="card p-5">
      <div className="flex items-start gap-3">
        <div className="h-10 w-10 rounded-full bg-gradient-to-br from-brand-500 to-amber-500 grid place-items-center text-white font-display font-bold shrink-0 overflow-hidden">
          {p.creator.avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.creator.avatar} alt={p.creator.name} className="h-full w-full object-cover" />
          ) : p.creator.name?.[0]?.toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="font-semibold">{p.creator.name}</div>
            <span className={`chip text-xs capitalize ${statusTone[p.status] || ''}`}>{p.status}</span>
          </div>
          {p.creator.headline && <div className="muted text-xs">{p.creator.headline}</div>}
        </div>
      </div>

      <p className="text-sm mt-4 whitespace-pre-wrap">{p.message}</p>

      <div className="mt-4 grid grid-cols-3 gap-2 text-xs">
        <div className="muted">Total <div className="text-[rgb(var(--fg))] font-display font-bold text-base">{fmtMoney(p.totalPrice)}</div></div>
        <div className="muted">Timeline <div className="text-[rgb(var(--fg))] font-medium">{p.estimatedDays} days</div></div>
        <div className="muted">Milestones <div className="text-[rgb(var(--fg))] font-medium">{p.milestones.length}</div></div>
      </div>

      {p.milestones.length > 0 && (
        <details className="mt-4">
          <summary className="cursor-pointer text-sm muted hover:text-[rgb(var(--fg))]">
            Milestone breakdown
          </summary>
          <ul className="mt-3 space-y-2">
            {p.milestones.map((m, i) => (
              <li key={i} className="rounded-lg border border-[rgb(var(--border))] p-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <div className="font-medium">{i + 1}. {m.title}</div>
                  <div className="font-display font-bold">{fmtMoney(m.amount)}</div>
                </div>
                {m.description && <div className="muted text-xs mt-1">{m.description}</div>}
                {m.daysAfterStart != null && (
                  <div className="muted text-xs mt-1">Due day {m.daysAfterStart}</div>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}

      {isBuyer && p.status === 'submitted' && (
        <div className="mt-5 flex gap-2 pt-4 border-t border-[rgb(var(--border))]">
          <button onClick={accept} disabled={!!actioning} className="btn-primary flex-1">
            {actioning === 'accept' ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
            Accept proposal
          </button>
          <button onClick={reject} disabled={!!actioning} className="btn-outline">
            {actioning === 'reject' ? <Loader2 size={14} className="animate-spin" /> : <X size={14} />}
          </button>
        </div>
      )}

      {!isBuyer && p.status === 'submitted' && (
        <div className="mt-5 pt-4 border-t border-[rgb(var(--border))]">
          <button onClick={withdraw} disabled={!!actioning} className="btn-outline">
            {actioning === 'withdraw' ? <Loader2 size={14} className="animate-spin" /> : <X size={14} />}
            Withdraw proposal
          </button>
        </div>
      )}
    </div>
  );
}

function ProposalForm({
  briefId, onSubmitted,
}: { briefId: string; onSubmitted: () => void }) {
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState('');
  const [estimatedDays, setEstimatedDays] = useState('10');
  const [milestones, setMilestones] = useState([
    { title: 'Milestone 1', description: '', amount: '500', daysAfterStart: '5' },
  ]);

  const totalPrice = milestones.reduce(
    (sum, m) => sum + Math.round(parseFloat(m.amount || '0') * 100),
    0
  );

  const addMilestone = () => setMilestones((cur) => [
    ...cur,
    { title: `Milestone ${cur.length + 1}`, description: '', amount: '500', daysAfterStart: String((cur.length + 1) * 5) },
  ]);
  const removeMilestone = (i: number) =>
    setMilestones((cur) => cur.length > 1 ? cur.filter((_, idx) => idx !== i) : cur);
  const updateMilestone = (i: number, k: 'title' | 'description' | 'amount' | 'daysAfterStart', v: string) =>
    setMilestones((cur) => cur.map((m, idx) => idx === i ? { ...m, [k]: v } : m));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (message.length < 10) return toast.error('Add a pitch message (min 10 chars)');
    setSubmitting(true);
    try {
      await api.post(`/hire/briefs/${briefId}/proposals`, {
        message,
        totalPrice,
        currency: 'INR',
        estimatedDays: Number(estimatedDays),
        milestones: milestones.map((m) => ({
          title: m.title,
          description: m.description || undefined,
          amount: Math.round(parseFloat(m.amount || '0') * 100),
          daysAfterStart: Number(m.daysAfterStart || 0),
        })),
      });
      toast.success('Proposal submitted');
      onSubmitted();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="card p-6 space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold">Submit a proposal</h2>
        <p className="muted text-sm mt-1">
          Break your work into milestones — buyers fund each one separately.
        </p>
      </div>

      <label className="block">
        <div className="text-sm font-medium mb-1.5">Pitch message</div>
        <textarea
          value={message} onChange={(e) => setMessage(e.target.value)}
          required minLength={10} maxLength={5000} rows={5} className="input"
          placeholder="Why are you the right creator for this brief? Mention relevant experience and approach."
        />
      </label>

      <label className="block max-w-xs">
        <div className="text-sm font-medium mb-1.5">Timeline (days)</div>
        <input type="number" min="1" value={estimatedDays}
          onChange={(e) => setEstimatedDays(e.target.value)} className="input" />
      </label>

      <div>
        <div className="flex items-center justify-between mb-2">
          <div className="text-sm font-medium">Milestone breakdown</div>
          <div className="font-display font-bold text-lg">{fmtMoney(totalPrice)}</div>
        </div>
        <div className="space-y-3">
          {milestones.map((m, i) => (
            <div key={i} className="card p-4 space-y-2">
              <div className="flex items-center gap-2">
                <span className="chip text-xs">M{i + 1}</span>
                <input
                  type="text" placeholder="Title" value={m.title}
                  onChange={(e) => updateMilestone(i, 'title', e.target.value)}
                  className="input flex-1" required
                />
                {milestones.length > 1 && (
                  <button type="button" onClick={() => removeMilestone(i)} className="btn-ghost p-1.5">
                    <X size={14} />
                  </button>
                )}
              </div>
              <textarea
                placeholder="Description (optional)" value={m.description}
                onChange={(e) => updateMilestone(i, 'description', e.target.value)}
                rows={2} className="input text-sm"
              />
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <div className="text-xs muted mb-1">Amount (INR ₹)</div>
                  <input type="number" step="50" min="0" value={m.amount}
                    onChange={(e) => updateMilestone(i, 'amount', e.target.value)} className="input" />
                </label>
                <label className="block">
                  <div className="text-xs muted mb-1">Days from start</div>
                  <input type="number" min="0" value={m.daysAfterStart}
                    onChange={(e) => updateMilestone(i, 'daysAfterStart', e.target.value)} className="input" />
                </label>
              </div>
            </div>
          ))}
        </div>
        <button type="button" onClick={addMilestone} className="btn-outline mt-3">
          <Plus size={14} /> Add milestone
        </button>
      </div>

      <button type="submit" disabled={submitting} className="btn-primary px-6 py-3">
        {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
        Submit proposal
      </button>
    </form>
  );
}

// ── Milestone workspace ──────────────────────────────────────────────────

function MilestoneCard({
  m, isBuyer, isHired, onChange,
}: { m: Milestone; isBuyer: boolean; isHired: boolean; onChange: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [newDeliverable, setNewDeliverable] = useState('');
  const [revisionNote, setRevisionNote] = useState('');

  const action = async (path: string, body?: any) => {
    setBusy(path);
    try {
      await api.post(`/hire/milestones/${m._id}/${path}`, body);
      onChange();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally { setBusy(null); }
  };

  const fund = () => {
    if (!confirm(`Fund ${fmtMoney(m.amount)} into escrow for this milestone?`)) return;
    action('fund').then(() => toast.success(`${fmtMoney(m.amount)} funded into escrow (dev)`));
  };
  const submit = () => {
    if (!newDeliverable.trim()) return toast.error('Add at least one deliverable URL');
    action('submit', {
      deliverables: [{ url: newDeliverable.trim(), label: `Deliverable submitted ${new Date().toLocaleDateString()}` }],
    }).then(() => {
      toast.success('Submitted for buyer review');
      setNewDeliverable('');
    });
  };
  const approve = () => {
    if (!confirm('Approve this milestone? This releases the payout to the creator.')) return;
    action('approve').then(() => toast.success('Approved — payout released'));
  };
  const requestRevision = () => {
    if (revisionNote.length < 5) return toast.error('Revision note must be at least 5 chars');
    action('request-revision', { note: revisionNote.trim() }).then(() => {
      toast.success('Revision requested');
      setRevisionNote('');
    });
  };

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="text-xs muted">Milestone {m.order + 1}</div>
          <h3 className="font-display font-bold text-lg">{m.title}</h3>
        </div>
        <div className="text-right">
          <span className={`chip text-xs ${M_STATUS_TONE[m.status]}`}>{M_STATUS_LABEL[m.status]}</span>
          <div className="font-display font-bold text-2xl mt-1">{fmtMoney(m.amount)}</div>
        </div>
      </div>
      {m.description && <p className="muted text-sm mt-2">{m.description}</p>}

      {/* Deliverables */}
      {m.deliverables.length > 0 && (
        <div className="mt-4 pt-4 border-t border-[rgb(var(--border))]">
          <div className="text-xs uppercase tracking-widest muted mb-2">
            Submitted deliverables ({m.deliverables.length})
          </div>
          <ul className="space-y-1">
            {m.deliverables.map((d, i) => (
              <li key={i} className="text-sm flex items-center gap-2">
                <FileText size={12} className="text-brand-500 shrink-0" />
                <a href={d.url} target="_blank" rel="noreferrer" className="text-brand-500 hover:underline truncate">
                  {d.label || d.url}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Revision history */}
      {m.revisionRequests.length > 0 && (
        <div className="mt-4 pt-4 border-t border-[rgb(var(--border))]">
          <div className="text-xs uppercase tracking-widest muted mb-2">
            Revision requests ({m.revisionRequests.length})
          </div>
          <ul className="space-y-2">
            {m.revisionRequests.map((r, i) => (
              <li key={i} className="text-sm rounded-lg bg-rose-500/5 border border-rose-500/20 p-3">
                <AlertCircle size={12} className="text-rose-500 inline mr-1.5" />
                {r.note}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Released payout summary */}
      {m.status === 'released' && (
        <div className="mt-4 rounded-lg bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 p-3 text-sm flex items-center gap-2">
          <ShieldCheck size={14} />
          Released — creator received {fmtMoney(m.creatorPayout || 0)} (after {fmtMoney(m.commissionAmount || 0)} platform fee)
        </div>
      )}

      {/* Actions */}
      <div className="mt-5 pt-4 border-t border-[rgb(var(--border))] space-y-3">
        {isBuyer && m.status === 'pending' && (
          <button onClick={fund} disabled={!!busy} className="btn-primary w-full">
            {busy === 'fund' ? <Loader2 size={14} className="animate-spin" /> : <DollarSign size={14} />}
            Fund {fmtMoney(m.amount)} into escrow
          </button>
        )}

        {isHired && (m.status === 'funded' || m.status === 'revisions-requested') && (
          <div className="space-y-2">
            <div className="text-sm font-medium">Submit deliverable</div>
            <div className="flex gap-2">
              <input
                type="url"
                placeholder="https://… (Cloudinary, Drive, anywhere)"
                value={newDeliverable}
                onChange={(e) => setNewDeliverable(e.target.value)}
                className="input flex-1"
              />
              <button onClick={submit} disabled={!!busy} className="btn-primary">
                {busy === 'submit' ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                Submit
              </button>
            </div>
          </div>
        )}

        {isBuyer && m.status === 'submitted' && (
          <div className="space-y-3">
            <button onClick={approve} disabled={!!busy} className="btn-primary w-full">
              {busy === 'approve' ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
              Approve & release {fmtMoney(m.amount)}
            </button>
            <div>
              <div className="text-sm font-medium mb-1.5">Or request revision</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="What needs to change?"
                  value={revisionNote}
                  onChange={(e) => setRevisionNote(e.target.value)}
                  className="input flex-1"
                />
                <button onClick={requestRevision} disabled={!!busy} className="btn-outline">
                  {busy === 'request-revision' ? <Loader2 size={14} className="animate-spin" /> : <MessageCircle size={14} />}
                  Request
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CancelBriefButton({
  briefId, onCancelled,
}: { briefId: string; onCancelled: () => void }) {
  const [busy, setBusy] = useState(false);
  const cancel = async () => {
    if (!confirm('Cancel this brief? Any pending proposals will be withdrawn.')) return;
    setBusy(true);
    try {
      await api.post(`/hire/briefs/${briefId}/cancel`);
      toast.success('Brief cancelled');
      onCancelled();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <button onClick={cancel} disabled={busy} className="btn-outline text-sm w-full">
      {busy ? <Loader2 size={14} className="animate-spin" /> : <X size={14} />}
      Cancel brief
    </button>
  );
}
