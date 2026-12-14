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
  const [qrToken, setQrTokenState] = useState('');
  const [isTableVerified, setIsTableVerified] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const [tableSession, setTableSession] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(false);
  const [tableError, setTableError] = useState('');
  const [cart, setCart] = useState([]);
  const [toast, setToast] = useState(null);

  const loadedCartKeyRef = useRef('');
  const sessionSeqRef = useRef(0);
  const activeTableRef = useRef('');
  const activeTokenRef = useRef('');

  useEffect(() => {
    activeTableRef.current = tableCode;
    activeTokenRef.current = qrToken;
  }, [tableCode, qrToken]);

  // Hydrate table & QR token ONLY from URL (?table=...&token=...) scanned from staff-printed QR slip
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('table')?.trim().toUpperCase() || '';
    const tokenFromUrl = params.get('token')?.trim().toUpperCase() || '';

    if (fromUrl && tokenFromUrl) {
      setTableCodeState(fromUrl);
      setQrTokenState(tokenFromUrl);
      activeTableRef.current = fromUrl;
      activeTokenRef.current = tokenFromUrl;
    } else if (fromUrl && !tokenFromUrl) {
      // Attempted to open ?table=A01 manually without a staff-printed QR token
      setTableError(
        'ไม่สามารถเข้าโต๊ะด้วยเลขโต๊ะโดยตรงได้ กรุณาสแกนคิวอาร์โค้ดที่พนักงานพิมพ์ให้ที่โต๊ะครับ'
      );
      setIsTableVerified(false);
    }
    setHydrated(true);
  }, []);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ id: Date.now(), message, type });
    setTimeout(() => {
      setToast((prev) => (prev && prev.message === message ? null : prev));
    }, 3400);
  }, []);

  const loadRestaurant = useCallback(async () => {
    try {
      const data = await api.getRestaurant();
      setRestaurant(data);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const refreshTableSession = useCallback(async (codeOverride, tokenOverride) => {
    const activeCode = (codeOverride ?? activeTableRef.current).trim().toUpperCase();
    const activeToken = (tokenOverride ?? activeTokenRef.current).trim().toUpperCase();

    if (!activeCode || !activeToken) {
      setTableSession(null);
      setIsTableVerified(false);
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
      const data = await api.getTableSession(activeCode, activeToken);
      if (seq !== sessionSeqRef.current) return null;
      setTableSession(data);
      setTableError('');
      setIsTableVerified(true);
      setSessionLoading(false);
      return data;
    } catch (err) {
      if (seq !== sessionSeqRef.current) return null;
      setTableError(err.message);
      setSessionLoading(false);
      if (err.status === 403 || err.status === 404) {
        setTableSession(null);
        setIsTableVerified(false);
      }
      return null;
    }
  }, []);

  const bindTableFromQr = useCallback(
    async (code, token) => {
      const normalizedCode = String(code || '').trim().toUpperCase();
      const normalizedToken = String(token || '').trim().toUpperCase();
      if (!normalizedCode || !normalizedToken) {
        setTableError(
          'คิวอาร์โค้ดไม่ถูกต้อง กรุณาสแกนคิวอาร์โค้ดที่พนักงานพิมพ์ให้ที่โต๊ะครับ'
        );
        setIsTableVerified(false);
        return null;
      }
      setTableCodeState(normalizedCode);
      setQrTokenState(normalizedToken);
      activeTableRef.current = normalizedCode;
      activeTokenRef.current = normalizedToken;
      return refreshTableSession(normalizedCode, normalizedToken);
    },
    [refreshTableSession]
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

  // Called after checkout when the table's QR token has been rotated on the server
  const markSessionCheckedOut = useCallback((paymentMethod = 'promptpay') => {
    setIsTableVerified(false);
    setQrTokenState('');
    activeTokenRef.current = '';
    setTableError(
      paymentMethod === 'cash'
        ? 'แจ้งเช็คบิลแล้ว คิวอาร์โค้ดรอบนี้หมดอายุแล้ว หากต้องการสั่งเพิ่มกรุณาขอ QR ใบใหม่จากพนักงานครับ'
        : 'เช็คบิลเรียบร้อยแล้ว คิวอาร์โค้ดรอบนี้หมดอายุแล้ว ขอบคุณที่ใช้บริการร้านสายลมครับ'
    );
    setCart([]);
  }, []);

  const clearSelectedTable = useCallback(() => {
    setTableCodeState('');
    setQrTokenState('');
    setIsTableVerified(false);
    activeTableRef.current = '';
    activeTokenRef.current = '';
    setTableSession(null);
    setCart([]);
  }, []);

  // Scope cart storage to the specific table + QR session token so old carts never leak
  useEffect(() => {
    if (!hydrated) return;
    const key =
      tableCode && qrToken
        ? `sailom_cart_${tableCode}_${qrToken.slice(0, 6)}`
        : 'sailom_cart_browse';
    loadedCartKeyRef.current = '';
    try {
      const saved = localStorage.getItem(key);
      setCart(saved ? JSON.parse(saved) : []);
    } catch {
      setCart([]);
    } finally {
      loadedCartKeyRef.current = key;
    }
  }, [tableCode, qrToken, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    const key =
      tableCode && qrToken
        ? `sailom_cart_${tableCode}_${qrToken.slice(0, 6)}`
        : 'sailom_cart_browse';
    if (loadedCartKeyRef.current !== key) return;
    try {
      localStorage.setItem(key, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart, tableCode, qrToken, hydrated]);

  useEffect(() => {
    loadRestaurant();
  }, [loadRestaurant]);

  useEffect(() => {
    if (hydrated && tableCode && qrToken) {
      refreshTableSession(tableCode, qrToken);
    }
  }, [hydrated, tableCode, qrToken, refreshTableSession]);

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

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);

  return (
    <TableSessionContext.Provider
      value={{
        restaurant,
        loadRestaurant,
        tableCode,
        qrToken,
        isTableVerified,
        tableSession,
        sessionLoading,
        tableError,
        bindTableFromQr,
        clearSelectedTable,
        markSessionCheckedOut,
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
      {toast && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] px-4 w-full max-w-md pointer-events-none">
          <div
            className={`px-4 py-3 rounded-[10px] shadow-xl text-sm font-semibold text-center border ${
              toast.type === 'error'
                ? 'bg-rose-700 text-white border-rose-500'
                : 'bg-[#061126] text-white border-sky-400/40'
            }`}
          >
            {toast.message}
          </div>
        </div>
      )}
    </TableSessionContext.Provider>
  );
}

export function useTableSession() {
  const ctx = useContext(TableSessionContext);
  if (!ctx) throw new Error('useTableSession must be used inside TableSessionProvider');
  return ctx;
}
