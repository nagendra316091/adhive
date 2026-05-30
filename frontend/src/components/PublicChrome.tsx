'use client';
// Conditionally renders the global Navbar + Footer.
//
// Skips both on /admin/* because the admin shell owns its own chrome
// (sidebar + ops-style top bar). Without this, you'd see TWO navbars
// stacked on every admin page.

import { usePathname } from 'next/navigation';
import { Navbar } from './Navbar';
import { Footer } from './Footer';

export function PublicChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '';
  const isAdmin = pathname.startsWith('/admin');

  if (isAdmin) {
    // Admin owns its own shell — render children straight, no public chrome
    return <>{children}</>;
  }

  return (
    <>
      <Navbar />
      {/* pt-16 reserves room for the fixed Navbar (h-16) above */}
      <main className="flex-1 pt-16">{children}</main>
      <Footer />
    </>
  );
}
