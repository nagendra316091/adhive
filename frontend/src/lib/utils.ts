import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// AdHive is INR-only. `currency` arg kept for backwards compat but treated as
// INR. Indian locale formats with lakh/crore grouping (e.g. ₹1,00,000.00).
// Always shows 2 decimal places — ₹15.00 instead of ₹15.
export function formatCents(cents: number, _currency = 'INR') {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format((cents || 0) / 100);
}

// ISO-3166 alpha-2 → friendly country name (just the codes we offer in
// signup/settings; falls back to the code itself for anything else).
const COUNTRY_LABEL: Record<string, string> = {
  IN: 'India',  US: 'United States',  GB: 'United Kingdom', CA: 'Canada',
  AU: 'Australia',  DE: 'Germany',    FR: 'France',         NL: 'Netherlands',
  SG: 'Singapore',  AE: 'UAE',        BR: 'Brazil',         JP: 'Japan',
  OT: 'Other',
};
export function countryName(code?: string): string {
  if (!code) return '';
  return COUNTRY_LABEL[code.toUpperCase()] || code.toUpperCase();
}

// "Bengaluru, India" / "Bengaluru" / "India" / "" depending on what's set.
export function formatLocation(city?: string, country?: string, fallback?: string): string {
  const parts = [city?.trim(), countryName(country)].filter(Boolean);
  if (parts.length) return parts.join(', ');
  return fallback?.trim() || '';
}

export function timeAgo(iso?: string | Date) {
  if (!iso) return '';
  const d = new Date(iso).getTime();
  const diff = Math.max(0, Date.now() - d) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 86400 * 30) return `${Math.floor(diff / 86400)}d ago`;
  return new Date(iso).toLocaleDateString();
}
