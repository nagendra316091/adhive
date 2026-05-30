import Link from 'next/link';
import Image from 'next/image';
import {
  ArrowUpRight, Image as ImageIcon, Video, Megaphone, Palette, Wand2,
  Building2, Utensils, Shirt,
} from 'lucide-react';
import { FadeIn, Reveal, Stagger, StaggerItem } from '@/components/Motion';
import { GradientMesh } from '@/components/GenerativeArt';

const HERO_IMG = 'https://images.unsplash.com/photo-1639762681485-074b7f938ba0?w=1600&auto=format&fit=crop';

export default function CategoriesPage() {
  return (
    <main>
      <section className="relative overflow-hidden border-b border-[rgb(var(--border))]">
        <GradientMesh />
        <div className="container relative py-16 md:py-24 grid md:grid-cols-2 gap-10 items-center">
          <FadeIn>
            <span className="chip mb-4">Catalog · 8 categories · 180k+ assets</span>
            <h1 className="font-display text-4xl md:text-6xl font-bold tracking-tight leading-[1.05]">
              The whole catalog,
              <br />
              <span className="bg-gradient-to-r from-brand-500 via-amber-500 to-pink-500 bg-clip-text text-transparent">
                in one scroll.
              </span>
            </h1>
            <p className="muted mt-5 max-w-md">
              Premium ad creative grouped by industry and format. Tap any tile to start browsing —
              members see live inventory.
            </p>
          </FadeIn>
          <FadeIn delay={0.2}>
            <div className="relative aspect-[5/4] rounded-3xl overflow-hidden ring-1 ring-[rgb(var(--border))] shadow-2xl shadow-brand-500/10">
              <Image
                src={HERO_IMG}
                alt="Abstract generative art representing the AdHive catalog"
                fill
                priority
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-tr from-brand-900/30 via-transparent to-amber-500/10" />
            </div>
          </FadeIn>
        </div>
      </section>

      <section className="container py-12 md:py-16">
        <Stagger className="grid grid-cols-6 auto-rows-[140px] gap-3">
          <StaggerItem className="col-span-6 md:col-span-4 row-span-2">
            <Link
              href="/register"
              className="group relative block h-full overflow-hidden rounded-3xl bg-gradient-to-br from-brand-500 via-emerald-600 to-teal-700 p-8 text-white"
            >
              <Video size={36} className="opacity-90" />
              <div className="absolute bottom-6 left-8 right-8 flex items-end justify-between">
                <div>
                  <div className="text-xs uppercase tracking-widest opacity-80">Most popular</div>
                  <div className="font-display text-3xl md:text-4xl font-bold mt-1">Video Ads</div>
                  <div className="text-sm opacity-90 mt-1">52k+ assets · paid social, CTV, in-feed</div>
                </div>
                <ArrowUpRight size={28} className="group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
              </div>
              <div className="absolute -bottom-12 -right-12 h-48 w-48 rounded-full bg-white/10 blur-2xl" />
            </Link>
          </StaggerItem>

          <StaggerItem className="col-span-3 md:col-span-2">
            <Link href="/register" className="group relative block h-full overflow-hidden rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 p-5 text-white">
              <Megaphone size={22} />
              <div className="absolute bottom-4 left-5 right-5">
                <div className="font-display text-xl font-bold">Reels</div>
                <div className="text-xs opacity-90">TikTok · Reels · Shorts</div>
              </div>
            </Link>
          </StaggerItem>

          <StaggerItem className="col-span-3 md:col-span-2">
            <Link href="/register" className="group relative block h-full overflow-hidden rounded-3xl bg-gradient-to-br from-fuchsia-500 to-pink-600 p-5 text-white">
              <Wand2 size={22} />
              <div className="absolute bottom-4 left-5 right-5">
                <div className="font-display text-xl font-bold">AI Generated</div>
                <div className="text-xs opacity-90">Prompts · finished campaigns</div>
              </div>
            </Link>
          </StaggerItem>

          <StaggerItem className="col-span-3 md:col-span-3">
            <Link href="/register" className="group relative block h-full overflow-hidden rounded-3xl border border-[rgb(var(--border))] bg-[rgb(var(--card))] p-5 hover:border-brand-500/40 transition">
              <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 grid place-items-center text-white">
                <ImageIcon size={20} />
              </div>
              <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between">
                <div>
                  <div className="font-display text-xl font-bold">Posters</div>
                  <div className="text-xs muted">OOH · print · display</div>
                </div>
                <ArrowUpRight className="text-[rgb(var(--muted))] group-hover:text-brand-500 transition" size={18} />
              </div>
            </Link>
          </StaggerItem>

          <StaggerItem className="col-span-3 md:col-span-3">
            <Link href="/register" className="group relative block h-full overflow-hidden rounded-3xl border border-[rgb(var(--border))] bg-[rgb(var(--card))] p-5 hover:border-brand-500/40 transition">
              <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-500 grid place-items-center text-white">
                <Palette size={20} />
              </div>
              <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between">
                <div>
                  <div className="font-display text-xl font-bold">Templates</div>
                  <div className="text-xs muted">Figma · After Effects · Canva</div>
                </div>
                <ArrowUpRight className="text-[rgb(var(--muted))] group-hover:text-brand-500 transition" size={18} />
              </div>
            </Link>
          </StaggerItem>

          <StaggerItem className="col-span-2">
            <Link href="/register" className="group relative block h-full overflow-hidden rounded-3xl bg-gradient-to-br from-pink-500 to-rose-600 p-5 text-white">
              <Shirt size={22} />
              <div className="absolute bottom-4 left-5 right-5">
                <div className="font-display text-xl font-bold">Fashion</div>
              </div>
            </Link>
          </StaggerItem>

          <StaggerItem className="col-span-2">
            <Link href="/register" className="group relative block h-full overflow-hidden rounded-3xl bg-gradient-to-br from-orange-500 to-amber-600 p-5 text-white">
              <Utensils size={22} />
              <div className="absolute bottom-4 left-5 right-5">
                <div className="font-display text-xl font-bold">Restaurant</div>
              </div>
            </Link>
          </StaggerItem>

          <StaggerItem className="col-span-2">
            <Link href="/register" className="group relative block h-full overflow-hidden rounded-3xl bg-gradient-to-br from-stone-600 to-stone-800 p-5 text-white">
              <Building2 size={22} />
              <div className="absolute bottom-4 left-5 right-5">
                <div className="font-display text-xl font-bold">Real Estate</div>
              </div>
            </Link>
          </StaggerItem>
        </Stagger>

        <Reveal className="mt-12 text-center">
          <p className="muted text-sm">
            Sign in to unlock all 180k+ assets · <Link href="/register" className="text-brand-600 hover:underline">create a free account</Link>
          </p>
        </Reveal>
      </section>
    </main>
  );
}
