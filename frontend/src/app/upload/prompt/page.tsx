'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2, Wand2, Bot, ArrowLeft, Info } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { FadeIn } from '@/components/Motion';

const TOOLS = [
  { value: 'chatgpt', label: 'ChatGPT' },
  { value: 'midjourney', label: 'Midjourney' },
  { value: 'kling', label: 'Kling AI' },
  { value: 'runway', label: 'Runway' },
  { value: 'canva-ai', label: 'Canva AI' },
  { value: 'sora', label: 'Sora' },
  { value: 'other', label: 'Other' },
];

const CATEGORIES = [
  { value: 'image', label: 'Image prompt' },
  { value: 'video', label: 'Video prompt' },
  { value: 'copy', label: 'Ad copy prompt' },
  { value: 'hashtags', label: 'Hashtag / caption' },
  { value: 'storyboard', label: 'Storyboard' },
];

const INDUSTRIES = [
  'general', 'healthcare', 'restaurant', 'real-estate', 'fashion',
  'social-media', 'fitness', 'salon-spa', 'local-business', 'ecommerce',
  'education', 'finance', 'travel',
];

const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'];
const LICENSES = ['personal', 'commercial', 'extended'];

export default function UploadPromptPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    tool: 'midjourney',
    category: 'image',
    industry: 'general',
    difficulty: 'intermediate',
    tags: '',
    promptText: '',
    previewText: '',
    price: '9.00',
    license: 'commercial',
    exampleUrls: '', // optional, comma-separated URLs
  });

  useEffect(() => {
    if (user === null) router.replace('/login?next=/upload/prompt');
  }, [user, router]);

  // Auto-fill previewText with the first 60 chars when promptText is typed
  useEffect(() => {
    if (form.promptText && !form.previewText) {
      const auto = form.promptText.slice(0, 60).trim() + '...';
      setForm((f) => ({ ...f, previewText: auto }));
    }
  }, [form.promptText, form.previewText]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.promptText || form.promptText.length < 10) return toast.error('Prompt text must be at least 10 characters');
    if (!form.title || form.title.length < 3) return toast.error('Title is too short');

    setSubmitting(true);
    try {
      const exampleOutputs = form.exampleUrls
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter(Boolean)
        .map((url) => ({ url, type: 'image' as const }));

      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        tool: form.tool,
        category: form.category,
        industry: form.industry,
        difficulty: form.difficulty,
        tags: form.tags.split(',').map((t) => t.trim()).filter(Boolean),
        promptText: form.promptText.trim(),
        previewText: form.previewText.trim() || undefined,
        price: Math.round(parseFloat(form.price || '0') * 100),
        license: form.license,
        exampleOutputs,
      };
      const { data } = await api.post('/prompts', payload);
      toast.success(
        user?.role === 'admin'
          ? 'Published.'
          : 'Submitted for review — you\'ll see it once approved.'
      );
      router.push(`/prompts/${data.prompt.slug}`);
    } catch (err) {
      toast.error(errorMessage(err, 'Could not submit prompt'));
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
        <Link href="/prompts" className="text-sm muted hover:text-brand-500 inline-flex items-center gap-1">
          <ArrowLeft size={14} /> Back to prompts
        </Link>
        <div className="mt-3 flex items-center gap-2">
          <Wand2 className="text-brand-500" size={22} />
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight">Submit a prompt</h1>
        </div>
        <p className="muted mt-3">
          Earn 85% on every sale. Submissions are reviewed within 24 hours.
        </p>
      </FadeIn>

      <form onSubmit={submit} className="mt-8 space-y-6">
        <Field label="Title" hint="What does the prompt produce?">
          <input
            type="text"
            value={form.title}
            onChange={set('title')}
            required
            minLength={3}
            maxLength={140}
            className="input"
            placeholder="e.g. Midjourney v7 — Cinematic Healthcare Carousel"
          />
        </Field>

        <Field label="Description" hint="Why does this prompt work? Who is it for?">
          <textarea
            value={form.description}
            onChange={set('description')}
            rows={3}
            maxLength={1000}
            className="input"
            placeholder="Two-sentence pitch shown on the listing card and detail page."
          />
        </Field>

        <div className="grid md:grid-cols-2 gap-5">
          <Field label="AI tool">
            <select value={form.tool} onChange={set('tool')} className="input">
              {TOOLS.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </Field>
          <Field label="Category">
            <select value={form.category} onChange={set('category')} className="input">
              {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </Field>
          <Field label="Industry">
            <select value={form.industry} onChange={set('industry')} className="input capitalize">
              {INDUSTRIES.map((i) => <option key={i} value={i}>{i.replace(/-/g, ' ')}</option>)}
            </select>
          </Field>
          <Field label="Difficulty">
            <select value={form.difficulty} onChange={set('difficulty')} className="input capitalize">
              {DIFFICULTIES.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </Field>
        </div>

        <Field label="Prompt text" hint="The full prompt — buyers see this only after purchase.">
          <textarea
            value={form.promptText}
            onChange={set('promptText')}
            required
            minLength={10}
            maxLength={8000}
            rows={8}
            className="input font-mono text-sm"
            placeholder='e.g. "A neon-lit ramen shop at golden hour, steam rising from bowls, --ar 9:16 --v 7..."'
          />
        </Field>

        <Field label="Preview text" hint="The teaser shown to non-buyers. Leave blank to auto-truncate.">
          <input
            type="text"
            value={form.previewText}
            onChange={set('previewText')}
            maxLength={600}
            className="input font-mono text-sm"
            placeholder="First sentence of the prompt + ..."
          />
        </Field>

        <div className="grid md:grid-cols-3 gap-5">
          <Field label="Price (INR ₹)">
            <input
              type="number"
              step="0.50"
              min="0"
              value={form.price}
              onChange={set('price')}
              className="input"
            />
          </Field>
          <Field label="License">
            <select value={form.license} onChange={set('license')} className="input capitalize">
              {LICENSES.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </Field>
          <Field label="Tags" hint="comma-separated">
            <input
              type="text"
              value={form.tags}
              onChange={set('tags')}
              className="input"
              placeholder="cinematic, restaurant, reel"
            />
          </Field>
        </div>

        <Field label="Example output URLs (optional)" hint="Comma- or newline-separated. Shown to buyers as samples.">
          <textarea
            value={form.exampleUrls}
            onChange={set('exampleUrls')}
            rows={2}
            className="input text-sm"
            placeholder="https://images.unsplash.com/photo-... , https://..."
          />
        </Field>

        <div className="card p-4 bg-brand-500/5 border-brand-500/30 text-sm flex gap-3">
          <Info size={18} className="text-brand-500 shrink-0 mt-0.5" />
          <div>
            <div className="font-medium">After submitting</div>
            <div className="muted mt-1">
              Your prompt enters the moderation queue. Approved prompts appear on{' '}
              <Link href="/prompts" className="text-brand-500 hover:underline">/prompts</Link>{' '}
              and start earning immediately. You'll keep 85% of every sale.
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={submitting} className="btn-primary px-6 py-3">
            {submitting ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />}
            {submitting ? 'Submitting…' : 'Submit for review'}
          </button>
          <Link href="/prompts" className="btn-outline px-6 py-3">Cancel</Link>
        </div>
      </form>
    </main>
  );
}

function Field({
  label,
  hint,
  children,
}: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="text-sm font-medium mb-1.5">{label}</div>
      {hint && <div className="text-xs muted mb-1.5">{hint}</div>}
      {children}
    </label>
  );
}
