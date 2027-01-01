import React, { useEffect, useRef } from 'react';

const INTERACTIVE_SELECTOR = 'button, a[href], [role="button"], [data-touch-card="true"]';
const EXCLUDED_SELECTOR = 'input, textarea, select, [contenteditable="true"], [data-no-ripple="true"]';

const SCROLL_CANCEL_PX = 10;
const TOUCH_CONFIRM_DELAY_MS = 55;
const GLOBAL_RIPPLE_DURATION_MS = 560;
const LOCAL_RIPPLE_DURATION_MS = 540;
const RELEASE_DURATION_MS = 300;
const MAX_ACTIVE_GLOBAL_RIPPLES = 10;

interface ActivePointer {
  id: number;
  startX: number;
  startY: number;
  pointerType: string;
  targetEl: HTMLElement | null;
  confirmed: boolean;
  canceled: boolean;
  confirmTimer: number | null;
}

function isDisabledControl(el: HTMLElement): boolean {
  if (el.getAttribute('aria-disabled') === 'true') return true;
  if ('disabled' in el && Boolean((el as HTMLButtonElement).disabled)) return true;
  return false;
}

function getOrCreateLocalLayer(host: HTMLElement): { layer: HTMLSpanElement; addedHostClass: boolean } {
  let addedHostClass = false;
  const computed = window.getComputedStyle(host);
  if (computed.position === 'static') {
    host.classList.add('fem-touch-host');
    addedHostClass = true;
  }

  const existing = host.querySelector(':scope > span[data-fem-ripple-layer="true"]');
  if (existing instanceof HTMLSpanElement) {
    return { layer: existing, addedHostClass };
  }

  const layer = document.createElement('span');
  layer.setAttribute('data-fem-ripple-layer', 'true');
  layer.setAttribute('aria-hidden', 'true');
  layer.className = 'fem-touch-layer';
  host.appendChild(layer);
  return { layer, addedHostClass };
}

function scheduleLayerCleanup(host: HTMLElement, layer: HTMLSpanElement, addedHostClass: boolean) {
  if (layer.childElementCount === 0) {
    layer.remove();
    if (addedHostClass && host.querySelector(':scope > span[data-fem-ripple-layer="true"]') === null) {
      host.classList.remove('fem-touch-host');
    }
  }
}

