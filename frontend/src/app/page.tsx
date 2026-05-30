import Link from 'next/link';
import {
  ArrowRight, Sparkles, ShieldCheck, Zap, Users, TrendingUp,
  Wand2, Image as ImageIcon, Video, Bot, Briefcase,
  Stethoscope, Utensils, Dumbbell, Building2, Scissors,
} from 'lucide-react';
import { Section } from '@/components/Section';
import { FadeIn, Reveal, Stagger, StaggerItem } from '@/components/Motion';
import { GradientMesh } from '@/components/GenerativeArt';
import { LiveMarketplaceTeaser } from '@/components/LiveMarketplaceTeaser';

const TESTIMONIALS = [
  { name: 'Mia Tanaka', role: 'Founder, Solovera', quote: 'Bought a Midjourney prompt pack from AdHive AI and shipped a campaign in 48 hours. The quality is wild.' },
  { name: 'Diego Park', role: 'Brand Director', quote: 'We hire most of our AI creators from AdHive AI now. Better signal than any portfolio site.' },
  { name: 'Asha Khan', role: 'Prompt Engineer', quote: 'My ChatGPT ad-copy prompts hit $4k in the first month. The marketplace just works.' },
];

const AI_TOOLS = [
  { name: 'ChatGPT', tone: 'from-emerald-500 to-teal-600' },
  { name: 'Midjourney', tone: 'from-fuchsia-500 to-pink-600' },
  { name: 'Kling AI', tone: 'from-sky-500 to-cyan-600' },
  { name: 'Runway', tone: 'from-amber-500 to-orange-600' },
  { name: 'Canva AI', tone: 'from-indigo-500 to-purple-600' },
  { name: 'Sora', tone: 'from-rose-500 to-red-600' },
];

const INDUSTRIES = [
  { icon: Stethoscope, label: 'Healthcare', tone: 'from-emerald-500 to-teal-500' },
  { icon: Utensils, label: 'Restaurant', tone: 'from-amber-500 to-orange-500' },
  { icon: Dumbbell, label: 'Gym & Fitness', tone: 'from-rose-500 to-pink-500' },
  { icon: Building2, label: 'Real Estate', tone: 'from-sky-500 to-indigo-500' },
  { icon: Scissors, label: 'Salon & Spa', tone: 'from-fuchsia-500 to-purple-500' },
  { icon: Briefcase, label: 'Local Business', tone: 'from-stone-600 to-stone-800' },
];

const HOW_IT_WORKS = [
  { step: '01', title: 'Sign up free', body: 'Pick your role — buyer, AI creator, agency, or recruiter. Profile takes a minute.' },
  { step: '02', title: 'Find or sell AI work', body: 'Browse prompt packs, AI ads, and industry kits. Or list your own and start earning.' },
  { step: '03', title: 'Buy, download, or hire', body: 'Instant Stripe checkout for prompts and packs. Commission custom work from any creator.' },
];

