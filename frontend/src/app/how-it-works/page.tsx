'use client';
import Link from 'next/link';
import { useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { ArrowRight, UserPlus, Search, Download, Upload, DollarSign, ShoppingBag, Sparkles } from 'lucide-react';
import { Constellation } from '@/components/GenerativeArt';

const FLOWS = {
  buyer: {
    label: 'Buyers & brands',
    classes: {
      circle: 'bg-brand-500',
      iconText: 'text-brand-500',
      iconBg: 'bg-brand-500/10 text-brand-600 dark:text-brand-400',
      tabActive: 'bg-brand-500 text-white shadow-lg shadow-brand-500/30',
      lineFrom: 'from-brand-500',
      lineVia: 'via-brand-500/40',
      cta: 'btn-primary',
    },
    steps: [
      { icon: UserPlus, title: 'Create an account', body: 'Free signup, no card. Pick your role: buyer, creator, or agency. Profile takes a minute.', meta: '~60 sec' },
      { icon: Search, title: 'Search the catalog', body: 'Filter by industry, format, hook style, license, or AI vs. human. Save searches for repeat campaigns.', meta: '12 filter axes' },
      { icon: Download, title: 'Buy & download instantly', body: 'Stripe checkout, source files delivered the second the payment clears. Re-download for life.', meta: 'Stripe-secured' },
      { icon: ShoppingBag, title: 'Hire for custom work', body: 'Loved a creator? Commission directly — escrow, milestones, and revisions are built in.', meta: 'Optional' },
    ],
  },
  creator: {
    label: 'Creators & agencies',
    classes: {
      circle: 'bg-amber-500',
      iconText: 'text-amber-500',
      iconBg: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
      tabActive: 'bg-amber-500 text-white shadow-lg shadow-amber-500/30',
      lineFrom: 'from-amber-500',
      lineVia: 'via-amber-500/40',
      cta: 'btn bg-amber-500 text-white hover:bg-amber-400 shadow-lg shadow-amber-500/20',
    },
    steps: [
      { icon: UserPlus, title: 'Apply as a creator', body: 'Tell us about your work. Most applications get a response inside 24 hours.', meta: '<24 hr review' },
      { icon: Upload, title: 'Upload your packs', body: 'Drag-and-drop ad packs, templates, or AI prompt sets. Set price, license, and access tier yourself.', meta: 'You set the price' },
      { icon: Sparkles, title: 'Get featured', body: 'Quality assets get auto-surfaced in industry feeds and Trending shelves. No paid promotion needed.', meta: 'Algorithmic boost' },
      { icon: DollarSign, title: 'Get paid weekly', body: 'Earn on every sale and subscription unlock. Stripe Connect pays out on a weekly cadence.', meta: '85% creator rev share' },
    ],
  },
} as const;

const easing = [0.22, 1, 0.36, 1] as const;

export default function HowItWorksPage() {
  const [tab, setTab] = useState<keyof typeof FLOWS>('buyer');
  const flow = FLOWS[tab];
  const reduced = useReducedMotion();

  return (
    <main>
      <section className="relative overflow-hidden border-b border-[rgb(var(--border))]">
        <Constellation />
        <div className="container relative py-16 md:py-24">
          <motion.div
            initial={reduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: easing }}
            className="max-w-2xl"
          >
            <span className="chip mb-4">How it works</span>
            <h1 className="font-display text-4xl md:text-6xl font-bold tracking-tight leading-[1.05]">
              One marketplace.
              <br />
              <span className="bg-gradient-to-r from-brand-500 to-amber-500 bg-clip-text text-transparent">
                Two ways in.
              </span>
            </h1>
            <p className="muted mt-5 text-lg">
              Pick the side you're on. Each side has its own four-step path.
            </p>
          </motion.div>

          <motion.div
            initial={reduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: easing, delay: 0.15 }}
            className="mt-8 inline-flex rounded-full border border-[rgb(var(--border))] p-1 bg-[rgb(var(--card))] relative"
          >
            {(Object.keys(FLOWS) as (keyof typeof FLOWS)[]).map((k) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={`relative z-10 px-5 py-2 rounded-full text-sm font-medium transition ${
                  tab === k ? 'text-white' : 'muted hover:text-[rgb(var(--fg))]'
                }`}
              >
                {tab === k && (
                  <motion.span
                    layoutId="tab-pill"
                    className={`absolute inset-0 rounded-full -z-10 ${FLOWS[k].classes.tabActive}`}
                    transition={{ type: 'spring', stiffness: 350, damping: 30 }}
                  />
                )}
                {FLOWS[k].label}
              </button>
            ))}
          </motion.div>
        </div>
      </section>

      <section className="container py-16 md:py-20">
        <div className="relative max-w-3xl mx-auto">
          <motion.div
            key={`line-${tab}`}
            initial={reduced ? false : { scaleY: 0 }}
            animate={{ scaleY: 1 }}
            transition={{ duration: 0.9, ease: easing }}
            style={{ transformOrigin: 'top' }}
            className={`absolute left-6 top-6 bottom-6 w-px bg-gradient-to-b ${flow.classes.lineFrom} ${flow.classes.lineVia} to-transparent`}
          />

          <AnimatePresence mode="wait">
            <motion.ol
              key={tab}
              initial={reduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
              className="space-y-8"
            >
              {flow.steps.map((s, i) => (
                <motion.li
                  key={s.title}
                  initial={reduced ? false : { opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.55, ease: easing, delay: i * 0.1 }}
                  className="relative pl-20"
                >
                  <motion.div
                    whileHover={{ scale: 1.08 }}
                    className={`absolute left-0 top-0 h-12 w-12 rounded-full ${flow.classes.circle} text-white grid place-items-center font-display font-bold text-lg shadow-lg`}
                  >
                    {i + 1}
                  </motion.div>
                  <div className="absolute left-12 top-5 w-8 h-px bg-[rgb(var(--border))]" />

                  <motion.div
                    whileHover={{ y: -3 }}
                    className="card p-6 md:p-7 hover:shadow-xl transition-shadow group"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <s.icon className={flow.classes.iconText} size={18} />
                          <span className="text-xs uppercase tracking-widest muted">{s.meta}</span>
                        </div>
                        <h3 className="font-display text-xl md:text-2xl font-bold">{s.title}</h3>
                        <p className="muted mt-2 text-sm md:text-base leading-relaxed">{s.body}</p>
                      </div>
                      <div className={`hidden md:grid h-12 w-12 place-items-center rounded-xl ${flow.classes.iconBg} group-hover:scale-110 transition`}>
                        <s.icon size={22} />
                      </div>
                    </div>
                  </motion.div>
                </motion.li>
              ))}
            </motion.ol>
          </AnimatePresence>

          <motion.div
            key={`cta-${tab}`}
            initial={reduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: easing, delay: 0.4 }}
            className="mt-12 flex flex-wrap justify-center gap-3"
          >
            {tab === 'buyer' ? (
              <>
                <Link href="/register" className={`${flow.classes.cta} px-6 py-3`}>
                  Start as a buyer <ArrowRight size={16} />
                </Link>
                <button onClick={() => setTab('creator')} className="btn-outline px-6 py-3">
                  See the creator side instead
                </button>
              </>
            ) : (
              <>
                <Link href="/register" className={`${flow.classes.cta} px-6 py-3`}>
                  Apply as a creator <ArrowRight size={16} />
                </Link>
                <button onClick={() => setTab('buyer')} className="btn-outline px-6 py-3">
                  See the buyer side instead
                </button>
              </>
            )}
          </motion.div>
        </div>
      </section>
    </main>
  );
}
