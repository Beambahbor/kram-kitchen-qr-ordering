'use client';

import React, { useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { Search, X } from 'lucide-react';

/**
 * Authentic iOS 26 Liquid Glass Segmented Control
 * - Real mass-spring-damper physics in requestAnimationFrame (0 React re-renders during motion)
 * - Velocity-based liquid droplet squish & stretch
 * - Crystal-clear refractive glass lens bulging slightly above/below the recessed dark track
 * - Supports both tap selection and smooth press-and-slide dragging across categories
 */
export default function LiquidGlassCategoryBar({
  categories = [],
  activeCat,
  onSelectCategory,
  searchOpen,
  onToggleSearch,
}) {
  const scrollRef = useRef(null);
  const innerRef = useRef(null);
  const lensRef = useRef(null);
  const btnRefs = useRef(new Map());

  // Spring physics state (mutated directly in rAF for silky 60/120Hz motion)
  const physRef = useRef({
    x: 0,
    vx: 0,
    tx: 0,
    w: 0,
    vw: 0,
    tw: 0,
    scale: 1,
    tScale: 1,
    initialized: false,
    rafId: 0,
    lastTime: 0,
  });

  const dragRef = useRef(null);

  const tabs = [
    { slug: 'all', name: 'ทั้งหมด' },
    ...categories.map((c) => ({ slug: c.slug, name: c.name })),
  ];

  const applyLensDOM = useCallback((x, w, stretchX, scaleY) => {
    const el = lensRef.current;
    if (!el) return;
    el.style.opacity = '1';
    el.style.width = `${w}px`;
    el.style.transform = `translate3d(${x}px, 0, 0) scale(${stretchX.toFixed(4)}, ${scaleY.toFixed(4)})`;
  }, []);

  const stepSpring = useCallback(
    (now) => {
      const p = physRef.current;
      const dt = p.lastTime ? Math.min(0.032, (now - p.lastTime) / 1000) : 0.016;
      p.lastTime = now;

      // Critically-lively iOS 26 spring constants
      const stiffness = dragRef.current?.moved ? 520 : 320;
      const damping = dragRef.current?.moved ? 34 : 25;

      const ax = (p.tx - p.x) * stiffness - p.vx * damping;
      p.vx += ax * dt;
      p.x += p.vx * dt;

      const aw = (p.tw - p.w) * stiffness - p.vw * damping;
      p.vw += aw * dt;
      p.w += p.vw * dt;

      p.scale += (p.tScale - p.scale) * Math.min(1, dt * 18);

      // Subtle liquid-droplet velocity stretch (stretches slightly when gliding fast)
      const speed = Math.min(1200, Math.abs(p.vx));
      const velStretch = speed * 0.000085;
      const stretchX = p.scale * (1 + velStretch);
      const scaleY = p.scale * (1 - velStretch * 0.45);

      applyLensDOM(p.x, Math.max(44, p.w), stretchX, scaleY);

      const settled =
        !dragRef.current?.moved &&
        Math.abs(p.tx - p.x) < 0.15 &&
        Math.abs(p.vx) < 0.4 &&
        Math.abs(p.tw - p.w) < 0.15 &&
        Math.abs(p.vw) < 0.4 &&
        Math.abs(p.tScale - p.scale) < 0.002;

      if (settled) {
        p.x = p.tx;
        p.w = p.tw;
        p.vx = 0;
        p.vw = 0;
        p.scale = p.tScale;
        p.rafId = 0;
        p.lastTime = 0;
        applyLensDOM(p.x, p.w, 1, 1);
        return;
      }

      p.rafId = window.requestAnimationFrame(stepSpring);
    },
    [applyLensDOM]
  );

  const kickSpring = useCallback(() => {
    const p = physRef.current;
    if (!p.rafId) {
      p.lastTime = 0;
      p.rafId = window.requestAnimationFrame(stepSpring);
    }
  }, [stepSpring]);

  const syncTargetToActive = useCallback(
    (instant = false) => {
      const el = btnRefs.current.get(activeCat);
      if (!el) return;
      const p = physRef.current;
      p.tx = el.offsetLeft;
      p.tw = el.offsetWidth;
      p.tScale = 1;

      if (!p.initialized || instant) {
        p.x = p.tx;
        p.w = p.tw;
        p.vx = 0;
        p.vw = 0;
        p.scale = 1;
        p.initialized = true;
        applyLensDOM(p.x, p.w, 1, 1);
      } else {
        kickSpring();
      }
    },
    [activeCat, applyLensDOM, kickSpring]
  );

  useLayoutEffect(() => {
    syncTargetToActive(false);
  }, [syncTargetToActive, categories.length]);

  useEffect(() => {
    const scroller = scrollRef.current;
    const activeEl = btnRefs.current.get(activeCat);
    if (scroller && activeEl && !dragRef.current) {
      const targetLeft =
        activeEl.offsetLeft - scroller.clientWidth / 2 + activeEl.offsetWidth / 2;
      scroller.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
    }
  }, [activeCat]);

  useEffect(() => {
    const inner = innerRef.current;
    if (!inner || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => {
      if (!dragRef.current) syncTargetToActive(true);
    });
    ro.observe(inner);
    const onResize = () => syncTargetToActive(true);
    window.addEventListener('resize', onResize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', onResize);
      if (physRef.current.rafId) {
        window.cancelAnimationFrame(physRef.current.rafId);
        physRef.current.rafId = 0;
      }
    };
  }, [syncTargetToActive]);

  const findTabAtClientX = useCallback(
    (clientX) => {
      let bestSlug = activeCat;
      let bestDist = Infinity;
      for (const tab of tabs) {
        const el = btnRefs.current.get(tab.slug);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const center = rect.left + rect.width / 2;
        const dist = Math.abs(clientX - center);
        if (dist < bestDist) {
          bestDist = dist;
          bestSlug = tab.slug;
        }
      }
      return bestSlug;
    },
    [tabs, activeCat]
  );

  // Smooth iOS 26 press-and-slide lens interaction
  const handlePointerDown = (e, slug) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (slug !== activeCat) return;

    const activeEl = btnRefs.current.get(activeCat);
    const inner = innerRef.current;
    if (!activeEl || !inner) return;

    dragRef.current = {
      startClientX: e.clientX,
      startLensX: activeEl.offsetLeft,
      maxX: Math.max(0, inner.scrollWidth - activeEl.offsetWidth - 46),
      moved: false,
      lastSlug: activeCat,
    };

    // Subtle lift when pressing the glass droplet
    physRef.current.tScale = 1.04;
    kickSpring();
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag) return;
    const deltaX = e.clientX - drag.startClientX;
    if (!drag.moved && Math.abs(deltaX) > 5) {
      drag.moved = true;
    }
    if (!drag.moved) return;

    const hoveredSlug = findTabAtClientX(e.clientX);
    const hoveredEl = btnRefs.current.get(hoveredSlug);
    const targetW = hoveredEl ? hoveredEl.offsetWidth : physRef.current.tw;
    const maxX = Math.max(4, (innerRef.current?.scrollWidth || 300) - targetW - 46);
    const nextX = Math.max(4, Math.min(maxX, drag.startLensX + deltaX));

    drag.lastSlug = hoveredSlug;
    physRef.current.tx = nextX;
    physRef.current.tw = targetW;
    physRef.current.tScale = 1.07;
    kickSpring();
  };

  const handlePointerEnd = () => {
    const drag = dragRef.current;
    if (!drag) return;
    const wasMoved = drag.moved;
    const finalSlug = drag.lastSlug;
    dragRef.current = null;
    physRef.current.tScale = 1;

    if (wasMoved && finalSlug && finalSlug !== activeCat) {
      onSelectCategory(finalSlug);
    } else {
      syncTargetToActive(false);
    }
  };

  return (
    <div className="max-w-full py-1.5 px-0.5">
      <div className="ios-segmented-track max-w-full rounded-full">
        <div
          ref={scrollRef}
          className="overflow-x-auto overflow-y-visible no-scrollbar rounded-full py-1 -my-1"
        >
          <div
            ref={innerRef}
            className="relative inline-flex items-center gap-0.5 p-1 min-w-max"
          >
            {/* Crystal-clear iOS 26 Liquid Glass Droplet Lens (bulges cleanly above/below track) */}
            <div
              ref={lensRef}
              aria-hidden="true"
              className="ios-glass-lens"
              style={{ opacity: 0 }}
            />

            {tabs.map((tab) => {
              const isActive = activeCat === tab.slug;
              return (
                <button
                  key={tab.slug}
                  ref={(node) => {
                    if (node) btnRefs.current.set(tab.slug, node);
                    else btnRefs.current.delete(tab.slug);
                  }}
                  type="button"
                  onClick={() => onSelectCategory(tab.slug)}
                  onPointerDown={(e) => handlePointerDown(e, tab.slug)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerEnd}
                  onPointerCancel={handlePointerEnd}
                  className={`relative z-10 shrink-0 px-4 py-2 rounded-full text-xs sm:text-sm whitespace-nowrap select-none transition-colors duration-200 cursor-pointer ${
                    isActive
                      ? 'text-white font-semibold [text-shadow:0_1px_4px_rgba(3,10,28,0.5)]'
                      : 'text-sky-100/75 hover:text-white font-medium'
                  }`}
                >
                  {tab.name}
                </button>
              );
            })}

            <button
              type="button"
              onClick={onToggleSearch}
              aria-label="ค้นหาเมนู"
              className={`relative z-10 shrink-0 ml-1 w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer ${
                searchOpen
                  ? 'bg-white/20 text-white'
                  : 'text-sky-100/80 hover:text-white hover:bg-white/10'
              }`}
            >
              {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
