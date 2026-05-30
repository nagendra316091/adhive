import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="container py-24 text-center">
      <h1 className="font-display text-6xl font-bold">404</h1>
      <p className="muted mt-2">This page doesn't exist (yet).</p>
      <Link href="/" className="btn-primary mt-6">Back home</Link>
    </div>
  );
}
