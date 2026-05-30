import Link from 'next/link';
import {
  Sparkles, TrendingUp, ShieldCheck, Zap, Wand2, Users,
  Check, X, ArrowRight,
} from 'lucide-react';
import { FadeIn, Reveal } from '@/components/Motion';
import { GridBackdrop } from '@/components/GenerativeArt';

const ROWS = [
  {
    icon: Sparkles,
    tone: 'from-emerald-500 to-teal-600',
    label: '01 · CURATION',
    title: 'Every asset is vetted.',
    body: 'We reject 73% of submissions. What survives is conversion-tested creative from real working pros — no stock junk, no AI slop, no resold templates.',
    stat: '4.9★',
    statLabel: 'avg. buyer rating',
  },
  {
    icon: Zap,
    tone: 'from-amber-500 to-orange-600',
    label: '02 · SPEED',
    title: 'Source files in seconds.',
    body: 'Pay with Stripe, get Figma / After Effects / Canva sources the moment your payment clears. No DMs, no zip drops, no waiting on Slack.',
    stat: '<3s',
    statLabel: 'avg. checkout-to-download',
  },
  {
    icon: ShieldCheck,
    tone: 'from-brand-500 to-emerald-600',
    label: '03 · LICENSING',
    title: 'License is picked at checkout.',
    body: 'Personal, commercial, extended, or exclusive — the license terms are clear before you click pay. Legal can stop asking.',
    stat: '0',
    statLabel: 'license disputes in 2025',
  },
  {
    icon: TrendingUp,
    tone: 'from-pink-500 to-rose-600',
    label: '04 · DISCOVERY',
    title: 'Filter by what converts.',
    body: 'Search by industry, hook style, CTR-tier, format, or vibe. Surface the right asset in two clicks instead of two hours of doom-scrolling.',
    stat: '12',
    statLabel: 'filter axes',
  },
  {
    icon: Wand2,
    tone: 'from-fuchsia-500 to-purple-600',
    label: '05 · AI-NATIVE',
    title: 'First-class AI work.',
    body: 'Prompt packs, finished AI campaigns, and prompt-engineer profiles built in — not bolted on. Browse by base model and tool.',
    stat: '8k+',
    statLabel: 'AI assets live',
  },
  {
    icon: Users,
    tone: 'from-sky-500 to-cyan-600',
    label: '06 · TALENT',
    title: 'Hire any creator directly.',
    body: 'Loved a creator? Commission custom work with one click. Escrow, milestones, and revisions handled — same platform, same Stripe rails.',
    stat: '2.1k',
    statLabel: 'creators open to hire',
  },
];

const COMPARE = [
  { row: 'Source files included', us: true, them: 'sometimes' },
  { row: 'Commercial license clarity', us: true, them: false },
  { row: 'Instant delivery', us: true, them: 'sometimes' },
  { row: 'Hire the creator directly', us: true, them: false },
  { row: 'AI-generated work supported', us: true, them: false },
  { row: 'Vetted by human reviewers', us: true, them: false },
];

export default function FeaturesPage() {
  return (
    <main>
      <section className="relative border-b border-[rgb(var(--border))] overflow-hidden">
        <GridBackdrop />
        <div className="container relative py-16 md:py-24 max-w-3xl">
          <FadeIn>
            <span className="chip mb-4">Features</span>
            <h1 className="font-display text-4xl md:text-6xl font-bold tracking-tight leading-[1.05]">
              Six reasons teams move
              <br />
              <span className="bg-gradient-to-r from-brand-600 to-amber-500 bg-clip-text text-transparent">
                off stock libraries.
              </span>
            </h1>
            <p className="muted mt-5 text-lg">
              Read top-to-bottom. Each row is the kind of thing you wish your stock vendor
              actually did.
            </p>
          </FadeIn>
        </div>
      </section>

      <div className="container py-12 md:py-16 space-y-16 md:space-y-24">
        {ROWS.map((r, i) => {
          const reverse = i % 2 === 1;
          return (
            <Reveal
              key={r.label}
              y={32}
              className={`grid md:grid-cols-2 gap-8 md:gap-16 items-center ${reverse ? 'md:[&>*:first-child]:order-2' : ''}`}
            >
              <div>
                <div className={`inline-grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br ${r.tone} text-white shadow-lg mb-5`}>
                  <r.icon size={28} />
                </div>
                <div className="text-xs font-mono tracking-widest text-[rgb(var(--muted))] mb-2">
                  {r.label}
                </div>
                <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight">
                  {r.title}
                </h2>
                <p className="muted mt-4 text-base leading-relaxed">{r.body}</p>
              </div>

              <div className="relative rounded-3xl border border-[rgb(var(--border))] bg-gradient-to-br from-[rgb(var(--card))] to-transparent p-10 md:p-14 overflow-hidden">
                <div className={`absolute -top-12 ${reverse ? '-left-12' : '-right-12'} h-48 w-48 rounded-full bg-gradient-to-br ${r.tone} opacity-25 blur-3xl`} />
                <div className="relative">
                  <div className={`font-display text-7xl md:text-8xl font-bold bg-gradient-to-br ${r.tone} bg-clip-text text-transparent leading-none`}>
                    {r.stat}
                  </div>
                  <div className="muted text-sm mt-3">{r.statLabel}</div>
                </div>
              </div>
            </Reveal>
          );
        })}
      </div>

      <section className="border-t border-[rgb(var(--border))] bg-black/[0.02] dark:bg-white/[0.02]">
        <div className="container py-16 md:py-20">
          <Reveal className="text-center mb-10">
            <span className="chip mb-3">Side by side</span>
            <h2 className="font-display text-3xl md:text-4xl font-bold">AdHive vs. typical stock</h2>
          </Reveal>
          <Reveal y={16} delay={0.1} className="max-w-3xl mx-auto card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-black/[0.03] dark:bg-white/[0.03]">
                <tr>
                  <th className="text-left p-4 font-medium muted">Feature</th>
                  <th className="text-center p-4 font-display font-bold text-brand-600 dark:text-brand-400">AdHive</th>
                  <th className="text-center p-4 font-medium muted">Typical stock site</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE.map((c, i) => (
                  <tr key={c.row} className={i % 2 === 0 ? 'border-t border-[rgb(var(--border))]' : 'border-t border-[rgb(var(--border))] bg-black/[0.015] dark:bg-white/[0.015]'}>
                    <td className="p-4">{c.row}</td>
                    <td className="p-4 text-center">
                      {c.us === true ? <Check className="text-emerald-500 inline" size={18} /> : <X className="text-rose-500 inline" size={18} />}
                    </td>
                    <td className="p-4 text-center muted text-xs">
                      {c.them === true && <Check className="text-emerald-500 inline" size={18} />}
                      {c.them === false && <X className="text-rose-500 inline" size={18} />}
                      {typeof c.them === 'string' && c.them}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Reveal>

          <Reveal delay={0.2} className="text-center mt-12">
            <Link href="/register" className="btn-primary px-6 py-3">
              Try it free <ArrowRight size={16} />
            </Link>
          </Reveal>
        </div>
      </section>
    </main>
  );
}
