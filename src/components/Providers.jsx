'use client';

import React from 'react';
import { Check, AlertCircle } from 'lucide-react';
import { TableSessionProvider, useTableSession } from '@/context/TableSessionContext';
import OverlayScrollbar from '@/components/OverlayScrollbar';
import PerfOptimizer from '@/components/PerfOptimizer';

function ToastBanner() {
  const { toast } = useTableSession();
  if (!toast) return null;
  const isError = toast.type === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-[72px] inset-x-3 sm:inset-x-auto sm:right-5 z-[60] flex justify-center sm:justify-end pointer-events-none"
    >
      <div
        className={`animate-sheet-open pointer-events-auto max-w-sm px-4 py-2.5 rounded-[14px] shadow-xl text-xs sm:text-sm font-medium flex items-center gap-2 border ${
          isError
            ? 'bg-rose-700/95 border-rose-400/50 text-white'
            : 'bg-[#061126]/95 border-sky-400/35 text-white'
        }`}
      >
        {isError ? (
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-200" />
        ) : (
          <Check className="w-4 h-4 shrink-0 text-sky-300" />
        )}
        <span className="leading-snug">{toast.message}</span>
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
