'use client';
// /dashboard/settings — minimal profile editor + verification.
//
// Fields kept tight: only what we actually need. Required fields are marked
// with *; everything else is implied optional (no "Optional" labels).
//
// Mandatory for "complete profile": avatar, headline, bio, country.

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import {
  Loader2, Camera, Save, BadgeCheck, ShieldCheck, AlertCircle,
  Instagram, Linkedin, Globe, Check, X, ArrowRight,
} from 'lucide-react';
import { api, errorMessage } from '@/lib/api';
import { useAuth } from '@/store/auth';

const COUNTRIES = [
  { code: '', label: '— Select —' },
  { code: 'IN', label: 'India' }, { code: 'US', label: 'United States' },
  { code: 'GB', label: 'United Kingdom' }, { code: 'CA', label: 'Canada' },
  { code: 'AU', label: 'Australia' }, { code: 'DE', label: 'Germany' },
  { code: 'FR', label: 'France' }, { code: 'NL', label: 'Netherlands' },
  { code: 'SG', label: 'Singapore' }, { code: 'AE', label: 'UAE' },
  { code: 'BR', label: 'Brazil' }, { code: 'JP', label: 'Japan' },
  { code: 'OT', label: 'Other' },
];

const SOCIALS: { key: string; icon: any; placeholder: string }[] = [
  { key: 'website',   icon: Globe,     placeholder: 'Portfolio or website URL' },
  { key: 'instagram', icon: Instagram, placeholder: '@yourhandle' },
  { key: 'linkedin',  icon: Linkedin,  placeholder: 'linkedin.com/in/yourname' },
];

type Verif = {
  status: 'unsubmitted' | 'pending' | 'approved' | 'rejected';
  legalName?: string;
  country?: string;
  portfolioUrls?: string[];
  pitch?: string;
  rejectionReason?: string;
  reviewedAt?: string;
};

