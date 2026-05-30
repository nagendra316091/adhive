import type { Metadata, Viewport } from 'next';
import { Inter, Hanken_Grotesk, JetBrains_Mono } from 'next/font/google';
import '../styles/globals.css';
import { Providers } from '@/components/Providers';
import { PublicChrome } from '@/components/PublicChrome';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });
const hanken = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-hanken', weight: ['400', '500', '600', '700'] });
const jetbrains = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', weight: ['400', '500'] });

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
const siteName = 'AdHive AI';
const tagline = 'AI-Powered Ad Marketplace';
const description =
  'The AI-powered marketplace for ad creative. Buy ChatGPT, Midjourney, Kling, and Runway prompt packs; ready-made industry campaign kits; AI-generated reels and posters. Hire AI creators on demand.';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: `${siteName} — ${tagline}`, template: `%s · ${siteName}` },
  description,
  applicationName: siteName,
  keywords: [
    'AI ad marketplace', 'AI prompt marketplace', 'AI ads', 'midjourney prompts',
    'chatgpt prompts', 'kling AI prompts', 'runway prompts', 'AI generated ads',
    'industry ad packs', 'healthcare ads', 'restaurant ads', 'real estate ads',
    'gym ads', 'salon ads', 'hire AI creators', 'AI marketing creative',
    'sell AI prompts', 'campaign kits',
  ],
  authors: [{ name: siteName }],
  creator: siteName,
  publisher: siteName,
  formatDetection: { email: false, address: false, telephone: false },
  alternates: { canonical: '/' },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 },
  },
  // OG/Twitter images are generated from app/opengraph-image.tsx & twitter-image.tsx.
  // Icons (icon.svg, apple-icon.tsx) are auto-injected from the app/ file conventions.
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: siteUrl,
    siteName,
    title: `${siteName} — ${tagline}`,
    description,
  },
  twitter: {
    card: 'summary_large_image',
    title: `${siteName} — ${tagline}`,
    description,
    creator: '@adhive',
  },
  manifest: '/manifest.webmanifest',
  category: 'marketplace',
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#faf8f3' },
    { media: '(prefers-color-scheme: dark)', color: '#0f1311' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  colorScheme: 'light dark',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${inter.variable} ${hanken.variable} ${jetbrains.variable}`}>
      <body className="font-sans antialiased min-h-screen flex flex-col">
        <Providers>
          <PublicChrome>{children}</PublicChrome>
        </Providers>
      </body>
    </html>
  );
}
