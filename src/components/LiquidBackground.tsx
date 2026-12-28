import React, { useEffect, useRef } from 'react';

/**
 * Lightweight, GPU-accelerated Liquid Glass ambient background with:
 * - Animated multi-stop mesh gradient
 * - Morphing liquid blobs + subtle scroll parallax (zero React re-renders)
 * - Soft glass wave band & minimal ambient particles
 * Strictly pointer-events: none and disabled under prefers-reduced-motion.
 */
export const LiquidBackground: React.FC = () => {
  const parallaxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = parallaxRef.current;
    if (!el || typeof window === 'undefined') return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduced.matches) return;

    let rafId = 0;
    const updateParallax = () => {
      rafId = 0;
      const offset = Math.min(window.scrollY * 0.08, 48);
      el.style.transform = `translate3d(0, ${-offset}px, 0)`;
    };

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateParallax);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Multi-stop adaptive mesh gradient */}
      <div className="absolute inset-0 lg-bg-mesh transition-colors duration-500" />

      {/* Subtle scroll-parallax liquid layer */}
      <div ref={parallaxRef} className="absolute -inset-12 will-change-transform">
        {/* Morphing liquid blob top-left */}
        <div
          className="lg-blob-a absolute -top-24 -left-20 w-[38vw] min-w-[260px] max-w-[520px] aspect-square opacity-45 dark:opacity-35 blur-3xl"
          style={{
            background:
              'radial-gradient(circle at 35% 35%, rgba(96,165,250,0.48), rgba(37,99,235,0.20) 58%, transparent 78%)',
          }}
        />
        {/* Morphing liquid blob bottom-right */}
        <div
          className="lg-blob-b absolute -bottom-28 -right-24 w-[42vw] min-w-[280px] max-w-[560px] aspect-square opacity-40 dark:opacity-30 blur-3xl"
          style={{
            background:
              'radial-gradient(circle at 60% 60%, rgba(56,189,248,0.42), rgba(29,78,216,0.20) 58%, transparent 78%)',
          }}
        />

        {/* Soft translucent gradient wave ribbon */}
        <div
          className="lg-wave-band absolute top-[34%] -left-[10%] w-[120%] h-40 opacity-25 dark:opacity-15 blur-2xl"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(96,165,250,0.32) 32%, rgba(255,255,255,0.28) 52%, rgba(37,99,235,0.26) 72%, transparent 100%)',
          }}
        />

        {/* Minimal floating 3D glass rings */}
        <div className="hidden md:block lg-blob-b absolute top-[18%] right-[12%] w-32 h-32 rounded-full border border-royal-blue/15 dark:border-sky-blue/20 bg-white/10 dark:bg-sky-blue/5 backdrop-blur-sm shadow-lg shadow-royal-blue/5" />
        <div className="hidden md:block lg-blob-a absolute bottom-[22%] left-[10%] w-24 h-24 rounded-full border border-royal-blue/12 dark:border-sky-blue/15 bg-white/10 dark:bg-royal-blue/5 backdrop-blur-sm" />

        {/* Subtle ambient particles */}
        <span className="lg-particle absolute top-[22%] left-[28%] w-2 h-2 rounded-full bg-royal-blue/30 dark:bg-sky-blue/40" />
        <span
          className="lg-particle absolute top-[62%] left-[78%] w-2.5 h-2.5 rounded-full bg-sky-blue/35 dark:bg-white/30"
          style={{ animationDelay: '-3.5s', animationDuration: '12s' }}
        />
        <span
          className="lg-particle absolute top-[44%] left-[52%] w-1.5 h-1.5 rounded-full bg-royal-blue/25 dark:bg-sky-blue/35"
          style={{ animationDelay: '-6s', animationDuration: '14s' }}
        />
        <span
          className="lg-particle absolute top-[78%] left-[24%] w-2 h-2 rounded-full bg-sky-blue/30 dark:bg-blue-300/35"
          style={{ animationDelay: '-1.8s', animationDuration: '11s' }}
        />
      </div>
    </div>
  );
};
