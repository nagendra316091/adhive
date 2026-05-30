'use client';
import { useEffect, useState, useRef, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  Sparkles, MessageSquare, Hash, Video, Wand2, Image as ImageIcon,
  Send, Loader2, Copy, Check, Zap, BarChart3, Clock, ArrowRight, AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/store/auth';
import { FadeIn, Reveal } from '@/components/Motion';

type ToolKey = 'copy' | 'caption' | 'script' | 'enhance' | 'image';

const TOOLS: { key: ToolKey; label: string; description: string; icon: typeof MessageSquare; tone: string; bucket: 'copy' | 'image' }[] = [
  { key: 'copy',    label: 'Ad copy',         description: 'Hooks, body, and CTAs for paid ads',     icon: MessageSquare, tone: 'from-emerald-500 to-teal-600',   bucket: 'copy' },
  { key: 'caption', label: 'Captions & tags', description: 'IG captions + hashtag packs',            icon: Hash,          tone: 'from-amber-500 to-orange-600',   bucket: 'copy' },
  { key: 'script',  label: 'Reel script',     description: '30s vertical-video script + timestamps', icon: Video,         tone: 'from-pink-500 to-rose-600',      bucket: 'copy' },
  { key: 'enhance', label: 'Prompt enhancer', description: 'Rewrite your Midjourney/Sora prompt',    icon: Wand2,         tone: 'from-fuchsia-500 to-purple-600', bucket: 'copy' },
  { key: 'image',   label: 'Image / poster',  description: 'Generate ad imagery (Flux / SDXL)',      icon: ImageIcon,     tone: 'from-brand-500 to-emerald-600',  bucket: 'image' },
];

type Usage = {
  plan: string;
  copy: { used: number; cap: number };
  image: { used: number; cap: number };
  resetAt: string;
  providers: { text: 'openai' | 'mock'; image: 'replicate' | 'mock' };
};

type GenerationHistory = {
  _id: string;
  type: ToolKey;
  provider: string;
  model: string;
  output: any;
  costCents: number;
  tokensUsed: number;
  createdAt: string;
  promptUsed?: { _id: string; title: string; slug: string; tool: string };
};

export default function StudioPage() {
  return (
    <Suspense fallback={<main className="container py-32 text-center muted">Loading…</main>}>
      <StudioInner />
    </Suspense>
  );
}

function StudioInner() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTool = (searchParams.get('tool') as ToolKey) || 'copy';
  const initialPrompt = searchParams.get('prompt') || '';
  const initialPromptId = searchParams.get('promptId') || '';
  const initialPromptTitle = searchParams.get('promptTitle') || '';

  const [tool, setTool] = useState<ToolKey>(initialTool);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [history, setHistory] = useState<GenerationHistory[]>([]);
  const [output, setOutput] = useState<string>('');
  const [imageOutput, setImageOutput] = useState<{ url: string }[] | null>(null);
  const [generating, setGenerating] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [copied, setCopied] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // Form fields per tool
  const [copyForm, setCopyForm] = useState({ brand: '', product: '', tone: 'bold', length: 'short' });
  const [captionForm, setCaptionForm] = useState({ brand: '', niche: '', location: '', tone: 'professional' });
  const [scriptForm, setScriptForm] = useState({ topic: '', audience: '', duration: '30' });
  const [enhanceForm, setEnhanceForm] = useState({ prompt: initialPrompt, targetTool: 'Midjourney' });
  const [imageForm, setImageForm] = useState({ prompt: initialPrompt, style: 'cinematic', aspectRatio: '4:5', count: 1 });

  useEffect(() => {
    if (user === null) router.replace('/login?next=/studio');
  }, [user, router]);

  const loadUsageAndHistory = async () => {
    try {
      const [u, h] = await Promise.all([
        api.get<Usage>('/ai/usage'),
        api.get<{ items: GenerationHistory[] }>('/ai/history'),
      ]);
      setUsage(u.data);
      setHistory(h.data.items);
    } catch {/* ignore in case logged out */}
  };

  useEffect(() => {
    if (user) loadUsageAndHistory();
  }, [user]);

  const currentTool = TOOLS.find((t) => t.key === tool)!;

  async function runStreaming(payload: any) {
    setStreaming(true);
    setOutput('');
    setImageOutput(null);
    const token = typeof window !== 'undefined' ? localStorage.getItem('adhive_token') : null;
    abortRef.current?.abort();
    abortRef.current = new AbortController();
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'}/ai/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ type: tool, ...payload, promptId: initialPromptId || undefined }),
        signal: abortRef.current.signal,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: `HTTP ${res.status}` }));
        throw new Error(err.message || 'Stream failed');
      }
      const reader = res.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      // Read until done. SSE frames are separated by '\n\n'.
      // We accept `data: {chunk}` and `event: done\ndata: {meta}`.
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split('\n\n');
        buffer = frames.pop() || '';
        for (const f of frames) {
          if (!f.trim()) continue;
          if (f.startsWith('event: done')) continue; // we don't need the meta in UI
          if (f.startsWith('event: error')) {
            const dataLine = f.split('\n').find((l) => l.startsWith('data: '));
            if (dataLine) {
              const err = JSON.parse(dataLine.slice(6));
              throw new Error(err.message || 'Stream error');
            }
          }
          const dataLine = f.split('\n').find((l) => l.startsWith('data: '));
          if (!dataLine) continue;
          try {
            const json = JSON.parse(dataLine.slice(6));
            if (json.chunk) setOutput((prev) => prev + json.chunk);
          } catch {/* skip malformed frames */}
        }
      }
    } catch (e: any) {
      if (e.name !== 'AbortError') toast.error(e.message || 'Generation failed');
    } finally {
      setStreaming(false);
      loadUsageAndHistory();
    }
  }

  async function runImage() {
    if (!imageForm.prompt) return toast.error('Prompt required');
    setGenerating(true);
    setOutput('');
    setImageOutput(null);
    try {
      const { data } = await api.post('/ai/image', { ...imageForm, promptId: initialPromptId || undefined });
      setImageOutput(data.output.images);
      toast.success(`${data.output.images.length} image${data.output.images.length > 1 ? 's' : ''} ready`);
      loadUsageAndHistory();
    } catch (e) {
      toast.error(errorMessage(e, 'Image generation failed'));
    } finally {
      setGenerating(false);
    }
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (tool === 'image') return runImage();
    const payload =
      tool === 'copy' ? copyForm :
      tool === 'caption' ? captionForm :
      tool === 'script' ? scriptForm :
      enhanceForm;
    runStreaming(payload);
  };

  const copy = () => {
    if (!output) return;
    navigator.clipboard.writeText(output);
    setCopied(true);
    toast.success('Copied');
    setTimeout(() => setCopied(false), 1500);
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
    <main className="container py-10 max-w-7xl">
      <FadeIn>
        <div className="flex items-center gap-2 mb-2">
          <Sparkles className="text-brand-500" size={22} />
          <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight">AI Studio</h1>
        </div>
        <p className="muted">
          Generate ad copy, captions, scripts, prompts, and imagery. Powered by{' '}
          <span className="text-brand-600 dark:text-brand-400 font-medium">
            {usage?.providers.text === 'openai' ? 'OpenAI' : 'mock (dev)'}
          </span>{' '}
          for text and{' '}
          <span className="text-brand-600 dark:text-brand-400 font-medium">
            {usage?.providers.image === 'replicate' ? 'Replicate' : 'mock (dev)'}
          </span>{' '}
          for images.
        </p>
        {initialPromptTitle && (
          <div className="mt-4 card p-4 bg-brand-500/5 border-brand-500/30 flex items-start gap-3">
            <Wand2 size={18} className="text-brand-500 shrink-0 mt-0.5" />
            <div className="text-sm">
              <div className="font-medium">Running with prompt: {initialPromptTitle}</div>
              <div className="muted">
                The studio is using your unlocked prompt as the system instruction.
              </div>
            </div>
          </div>
        )}
      </FadeIn>

      {/* Tool picker */}
      <div className="mt-8 grid grid-cols-2 md:grid-cols-5 gap-3">
        {TOOLS.map((t) => {
          const Icon = t.icon;
          const active = tool === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTool(t.key)}
              className={`card p-4 text-left transition ${active ? 'ring-2 ring-brand-500 border-brand-500/60' : 'hover:border-brand-500/40'}`}
            >
              <div className={`h-9 w-9 rounded-lg bg-gradient-to-br ${t.tone} grid place-items-center text-white mb-3`}>
                <Icon size={16} />
              </div>
              <div className="font-medium text-sm">{t.label}</div>
              <div className="muted text-xs mt-0.5 line-clamp-2">{t.description}</div>
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid lg:grid-cols-5 gap-6">
        {/* Input + Output (3 cols) */}
        <div className="lg:col-span-3 space-y-5">
          <form onSubmit={submit} className="card p-5 space-y-4">
            <div className="text-xs uppercase tracking-widest muted mb-1">Input</div>

            {tool === 'copy' && (
              <div className="grid grid-cols-2 gap-3">
                <FieldInput label="Brand" value={copyForm.brand} onChange={(v) => setCopyForm({ ...copyForm, brand: v })} placeholder="e.g. AdHive AI" />
                <FieldInput label="Product" value={copyForm.product} onChange={(v) => setCopyForm({ ...copyForm, product: v })} placeholder="e.g. Prompt marketplace" />
                <FieldSelect label="Tone" value={copyForm.tone} onChange={(v) => setCopyForm({ ...copyForm, tone: v })} options={['bold', 'professional', 'playful', 'urgent', 'warm']} />
                <FieldSelect label="Length" value={copyForm.length} onChange={(v) => setCopyForm({ ...copyForm, length: v })} options={['short', 'medium', 'long']} />
              </div>
            )}

            {tool === 'caption' && (
              <div className="grid grid-cols-2 gap-3">
                <FieldInput label="Brand" value={captionForm.brand} onChange={(v) => setCaptionForm({ ...captionForm, brand: v })} placeholder="e.g. Solovera" />
                <FieldInput label="Niche / topic" value={captionForm.niche} onChange={(v) => setCaptionForm({ ...captionForm, niche: v })} placeholder="e.g. salon brand" />
                <FieldInput label="Location" value={captionForm.location} onChange={(v) => setCaptionForm({ ...captionForm, location: v })} placeholder="e.g. Brooklyn" />
                <FieldSelect label="Tone" value={captionForm.tone} onChange={(v) => setCaptionForm({ ...captionForm, tone: v })} options={['professional', 'warm', 'playful', 'bold']} />
              </div>
            )}

            {tool === 'script' && (
              <div className="space-y-3">
                <FieldInput label="Topic" value={scriptForm.topic} onChange={(v) => setScriptForm({ ...scriptForm, topic: v })} placeholder="e.g. 3 ad mistakes to avoid in 2026" />
                <div className="grid grid-cols-2 gap-3">
                  <FieldInput label="Audience" value={scriptForm.audience} onChange={(v) => setScriptForm({ ...scriptForm, audience: v })} placeholder="e.g. solo founders" />
                  <FieldSelect label="Duration" value={scriptForm.duration} onChange={(v) => setScriptForm({ ...scriptForm, duration: v })} options={['15', '30', '60', '90']} />
                </div>
              </div>
            )}

            {tool === 'enhance' && (
              <div className="space-y-3">
                <FieldTextarea label="Raw prompt" value={enhanceForm.prompt} onChange={(v) => setEnhanceForm({ ...enhanceForm, prompt: v })} rows={5} placeholder="A futuristic studio with neon lighting..." />
                <FieldSelect label="Target tool" value={enhanceForm.targetTool} onChange={(v) => setEnhanceForm({ ...enhanceForm, targetTool: v })} options={['Midjourney', 'ChatGPT', 'Kling AI', 'Runway', 'Canva AI', 'Sora']} />
              </div>
            )}

            {tool === 'image' && (
              <div className="space-y-3">
                <FieldTextarea label="Prompt" value={imageForm.prompt} onChange={(v) => setImageForm({ ...imageForm, prompt: v })} rows={4} placeholder="A modern dental clinic exterior at golden hour..." />
                <div className="grid grid-cols-3 gap-3">
                  <FieldSelect label="Style" value={imageForm.style} onChange={(v) => setImageForm({ ...imageForm, style: v })} options={['cinematic', 'editorial', 'photoreal', 'minimal', 'illustration']} />
                  <FieldSelect label="Aspect" value={imageForm.aspectRatio} onChange={(v) => setImageForm({ ...imageForm, aspectRatio: v })} options={['1:1', '4:5', '9:16', '16:9']} />
                  <FieldSelect label="Count" value={String(imageForm.count)} onChange={(v) => setImageForm({ ...imageForm, count: Number(v) })} options={['1', '2', '4']} />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={generating || streaming}
              className="btn-primary w-full py-3"
            >
              {(generating || streaming) ? (
                <Loader2 size={16} className="animate-spin" />
              ) : (
                <Zap size={16} />
              )}
              {generating || streaming ? 'Generating…' : `Generate ${currentTool.label.toLowerCase()}`}
            </button>
          </form>

          {/* Output */}
          {(output || imageOutput || streaming) && (
            <div className="card overflow-hidden">
              <div className="px-5 py-3 border-b border-[rgb(var(--border))] flex items-center justify-between">
                <div className="text-xs uppercase tracking-widest muted">Output</div>
                {output && (
                  <button onClick={copy} className="btn-ghost text-xs">
                    {copied ? <Check size={12} /> : <Copy size={12} />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                )}
              </div>
              <div className="p-5">
                {output && (
                  <pre className="whitespace-pre-wrap font-mono text-sm leading-relaxed">
                    {output}
                    {streaming && <span className="inline-block w-2 h-4 bg-brand-500 animate-pulse ml-1 align-middle" />}
                  </pre>
                )}
                {imageOutput && (
                  <div className="grid grid-cols-2 gap-3">
                    {imageOutput.map((img, i) => (
                      <a key={i} href={img.url} target="_blank" rel="noreferrer" className="block relative aspect-[4/5] rounded-xl overflow-hidden border border-[rgb(var(--border))] group">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={img.url} alt="Generated" className="w-full h-full object-cover group-hover:scale-105 transition" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sidebar: usage + history (2 cols) */}
        <aside className="lg:col-span-2 space-y-5">
          {usage && (
            <Reveal>
              <div className="card p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-xs uppercase tracking-widest muted">Your usage</div>
                  <span className="chip capitalize">{usage.plan}</span>
                </div>
                <UsageBar label="Text generations" used={usage.copy.used} cap={usage.copy.cap} />
                <UsageBar label="Image generations" used={usage.image.used} cap={usage.image.cap} />
                <div className="text-xs muted mt-3 flex items-center gap-1">
                  <Clock size={11} />
                  Resets {new Date(usage.resetAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </div>
                {usage.plan === 'free' && (
                  <Link href="/pricing" className="btn-outline w-full mt-4 text-sm">
                    <Sparkles size={12} /> Upgrade for more
                  </Link>
                )}
              </div>
            </Reveal>
          )}

          {history.length > 0 && (
            <Reveal delay={0.1}>
              <div className="card overflow-hidden">
                <div className="px-5 py-3 border-b border-[rgb(var(--border))] flex items-center gap-2 text-xs uppercase tracking-widest muted">
                  <BarChart3 size={12} /> Recent generations
                </div>
                <ul className="divide-y divide-[rgb(var(--border))] max-h-96 overflow-auto">
                  {history.map((g) => (
                    <li key={g._id} className="px-5 py-3 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="chip text-xs capitalize">{g.type}</span>
                          <span className="muted text-xs truncate">
                            {new Date(g.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <span className="text-xs muted">{g.provider}</span>
                      </div>
                      {g.promptUsed && (
                        <Link href={`/prompts/${g.promptUsed.slug}`} className="text-xs text-brand-500 hover:underline truncate block mt-1">
                          via {g.promptUsed.title}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          )}
        </aside>
      </div>
    </main>
  );
}

function FieldInput({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="block">
      <div className="text-xs font-medium mb-1">{label}</div>
      <input type="text" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="input" />
    </label>
  );
}

function FieldTextarea({ label, value, onChange, rows, placeholder }: { label: string; value: string; onChange: (v: string) => void; rows?: number; placeholder?: string }) {
  return (
    <label className="block">
      <div className="text-xs font-medium mb-1">{label}</div>
      <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={rows || 3} placeholder={placeholder} className="input font-mono text-sm" />
    </label>
  );
}

function FieldSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[] }) {
  return (
    <label className="block">
      <div className="text-xs font-medium mb-1">{label}</div>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="input capitalize">
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </label>
  );
}

function UsageBar({ label, used, cap }: { label: string; used: number; cap: number }) {
  const pct = Math.min(100, (used / cap) * 100);
  const warn = pct > 80;
  return (
    <div className="mb-3 last:mb-0">
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="muted">{label}</span>
        <span className="font-medium">{used} / {cap}</span>
      </div>
      <div className="h-1.5 rounded-full bg-black/[0.06] dark:bg-white/[0.06] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${warn ? 'bg-rose-500' : 'bg-gradient-to-r from-brand-500 to-amber-500'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
