import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { TableSessionProvider, useTableSession } from './context/TableSessionContext';
import TableLandingPage from './pages/TableLandingPage';
import MenuPage from './pages/MenuPage';
import BillAndTrackingPage from './pages/BillAndTrackingPage';
import AdminPage from './pages/AdminPage';

function ToastBanner() {
  const { toast } = useTableSession();
  if (!toast) return null;
  return (
    <div className="fixed top-4 right-4 z-[60] max-w-sm">
      <div
        className={`px-4 py-3 rounded-2xl shadow-xl text-sm font-display font-medium text-white ${
          toast.type === 'error' ? 'bg-rose-600' : 'bg-blue-hero'
        }`}
      >
        {toast.message}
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
          <Route path="/" element={<TableLandingPage />} />
          <Route path="/menu" element={<MenuPage />} />
          <Route path="/bill" element={<BillAndTrackingPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </TableSessionProvider>
    </BrowserRouter>
  );
}
