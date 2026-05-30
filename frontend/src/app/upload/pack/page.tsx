'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2, Package, ArrowLeft, Info, Plus, X, FileText, Wand2, Image as ImageIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { FadeIn } from '@/components/Motion';
import type { Ad, AIPrompt } from '@/types';

const INDUSTRIES = [
  'general', 'healthcare', 'restaurant', 'real-estate', 'fashion',
  'social-media', 'fitness', 'salon-spa', 'local-business', 'ecommerce',
  'education', 'finance', 'travel', 'ai-generated',
];

const LICENSES = ['personal', 'commercial', 'extended'];

type FileItem = {
  kind: 'file';
  label: string;
  fileUrl: string;
  fileType: 'image' | 'video' | 'document' | 'archive' | 'other';
};

type RefItem = {
  kind: 'ad' | 'prompt';
  refId: string;
  label: string;
};

type DraftItem = FileItem | RefItem;

export default function UploadPackPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    industry: 'healthcare',
    coverImage: 'https://picsum.photos/seed/my-new-pack/1200/800',
    price: '39.00',
    license: 'commercial',
  });
  const [items, setItems] = useState<DraftItem[]>([]);
  const [myAds, setMyAds] = useState<Ad[]>([]);
  const [myPrompts, setMyPrompts] = useState<AIPrompt[]>([]);
  const [newFile, setNewFile] = useState<FileItem>({
    kind: 'file', label: '', fileUrl: '', fileType: 'image',
  });

  useEffect(() => {
    if (user === null) router.replace('/login?next=/upload/pack');
  }, [user, router]);

  // Load the user's own approved ads + prompts so they can pick from them.
  useEffect(() => {
    if (!user) return;
    api.get(`/ads?creator=${user._id}&limit=60`).then(({ data }) => setMyAds(data.items || []));
    api.get(`/prompts?creator=${user._id}&limit=60`).then(({ data }) => setMyPrompts(data.items || []));
  }, [user]);

  const setField = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const togglePromptItem = (p: AIPrompt) => {
    setItems((cur) => {
      const exists = cur.find((it) => it.kind === 'prompt' && it.refId === p._id);
      if (exists) return cur.filter((it) => !(it.kind === 'prompt' && it.refId === p._id));
      return [...cur, { kind: 'prompt', refId: p._id, label: p.title }];
    });
  };

  const toggleAdItem = (a: Ad) => {
    setItems((cur) => {
      const exists = cur.find((it) => it.kind === 'ad' && it.refId === a._id);
      if (exists) return cur.filter((it) => !(it.kind === 'ad' && it.refId === a._id));
      return [...cur, { kind: 'ad', refId: a._id, label: a.title }];
    });
  };

  const addFile = () => {
    if (!newFile.label || !newFile.fileUrl) {
      toast.error('File needs both a label and a URL');
      return;
    }
    setItems((cur) => [...cur, { ...newFile }]);
    setNewFile({ kind: 'file', label: '', fileUrl: '', fileType: 'image' });
  };

  const removeItem = (idx: number) => {
    setItems((cur) => cur.filter((_, i) => i !== idx));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return toast.error('Add at least one item');
    if (!form.title || form.title.length < 3) return toast.error('Title is too short');
    if (!form.coverImage) return toast.error('A cover image URL is required');

    setSubmitting(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        industry: form.industry,
        coverImage: form.coverImage.trim(),
        price: Math.round(parseFloat(form.price || '0') * 100),
        license: form.license,
        items,
      };
      const { data } = await api.post('/packs', payload);
      toast.success(
        user?.role === 'admin' ? 'Published.' : 'Submitted for review — you\'ll see it once approved.'
      );
      router.push(`/packs/${data.pack.slug}`);
    } catch (err) {
      toast.error(errorMessage(err, 'Could not submit pack'));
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
    <main className="container py-12 max-w-4xl">
      <FadeIn>
        <Link href="/packs" className="text-sm muted hover:text-brand-500 inline-flex items-center gap-1">
          <ArrowLeft size={14} /> Back to packs
        </Link>
        <div className="mt-3 flex items-center gap-2">
          <Package className="text-brand-500" size={22} />
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight">Build a pack</h1>
        </div>
        <p className="muted mt-3">
          Bundle existing prompts + ads, plus raw files, into one downloadable kit. You set the price.
        </p>
      </FadeIn>

      <form onSubmit={submit} className="mt-8 space-y-8">
        {/* Pack metadata */}
        <section className="space-y-5">
          <h2 className="font-display text-lg font-bold">Pack details</h2>
          <Field label="Title">
            <input
              type="text"
              value={form.title}
              onChange={setField('title')}
              required minLength={3} maxLength={140}
              className="input"
              placeholder="e.g. Hospital Trust — 30-Day Patient Acquisition Kit"
            />
          </Field>
          <Field label="Description" hint="Why is this pack worth buying? Who is it for?">
            <textarea
              value={form.description}
              onChange={setField('description')}
              rows={3} maxLength={1000} className="input"
              placeholder="Two-sentence pitch shown on the listing card and detail page."
            />
          </Field>
          <div className="grid md:grid-cols-2 gap-5">
            <Field label="Industry">
              <select value={form.industry} onChange={setField('industry')} className="input capitalize">
                {INDUSTRIES.map((i) => <option key={i} value={i}>{i.replace(/-/g, ' ')}</option>)}
              </select>
            </Field>
            <Field label="License">
              <select value={form.license} onChange={setField('license')} className="input capitalize">
                {LICENSES.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </Field>
            <Field label="Price (INR ₹)">
              <input
                type="number" step="0.50" min="0"
                value={form.price} onChange={setField('price')}
                className="input"
              />
            </Field>
            <Field label="Cover image URL">
              <input
                type="url" value={form.coverImage} onChange={setField('coverImage')}
                required className="input" placeholder="https://..."
              />
            </Field>
          </div>
        </section>

        {/* Items builder */}
        <section className="space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">Items in pack</h2>
            <div className="text-sm muted">{items.length} selected</div>
          </div>

          {items.length > 0 && (
            <ul className="card divide-y divide-[rgb(var(--border))]">
              {items.map((it, idx) => {
                const Icon = it.kind === 'prompt' ? Wand2 : it.kind === 'ad' ? ImageIcon : FileText;
                return (
                  <li key={idx} className="px-4 py-3 flex items-center gap-3 text-sm">
                    <Icon size={16} className="text-brand-500 shrink-0" />
                    <span className="flex-1 truncate">{it.label}</span>
                    <span className="chip text-xs capitalize">{it.kind}</span>
                    <button type="button" onClick={() => removeItem(idx)} className="btn-ghost p-1.5" aria-label="Remove">
                      <X size={14} />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Pick from my AI prompts */}
          {myPrompts.length > 0 && (
            <div>
              <div className="text-sm font-medium mb-2 flex items-center gap-2">
                <Wand2 size={14} /> From your AI prompts ({myPrompts.length})
              </div>
              <div className="grid md:grid-cols-2 gap-2 max-h-64 overflow-auto">
                {myPrompts.map((p) => {
                  const picked = items.some((it) => it.kind === 'prompt' && it.refId === p._id);
                  return (
                    <button
                      key={p._id} type="button"
                      onClick={() => togglePromptItem(p)}
                      className={`card p-3 text-left text-sm transition ${
                        picked ? 'border-brand-500 bg-brand-500/5' : 'hover:border-brand-500/40'
                      }`}
                    >
                      <div className="font-medium truncate">{p.title}</div>
                      <div className="text-xs muted capitalize">{p.tool} · {p.industry}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Pick from my ads */}
          {myAds.length > 0 && (
            <div>
              <div className="text-sm font-medium mb-2 flex items-center gap-2">
                <ImageIcon size={14} /> From your ads ({myAds.length})
              </div>
              <div className="grid md:grid-cols-2 gap-2 max-h-64 overflow-auto">
                {myAds.map((a) => {
                  const picked = items.some((it) => it.kind === 'ad' && it.refId === a._id);
                  return (
                    <button
                      key={a._id} type="button"
                      onClick={() => toggleAdItem(a)}
                      className={`card p-3 text-left text-sm transition ${
                        picked ? 'border-brand-500 bg-brand-500/5' : 'hover:border-brand-500/40'
                      }`}
                    >
                      <div className="font-medium truncate">{a.title}</div>
                      <div className="text-xs muted capitalize">{a.type} · {a.industry}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Add raw file URLs */}
          <div>
            <div className="text-sm font-medium mb-2 flex items-center gap-2">
              <FileText size={14} /> Add a raw file URL
            </div>
            <div className="card p-4 space-y-3">
              <div className="grid md:grid-cols-2 gap-3">
                <input
                  type="text" placeholder="Label (e.g. Diwali poster)"
                  value={newFile.label}
                  onChange={(e) => setNewFile((f) => ({ ...f, label: e.target.value }))}
                  className="input"
                />
                <select
                  value={newFile.fileType}
                  onChange={(e) => setNewFile((f) => ({ ...f, fileType: e.target.value as FileItem['fileType'] }))}
                  className="input"
                >
                  <option value="image">Image</option>
                  <option value="video">Video</option>
                  <option value="document">Document</option>
                  <option value="archive">Archive (zip)</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <input
                type="url" placeholder="https://res.cloudinary.com/..."
                value={newFile.fileUrl}
                onChange={(e) => setNewFile((f) => ({ ...f, fileUrl: e.target.value }))}
                className="input"
              />
              <button type="button" onClick={addFile} className="btn-outline">
                <Plus size={14} /> Add file
              </button>
            </div>
          </div>
        </section>

        <div className="card p-4 bg-brand-500/5 border-brand-500/30 text-sm flex gap-3">
          <Info size={18} className="text-brand-500 shrink-0 mt-0.5" />
          <div>
            <div className="font-medium">After submitting</div>
            <div className="muted mt-1">
              Your pack enters moderation. Once approved, buyers can purchase and download all{' '}
              {items.length || 'N'} items in one transaction. You earn 85% of every sale.
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={submitting || items.length === 0} className="btn-primary px-6 py-3">
            {submitting ? <Loader2 size={16} className="animate-spin" /> : <Package size={16} />}
            {submitting ? 'Submitting…' : 'Submit pack for review'}
          </button>
          <Link href="/packs" className="btn-outline px-6 py-3">Cancel</Link>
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
