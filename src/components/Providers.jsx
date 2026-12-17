'use client';

import React, { useEffect, useState } from 'react';
import { Check, AlertCircle } from 'lucide-react';
import { TableSessionProvider, useTableSession } from '@/context/TableSessionContext';
import OverlayScrollbar from '@/components/OverlayScrollbar';
import PerfOptimizer from '@/components/PerfOptimizer';

function ToastBanner() {
  const { toast } = useTableSession();
  const [rendered, setRendered] = useState(null);
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (toast) {
      setRendered(toast);
      setExiting(false);
      return undefined;
    }
    if (!rendered) return undefined;
    setExiting(true);
    const timer = window.setTimeout(() => {
      setRendered(null);
      setExiting(false);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [toast, rendered]);

  if (!rendered) return null;
  const isError = rendered.type === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print print:hidden fixed top-[72px] inset-x-3 sm:inset-x-auto sm:right-5 z-[60] flex justify-center sm:justify-end pointer-events-none"
    >
      <div
        key={rendered.id}
        className={`${
          exiting ? 'animate-ios-toast-out' : 'animate-ios-toast-in'
        } pointer-events-auto max-w-sm px-4 py-2.5 rounded-[20px] shadow-[0_14px_34px_-10px_rgba(3,10,28,0.65),inset_0_1px_0_rgba(255,255,255,0.28)] text-xs sm:text-sm font-medium flex items-center gap-2.5 border backdrop-blur-md ${
          isError
            ? 'bg-rose-700/92 border-rose-300/45 text-white'
            : 'bg-[#07183B]/90 border-sky-300/35 text-white'
        }`}
      >
        <span
          className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
            isError ? 'bg-white/18 text-rose-100' : 'bg-[#7DD3FC]/20 text-[#7DD3FC]'
          }`}
        >
          {isError ? <AlertCircle className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
        </span>
        <span className="leading-snug">{rendered.message}</span>
      </div>
    </div>
  );
}

export default function Providers({ children }) {
  return (
    <TableSessionProvider>
      <ToastBanner />
      <OverlayScrollbar />
      <PerfOptimizer />
      {children}
    </TableSessionProvider>
  );
}
