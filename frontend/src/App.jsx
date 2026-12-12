import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Check, AlertCircle } from 'lucide-react';
import { TableSessionProvider, useTableSession } from './context/TableSessionContext';
import MenuPage from './pages/MenuPage';
import BillAndTrackingPage from './pages/BillAndTrackingPage';
import AdminPage from './pages/AdminPage';

function ToastBanner() {
  const { toast } = useTableSession();
  if (!toast) return null;
  const isError = toast.type === 'error';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-4 inset-x-4 sm:inset-x-auto sm:right-5 z-[60] flex justify-center sm:justify-end pointer-events-none"
    >
      <div
        className={`animate-sheet-open pointer-events-auto max-w-sm px-4 py-2.5 rounded-[10px] shadow-xl text-xs sm:text-sm font-medium flex items-center gap-2 border ${
          isError
            ? 'bg-rose-700 border-rose-500/40 text-white'
            : 'bg-[#061126] border-sky-400/30 text-white'
        }`}
      >
        {isError ? (
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-200" />
        ) : (
          <Check className="w-4 h-4 shrink-0 text-sky-300" />
        )}
        <span className="truncate">{toast.message}</span>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <TableSessionProvider>
        <ToastBanner />
        <Routes>
          <Route path="/" element={<MenuPage />} />
          <Route path="/menu" element={<MenuPage />} />
          <Route path="/bill" element={<BillAndTrackingPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="/staff" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </TableSessionProvider>
    </BrowserRouter>
  );
}
