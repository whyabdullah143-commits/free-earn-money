import React, { useEffect, useRef } from 'react';

/**
 * Lightweight, GPU-accelerated Liquid Glass ambient background with:
 * - Animated multi-stop mesh gradient
 * - Morphing liquid blobs + subtle scroll parallax (zero React re-renders)
 * - Desktop mouse-follow spotlight (active only in full animation mode)
 * - Automatic animation pause when browser tab is hidden
 * Strictly pointer-events: none and disabled under reduced motion / reduced mode.
 */
export const LiquidBackground: React.FC = () => {
  const parallaxRef = useRef<HTMLDivElement | null>(null);
  const spotlightRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const root = document.documentElement;
    const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const getMode = () => root.dataset.animationMode || 'balanced';
    const isMotionAllowed = () => !reducedQuery.matches && getMode() !== 'reduced';

    // Pause all ambient CSS animations whenever the browser tab is hidden
    const onVisibility = () => {
      root.classList.toggle('mm-tab-hidden', document.hidden);
    };
    onVisibility();
    document.addEventListener('visibilitychange', onVisibility);

    // Scroll parallax (GPU transform only, zero re-renders)
    const parallaxEl = parallaxRef.current;
    let scrollRaf = 0;
    const updateParallax = () => {
      scrollRaf = 0;
      if (!parallaxEl || !isMotionAllowed() || document.hidden) return;
      const offset = Math.min(window.scrollY * 0.07, 44);
      parallaxEl.style.transform = `translate3d(0, ${-offset}px, 0)`;
    };
    const onScroll = () => {
      if (!isMotionAllowed() || document.hidden) return;
      if (!scrollRaf) scrollRaf = window.requestAnimationFrame(updateParallax);
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    // Desktop mouse-follow ambient spotlight (active only in 'full' mode)
    const spotlightEl = spotlightRef.current;
    let spotRaf = 0;
    let spotX = window.innerWidth * 0.5;
    let spotY = window.innerHeight * 0.35;
    const flushSpotlight = () => {
      spotRaf = 0;
      if (!spotlightEl) return;
      spotlightEl.style.transform = `translate3d(${spotX}px, ${spotY}px, 0)`;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!spotlightEl || e.pointerType !== 'mouse' || document.hidden) return;
      if (reducedQuery.matches || getMode() !== 'full') {
        spotlightEl.dataset.active = 'false';
        return;
      }
      spotX = e.clientX;
      spotY = e.clientY;
      spotlightEl.dataset.active = 'true';
      if (!spotRaf) spotRaf = window.requestAnimationFrame(flushSpotlight);
    };
    const onPointerLeave = () => {
      if (spotlightEl) spotlightEl.dataset.active = 'false';
    };
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });

    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      if (scrollRaf) window.cancelAnimationFrame(scrollRaf);
      if (spotRaf) window.cancelAnimationFrame(spotRaf);
      root.classList.remove('mm-tab-hidden');
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Multi-stop adaptive mesh gradient */}
      <div className="absolute inset-0 lg-bg-mesh transition-colors duration-500" />

      {/* Desktop mouse-follow ambient spotlight (styled off outside full mode) */}
      <div ref={spotlightRef} className="mm-spotlight-orb hidden md:block" data-active="false" />

      {/* Subtle scroll-parallax liquid layer */}
      <div ref={parallaxRef} className="absolute -inset-12">
        {/* Morphing liquid blob top-left */}
        <div
          className="lg-blob-a absolute -top-24 -left-20 w-[38vw] min-w-[260px] max-w-[520px] aspect-square opacity-45 dark:opacity-35"
          style={{
            background:
              'radial-gradient(circle at 35% 35%, rgba(96,165,250,0.42), rgba(37,99,235,0.16) 52%, transparent 74%)',
          }}
        />
        {/* Morphing liquid blob bottom-right */}
        <div
          className="lg-blob-b absolute -bottom-28 -right-24 w-[42vw] min-w-[280px] max-w-[560px] aspect-square opacity-40 dark:opacity-30"
          style={{
            background:
              'radial-gradient(circle at 60% 60%, rgba(56,189,248,0.38), rgba(29,78,216,0.16) 52%, transparent 74%)',
          }}
        />

        {/* Soft translucent gradient wave ribbon */}
        <div
          className="lg-wave-band absolute top-[34%] -left-[10%] w-[120%] h-40 opacity-20 dark:opacity-12"
          style={{
            background:
              'linear-gradient(90deg, transparent 0%, rgba(96,165,250,0.28) 32%, rgba(255,255,255,0.22) 52%, rgba(37,99,235,0.22) 72%, transparent 100%)',
          }}
        />

        {/* Minimal floating 3D glass rings */}
        <div className="hidden md:block lg-blob-b absolute top-[18%] right-[12%] w-32 h-32 rounded-full border border-royal-blue/15 dark:border-sky-blue/20 bg-white/10 dark:bg-sky-blue/5 shadow-lg shadow-royal-blue/5" />
        <div className="hidden md:block lg-blob-a absolute bottom-[22%] left-[10%] w-24 h-24 rounded-full border border-royal-blue/12 dark:border-sky-blue/15 bg-white/10 dark:bg-royal-blue/5" />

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
