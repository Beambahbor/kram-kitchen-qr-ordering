'use client';

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/client';

const TableSessionContext = createContext(null);

export function TableSessionProvider({ children }) {
  const [restaurant, setRestaurant] = useState(null);
  const [tableCode, setTableCodeState] = useState('A01');
  const [hydrated, setHydrated] = useState(false);

  const [tableSession, setTableSession] = useState(null);
  const [tableError, setTableError] = useState('');
  const [cart, setCart] = useState([]);
  const [toast, setToast] = useState(null);

  // Hydrate table code safely on client mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('table');
    if (fromUrl) {
      setTableCodeState(fromUrl.trim().toUpperCase());
    } else {
      const saved = localStorage.getItem('kram_table_code');
      if (saved) setTableCodeState(saved.trim().toUpperCase());
    }
    setHydrated(true);
  }, []);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ id: Date.now(), message, type });
    setTimeout(() => {
      setToast((prev) => (prev && prev.message === message ? null : prev));
    }, 3200);
  }, []);

  const loadRestaurant = useCallback(async () => {
    try {
      const data = await api.getRestaurant();
      setRestaurant(data);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const refreshTableSession = useCallback(
    async (codeOverride) => {
      const activeCode = (codeOverride ?? tableCode).trim().toUpperCase();
      if (!activeCode) {
        setTableSession(null);
        return null;
      }
      try {
        const data = await api.getTableSession(activeCode);
        setTableSession(data);
        setTableError('');
        return data;
      } catch (err) {
        setTableError(err.message);
        setTableSession(null);
        return null;
      }
    },
    [tableCode]
  );

  const selectTable = useCallback(
    async (code) => {
      const normalized = code.trim().toUpperCase();
      const data = await refreshTableSession(normalized);
      if (data) {
        setTableCodeState(normalized);
        if (typeof window !== 'undefined') {
          localStorage.setItem('kram_table_code', normalized);
          const url = new URL(window.location.href);
          url.searchParams.set('table', normalized);
          window.history.replaceState({}, '', url.toString());
        }
      }
      return data;
    },
    [refreshTableSession]
  );

  const clearSelectedTable = useCallback(() => {
    setTableCodeState('');
    setTableSession(null);
    setCart([]);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('kram_table_code');
      const url = new URL(window.location.href);
      url.searchParams.delete('table');
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  // Load saved cart per table after hydration
  useEffect(() => {
    if (!hydrated) return;
    const key = `kram_cart_${tableCode || 'draft'}`;
    try {
      const saved = localStorage.getItem(key);
      setCart(saved ? JSON.parse(saved) : []);
    } catch {
      setCart([]);
    }
  }, [tableCode, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const key = `kram_cart_${tableCode || 'draft'}`;
    localStorage.setItem(key, JSON.stringify(cart));
  }, [cart, tableCode, hydrated]);

  useEffect(() => {
    loadRestaurant();
  }, [loadRestaurant]);

  useEffect(() => {
    if (hydrated && tableCode) {
      refreshTableSession(tableCode);
    }
  }, [hydrated, tableCode, refreshTableSession]);

  const addToCart = useCallback(
    (menuItem, selectedOptions = [], quantity = 1, itemNote = '') => {
      const optionsExtra = selectedOptions.reduce((sum, o) => sum + (Number(o.price) || 0), 0);
      const unitPrice = Number(menuItem.price) + optionsExtra;
      const key = `${menuItem.id}__${selectedOptions
        .map((o) => o.label)
        .sort()
        .join('|')}__${itemNote.trim()}`;

      setCart((prev) => {
        const idx = prev.findIndex((i) => i.key === key);
        if (idx >= 0) {
          const updated = [...prev];
          updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + quantity };
          return updated;
        }
        return [
          ...prev,
          {
            key,
            menu_item_id: menuItem.id,
            name: menuItem.name,
            image_url: menuItem.image_url,
            base_price: Number(menuItem.price),
            unit_price: unitPrice,
            quantity,
            selected_options: selectedOptions,
            item_note: itemNote.trim(),
          },
        ];
      });
      showToast(`เพิ่ม "${menuItem.name}" ลงตะกร้าแล้ว`);
    },
    [showToast]
  );

  const updateCartQty = useCallback((key, delta) => {
    setCart((prev) =>
      prev
        .map((item) => (item.key === key ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartSubtotal = cart.reduce((s, i) => s + i.unit_price * i.quantity, 0);

  return (
    <TableSessionContext.Provider
      value={{
        restaurant,
        loadRestaurant,
        tableCode,
        tableSession,
        tableError,
        selectTable,
        clearSelectedTable,
        refreshTableSession,
        cart,
        cartCount,
        cartSubtotal,
        addToCart,
        updateCartQty,
        clearCart,
        toast,
        showToast,
      }}
    >
      {children}
    </TableSessionContext.Provider>
  );
}

export function useTableSession() {
  const ctx = useContext(TableSessionContext);
  if (!ctx) throw new Error('useTableSession must be used inside TableSessionProvider');
  return ctx;
}
