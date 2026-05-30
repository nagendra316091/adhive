import { cn } from '@/lib/utils';

export function Section({
  title,
  subtitle,
  children,
  className,
  cta,
}: {
  title?: React.ReactNode;
  subtitle?: React.ReactNode;
  cta?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn('container py-14', className)}>
      {(title || subtitle || cta) && (
        <div className="flex items-end justify-between gap-4 mb-8">
          <div>
            {title && <h2 className="font-display text-3xl md:text-4xl font-bold">{title}</h2>}
            {subtitle && <p className="muted mt-2 max-w-2xl">{subtitle}</p>}
          </div>
          {cta}
        </div>
      )}
      {children}
    </section>
  );
}