export default function SettingsPage() {
  const router = useRouter();
  const { user, setSession } = useAuth();
  const [loaded, setLoaded] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [verif, setVerif] = useState<Verif>({ status: 'unsubmitted' });

  const [form, setForm] = useState({
    name: '',
    headline: '',
    bio: '',
    city: '',
    pincode: '',
    country: '',
    socials: {} as Record<string, string>,
  });
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  const [vForm, setVForm] = useState({ legalName: '', portfolio: '' });
  const [submittingVerif, setSubmittingVerif] = useState(false);

  useEffect(() => {
    if (user === null) router.replace('/login?next=/dashboard/settings');
  }, [user, router]);

  useEffect(() => {
    if (!user) return;
    setForm({
      name: user.name || '',
      headline: user.headline || '',
      bio: user.bio || '',
      city: user.city || '',
      pincode: user.pincode || '',
      country: user.country || '',
      socials: (user.socials || {}) as any,
    });
    setLoaded(true);
    api.get<{ verification: Verif }>('/admin/verification/me')
      .then(({ data }) => {
        setVerif(data.verification);
        setVForm({
          legalName: data.verification.legalName || '',
          portfolio: data.verification.portfolioUrls?.[0] || '',
        });
      })
      .catch(() => {/* unsubmitted is fine */});
  }, [user]);

  const onAvatarPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) return toast.error('Image must be under 5 MB');
    setAvatarFile(f);
    setAvatarPreview(URL.createObjectURL(f));
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Name is required');
    setSavingProfile(true);
    try {
      const fd = new FormData();
      fd.append('name', form.name.trim());
      fd.append('headline', form.headline.trim());
      fd.append('bio', form.bio.trim());
      fd.append('city', form.city.trim());
      fd.append('pincode', form.pincode.trim());
      fd.append('country', form.country);
      fd.append('socials', JSON.stringify(form.socials));
      if (avatarFile) fd.append('avatar', avatarFile);
      const { data } = await api.put('/users/me', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      const token = typeof window !== 'undefined' ? localStorage.getItem('adhive_token') : null;
      if (token) setSession(token, data.user);
      setAvatarFile(null);
      setAvatarPreview(null);
      toast.success('Profile saved');
    } catch (err) {
      toast.error(errorMessage(err, 'Could not save profile'));
    } finally {
      setSavingProfile(false);
    }
  };

  const mandatory = useMemo(() => [
    { label: 'Name',     done: !!form.name.trim() },
    { label: 'Photo',    done: !!user?.avatar || !!avatarPreview },
    { label: 'Headline', done: form.headline.trim().length >= 3 },
    { label: 'Bio',      done: form.bio.trim().length >= 30 },
    { label: 'Country',  done: !!form.country },
  ], [form, user?.avatar, avatarPreview]);

  const doneCount = mandatory.filter((f) => f.done).length;
  const pct = Math.round((doneCount / mandatory.length) * 100);
  const profileComplete = doneCount === mandatory.length;

  const submitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileComplete) return toast.error('Complete your profile first');
    if (!vForm.legalName.trim()) return toast.error('Legal name is required');
    if (!vForm.portfolio.trim()) return toast.error('Portfolio link is required');
    setSubmittingVerif(true);
    try {
      const { data } = await api.post('/admin/verification/submit', {
        legalName: vForm.legalName.trim(),
        country: form.country,
        portfolioUrls: [vForm.portfolio.trim()],
      });
      setVerif(data.verification);
      toast.success('Submitted — admin will review shortly');
    } catch (err) {
      toast.error(errorMessage(err, 'Could not submit verification'));
    } finally {
      setSubmittingVerif(false);
    }
  };

  if (!loaded) {
    return (
      <main className="container py-32 flex items-center justify-center">
        <Loader2 className="animate-spin mr-2" size={20} />
        <span className="muted">Loading profile…</span>
      </main>
    );
  }

  const avatarSrc = avatarPreview || user?.avatar;

  return (
    <main className="container py-8 max-w-2xl space-y-5">
      {/* Header */}
      <div className="flex items-end justify-between gap-3 flex-wrap">
        <div>
          <h1 className="font-display text-3xl font-bold">Profile</h1>
          <p className="muted text-sm mt-1">Fields marked <span className="text-rose-500">*</span> are required.</p>
        </div>
        <Link href={`/creator/${user?._id}`} className="btn-outline text-sm">
          View public profile <ArrowRight size={14} />
        </Link>
      </div>

      <CompletionBar pct={pct} fields={mandatory} />

      {/* ── Profile card ──────────────────────────────────────────────── */}
      <form onSubmit={saveProfile} className="card p-6 space-y-5">
        {/* Avatar */}
        <div className="flex items-center gap-4">
          <div className="relative h-20 w-20 rounded-full overflow-hidden bg-gradient-to-br from-brand-500 to-purple-500 grid place-items-center text-white text-2xl font-bold shrink-0">
            {avatarSrc ? (
              <Image src={avatarSrc} alt="" fill sizes="80px" className="object-cover" />
            ) : (
              <span>{form.name?.[0]?.toUpperCase() || '?'}</span>
            )}
          </div>
          <div>
            <label className="btn-outline text-sm cursor-pointer">
              <Camera size={14} /> {avatarSrc ? 'Change photo' : 'Upload photo'}*
              <input type="file" accept="image/*" onChange={onAvatarPick} className="hidden" />
            </label>
            {avatarPreview && (
              <button
                type="button"
                onClick={() => { setAvatarFile(null); setAvatarPreview(null); }}
                className="btn-ghost text-xs text-rose-500 ml-2"
              >
                Discard
              </button>
            )}
          </div>
        </div>

        <Field label="Full name" required>
          <input
            className="input"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Your full name"
            required minLength={2} maxLength={80}
          />
        </Field>

        <Field label="Headline" required>
          <input
            className="input"
            value={form.headline}
            onChange={(e) => setForm({ ...form, headline: e.target.value })}
            placeholder="One line about what you do (e.g. Brand · Motion · Reels)"
            maxLength={120}
          />
        </Field>

        <Field label="Bio" required hint={`${form.bio.length}/500 · min 30`}>
          <textarea
            className="input min-h-[120px]"
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            placeholder="A short paragraph about who you are and what you create"
            maxLength={500}
          />
        </Field>

        <div className="grid sm:grid-cols-[1fr_140px] gap-4">
          <Field label="City">
            <input
              className="input"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              placeholder="Bengaluru"
              maxLength={80}
            />
          </Field>
          <Field label="Pincode">
            <input
              className="input"
              value={form.pincode}
              onChange={(e) => setForm({ ...form, pincode: e.target.value })}
              placeholder="560001"
              maxLength={12}
            />
          </Field>
        </div>

        <Field label="Country" required>
          <select
            className="input"
            value={form.country}
            onChange={(e) => setForm({ ...form, country: e.target.value })}
          >
            {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
          </select>
        </Field>

        {/* Social links — same card, no header noise */}
        <div className="pt-2 border-t border-[rgb(var(--border))] space-y-3">
          <div className="text-sm font-medium">Links</div>
          {SOCIALS.map((s) => (
            <div key={s.key} className="relative">
              <s.icon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 muted pointer-events-none" />
              <input
                className="input pl-9"
                placeholder={s.placeholder}
                value={form.socials[s.key] || ''}
                onChange={(e) => setForm({ ...form, socials: { ...form.socials, [s.key]: e.target.value } })}
              />
            </div>
          ))}
        </div>

        <div className="flex justify-end pt-2">
          <button type="submit" className="btn-primary" disabled={savingProfile}>
            {savingProfile ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save
          </button>
        </div>
      </form>

      {/* ── Verification ──────────────────────────────────────────────── */}
      <form onSubmit={submitVerification} className="card p-6 space-y-4 border-brand-500/30">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <ShieldCheck size={18} className="text-brand-500" />
              Get verified
            </h2>
            <p className="muted text-sm mt-1">
              Verified creators get a blue badge — higher trust, more sales.
            </p>
          </div>
          {user?.isVerified && (
            <span className="chip bg-sky-500/15 text-sky-600 border-sky-500/30">
              <BadgeCheck size={12} /> Verified
            </span>
          )}
        </div>

        {!profileComplete && (
          <div className="rounded-lg bg-amber-500/10 border border-amber-500/30 p-3 flex items-start gap-2 text-sm">
            <AlertCircle size={16} className="text-amber-600 shrink-0 mt-0.5" />
            <div>
              <div className="font-medium">Complete your profile first</div>
              <div className="text-xs muted mt-0.5">
                {doneCount}/{mandatory.length} required fields done.
              </div>
            </div>
          </div>
        )}

        {verif.status === 'pending' && (
          <Banner tone="sky" title="Under review" sub="Admin will respond shortly." />
        )}
        {verif.status === 'approved' && (
          <Banner tone="emerald" title="You're verified ✓" />
        )}
        {verif.status === 'rejected' && verif.rejectionReason && (
          <Banner tone="rose" title="Previous submission rejected" sub={`Reason: ${verif.rejectionReason}. You can resubmit below.`} />
        )}

        <Field label="Legal name" required>
          <input
            className="input"
            value={vForm.legalName}
            onChange={(e) => setVForm({ ...vForm, legalName: e.target.value })}
            placeholder="As it appears on your ID"
            disabled={!profileComplete || verif.status === 'pending'}
          />
        </Field>

        <Field label="Portfolio link" required>
          <input
            className="input"
            value={vForm.portfolio}
            onChange={(e) => setVForm({ ...vForm, portfolio: e.target.value })}
            placeholder="https://yourportfolio.com"
            disabled={!profileComplete || verif.status === 'pending'}
          />
        </Field>

        <div className="flex justify-end">
          <button
            type="submit"
            className="btn-primary"
            disabled={!profileComplete || submittingVerif || verif.status === 'pending'}
          >
            {submittingVerif ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />}
            {verif.status === 'unsubmitted' || verif.status === 'rejected' ? 'Submit for verification' : 'Submitted'}
          </button>
        </div>
      </form>
    </main>
  );
}

// ── building blocks ────────────────────────────────────────────────────────

function CompletionBar({ pct, fields }: { pct: number; fields: { label: string; done: boolean }[] }) {
  const tone = pct === 100 ? 'bg-emerald-500' : pct >= 60 ? 'bg-brand-500' : 'bg-amber-500';
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between mb-2">
        <div className="text-sm font-medium">Profile completion</div>
        <div className="text-sm font-bold" style={{ fontVariantNumeric: 'tabular-nums' }}>{pct}%</div>
      </div>
      <div className="h-2 rounded-full bg-black/[0.06] dark:bg-white/[0.06] overflow-hidden">
        <div className={`h-full ${tone} transition-all`} style={{ width: `${pct}%` }} />
      </div>
      <div className="flex flex-wrap gap-1.5 mt-3">
        {fields.map((f) => (
          <span
            key={f.label}
            className={`inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border ${
              f.done
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                : 'border-[rgb(var(--border))] muted'
            }`}
          >
            {f.done ? <Check size={10} /> : <X size={10} />} {f.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function Banner({ tone, title, sub }: { tone: 'sky' | 'emerald' | 'rose'; title: string; sub?: string }) {
  return (
    <div className={`rounded-lg bg-${tone}-500/10 border border-${tone}-500/30 p-3 text-sm`}>
      <div className={`font-medium text-${tone}-600 dark:text-${tone}-400`}>{title}</div>
      {sub && <div className="text-xs muted mt-0.5">{sub}</div>}
    </div>
  );
}

function Field({ label, hint, required, children }: { label: string; hint?: React.ReactNode; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="text-sm font-medium mb-1.5 flex items-center justify-between gap-2">
        <span>
          {label}
          {required && <span className="text-rose-500 ml-0.5">*</span>}
        </span>
        {hint && <span className="text-[11px] muted font-normal">{hint}</span>}
      </div>
      {children}
    </label>
  );
}
