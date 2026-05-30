import Link from 'next/link';
import { Sparkles } from 'lucide-react';

export function Footer() {
  return (
    <footer className="border-t border-[rgb(var(--border))] mt-24">
      <div className="container py-12 grid gap-8 md:grid-cols-4">
        <div>
          <Link href="/" className="flex items-center gap-2 font-display font-bold text-lg">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-brand-500 to-amber-500 text-white">
              <Sparkles size={14} />
            </span>
            AdHive <span className="text-brand-600 dark:text-brand-400">AI</span>
          </Link>
          <p className="muted text-sm mt-3">
            The AI-powered ad marketplace where creators sell prompts, packs, and ready-made campaigns
            — and businesses find creative that actually converts.
          </p>
        </div>
        <div>
          <h4 className="font-semibold mb-3">Marketplace</h4>
          <ul className="space-y-2 text-sm muted">
            <li><Link href="/prompts" className="hover:text-brand-500">AI Prompts</Link></li>
            <li><Link href="/packs" className="hover:text-brand-500">Industry Packs</Link></li>
            <li><Link href="/marketplace" className="hover:text-brand-500">All assets</Link></li>
            <li><Link href="/marketplace?industry=ai-generated" className="hover:text-brand-500">AI ads</Link></li>
            <li><Link href="/marketplace?type=reel" className="hover:text-brand-500">Reels</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="font-semibold mb-3">Creators</h4>
          <ul className="space-y-2 text-sm muted">
            <li><Link href="/upload" className="hover:text-brand-500">Sell on AdHive AI</Link></li>
            <li><Link href="/creator" className="hover:text-brand-500">Hire a creator</Link></li>
            <li><Link href="/how-it-works" className="hover:text-brand-500">How it works</Link></li>
            <li><Link href="/pricing" className="hover:text-brand-500">Pricing</Link></li>
          </ul>
        </div>
        <div>
          <h4 className="font-semibold mb-3">Company</h4>
          <ul className="space-y-2 text-sm muted">
            <li><Link href="/testimonials" className="hover:text-brand-500">Reviews</Link></li>
            <li>About</li>
            <li>Terms</li>
            <li>Privacy</li>
            <li>Contact</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-[rgb(var(--border))] py-6 text-center text-xs muted">
        © {new Date().getFullYear()} AdHive AI · Built for creators and the brands that hire them.
      </div>
    </footer>
  );
}
