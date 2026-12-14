'use client';

import React, { useEffect, useLayoutEffect, useRef, useState, useCallback } from 'react';
import { Search, X } from 'lucide-react';

export default function LiquidGlassCategoryBar({
  categories = [],
  activeCat,
  onSelectCategory,
  searchOpen,
  onToggleSearch,
}) {
  const scrollRef = useRef(null);
  const innerRef = useRef(null);
  const btnRefs = useRef(new Map());
  const dragRef = useRef(null);

  const [lens, setLens] = useState({ x: 0, width: 0, ready: false });
  const [dragging, setDragging] = useState(false);

  const tabs = [
    { slug: 'all', name: 'ทั้งหมด' },
    ...categories.map((c) => ({ slug: c.slug, name: c.name })),
  ];

  const measureActive = useCallback(() => {
    const el = btnRefs.current.get(activeCat);
    if (!el) return;
    setLens({
      x: el.offsetLeft,
      width: el.offsetWidth,
      ready: true,
    });
  }, [activeCat]);

  useLayoutEffect(() => {
    measureActive();
  }, [measureActive, categories.length]);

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
      if (!dragRef.current) measureActive();
    });
    ro.observe(inner);
    window.addEventListener('resize', measureActive);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measureActive);
    };
  }, [measureActive]);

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

  // Interactive iOS 26 press-and-slide lens dragging (desktop mouse & touch)
  const handlePointerDown = (e, slug) => {
    if (e.button !== undefined && e.button !== 0) return;
    const activeEl = btnRefs.current.get(activeCat);
    const inner = innerRef.current;
    if (!activeEl || !inner) return;

    // Only start lens-drag if grabbing near the currently active lens pill
    if (slug !== activeCat) return;

    const innerRect = inner.getBoundingClientRect();
    dragRef.current = {
      startClientX: e.clientX,
      startLensX: activeEl.offsetLeft,
      lensWidth: activeEl.offsetWidth,
      innerLeft: innerRect.left,
      maxX: Math.max(0, inner.scrollWidth - activeEl.offsetWidth - 44),
      moved: false,
      lastSlug: activeCat,
    };
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e) => {
    const drag = dragRef.current;
    if (!drag) return;
    const deltaX = e.clientX - drag.startClientX;
    if (!drag.moved && Math.abs(deltaX) > 6) {
      drag.moved = true;
      setDragging(true);
    }
    if (!drag.moved) return;

    const nextX = Math.max(4, Math.min(drag.maxX, drag.startLensX + deltaX));
    const hoveredSlug = findTabAtClientX(e.clientX);
    const hoveredEl = btnRefs.current.get(hoveredSlug);
    const nextWidth = hoveredEl ? hoveredEl.offsetWidth : drag.lensWidth;
    drag.lastSlug = hoveredSlug;

    setLens({ x: nextX, width: nextWidth, ready: true });
  };

  const handlePointerEnd = () => {
    const drag = dragRef.current;
    if (!drag) return;
    const wasMoved = drag.moved;
    const finalSlug = drag.lastSlug;
    dragRef.current = null;
    setDragging(false);

    if (wasMoved && finalSlug && finalSlug !== activeCat) {
      onSelectCategory(finalSlug);
    } else {
      measureActive();
    }
  };

  return (
    <div className="ios-segmented-track max-w-full rounded-full overflow-hidden">
      <div
        ref={scrollRef}
        className="overflow-x-auto no-scrollbar"
      >
        <div
          ref={innerRef}
          className="relative inline-flex items-center gap-0.5 p-1.5 min-w-max"
        >
          {/* Sliding iOS 26 Refractive Liquid Glass Lens */}
          <div
            aria-hidden="true"
            className="ios-glass-lens"
            style={{
              opacity: lens.ready ? 1 : 0,
              width: `${lens.width}px`,
              transform: `translate3d(${lens.x}px, 0, 0) scale(${dragging ? '1.05, 1.12' : '1, 1'})`,
              transition: dragging
                ? 'width 0.18s ease-out, transform 0.08s linear'
                : 'transform 0.42s cubic-bezier(0.22, 1.14, 0.36, 1), width 0.38s cubic-bezier(0.22, 1.14, 0.36, 1), opacity 0.2s ease',
            }}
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
                    ? 'text-white font-semibold [text-shadow:0_1px_3px_rgba(3,10,28,0.55)]'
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
                ? 'bg-white/22 text-white'
                : 'text-sky-100/80 hover:text-white hover:bg-white/10'
            }`}
          >
            {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
}
