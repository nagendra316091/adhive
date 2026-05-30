'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2, Briefcase, ArrowLeft, Plus, X, Info } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { FadeIn } from '@/components/Motion';

const INDUSTRIES = [
  'general', 'healthcare', 'restaurant', 'real-estate', 'fashion',
  'social-media', 'fitness', 'salon-spa', 'local-business', 'ecommerce',
  'education', 'finance', 'travel', 'ai-generated',
];

export default function NewBriefPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: '',
    brief: '',
    industry: 'general',
    budgetMin: '500',
    budgetMax: '2000',
    deadline: '',
    visibility: 'public' as 'public' | 'private',
  });
  const [deliverables, setDeliverables] = useState<{ label: string; type?: string }[]>([]);
  const [newDeliverable, setNewDeliverable] = useState({ label: '', type: '' });

  useEffect(() => {
    if (user === null) router.replace('/login?next=/hire/new');
  }, [user, router]);

  const setField = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const addDeliverable = () => {
    if (!newDeliverable.label.trim()) {
      toast.error('Deliverable needs a label');
      return;
    }
    setDeliverables((cur) => [...cur, { label: newDeliverable.label.trim(), type: newDeliverable.type || undefined }]);
    setNewDeliverable({ label: '', type: '' });
  };

  const removeDeliverable = (i: number) =>
    setDeliverables((cur) => cur.filter((_, idx) => idx !== i));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title || form.title.length < 3) return toast.error('Title is too short');
    if (!form.brief || form.brief.length < 10) return toast.error('Brief is too short');
    const min = Math.round(parseFloat(form.budgetMin || '0') * 100);
    const max = Math.round(parseFloat(form.budgetMax || '0') * 100);
    if (max < min) return toast.error('Max budget must be ≥ min budget');

    setSubmitting(true);
    try {
      const payload = {
        title: form.title.trim(),
        brief: form.brief.trim(),
        industry: form.industry,
        budget: { min, max, currency: 'INR' },
        deadline: form.deadline || undefined,
        deliverables,
        visibility: form.visibility,
      };
      const { data } = await api.post('/hire/briefs', payload);
      toast.success('Brief posted! Creators can now submit proposals.');
      router.push(`/hire/${data.brief.slug}`);
    } catch (err) {
      toast.error(errorMessage(err, 'Could not post brief'));
    } finally {
      setSubmitting(false);
    }
  };

  if (user === undefined || user === null) {
    return (
      <main className="container py-32 flex items-center justify-center">
        <Loader2 className="animate-spin mr-2" size={20} />
        <span className="muted">Checking session…</span>
      </main>
    );
  }

  return (
    <main className="container py-12 max-w-3xl">
      <FadeIn>
        <Link href="/hire" className="text-sm muted hover:text-brand-500 inline-flex items-center gap-1">
          <ArrowLeft size={14} /> Back to briefs
        </Link>
        <div className="mt-3 flex items-center gap-2">
          <Briefcase className="text-brand-500" size={22} />
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight">Post a hiring brief</h1>
        </div>
        <p className="muted mt-3">
          Tell creators what you need. Most briefs get their first proposal in under 24 hours.
        </p>
      </FadeIn>

      <form onSubmit={submit} className="mt-8 space-y-6">
        <Field label="Title" hint="One-line summary creators will see first">
          <input
            type="text" value={form.title} onChange={setField('title')}
            required minLength={3} maxLength={140} className="input"
            placeholder="e.g. Need 6 reels for new vegan restaurant launch"
          />
        </Field>

        <Field label="Brief" hint="Markdown supported. Be specific about scope, tone, and what success looks like.">
          <textarea
            value={form.brief} onChange={setField('brief')}
            required minLength={10} maxLength={8000} rows={10} className="input font-mono text-sm"
            placeholder="## Background&#10;&#10;...&#10;&#10;## What we need&#10;&#10;..."
          />
        </Field>

        <div className="grid md:grid-cols-2 gap-5">
          <Field label="Industry">
            <select value={form.industry} onChange={setField('industry')} className="input capitalize">
              {INDUSTRIES.map((i) => <option key={i} value={i}>{i.replace(/-/g, ' ')}</option>)}
            </select>
          </Field>
          <Field label="Visibility">
            <select value={form.visibility} onChange={setField('visibility')} className="input">
              <option value="public">Public — any creator can apply</option>
              <option value="private">Private — invited creators only</option>
            </select>
          </Field>
          <Field label="Budget min (INR ₹)">
            <input type="number" step="500" min="0" value={form.budgetMin} onChange={setField('budgetMin')} className="input" />
          </Field>
          <Field label="Budget max (INR ₹)">
            <input type="number" step="500" min="0" value={form.budgetMax} onChange={setField('budgetMax')} className="input" />
          </Field>
          <Field label="Deadline (optional)">
            <input type="date" value={form.deadline} onChange={setField('deadline')} className="input" />
          </Field>
        </div>

        <Field label="Expected deliverables" hint="What concrete outputs do you want?">
          <div className="space-y-2">
            {deliverables.length > 0 && (
              <ul className="card divide-y divide-[rgb(var(--border))]">
                {deliverables.map((d, i) => (
                  <li key={i} className="px-4 py-2 flex items-center gap-3 text-sm">
                    <span className="flex-1 truncate">{d.label}</span>
                    {d.type && <span className="chip text-xs">{d.type}</span>}
                    <button type="button" onClick={() => removeDeliverable(i)} className="btn-ghost p-1.5" aria-label="Remove">
                      <X size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <div className="card p-3 grid md:grid-cols-[1fr_auto_auto] gap-2 items-end">
              <input
                type="text"
                placeholder="Deliverable label (e.g. Hero walkthrough video)"
                value={newDeliverable.label}
                onChange={(e) => setNewDeliverable((d) => ({ ...d, label: e.target.value }))}
                className="input"
              />
              <input
                type="text"
                placeholder="Type (e.g. video, reel)"
                value={newDeliverable.type}
                onChange={(e) => setNewDeliverable((d) => ({ ...d, type: e.target.value }))}
                className="input md:w-40"
              />
              <button type="button" onClick={addDeliverable} className="btn-outline">
                <Plus size={14} /> Add
              </button>
            </div>
          </div>
        </Field>

        <div className="card p-4 bg-brand-500/5 border-brand-500/30 text-sm flex gap-3">
          <Info size={18} className="text-brand-500 shrink-0 mt-0.5" />
          <div>
            <div className="font-medium">After posting</div>
            <div className="muted mt-1">
              Creators can submit proposals immediately. You review proposals, pick one, then fund
              milestones in escrow. Funds release only when you approve each milestone — and AdHive AI
              takes 15% from creators.
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={submitting} className="btn-primary px-6 py-3">
            {submitting ? <Loader2 size={16} className="animate-spin" /> : <Briefcase size={16} />}
            {submitting ? 'Posting…' : 'Post brief'}
          </button>
          <Link href="/hire" className="btn-outline px-6 py-3">Cancel</Link>
        </div>
      </form>
    </main>
  );
}

function Field({
  label, hint, children,
}: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="text-sm font-medium mb-1.5">{label}</div>
      {hint && <div className="text-xs muted mb-1.5">{hint}</div>}
      {children}
    </label>
  );
}
