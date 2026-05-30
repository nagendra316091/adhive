'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, errorMessage } from '@/lib/api';
import toast from 'react-hot-toast';
import type { Category } from '@/types';
import { useAuth } from '@/store/auth';
import { Loader2, Upload as UploadIcon } from 'lucide-react';

const TYPES = ['image', 'video', 'reel', 'poster', 'canva', 'psd', 'zip', 'ai-prompt-pack', 'campaign'];
const INDUSTRIES = ['general', 'healthcare', 'restaurant', 'real-estate', 'fashion', 'social-media', 'ai-generated', 'ecommerce', 'fitness', 'education', 'finance', 'travel'];
const LICENSES = ['personal', 'commercial', 'extended', 'exclusive'];

export default function UploadPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: '', description: '', category: '', industry: 'general', type: 'image',
    tags: '', price: '19.00', license: 'commercial', accessTier: 'paid',
    isAiGenerated: false,
  });
  const [previews, setPreviews] = useState<File[]>([]);
  const [assets, setAssets] = useState<File[]>([]);

  useEffect(() => {
    if (user === null) router.replace('/login?next=/upload');
    api.get('/categories').then(({ data }) => setCategories(data.items));
  }, [user, router]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previews.length) return toast.error('At least 1 preview image required');
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)));
      // Convert dollars to cents
      fd.set('price', String(Math.round(parseFloat(form.price || '0') * 100)));
      previews.forEach((f) => fd.append('previews', f));
      assets.forEach((f) => fd.append('assets', f));
      await api.post('/ads', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Submitted for review');
      router.push('/dashboard?tab=mine');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-10 max-w-3xl">
      <h1 className="font-display text-4xl font-bold">Upload an ad</h1>
      <p className="muted mt-1">Your submission goes through a brief review before going live.</p>

      <form onSubmit={submit} className="card p-6 mt-8 space-y-5">
        <Field label="Title">
          <input className="input" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        </Field>
        <Field label="Description">
          <textarea className="input min-h-32" required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        </Field>

        <div className="grid sm:grid-cols-2 gap-4">
          <Field label="Category">
            <select className="input" required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option value="">Select…</option>
              {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Industry">
            <select className="input" value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })}>
              {INDUSTRIES.map((i) => <option key={i}>{i}</option>)}
            </select>
          </Field>
          <Field label="Type">
            <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {TYPES.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="License">
            <select className="input" value={form.license} onChange={(e) => setForm({ ...form, license: e.target.value })}>
              {LICENSES.map((l) => <option key={l}>{l}</option>)}
            </select>
          </Field>
          <Field label="Price (INR ₹)">
            <input className="input" type="number" step="0.01" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
          </Field>
          <Field label="Tags (comma-separated)">
            <input className="input" placeholder="fashion, reel, hook" value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
          </Field>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.isAiGenerated} onChange={(e) => setForm({ ...form, isAiGenerated: e.target.checked })} />
          This ad is AI-generated
        </label>

        <FileField label="Preview images (public)" hint="Up to 8. First image is the cover." onChange={setPreviews} accept="image/*" multiple />
        <FileField label="Source/editable files (locked to buyers)" hint="ZIP, PSD, video, or any source assets." onChange={setAssets} multiple />

        <button className="btn-primary" disabled={submitting}>
          {submitting ? <Loader2 size={16} className="animate-spin" /> : <UploadIcon size={16} />} Submit for review
        </button>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

function FileField({
  label, hint, onChange, accept, multiple,
}: {
  label: string; hint?: string; onChange: (files: File[]) => void; accept?: string; multiple?: boolean;
}) {
  const [names, setNames] = useState<string[]>([]);
  return (
    <div>
      <span className="text-sm font-medium">{label}</span>
      {hint && <p className="text-xs muted mb-2">{hint}</p>}
      <label className="block cursor-pointer card border-dashed text-center p-6 hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition">
        <UploadIcon className="mx-auto muted" />
        <p className="text-sm mt-2">{names.length ? `${names.length} file(s) selected` : 'Click to choose files'}</p>
        <input
          type="file"
          accept={accept}
          multiple={multiple}
          hidden
          onChange={(e) => {
            const files = Array.from(e.target.files || []);
            setNames(files.map((f) => f.name));
            onChange(files);
          }}
        />
      </label>
    </div>
  );
}
