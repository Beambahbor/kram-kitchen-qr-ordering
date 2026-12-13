'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import { api } from '@/lib/client';

const TableSessionContext = createContext(null);

function computeSummary(orders) {
  const unpaidOrders = orders.filter((o) => o.payment_status !== 'paid');
  return {
    subtotal: Number(orders.reduce((s, o) => s + Number(o.subtotal || 0), 0).toFixed(2)),
    service_charge: Number(
      orders.reduce((s, o) => s + Number(o.service_charge || 0), 0).toFixed(2)
    ),
    vat_amount: Number(orders.reduce((s, o) => s + Number(o.vat_amount || 0), 0).toFixed(2)),
    total_amount: Number(orders.reduce((s, o) => s + Number(o.total_amount || 0), 0).toFixed(2)),
    unpaid_total: Number(
      unpaidOrders.reduce((s, o) => s + Number(o.total_amount || 0), 0).toFixed(2)
    ),
    is_fully_paid: orders.length > 0 && unpaidOrders.length === 0,
  };
}

export function TableSessionProvider({ children }) {
  const [restaurant, setRestaurant] = useState(null);
  const [tableCode, setTableCodeState] = useState('');
  const [hydrated, setHydrated] = useState(false);

  const [tableSession, setTableSession] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(false);
  const [tableError, setTableError] = useState('');
  const [cart, setCart] = useState([]);
  const [toast, setToast] = useState(null);

  const loadedCartKeyRef = useRef('');
  const sessionSeqRef = useRef(0);
  const activeTableRef = useRef('');

  useEffect(() => {
    activeTableRef.current = tableCode;
  }, [tableCode]);

  // Hydrate table code ONLY when explicitly provided via ?table= in URL (no auto-selecting A01)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('table');
    if (fromUrl && fromUrl.trim()) {
      const normalized = fromUrl.trim().toUpperCase();
      setTableCodeState(normalized);
      activeTableRef.current = normalized;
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
      const activeCode = (codeOverride ?? activeTableRef.current).trim().toUpperCase();
      if (!activeCode) {
        setTableSession(null);
        setSessionLoading(false);
        return null;
      }

      const seq = ++sessionSeqRef.current;
      setTableSession((prev) => {
        if (!prev || prev.table?.table_code !== activeCode) {
          setSessionLoading(true);
        }
        return prev;
      });

      try {
        const data = await api.getTableSession(activeCode);
        if (seq !== sessionSeqRef.current) return null;
        setTableSession(data);
        setTableError('');
        setSessionLoading(false);
        return data;
      } catch (err) {
        if (seq !== sessionSeqRef.current) return null;
        setTableError(err.message);
        setSessionLoading(false);
        // Only clear existing session if the table truly doesn't exist (404), NOT on transient network errors
        if (err.status === 404) {
          setTableSession(null);
        }
        return null;
      }
    },
    []
  );

  // Optimistically merge a newly created order so /bill renders immediately with zero flicker
  const appendCreatedOrder = useCallback((order) => {
    if (!order || !order.table_code) return;
    setTableSession((prev) => {
      const isSameTable = prev?.table?.table_code === order.table_code;
      const baseOrders = isSameTable ? prev.orders || [] : [];
      const exists = baseOrders.some((o) => o.id === order.id);
      const nextOrders = exists
        ? baseOrders.map((o) => (o.id === order.id ? order : o))
        : [...baseOrders, order].sort(
            (a, b) => (a.round_number || 0) - (b.round_number || 0) || a.id - b.id
          );
      return {
        table: isSameTable
          ? { ...prev.table, status: 'occupied' }
          : {
              id: order.table_id,
              table_code: order.table_code,
              zone: '',
              seats: 4,
              status: 'occupied',
            },
        orders: nextOrders,
        summary: computeSummary(nextOrders),
      };
    });
    setSessionLoading(false);
  }, []);

  const selectTable = useCallback(
    async (code) => {
      const normalized = code.trim().toUpperCase();
      const data = await refreshTableSession(normalized);
      if (data) {
        setTableCodeState(normalized);
        activeTableRef.current = normalized;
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
    activeTableRef.current = '';
    setTableSession(null);
    setCart([]);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('kram_table_code');
      const url = new URL(window.location.href);
      url.searchParams.delete('table');
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  // Load saved cart per table cleanly, carrying over draft items when a guest picks their table
  useEffect(() => {
    if (!hydrated) return;
    const key = `kram_cart_${tableCode || 'draft'}`;
    const prevKey = loadedCartKeyRef.current;
    loadedCartKeyRef.current = '';
    try {
      const saved = localStorage.getItem(key);
      let nextCart = saved ? JSON.parse(saved) : [];

      if (tableCode && prevKey === 'kram_cart_draft') {
        const draftRaw = localStorage.getItem('kram_cart_draft');
        const draftItems = draftRaw ? JSON.parse(draftRaw) : [];
        if (Array.isArray(draftItems) && draftItems.length > 0) {
          const merged = [...nextCart];
          for (const d of draftItems) {
            const existingIdx = merged.findIndex((m) => m.key === d.key);
            if (existingIdx >= 0) {
              merged[existingIdx] = {
                ...merged[existingIdx],
                quantity: (merged[existingIdx].quantity || 0) + (d.quantity || 0),
              };
            } else {
              merged.push(d);
            }
          }
          nextCart = merged;
          localStorage.removeItem('kram_cart_draft');
          localStorage.setItem(key, JSON.stringify(nextCart));
        }
      }

      setCart(nextCart);
    } catch {
      setCart([]);
    } finally {
      loadedCartKeyRef.current = key;
    }
  }, [tableCode, hydrated]);

  // Save cart ONLY when it belongs to the currently loaded table key
  useEffect(() => {
    if (!hydrated) return;
    const key = `kram_cart_${tableCode || 'draft'}`;
    if (loadedCartKeyRef.current !== key) return;
    try {
      localStorage.setItem(key, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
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
        sessionLoading,
        tableError,
        selectTable,
        clearSelectedTable,
        refreshTableSession,
        appendCreatedOrder,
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
