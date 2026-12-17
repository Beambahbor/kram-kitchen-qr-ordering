'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

export default function OverlayScrollbar() {
  const pathname = usePathname();
  const isMainPage = pathname === '/' || pathname === '/menu';
  const thumbRef = useRef(null);
  const trackRef = useRef(null);
  const dragStateRef = useRef(null);
  const idleTimerRef = useRef(null);
  const rafRef = useRef(0);
  const activeRef = useRef(false);

  const [visible, setVisible] = useState(false);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const html = document.documentElement;
    if (isMainPage) {
      html.classList.remove('has-overlay-scrollbar');
      return undefined;
    }
    html.classList.add('has-overlay-scrollbar');
    const update = () => {
      rafRef.current = 0;
      const doc = document.documentElement;
      const scrollHeight = doc.scrollHeight;
      const clientHeight = window.innerHeight;
      const maxScroll = scrollHeight - clientHeight;

      if (maxScroll <= 16) {
        setVisible(false);
        return;
      }

      setVisible(true);
      const track = trackRef.current;
      const thumb = thumbRef.current;
      if (!track || !thumb) return;

      const trackHeight = track.clientHeight;
      const thumbHeight = Math.max(36, Math.min(trackHeight * 0.45, (clientHeight / scrollHeight) * trackHeight));
      const maxTravel = Math.max(0, trackHeight - thumbHeight);
      const progress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      const offsetY = progress * maxTravel;

      thumb.style.height = `${thumbHeight}px`;
      thumb.style.transform = `translate3d(0, ${offsetY}px, 0)`;
    };

    const scheduleUpdate = () => {
      if (!rafRef.current) {
        rafRef.current = window.requestAnimationFrame(update);
      }
    };

    const onScroll = () => {
      if (!activeRef.current) {
        activeRef.current = true;
        setActive(true);
      }
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => {
        if (!dragStateRef.current) {
          activeRef.current = false;
          setActive(false);
        }
      }, 900);
      scheduleUpdate();
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleUpdate) : null;
    if (resizeObserver && document.body) {
      resizeObserver.observe(document.body);
    }

    return () => {
      html.classList.remove('has-overlay-scrollbar');
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', scheduleUpdate);
      if (resizeObserver) resizeObserver.disconnect();
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      dragStateRef.current = null;
      activeRef.current = false;
    };
  }, [isMainPage]);

  if (isMainPage) return null;

  const handlePointerDown = (e) => {
    const track = trackRef.current;
    const thumb = thumbRef.current;
    if (!track || !thumb) return;

    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    activeRef.current = true;
    setActive(true);

    const startY = e.clientY;
    const startScrollY = window.scrollY;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const maxTravel = Math.max(1, track.clientHeight - thumb.clientHeight);
    dragStateRef.current = { startY, startScrollY, maxScroll, maxTravel };
  };

  const handlePointerMove = (e) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const deltaY = e.clientY - drag.startY;
    const targetScrollY = drag.startScrollY + (deltaY / drag.maxTravel) * drag.maxScroll;
    window.scrollTo({ top: Math.max(0, Math.min(drag.maxScroll, targetScrollY)), behavior: 'instant' });
  };

  const handlePointerUp = () => {
    dragStateRef.current = null;
    if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    idleTimerRef.current = window.setTimeout(() => {
      activeRef.current = false;
      setActive(false);
    }, 700);
  };

  return (
    <div
      ref={trackRef}
      aria-hidden="true"
      className={`no-print fixed top-1.5 bottom-1.5 right-[3px] z-50 w-2.5 flex justify-end pointer-events-none transition-opacity duration-300 ${
        visible ? (active ? 'opacity-100' : 'opacity-55 hover:opacity-100') : 'opacity-0'
      }`}
    >
      <div
        ref={thumbRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="touch-none w-[4px] hover:w-[6px] rounded-full bg-[#7DD3FC]/75 hover:bg-[#BAE6FD]/95 shadow-[0_0_8px_rgba(125,211,252,0.45)] pointer-events-auto cursor-grab active:cursor-grabbing transition-[width,background-color] duration-150 will-change-transform"
        style={{ height: '48px', transform: 'translate3d(0, 0, 0)' }}
      />
    </div>
  );
}
