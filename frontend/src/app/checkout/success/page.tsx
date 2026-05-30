import Link from 'next/link';
import { CheckCircle2 } from 'lucide-react';

export default function CheckoutSuccess() {
  return (
    <div className="container py-24 max-w-md text-center">
      <CheckCircle2 className="text-emerald-500 mx-auto" size={64} />
      <h1 className="font-display text-3xl font-bold mt-6">Payment successful</h1>
      <p className="muted mt-2">
        Your purchase is being confirmed via webhook. Files will appear in your downloads
        within a few seconds.
      </p>
      <Link href="/dashboard" className="btn-primary mt-6">Go to dashboard</Link>
    </div>
  );
}
