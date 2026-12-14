'use client';

import { useEffect } from 'react';

/**
 * Lightweight runtime optimizer for older smartphones:
 * 1. Tags low-memory / low-core mobile devices with `.perf-lite` so CSS keeps
 *    the exact same coastal glass visual at a fraction of GPU fill-rate.
 * 2. Pauses background wave animations only during active scroll momentum
 *    (`.is-scrolling`) so mobile GPUs can cache blurred surfaces cleanly at 60fps.
 */
export default function PerfOptimizer() {
  useEffect(() => {
    const root = document.documentElement;

    const isMobileViewport = window.innerWidth <= 767 || window.matchMedia('(pointer: coarse)').matches;
    const cores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 8;
    const mem = typeof navigator.deviceMemory === 'number' ? navigator.deviceMemory : 8;

    if (isMobileViewport && (cores <= 4 || mem <= 4)) {
      root.classList.add('perf-lite');
    }

    let scrollTimer = 0;
    const onScroll = () => {
      const backdrop = document.getElementById('coastal-backdrop');
      if (backdrop && !backdrop.classList.contains('is-scrolling')) {
        backdrop.classList.add('is-scrolling');
      }
      if (scrollTimer) window.clearTimeout(scrollTimer);
      scrollTimer = window.setTimeout(() => {
        const el = document.getElementById('coastal-backdrop');
        if (el) el.classList.remove('is-scrolling');
      }, 160);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (scrollTimer) window.clearTimeout(scrollTimer);
      const el = document.getElementById('coastal-backdrop');
      if (el) el.classList.remove('is-scrolling');
    };
  }, []);

  return null;
}
