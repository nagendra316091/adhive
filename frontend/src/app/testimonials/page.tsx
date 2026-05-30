import Link from 'next/link';
import Image from 'next/image';
import { Star, ArrowRight, Quote } from 'lucide-react';
import { FadeIn, Reveal, Stagger, StaggerItem } from '@/components/Motion';
import { GradientMesh } from '@/components/GenerativeArt';

const LOGOS = ['SOLOVERA', 'BOLT DTC', 'ATLAS LABS', 'NORTH ROW', 'OFFKILTER', 'STUDIO 19', 'KINDRED', 'PARALLEL'];

const HERO = {
  name: 'Mia Tanaka',
  role: 'Founder, Solovera',
  quote: 'We shipped three campaigns in 48 hours using AdHive templates. Our agency would have charged $40k and taken six weeks for the same output.',
  avatar: 'https://images.unsplash.com/photo-1620712943543-bcc4688e7485?w=200&auto=format&fit=crop',
};

const WALL = [
  { name: 'Diego Park', role: 'Brand Director, Atlas Labs', quote: 'We hire most of our creative freelancers from AdHive now. Better signal than any portfolio site.', tone: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white' },
  { name: 'Asha Khan', role: 'AI Artist', quote: 'My AI prompt packs hit $4k in the first month. The marketplace just works — no chasing payouts, no Discord drama.' },
  { name: 'Leo Marquez', role: 'Growth Lead, Bolt DTC', quote: 'The license clarity alone is worth it. No more arguing with legal over stock-photo usage.', highlight: true },
  { name: 'Sara Lindgren', role: 'Creative Director', quote: 'I found three creators I now have on retainer. AdHive is basically my talent funnel.' },
  { name: 'Kenji Tanaka', role: 'Indie Filmmaker', quote: 'Selling my reel templates here pays my rent. The payout cadence is fast and predictable.', tone: 'bg-gradient-to-br from-amber-500 to-orange-600 text-white' },
  { name: 'Priya Reddy', role: 'Marketing Manager', quote: 'We replaced our $40k/yr stock subscription with AdHive Pro. Better assets, fraction of the cost.' },
  { name: 'Tomás Ferreira', role: 'Agency Owner', quote: 'My team browses AdHive daily. First place we look for fresh creative direction.', highlight: true },
  { name: 'Naomi Okafor', role: 'Brand Strategist', quote: 'Industry filters are gold. I can find healthcare-compliant or fashion-forward work in two clicks.' },
  { name: 'Yuki Sato', role: 'Solo Founder', quote: 'I am not a designer and AdHive made me look like one. Shipped my landing page assets in an afternoon.', tone: 'bg-gradient-to-br from-pink-500 to-rose-600 text-white' },
];

const STATS = [
  { value: '12k+', label: 'Active creators' },
  { value: '180k+', label: 'Assets sold' },
  { value: '4.9★', label: 'Avg. buyer rating' },
  { value: '48 hr', label: 'Avg. ship time' },
];

export default function TestimonialsPage() {
  return (
    <main>
      <section className="relative overflow-hidden border-b border-[rgb(var(--border))]">
        <GradientMesh />
        <div className="container relative py-16 md:py-24 text-center">
          <FadeIn>
            <span className="chip mb-5">
              <Star size={14} className="text-amber-500 fill-amber-500" /> 4.9 / 5 from 8,400 buyers
            </span>
          </FadeIn>
          <FadeIn delay={0.15}>
            <Quote className="mx-auto text-brand-500/30 mb-6" size={56} />
            <p className="font-display text-2xl md:text-4xl font-bold max-w-4xl mx-auto leading-tight tracking-tight">
              "{HERO.quote}"
            </p>
          </FadeIn>
          <FadeIn delay={0.3}>
            <footer className="mt-8 flex items-center justify-center gap-4">
              <div className="relative h-14 w-14 rounded-full overflow-hidden ring-2 ring-brand-500/30">
                <Image
                  src={HERO.avatar}
                  alt=""
                  fill
                  sizes="56px"
                  className="object-cover"
                />
              </div>
              <div className="text-left">
                <div className="font-semibold">{HERO.name}</div>
                <div className="muted text-sm">{HERO.role}</div>
              </div>
            </footer>
          </FadeIn>
        </div>
      </section>

      <section className="border-y border-[rgb(var(--border))] bg-black/[0.02] dark:bg-white/[0.02] overflow-hidden">
        <div className="container py-8">
          <div className="text-xs uppercase tracking-widest muted text-center mb-5">
            Teams shipping creative with AdHive
          </div>
          <div className="relative">
            <div className="absolute left-0 top-0 bottom-0 w-16 z-10 bg-gradient-to-r from-[rgb(var(--bg))] to-transparent pointer-events-none" />
            <div className="absolute right-0 top-0 bottom-0 w-16 z-10 bg-gradient-to-l from-[rgb(var(--bg))] to-transparent pointer-events-none" />
            <div className="overflow-hidden">
              <div className="flex w-max marquee-track">
                {[...LOGOS, ...LOGOS].map((l, i) => (
                  <span key={i} className="px-8 font-display text-lg md:text-xl font-bold tracking-wider muted whitespace-nowrap opacity-70">
                    {l}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container py-12">
        <Stagger className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-12">
          {STATS.map((s) => (
            <StaggerItem key={s.label}>
              <div className="rounded-2xl border border-[rgb(var(--border))] p-6 text-center hover:border-brand-500/40 transition">
                <div className="font-display text-3xl md:text-4xl font-bold bg-gradient-to-br from-brand-500 to-amber-500 bg-clip-text text-transparent">
                  {s.value}
                </div>
                <div className="muted text-xs uppercase tracking-widest mt-2">{s.label}</div>
              </div>
            </StaggerItem>
          ))}
        </Stagger>

        <Stagger className="columns-1 md:columns-2 lg:columns-3 gap-5 space-y-5 [&>*]:break-inside-avoid">
          {WALL.map((t) => {
            const isColor = !!t.tone;
            const isHi = !!t.highlight;
            return (
              <StaggerItem key={t.name}>
                <blockquote
                  className={
                    isColor
                      ? `${t.tone} rounded-2xl p-6 shadow-lg`
                      : isHi
                      ? 'rounded-2xl p-6 border-2 border-brand-500/40 bg-brand-500/5'
                      : 'card p-6'
                  }
                >
                  <Quote className={isColor ? 'text-white/40 mb-3' : 'text-brand-500/30 mb-3'} size={22} />
                  <p className="text-sm md:text-base leading-relaxed">"{t.quote}"</p>
                  <footer className="mt-5 flex items-center gap-3">
                    <div className={`h-10 w-10 rounded-full grid place-items-center font-display font-bold ${isColor ? 'bg-white/20 text-white' : 'bg-gradient-to-br from-brand-500 to-amber-500 text-white'}`}>
                      {t.name[0]}
                    </div>
                    <div>
                      <div className="font-semibold text-sm">{t.name}</div>
                      <div className={`text-xs ${isColor ? 'opacity-80' : 'muted'}`}>{t.role}</div>
                    </div>
                  </footer>
                </blockquote>
              </StaggerItem>
            );
          })}
        </Stagger>
      </section>

      <Reveal className="container pb-20">
        <div className="text-center max-w-xl mx-auto">
          <h2 className="font-display text-2xl md:text-3xl font-bold">Add your story next.</h2>
          <p className="muted mt-2">Buyers and creators welcome. Free to start, takes a minute.</p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link href="/register" className="btn-primary px-6 py-3">
              Create free account <ArrowRight size={16} />
            </Link>
            <Link href="/pricing" className="btn-outline px-6 py-3">See pricing</Link>
          </div>
        </div>
      </Reveal>
    </main>
  );
}
