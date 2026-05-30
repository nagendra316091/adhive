'use client';
import { motion, useReducedMotion } from 'framer-motion';

/** Drifting gradient mesh — looks like an AI-generated abstract painting */
export function GradientMesh({ className = '' }: { className?: string }) {
  const reduced = useReducedMotion();
  return (
    <div className={`absolute inset-0 overflow-hidden pointer-events-none ${className}`} aria-hidden>
      <motion.div
        className="absolute -top-1/3 -left-1/4 h-[60vw] w-[60vw] rounded-full blur-3xl opacity-50"
        style={{ background: 'radial-gradient(circle, #10b981 0%, transparent 60%)' }}
        animate={reduced ? undefined : { x: [0, 50, 0], y: [0, 30, 0], scale: [1, 1.05, 1] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute -bottom-1/3 -right-1/4 h-[55vw] w-[55vw] rounded-full blur-3xl opacity-40"
        style={{ background: 'radial-gradient(circle, #f59e0b 0%, transparent 60%)' }}
        animate={reduced ? undefined : { x: [0, -40, 0], y: [0, -25, 0], scale: [1, 1.08, 1] }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute top-1/3 left-1/3 h-[35vw] w-[35vw] rounded-full blur-3xl opacity-30"
        style={{ background: 'radial-gradient(circle, #ec4899 0%, transparent 60%)' }}
        animate={reduced ? undefined : { x: [0, 30, -20, 0], y: [0, -20, 30, 0], scale: [1, 1.1, 0.95, 1] }}
        transition={{ duration: 25, repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  );
}

/** Morphing blob — looks like AI-generated organic shape */
export function MorphBlob({ tone = 'from-brand-400 to-brand-600', className = '', size = 320 }: { tone?: string; className?: string; size?: number }) {
  const reduced = useReducedMotion();
  const paths = [
    'M40,-62.1C50.6,-55.2,57.4,-42.6,63.7,-29.4C70,-16.3,75.9,-2.6,73.6,9.6C71.3,21.7,60.8,32.4,49.7,42.7C38.6,53,26.9,63,12.8,67.8C-1.4,72.7,-17.9,72.4,-30.7,65.4C-43.5,58.4,-52.5,44.7,-58.7,30.5C-64.9,16.3,-68.2,1.7,-66.7,-12.7C-65.2,-27.1,-58.8,-41.2,-48.1,-49.1C-37.5,-57,-22.6,-58.7,-7.8,-58.1C7,-57.4,29.4,-69,40,-62.1Z',
    'M44.6,-72.7C57.9,-65.7,68.5,-53.4,73.5,-39.3C78.5,-25.2,77.9,-9.4,73.8,4.6C69.7,18.5,62.1,30.6,52.6,41.8C43,53,31.5,63.4,17.6,68.7C3.7,73.9,-12.6,74.1,-26.4,68.6C-40.2,63.1,-51.5,52,-58.7,38.9C-65.8,25.8,-68.9,10.7,-69.5,-5.3C-70,-21.3,-68,-38.2,-58.6,-46.7C-49.2,-55.2,-32.4,-55.3,-18.1,-60.3C-3.8,-65.3,8,-75.2,21.1,-77.1C34.1,-79,48.6,-73,44.6,-72.7Z',
    'M37.3,-58.9C49.2,-53.1,60.6,-44.8,67.5,-33.4C74.4,-22,76.7,-7.5,74.7,6.5C72.7,20.5,66.3,33.9,56.5,43.7C46.7,53.5,33.4,59.6,19.4,63.6C5.4,67.5,-9.4,69.2,-22.6,65.5C-35.8,61.7,-47.5,52.4,-55.2,40.6C-62.8,28.7,-66.5,14.4,-66.5,0C-66.5,-14.3,-62.8,-28.6,-54.6,-39.4C-46.4,-50.1,-33.6,-57.2,-20.6,-62.3C-7.6,-67.4,5.6,-70.5,17.9,-68.6C30.2,-66.7,25.4,-64.7,37.3,-58.9Z',
  ];

  return (
    <div className={`relative ${className}`} aria-hidden>
      <svg viewBox="-100 -100 200 200" width={size} height={size} className="overflow-visible">
        <defs>
          <linearGradient id={`blob-grad-${tone.replace(/[^a-z0-9]/gi, '')}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="currentColor" className={`text-[${tone.split(' ')[0].replace('from-', '')}]`} />
          </linearGradient>
        </defs>
        <motion.path
          fill="url(#blob-grad)"
          className={`bg-gradient-to-br ${tone}`}
          initial={{ d: paths[0] }}
          animate={reduced ? undefined : { d: paths }}
          transition={{ duration: 14, repeat: Infinity, repeatType: 'reverse', ease: 'easeInOut' }}
        />
      </svg>
    </div>
  );
}

/** Constellation dots — animated particle network */
export function Constellation({ className = '', dotCount = 28 }: { className?: string; dotCount?: number }) {
  const reduced = useReducedMotion();
  const dots = Array.from({ length: dotCount }).map((_, i) => ({
    id: i,
    x: (i * 137.5) % 100,
    y: (i * 73.3) % 100,
    delay: (i % 6) * 0.4,
  }));

  return (
    <div className={`absolute inset-0 overflow-hidden pointer-events-none ${className}`} aria-hidden>
      <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice">
        {dots.map((d) => (
          <motion.circle
            key={d.id}
            cx={d.x}
            cy={d.y}
            r="0.3"
            fill="rgb(var(--accent))"
            initial={{ opacity: 0.15 }}
            animate={reduced ? undefined : { opacity: [0.15, 0.8, 0.15] }}
            transition={{ duration: 3, repeat: Infinity, delay: d.delay, ease: 'easeInOut' }}
          />
        ))}
        {dots.slice(0, dotCount - 1).map((d, i) => {
          const next = dots[i + 1];
          return (
            <motion.line
              key={`l-${d.id}`}
              x1={d.x}
              y1={d.y}
              x2={next.x}
              y2={next.y}
              stroke="rgb(var(--accent))"
              strokeWidth="0.05"
              initial={{ opacity: 0 }}
              animate={reduced ? undefined : { opacity: [0, 0.15, 0] }}
              transition={{ duration: 5, repeat: Infinity, delay: d.delay * 0.5, ease: 'easeInOut' }}
            />
          );
        })}
      </svg>
    </div>
  );
}

/** Animated grid backdrop — for technical/data feel */
export function GridBackdrop({ className = '' }: { className?: string }) {
  return (
    <div className={`absolute inset-0 pointer-events-none ${className}`} aria-hidden>
      <div
        className="absolute inset-0 opacity-[0.07] dark:opacity-[0.09]"
        style={{
          backgroundImage:
            'linear-gradient(rgb(var(--fg)) 1px, transparent 1px), linear-gradient(90deg, rgb(var(--fg)) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
          maskImage: 'radial-gradient(ellipse at center, rgba(0,0,0,1) 30%, transparent 75%)',
          WebkitMaskImage: 'radial-gradient(ellipse at center, rgba(0,0,0,1) 30%, transparent 75%)',
        }}
      />
    </div>
  );
}
