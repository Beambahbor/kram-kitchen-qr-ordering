'use client';

import { useEffect } from 'react';

let lockCount = 0;
let savedScrollY = 0;
let lockedPathname = '';

/**
 * Bulletproof iOS Safari + Android + Desktop body scroll lock.
 * Prevents background page scrolling while a modal/drawer is open,
 * and restores the exact scroll position with zero jump on close.
 */
export function useBodyScrollLock(locked) {
  useEffect(() => {
    if (!locked) return undefined;

    const body = document.body;
    const html = document.documentElement;

    if (lockCount === 0) {
      savedScrollY = window.scrollY || window.pageYOffset || 0;
      lockedPathname = window.location.pathname;
      body.style.position = 'fixed';
      body.style.top = `-${savedScrollY}px`;
      body.style.left = '0';
      body.style.right = '0';
      body.style.width = '100%';
      body.style.overflow = 'hidden';
      html.style.overscrollBehavior = 'none';
    }
    lockCount += 1;

    return () => {
      lockCount = Math.max(0, lockCount - 1);
      if (lockCount === 0) {
        const prevScrollBehavior = html.style.scrollBehavior;
        html.style.scrollBehavior = 'auto';
        body.style.position = '';
        body.style.top = '';
        body.style.left = '';
        body.style.right = '';
        body.style.width = '';
        body.style.overflow = '';
        html.style.overscrollBehavior = '';
        if (window.location.pathname === lockedPathname) {
          window.scrollTo(0, savedScrollY);
        }
        html.style.scrollBehavior = prevScrollBehavior;
      }
    };
  }, [locked]);
}