export default function HomePage() {
  return (
    <>
      {/* HERO */}
      <section className="relative overflow-hidden">
        <GradientMesh />
        <div className="container relative py-24 md:py-32">
          <FadeIn className="max-w-3xl mx-auto text-center">
            <span className="chip mb-6">
              <Sparkles size={14} className="text-brand-500" /> The AI-powered ad marketplace
            </span>
            <h1 className="font-display text-5xl md:text-7xl font-bold leading-[1.05] tracking-tight">
              The marketplace for{' '}
              <span className="bg-gradient-to-r from-brand-500 via-amber-500 to-pink-500 bg-clip-text text-transparent">
                AI ad creative.
              </span>
            </h1>
            <p className="mt-6 text-lg muted max-w-2xl mx-auto">
              Prompts, packs, and ready-made campaigns from the world's top AI creators —
              powering Midjourney, ChatGPT, Kling, Runway, and beyond. Built for healthcare,
              restaurants, gyms, real estate, and every local business that ships ads on Instagram.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link href="/register" className="btn-primary text-base px-6 py-3">
                Create free account <ArrowRight size={18} />
              </Link>
              <Link href="/prompts" className="btn-outline text-base px-6 py-3">
                Browse AI Prompts
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-sm muted">
              <span className="flex items-center gap-2"><Bot size={16} /> 8,400+ AI prompts</span>
              <span className="flex items-center gap-2"><Users size={16} /> 12k+ creators</span>
              <span className="flex items-center gap-2"><Zap size={16} /> Instant downloads</span>
            </div>
          </FadeIn>
        </div>
      </section>

      {/* AI TOOLS STRIP */}
      <Section title="Built for the tools you already use" subtitle="Buy prompts, packs, and finished outputs for every major AI model.">
        <Stagger className="grid grid-cols-3 md:grid-cols-6 gap-3">
          {AI_TOOLS.map((t) => (
            <StaggerItem key={t.name}>
              <Link
                href={`/prompts?tool=${t.name.toLowerCase().replace(/\s+/g, '-')}`}
                className={`block rounded-2xl bg-gradient-to-br ${t.tone} text-white p-5 text-center font-display font-bold tracking-wide hover:scale-105 transition-transform shadow-lg`}
              >
                {t.name}
              </Link>
            </StaggerItem>
          ))}
        </Stagger>
      </Section>

      {/* LIVE MARKETPLACE — real prompts, packs, creators from the API */}
      <LiveMarketplaceTeaser />

      {/* THREE CORE PRODUCTS */}
      <Section title="Three ways to buy" subtitle="From a single prompt to a finished campaign — pick the depth you need.">
        <div className="grid md:grid-cols-3 gap-6">
          <Reveal>
            <Link href="/prompts" className="card p-8 h-full block group hover:shadow-xl hover:-translate-y-1 transition">
              <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-fuchsia-500 to-purple-600 grid place-items-center text-white mb-5">
                <Wand2 size={22} />
              </div>
              <h3 className="font-display text-xl font-bold">AI Prompts</h3>
              <p className="muted text-sm mt-2">
                ChatGPT, Midjourney, Kling, Runway prompts that have been tested on real ad
                creative. Buy individual prompts or curated packs.
              </p>
              <div className="text-sm text-brand-600 dark:text-brand-400 mt-5 flex items-center gap-1 group-hover:gap-2 transition-all">
                Browse prompts <ArrowRight size={14} />
              </div>
            </Link>
          </Reveal>
          <Reveal delay={0.1}>
            <Link href="/packs" className="card p-8 h-full block group hover:shadow-xl hover:-translate-y-1 transition">
              <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 grid place-items-center text-white mb-5">
                <ImageIcon size={22} />
              </div>
              <h3 className="font-display text-xl font-bold">Industry Packs</h3>
              <p className="muted text-sm mt-2">
                Ready-made campaign kits for healthcare, restaurants, gyms, real estate, and
                more. Posters, reels, captions, hashtags — everything in one zip.
              </p>
              <div className="text-sm text-brand-600 dark:text-brand-400 mt-5 flex items-center gap-1 group-hover:gap-2 transition-all">
                Browse packs <ArrowRight size={14} />
              </div>
            </Link>
          </Reveal>
          <Reveal delay={0.2}>
            <Link href="/creator" className="card p-8 h-full block group hover:shadow-xl hover:-translate-y-1 transition">
              <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-brand-500 to-emerald-600 grid place-items-center text-white mb-5">
                <Users size={22} />
              </div>
              <h3 className="font-display text-xl font-bold">Hire a Creator</h3>
              <p className="muted text-sm mt-2">
                Commission custom AI ads, reels, or full campaigns from vetted AI artists,
                editors, and agencies. Escrow, milestones, revisions built in.
              </p>
              <div className="text-sm text-brand-600 dark:text-brand-400 mt-5 flex items-center gap-1 group-hover:gap-2 transition-all">
                Find a creator <ArrowRight size={14} />
              </div>
            </Link>
          </Reveal>
        </div>
      </Section>

      {/* INDUSTRIES */}
      <Section title="Built for local businesses" subtitle="Industry packs designed for the small businesses that ship on Instagram every week.">
        <Stagger className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {INDUSTRIES.map((c) => (
            <StaggerItem key={c.label}>
              <Link
                href={`/packs?industry=${c.label.toLowerCase().replace(/\s+&\s+/g, '-').replace(/\s+/g, '-')}`}
                className="card group p-6 flex items-center gap-4 hover:shadow-lg hover:-translate-y-1 transition-all"
              >
                <div className={`h-12 w-12 rounded-xl bg-gradient-to-br ${c.tone} grid place-items-center text-white shrink-0`}>
                  <c.icon size={22} />
                </div>
                <div>
                  <div className="font-medium">{c.label}</div>
                  <div className="text-xs muted mt-0.5 group-hover:text-brand-500 transition">Browse packs →</div>
                </div>
              </Link>
            </StaggerItem>
          ))}
        </Stagger>
      </Section>

      {/* HOW IT WORKS */}
      <Section title="How AdHive AI works" subtitle="Same marketplace, three ways in.">
        <Stagger className="grid md:grid-cols-3 gap-6">
          {HOW_IT_WORKS.map((s) => (
            <StaggerItem key={s.step}>
              <div className="card p-6 relative h-full">
                <div className="text-5xl font-display font-bold bg-gradient-to-br from-brand-500 to-amber-500 bg-clip-text text-transparent">{s.step}</div>
                <h3 className="font-semibold text-lg mt-2">{s.title}</h3>
                <p className="muted text-sm mt-2">{s.body}</p>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </Section>

      {/* WHY */}
      <Section title="Why AdHive AI" subtitle="The first marketplace that treats AI work as a first-class product.">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            { icon: Bot, title: 'AI-native', text: 'Every major model is a first-class category — not an afterthought tucked under "templates".' },
            { icon: TrendingUp, title: 'Conversion-tested', text: 'Filter by industry, hook, and proven CTR — not just pretty visuals.' },
            { icon: ShieldCheck, title: 'License clarity', text: 'Personal, commercial, extended, or exclusive — chosen at checkout, no legal headaches.' },
          ].map((f) => (
            <Reveal key={f.title}>
              <div className="card p-6 hover:shadow-lg transition h-full">
                <f.icon className="text-brand-500 mb-4" />
                <h3 className="font-semibold text-lg">{f.title}</h3>
                <p className="muted mt-2 text-sm">{f.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* TESTIMONIALS */}
      <Section title="Loved by creators & brands">
        <Stagger className="grid gap-5 md:grid-cols-3">
          {TESTIMONIALS.map((t) => (
            <StaggerItem key={t.name}>
              <blockquote className="card p-6 h-full">
                <p className="text-sm leading-relaxed">"{t.quote}"</p>
                <footer className="mt-4 text-sm">
                  <strong>{t.name}</strong>
                  <div className="muted text-xs">{t.role}</div>
                </footer>
              </blockquote>
            </StaggerItem>
          ))}
        </Stagger>
      </Section>

      {/* CTA */}
      <section className="container py-20">
        <Reveal>
          <div className="card relative overflow-hidden p-12 text-center bg-gradient-to-br from-brand-600 via-emerald-600 to-amber-600 text-white border-0">
            <div className="absolute inset-0 opacity-20 bg-grid-fade" />
            <div className="relative">
              <h2 className="font-display text-3xl md:text-5xl font-bold">Ship your next ad with AI.</h2>
              <p className="mt-3 opacity-90 max-w-xl mx-auto">
                Join thousands of creators and brands using AdHive AI to ship better creative, faster.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <Link href="/register" className="btn bg-white text-brand-700 hover:bg-white/90">
                  Create free account <ArrowRight size={18} />
                </Link>
                <Link href="/prompts" className="btn border border-white/40 text-white hover:bg-white/10">
                  Browse AI Prompts
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