export const GlobalTouchEffects: React.FC = () => {
  const overlayRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay || typeof window === 'undefined') return;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const getMode = () => document.documentElement.dataset.animationMode || 'balanced';
    const isReduced = () => reducedMotionQuery.matches || getMode() === 'reduced';
    const isFullMode = () => !reducedMotionQuery.matches && getMode() === 'full';
    const pointers = new Map<number, ActivePointer>();
    const pendingTimers = new Set<number>();
    const releaseTimers = new WeakMap<HTMLElement, number>();
    const hostClassMap = new WeakMap<HTMLElement, boolean>();

    const trackTimer = (id: number) => {
      pendingTimers.add(id);
      return id;
    };

    const clearTrackedTimer = (id: number | null) => {
      if (id !== null) {
        window.clearTimeout(id);
        pendingTimers.delete(id);
      }
    };

    const spawnGlobalRipple = (x: number, y: number) => {
      if (isReduced()) return;
      // Cap simultaneous ambient waves to preserve 60 FPS under extreme multi-tap
      while (overlay.childElementCount >= MAX_ACTIVE_GLOBAL_RIPPLES) {
        overlay.firstElementChild?.remove();
      }
      const wave = document.createElement('span');
      wave.className = 'fem-ripple-global';
      wave.style.setProperty('--fem-x', `${x}px`);
      wave.style.setProperty('--fem-y', `${y}px`);
      overlay.appendChild(wave);

      let removed = false;
      const removeWave = () => {
        if (removed) return;
        removed = true;
        wave.remove();
        pendingTimers.delete(fallbackTimer);
      };

      const fallbackTimer = trackTimer(window.setTimeout(removeWave, GLOBAL_RIPPLE_DURATION_MS + 120));
      wave.addEventListener('animationend', removeWave, { once: true });
    };

    const spawnLocalRipple = (host: HTMLElement, clientX: number, clientY: number) => {
      if (isReduced() || !host.isConnected) return;

      const rect = host.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const localX = clientX - rect.left;
      const localY = clientY - rect.top;

      // Adaptive ripple diameter strictly bounded between 24px (start) and 90px (end)
      const endSize = Math.max(48, Math.min(90, Math.round(Math.max(rect.width, rect.height) * 0.78)));
      const startScale = Number((24 / endSize).toFixed(3));
      const sheenSize = Math.max(44, Math.min(90, Math.round(endSize * 0.92)));

      const { layer, addedHostClass } = getOrCreateLocalLayer(host);
      if (addedHostClass) {
        hostClassMap.set(host, true);
      }

      const wave = document.createElement('span');
      wave.className = 'fem-ripple-local';
      wave.style.width = `${endSize}px`;
      wave.style.height = `${endSize}px`;
      wave.style.left = `${localX}px`;
      wave.style.top = `${localY}px`;
      wave.style.setProperty('--fem-start-scale', `${startScale}`);

      const sheen = document.createElement('span');
      sheen.className = 'fem-ripple-sheen';
      sheen.style.width = `${sheenSize}px`;
      sheen.style.height = `${sheenSize}px`;
      sheen.style.left = `${localX}px`;
      sheen.style.top = `${localY}px`;

      layer.appendChild(sheen);
      layer.appendChild(wave);

      let waveRemoved = false;
      const cleanupWave = () => {
        if (waveRemoved) return;
        waveRemoved = true;
        wave.remove();
        pendingTimers.delete(waveFallback);
        scheduleLayerCleanup(host, layer, Boolean(hostClassMap.get(host)));
      };
      const waveFallback = trackTimer(window.setTimeout(cleanupWave, LOCAL_RIPPLE_DURATION_MS + 120));
      wave.addEventListener('animationend', cleanupWave, { once: true });

      let sheenRemoved = false;
      const cleanupSheen = () => {
        if (sheenRemoved) return;
        sheenRemoved = true;
        sheen.remove();
        pendingTimers.delete(sheenFallback);
        scheduleLayerCleanup(host, layer, Boolean(hostClassMap.get(host)));
      };
      const sheenFallback = trackTimer(window.setTimeout(cleanupSheen, LOCAL_RIPPLE_DURATION_MS + 60));
      sheen.addEventListener('animationend', cleanupSheen, { once: true });
    };

    const applyPressDown = (host: HTMLElement) => {
      if (isReduced() || !host.isConnected) return;
      const prevTimer = releaseTimers.get(host);
      if (prevTimer) {
        clearTrackedTimer(prevTimer);
        releaseTimers.delete(host);
      }
      host.setAttribute('data-fem-press', 'down');
    };

    const applyPressRelease = (host: HTMLElement) => {
      if (!host.isConnected || host.getAttribute('data-fem-press') !== 'down') return;
      const prevTimer = releaseTimers.get(host);
      if (prevTimer) {
        clearTrackedTimer(prevTimer);
        releaseTimers.delete(host);
      }
      host.setAttribute('data-fem-press', 'release');
      const timerId = window.setTimeout(() => {
        pendingTimers.delete(timerId);
        releaseTimers.delete(host);
        if (host.getAttribute('data-fem-press') === 'release') {
          host.removeAttribute('data-fem-press');
        }
      }, RELEASE_DURATION_MS + 40);
      trackTimer(timerId);
      releaseTimers.set(host, timerId);
    };

    const confirmPointerEffect = (entry: ActivePointer) => {
      if (entry.confirmed || entry.canceled || isReduced()) return;
      entry.confirmed = true;
      if (entry.targetEl) {
        // Single-ripple rule: interactive targets get clipped internal wave + sheen (no duplicate global wave)
        applyPressDown(entry.targetEl);
        spawnLocalRipple(entry.targetEl, entry.startX, entry.startY);
        if (entry.pointerType === 'touch' && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(8);
          } catch {
            // Ignore blocked vibration API
          }
        }
      } else {
        spawnGlobalRipple(entry.startX, entry.startY);
      }
    };

    // Track desktop hover tilt + magnetic CTA micro-pull without React re-renders
    let activeTiltEl: HTMLElement | null = null;
    let activeMagEl: HTMLElement | null = null;

    const resetTilt = (el: HTMLElement | null) => {
      if (!el) return;
      el.style.setProperty('--tilt-x', '0deg');
      el.style.setProperty('--tilt-y', '0deg');
      el.style.setProperty('--glare-opacity', '0');
    };

    const resetMagnetic = (el: HTMLElement | null) => {
      if (!el) return;
      el.style.setProperty('--mag-x', '0px');
      el.style.setProperty('--mag-y', '0px');
    };

    const onPointerMoveHover = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      if (!isFullMode()) {
        if (activeTiltEl) {
          resetTilt(activeTiltEl);
          activeTiltEl = null;
        }
        if (activeMagEl) {
          resetMagnetic(activeMagEl);
          activeMagEl = null;
        }
        return;
      }
      const target = e.target instanceof Element ? e.target : null;

      // 3D tilt + specular light glare
      const tiltMatch = target?.closest('[data-tilt="true"]');
      const nextTilt = tiltMatch instanceof HTMLElement ? tiltMatch : null;
      if (activeTiltEl && activeTiltEl !== nextTilt) {
        resetTilt(activeTiltEl);
      }
      activeTiltEl = nextTilt;
      if (nextTilt) {
        const rect = nextTilt.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const px = (e.clientX - rect.left) / rect.width;
          const py = (e.clientY - rect.top) / rect.height;
          const tiltY = ((px - 0.5) * 6.5).toFixed(2);
          const tiltX = ((0.5 - py) * 6.5).toFixed(2);
          nextTilt.style.setProperty('--tilt-x', `${tiltX}deg`);
          nextTilt.style.setProperty('--tilt-y', `${tiltY}deg`);
          nextTilt.style.setProperty('--mx', `${(px * 100).toFixed(1)}%`);
          nextTilt.style.setProperty('--my', `${(py * 100).toFixed(1)}%`);
          nextTilt.style.setProperty('--glare-opacity', '1');
        }
      }

      // Subtle magnetic micro-pull (max 3px) on primary liquid glass CTAs
      const magMatch = target?.closest('.lg-magnetic');
      const nextMag = magMatch instanceof HTMLElement && !isDisabledControl(magMatch) ? magMatch : null;
      if (activeMagEl && activeMagEl !== nextMag) {
        resetMagnetic(activeMagEl);
      }
      activeMagEl = nextMag;
      if (nextMag) {
        const rect = nextMag.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
          const dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
          nextMag.style.setProperty('--mag-x', `${(dx * 3).toFixed(2)}px`);
          nextMag.style.setProperty('--mag-y', `${(dy * 2.5).toFixed(2)}px`);
        }
      }
    };

    const onWindowLeave = () => {
      resetTilt(activeTiltEl);
      resetMagnetic(activeMagEl);
      activeTiltEl = null;
      activeMagEl = null;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (isReduced()) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const target = e.target instanceof Element ? e.target : null;
      if (!target) return;

      // Never trigger touch ripples or press scaling on typing inputs / explicit exclusions
      if (target.closest(EXCLUDED_SELECTOR)) return;

      const interactiveMatch = target.closest(INTERACTIVE_SELECTOR);
      let targetEl: HTMLElement | null = null;
      if (interactiveMatch instanceof HTMLElement && !isDisabledControl(interactiveMatch)) {
        targetEl = interactiveMatch;
      }

      const entry: ActivePointer = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        pointerType: e.pointerType,
        targetEl,
        confirmed: false,
        canceled: false,
        confirmTimer: null,
      };
      pointers.set(e.pointerId, entry);

      if (e.pointerType === 'touch') {
        // Short confirmation window prevents accidental ripples during vertical scrolling/swiping
        const timerId = window.setTimeout(() => {
          entry.confirmTimer = null;
          pendingTimers.delete(timerId);
          confirmPointerEffect(entry);
        }, TOUCH_CONFIRM_DELAY_MS);
        entry.confirmTimer = trackTimer(timerId);
      } else {
        confirmPointerEffect(entry);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      onPointerMoveHover(e);
      const entry = pointers.get(e.pointerId);
      if (!entry || entry.canceled) return;

      const dx = e.clientX - entry.startX;
      const dy = e.clientY - entry.startY;
      if (dx * dx + dy * dy > SCROLL_CANCEL_PX * SCROLL_CANCEL_PX) {
        entry.canceled = true;
        clearTrackedTimer(entry.confirmTimer);
        entry.confirmTimer = null;
        if (entry.confirmed && entry.targetEl) {
          applyPressRelease(entry.targetEl);
        }
        pointers.delete(e.pointerId);
      }
    };

    const finishPointer = (e: PointerEvent, isCancel: boolean) => {
      const entry = pointers.get(e.pointerId);
      if (!entry) return;

      clearTrackedTimer(entry.confirmTimer);
      entry.confirmTimer = null;

      if (!isCancel && !entry.canceled && !entry.confirmed) {
        // Quick tap faster than confirmation delay still renders a crisp immediate wave + spring release
        confirmPointerEffect(entry);
      }

      if (entry.confirmed && entry.targetEl) {
        const host = entry.targetEl;
        if (e.pointerType === 'touch' && !isCancel) {
          // Ensure a quick tap visibly settles at 0.97 before springing back; tracked per element so rapid taps never collide
          const prevQuick = releaseTimers.get(host);
          if (prevQuick) {
            clearTrackedTimer(prevQuick);
            releaseTimers.delete(host);
          }
          const quickReleaseId = window.setTimeout(() => {
            pendingTimers.delete(quickReleaseId);
            releaseTimers.delete(host);
            applyPressRelease(host);
          }, 90);
          trackTimer(quickReleaseId);
          releaseTimers.set(host, quickReleaseId);
        } else {
          applyPressRelease(host);
        }
      }

      pointers.delete(e.pointerId);
    };

    const onPointerUp = (e: PointerEvent) => finishPointer(e, false);
    const onPointerCancel = (e: PointerEvent) => finishPointer(e, true);

    window.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true });
    window.addEventListener('pointermove', onPointerMove, { capture: true, passive: true });
    window.addEventListener('pointerup', onPointerUp, { capture: true, passive: true });
    window.addEventListener('pointercancel', onPointerCancel, { capture: true, passive: true });
    document.addEventListener('pointerleave', onWindowLeave, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', onPointerDown, { capture: true });
      window.removeEventListener('pointermove', onPointerMove, { capture: true });
      window.removeEventListener('pointerup', onPointerUp, { capture: true });
      window.removeEventListener('pointercancel', onPointerCancel, { capture: true });
      document.removeEventListener('pointerleave', onWindowLeave);

      resetTilt(activeTiltEl);
      resetMagnetic(activeMagEl);
      pendingTimers.forEach((timerId) => window.clearTimeout(timerId));
      pendingTimers.clear();
      pointers.forEach((entry) => {
        if (entry.targetEl) {
          entry.targetEl.removeAttribute('data-fem-press');
        }
      });
      pointers.clear();
      overlay.replaceChildren();
    };
  }, []);

  return <div ref={overlayRef} className="fem-touch-overlay" aria-hidden="true" />;
};
