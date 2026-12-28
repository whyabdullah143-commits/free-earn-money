import { useEffect, useRef, useState } from 'react';
import { formatPKR } from '@/src/lib/utils';

export function AnimatedBalance({
  value,
  currency = true,
  className = '',
}: {
  value: number;
  currency?: boolean;
  className?: string;
}) {
  const [display, setDisplay] = useState(value);
  const [glowing, setGlowing] = useState(false);
  const lastTargetRef = useRef<number>(value);
  const mountedRef = useRef(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      lastTargetRef.current = value;
      setDisplay(value);
      return;
    }

    const start = display;
    const diff = value - start;
    const changedAfterMount = mountedRef.current && Math.abs(value - lastTargetRef.current) >= 0.01;
    mountedRef.current = true;
    lastTargetRef.current = value;

    let glowTimer = 0;
    if (changedAfterMount) {
      setGlowing(false);
      // Re-trigger glow pulse cleanly on the next frame
      requestAnimationFrame(() => setGlowing(true));
      glowTimer = window.setTimeout(() => setGlowing(false), 950);
    }

    if (Math.abs(diff) < 0.01) {
      setDisplay(value);
      return () => {
        if (glowTimer) window.clearTimeout(glowTimer);
      };
    }

    const duration = 560;
    const startTime = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const progress = Math.min((now - startTime) / duration, 1);
      // Smooth spring-like ease-out curve for crisp count-up / count-down
      const eased = 1 - Math.pow(1 - progress, 4);
      setDisplay(start + diff * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
      else setDisplay(value);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      if (glowTimer) window.clearTimeout(glowTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <span
      className={`inline-block tabular-nums transition-transform duration-300 ${
        glowing ? 'lg-balance-glow scale-[1.03]' : ''
      } ${className}`}
    >
      {currency ? formatPKR(display) : Math.round(display).toLocaleString('en-PK')}
    </span>
  );
}
