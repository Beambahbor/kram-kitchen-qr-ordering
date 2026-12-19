'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import {
  ChefHat,
  QrCode,
  Utensils,
  BellRing,
  RefreshCw,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Printer,
  Plus,
  Trash2,
  RotateCcw,
  Store,
  TrendingUp,
  Users,
  Clock,
  LogOut,
  Volume2,
  VolumeX,
  BarChart3,
  History,
  UserCog,
  Search,
  PauseCircle,
  PlayCircle,
  Upload,
  Eye,
  EyeOff,
  KeyRound,
  X,
  Pencil,
  Receipt,
  Sun,
} from 'lucide-react';
import { api, setStaffToken } from '@/lib/client';
import { getPasswordChecks, validatePasswordStrength } from '@/lib/passwordPolicy';
import { useTableSession } from '@/context/TableSessionContext';
import { formatThaiTime, formatThaiDateTime, getElapsedMinutes } from '@/lib/time';
import StaffLoginView from '@/components/StaffLoginView';
import CoastalBeachBackdrop from '@/components/CoastalBeachBackdrop';

const ROLE_LABELS = {
  owner: { label: 'ผู้จัดการร้าน', cls: 'bg-[#FDE68A] text-[#061126]' },
  staff: { label: 'พนักงานหน้าร้าน', cls: 'bg-sky-200 text-[#061126]' },
  kitchen: { label: 'หัวหน้าครัว', cls: 'bg-emerald-200 text-[#061126]' },
};

const SERVICE_LABELS = {
  refill_water: 'ขอเติมน้ำดื่มและน้ำแข็ง',
  utensils: 'ขอช้อนส้อม จานแบ่ง หรือทิชชู่',
  call_staff: 'เรียกพนักงานมาที่โต๊ะ',
  check_bill: 'ขอเช็กบิลที่โต๊ะ',
};

const ORDER_STATUS_META = {
  received: {
    label: 'รับออเดอร์ใหม่',
    cls: 'bg-amber-100 text-amber-900',
    next: 'preparing',
    nextLabel: 'เริ่มปรุงอาหาร',
  },
  preparing: {
    label: 'กำลังปรุง',
    cls: 'bg-sky-100 text-blue-900',
    next: 'ready',
    nextLabel: 'ปรุงเสร็จ พร้อมเสิร์ฟ',
  },
  ready: {
    label: 'พร้อมเสิร์ฟ',
    cls: 'bg-emerald-100 text-emerald-900',
    next: 'served',
    nextLabel: 'เสิร์ฟเรียบร้อย',
  },
  served: {
    label: 'เสิร์ฟแล้ว',
    cls: 'bg-slate-100 text-slate-700',
    next: null,
    nextLabel: '',
  },
  cancelled: {
    label: 'ยกเลิกแล้ว',
    cls: 'bg-rose-100 text-rose-800',
    next: null,
    nextLabel: '',
  },
};

const PAYMENT_METHOD_LABELS = {
  promptpay: 'PromptPay QR',
  credit_card: 'บัตรเครดิตหรือเดบิต',
  card: 'บัตรเครดิตหรือเดบิต',
  cash: 'เงินสด',
  unpaid: 'รอชำระเงิน',
};

function formatAuditLogMessage(log) {
  const tableText = log.table_code ? `โต๊ะ ${log.table_code}` : '';
  switch (log.action) {
    case 'order_created':
      return `ส่งออเดอร์ใหม่ ${log.order_code || ''} ${tableText ? `(${tableText})` : ''} เข้าครัว`.trim();
    case 'status_change':
      return `เปลี่ยนสถานะ ${log.order_code || ''} ${tableText ? `(${tableText})` : ''} เป็น ${ORDER_STATUS_META[log.to_status]?.label || log.to_status || '-'}`.trim();
    case 'payment_status_change':
      return `อัปเดตการชำระเงิน ${log.order_code || ''} ${tableText ? `(${tableText})` : ''} เป็น ${log.to_status === 'paid' ? 'ชำระแล้ว' : log.to_status === 'refunded' ? 'คืนเงินแล้ว' : 'รอชำระเงิน'}`.trim();
    case 'table_bill_paid': {
      const rawMethod = String(log.to_status || '').replace(/^paid:/, '');
      return `ยืนยันรับชำระเงิน ${tableText} (${PAYMENT_METHOD_LABELS[rawMethod] || rawMethod || 'ชำระแล้ว'})`.trim();
    }
    case 'table_checked_in':
      return `ลูกค้าสแกน QR เข้าใช้ ${tableText}`.trim();
    case 'qr_rotated':
      return `เปลี่ยนคิวอาร์โค้ดใหม่สำหรับ ${tableText}`.trim();
    case 'qr_rotated_clear':
      return `เคลียร์โต๊ะและออกคิวอาร์โค้ดใหม่สำหรับ ${tableText}`.trim();
    case 'table_deleted':
      return `ลบโต๊ะ ${log.table_code || ''} ออกจากระบบ`.trim();
    default:
      return `${log.action || 'อัปเดตระบบ'} ${log.order_code || tableText}`.trim();
  }
}

let sharedAudioCtx = null;

function playKitchenChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    const ctx = sharedAudioCtx;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const notes = [880, 1174.66];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.14, ctx.currentTime + idx * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.14);
      osc.stop(ctx.currentTime + idx * 0.14 + 0.26);
    });
  } catch {
    // Ignore autoplay restriction before interaction
  }
}

export default function AdminPage() {
  const router = useRouter();
  const { showToast, loadRestaurant } = useTableSession();

  // Auth state
  const [staff, setStaff] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);

  // Operational states
  const [activeTab, setActiveTab] = useState('kitchen');
  const [kitchenFilter, setKitchenFilter] = useState('all');
  const [historySearch, setHistorySearch] = useState('');
  const [debouncedHistorySearch, setDebouncedHistorySearch] = useState('');
  const [historyStatus, setHistoryStatus] = useState('all');
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [allOrders, setAllOrders] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [serviceCalls, setServiceCalls] = useState([]);
  const [tables, setTables] = useState([]);
  const [categories, setCategories] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [settings, setSettings] = useState(null);
  const [staffUsers, setStaffUsers] = useState([]);
  const [printTable, setPrintTable] = useState(null);
  const [printReceipt, setPrintReceipt] = useState(null);
  const [lastSyncedAt, setLastSyncedAt] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [confirmMethods, setConfirmMethods] = useState({});
  const [loadedTabs, setLoadedTabs] = useState({});
  const [keepAwake, setKeepAwake] = useState(true);
  const [wakeLockSupported, setWakeLockSupported] = useState(false);
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [, setClockTick] = useState(0);

  const seenOrderIdsRef = useRef(null);
  const seenCallIdsRef = useRef(null);
  const inFlightRef = useRef(false);
  const settingsDirtyRef = useRef(false);
  const soundEnabledRef = useRef(true);
  const requestSeqRef = useRef(0);
  const abortControllerRef = useRef(null);
  const skipInitialLoadRef = useRef(false);
  const wakeLockRef = useRef(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedHistorySearch(historySearch);
    }, 280);
    return () => window.clearTimeout(timer);
  }, [historySearch]);

  useEffect(() => {
    const onAfterPrint = () => {
      setPrintTable(null);
      setPrintReceipt(null);
    };
    window.addEventListener('afterprint', onAfterPrint);
    return () => window.removeEventListener('afterprint', onAfterPrint);
  }, []);

  // Screen Wake Lock for kitchen/staff tablets so KDS display does not sleep
  useEffect(() => {
    const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
    setWakeLockSupported(supported);
    if (!supported || !staff || !keepAwake) {
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
      setWakeLockActive(false);
      return undefined;
    }

    let cancelled = false;
    const requestLock = async () => {
      if (cancelled || document.hidden || wakeLockRef.current) return;
      try {
        const sentinel = await navigator.wakeLock.request('screen');
        if (cancelled) {
          sentinel.release().catch(() => {});
          return;
        }
        wakeLockRef.current = sentinel;
        setWakeLockActive(true);
        sentinel.addEventListener('release', () => {
          if (wakeLockRef.current === sentinel) {
            wakeLockRef.current = null;
            setWakeLockActive(false);
          }
        });
      } catch {
        setWakeLockActive(false);
      }
    };

    requestLock();
    const onVisibility = () => {
      if (!document.hidden) requestLock();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
        wakeLockRef.current = null;
      }
      setWakeLockActive(false);
    };
  }, [staff, keepAwake]);

  // Forms
  const [newTable, setNewTable] = useState({ table_code: '', zone: 'โซนหลัก', seats: '4' });
  const [newMenu, setNewMenu] = useState({
    name: '',
    category_id: '',
    price: '',
    description: '',
    image_url: '',
    is_popular: false,
    is_spicy: false,
  });
  const [uploadingImage, setUploadingImage] = useState(false);
  const [editingMenu, setEditingMenu] = useState(null);
  const [savingEditMenu, setSavingEditMenu] = useState(false);
  const [uploadingEditImage, setUploadingEditImage] = useState(false);
  const [newStaff, setNewStaff] = useState({
    username: '',
    display_name: '',
    role: 'staff',
    password: '',
  });
  const [showNewStaffPassword, setShowNewStaffPassword] = useState(false);
  const [resetPasswordUser, setResetPasswordUser] = useState(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const resetSessionState = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    requestSeqRef.current += 1;
    inFlightRef.current = false;
    seenOrderIdsRef.current = null;
    seenCallIdsRef.current = null;
    settingsDirtyRef.current = false;
    setStaffToken('');
    setStaff(null);
    setActiveTab('kitchen');
    setKitchenFilter('all');
    setHistorySearch('');
    setDebouncedHistorySearch('');
    setHistoryStatus('all');
    setStats(null);
    setOrders([]);
    setAllOrders([]);
    setAnalytics(null);
    setServiceCalls([]);
    setTables([]);
    setCategories([]);
    setMenuItems([]);
    setStaffUsers([]);
    setSettings(null);
    setPrintTable(null);
    setPrintReceipt(null);
    setEditingMenu(null);
    setSavingEditMenu(false);
    setUploadingEditImage(false);
    setConfirmMethods({});
    setLoadedTabs({});
    setNewStaff({ username: '', display_name: '', role: 'staff', password: '' });
    setShowNewStaffPassword(false);
    setResetPasswordUser(null);
    setResetPasswordValue('');
    setShowResetPassword(false);
    setNewMenu({
      name: '',
      category_id: '',
      price: '',
      description: '',
      image_url: '',
      is_popular: false,
      is_spicy: false,
    });
    setLastSyncedAt('');
    setSyncing(false);
  }, []);

  const applyDashboardPayload = useCallback((data, activeStaff) => {
    const activeO = data.activeOrders || [];
    const sc = data.serviceCalls || [];

    // Reliable new-order & service-call chime based on unseen IDs
    const activeReceivedIds = new Set(
      activeO.filter((o) => o.order_status === 'received').map((o) => o.id)
    );
    const pendingCallIds = new Set(sc.map((c) => c.id));

    if (seenOrderIdsRef.current !== null && seenCallIdsRef.current !== null) {
      let hasNewOrder = false;
      for (const id of activeReceivedIds) {
        if (!seenOrderIdsRef.current.has(id)) {
          hasNewOrder = true;
          break;
        }
      }
      let hasNewCall = false;
      for (const id of pendingCallIds) {
        if (!seenCallIdsRef.current.has(id)) {
          hasNewCall = true;
          break;
        }
      }
      if (soundEnabledRef.current && (hasNewOrder || hasNewCall)) {
        playKitchenChime();
      }
    }
    seenOrderIdsRef.current = activeReceivedIds;
    seenCallIdsRef.current = pendingCallIds;

    setStats(data.stats || null);
    setOrders(activeO);
    setServiceCalls(sc);
    if (data.tables !== undefined) {
      setTables(data.tables || []);
      setLoadedTabs((prev) => (prev.tables ? prev : { ...prev, tables: true }));
    }
    if (data.categories !== undefined) {
      setCategories(data.categories || []);
      setNewMenu((prev) => ({
        ...prev,
        category_id:
          prev.category_id || (data.categories?.[0]?.id ? String(data.categories[0].id) : ''),
      }));
    }
    if (data.menuItems !== undefined) {
      setMenuItems(data.menuItems || []);
      setLoadedTabs((prev) => (prev.menu ? prev : { ...prev, menu: true }));
    }
    if (!settingsDirtyRef.current && data.restaurant) {
      setSettings(data.restaurant);
    }
    const role = activeStaff?.role;
    if (role === 'owner' || role === 'staff') {
      if (data.historyOrders !== undefined) {
        setAllOrders(data.historyOrders || []);
        setLoadedTabs((prev) => (prev.history ? prev : { ...prev, history: true }));
      }
      if (data.analytics !== undefined) setAnalytics(data.analytics || null);
    } else {
      setAllOrders([]);
      setAnalytics(null);
    }
    if (role === 'owner') {
      if (data.staffUsers !== undefined) {
        setStaffUsers(data.staffUsers || []);
        setLoadedTabs((prev) => (prev.staff ? prev : { ...prev, staff: true }));
      }
    } else {
      setStaffUsers([]);
    }
    setLastSyncedAt(data.serverTime || new Date().toISOString());
  }, []);

  // Verify HttpOnly session AND hydrate initial kitchen data in a single round-trip
  useEffect(() => {
    setStaffToken('');
    api
      .getAdminDashboard({ tab: 'kitchen' })
      .then((res) => {
        if (res.staff) {
          skipInitialLoadRef.current = true;
          setStaff(res.staff);
          applyDashboardPayload(res, res.staff);
        } else {
          setStaff(null);
        }
      })
      .catch(() => {
        setStaff(null);
      })
      .finally(() => setAuthChecking(false));
  }, [applyDashboardPayload]);

  const handleLogout = useCallback(async () => {
    try {
      await api.staffLogout();
    } catch {
      // Ignore network error on logout
    }
    resetSessionState();
    showToast('ออกจากระบบพนักงานแล้ว');
  }, [resetSessionState, showToast]);

  const loadAll = useCallback(
    async ({ force = false } = {}) => {
      if (!staff) return;
      if (inFlightRef.current && !force) return;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const reqSeq = ++requestSeqRef.current;

      inFlightRef.current = true;
      if (force) setSyncing(true);

      try {
        const data = await api.getAdminDashboard(
          {
            tab: activeTab,
            historyStatus,
            historySearch: debouncedHistorySearch,
          },
          { signal: controller.signal }
        );

        if (reqSeq !== requestSeqRef.current) return;
        applyDashboardPayload(data, staff);
      } catch (err) {
        if (err?.name === 'AbortError' || reqSeq !== requestSeqRef.current) return;
        if (err.status === 401) {
          resetSessionState();
        } else {
          console.error(err);
        }
      } finally {
        if (reqSeq === requestSeqRef.current) {
          inFlightRef.current = false;
          setSyncing(false);
        }
      }
    },
    [staff, activeTab, historyStatus, debouncedHistorySearch, applyDashboardPayload, resetSessionState]
  );

  useEffect(() => {
    if (!staff) return;
    if (skipInitialLoadRef.current) {
      skipInitialLoadRef.current = false;
    } else {
      loadAll({ force: true });
    }
    let lastFocusSync = 0;
    const timer = setInterval(() => {
      if (!document.hidden) loadAll();
    }, 5000);
    const clock = setInterval(() => setClockTick((n) => n + 1), 30000);
    const onFocus = () => {
      const now = Date.now();
      if (document.hidden || now - lastFocusSync < 2000) return;
      lastFocusSync = now;
      loadAll({ force: true });
    };
    document.addEventListener('visibilitychange', onFocus);
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(timer);
      clearInterval(clock);
      document.removeEventListener('visibilitychange', onFocus);
      window.removeEventListener('focus', onFocus);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
  }, [staff, loadAll]);

  const handleAdvanceStatus = async (orderId, nextStatus) => {
    try {
      await api.updateOrderStatus(orderId, { order_status: nextStatus });
      showToast('อัปเดตสถานะออเดอร์แล้ว');
      loadAll({ force: true });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleResolveCall = async (id) => {
    try {
      await api.resolveServiceCall(id);
      showToast('รับทราบคำขอเรียกพนักงานแล้ว');
      loadAll({ force: true });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleConfirmPayment = async (
    tableCode,
    paymentMethod = 'promptpay',
    expectedTotal = null
  ) => {
    const methodLabel = PAYMENT_METHOD_LABELS[paymentMethod] || paymentMethod;
    const amountSuffix =
      Number.isFinite(Number(expectedTotal)) && Number(expectedTotal) > 0
        ? ` ยอด ฿${Math.ceil(Number(expectedTotal)).toLocaleString()}`
        : '';
    if (
      !window.confirm(
        `ยืนยันรับชำระเงินโต๊ะ ${tableCode} (${methodLabel}${amountSuffix}) พร้อมปิดบิล เคลียร์โต๊ะ และสร้าง QR ใบใหม่ใช่หรือไม่?`
      )
    ) {
      return;
    }
    try {
      const res = await api.payTableBill(tableCode, paymentMethod, '', expectedTotal);
      setTables((prev) =>
        prev.map((t) =>
          t.table_code === tableCode
            ? {
                ...t,
                status: 'available',
                qr_token: res.qr_token || t.qr_token,
                unpaid_total: 0,
                active_total: 0,
                order_count: 0,
              }
            : t
        )
      );
      showToast(
        `ปิดบิลโต๊ะ ${tableCode} แล้ว (฿${Number(res.total_amount || 0).toLocaleString()}) และสร้าง QR ใบใหม่อัตโนมัติแล้ว`
      );
      loadAll({ force: true });
    } catch (err) {
      showToast(err.message, 'error');
      if (err?.status === 409) {
        loadAll({ force: true });
      }
    }
  };

  const handleToggleStoreOpen = async () => {
    if (!settings) return;
    try {
      const nextOpen = !settings.is_open;
      await api.updateRestaurant({ is_open: nextOpen });
      setSettings((prev) => (prev ? { ...prev, is_open: nextOpen } : prev));
      await loadRestaurant();
      showToast(nextOpen ? 'เปิดรับออเดอร์หน้าร้านแล้ว' : 'ปิดรับออเดอร์ชั่วคราวแล้ว');
      loadAll({ force: true });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateTable = async (e) => {
    e.preventDefault();
    if (!newTable.table_code.trim()) return;
    const seatsNum = Number.parseInt(String(newTable.seats), 10);
    if (!Number.isInteger(seatsNum) || seatsNum < 1 || seatsNum > 99) {
      showToast('จำนวนที่นั่งต้องเป็นเลขจำนวนเต็มระหว่าง 1 ถึง 99', 'error');
      return;
    }
    try {
      await api.createTable({
        table_code: newTable.table_code.trim().toUpperCase(),
        zone: newTable.zone.trim() || 'โซนหลัก',
        seats: seatsNum,
      });
      showToast(`เพิ่มโต๊ะ ${newTable.table_code.trim().toUpperCase()} แล้ว`);
      setNewTable({ table_code: '', zone: 'โซนหลัก', seats: '4' });
      loadAll({ force: true });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleClearTable = async (code, unpaidTotal = 0, paymentMethod = 'cash') => {
    const methodLabel = PAYMENT_METHOD_LABELS[paymentMethod] || paymentMethod;
    const warningMsg =
      unpaidTotal > 0
        ? `โต๊ะ ${code} ยังมียอดค้างชำระ ฿${Math.ceil(unpaidTotal).toLocaleString()} (${methodLabel}) ยืนยันรับชำระและเคลียร์โต๊ะพร้อมออก QR ใหม่ใช่หรือไม่?`
        : `ยืนยันเคลียร์โต๊ะ ${code} และออก QR ใบใหม่สำหรับลูกค้าชุดถัดไปใช่หรือไม่?`;
    if (typeof window !== 'undefined' && !window.confirm(warningMsg)) {
      return;
    }
    try {
      await api.clearTable(code, paymentMethod);
      showToast(`เช็คบิล เคลียร์โต๊ะ ${code} และสร้าง QR ใบใหม่เรียบร้อยแล้ว`);
      loadAll({ force: true });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteTable = async (code) => {
    if (typeof window !== 'undefined' && !window.confirm(`ต้องการลบโต๊ะ ${code} ออกจากระบบใช่หรือไม่?`)) {
      return;
    }
    try {
      await api.deleteTable(code);
      showToast(`ลบโต๊ะ ${code} ออกจากระบบแล้ว`);
      loadAll({ force: true });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleToggleAvailability = async (item) => {
    try {
      await api.toggleMenuAvailability(item.id, !item.is_available);
      showToast(
        !item.is_available ? `เปิดขาย "${item.name}" แล้ว` : `ปิดชั่วคราว "${item.name}" แล้ว`
      );
      loadAll({ force: true });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateMenu = async (e) => {
    e.preventDefault();
    if (!newMenu.name.trim() || !newMenu.price) return;
    try {
      await api.createMenuItem({
        ...newMenu,
        category_id: Number(newMenu.category_id),
        price: Number(newMenu.price),
      });
      showToast(`เพิ่มเมนู "${newMenu.name}" แล้ว`);
      setNewMenu({
        name: '',
        category_id: categories[0]?.id ? String(categories[0].id) : '',
        price: '',
        description: '',
        image_url: '',
        is_popular: false,
        is_spicy: false,
      });
      loadAll({ force: true });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleUploadMenuImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const res = await api.uploadMenuImage(file);
      setNewMenu((prev) => ({ ...prev, image_url: res.url }));
      showToast('อัปโหลดรูปเมนูเข้า Supabase Storage เรียบร้อย');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleDeleteMenu = async (item) => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`ต้องการลบเมนู "${item.name}" ออกจากระบบใช่หรือไม่?`)
    ) {
      return;
    }
    try {
      await api.deleteMenuItem(item.id);
      if (editingMenu?.id === item.id) setEditingMenu(null);
      showToast(`ลบเมนู "${item.name}" แล้ว`);
      loadAll({ force: true });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleStartEditMenu = (item) => {
    if (editingMenu?.id === item.id) {
      setEditingMenu(null);
      return;
    }
    setEditingMenu({
      id: item.id,
      name: item.name || '',
      category_id: item.category_id ? String(item.category_id) : '',
      price: item.price !== undefined && item.price !== null ? String(item.price) : '',
      description: item.description || '',
      image_url: item.image_url || '',
      is_popular: Boolean(item.is_popular),
      is_spicy: Boolean(item.is_spicy),
    });
  };

  const handleUploadEditMenuImage = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingEditImage(true);
    try {
      const res = await api.uploadMenuImage(file);
      setEditingMenu((prev) => (prev ? { ...prev, image_url: res.url } : prev));
      showToast('อัปโหลดรูปเมนูเข้า Supabase Storage เรียบร้อย');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setUploadingEditImage(false);
      e.target.value = '';
    }
  };

  const handleUpdateMenu = async (e) => {
    e.preventDefault();
    if (!editingMenu || savingEditMenu) return;
    const cleanName = editingMenu.name.trim();
    const priceNum = Number(editingMenu.price);
    if (!cleanName) {
      showToast('กรุณากรอกชื่อเมนูอาหาร', 'error');
      return;
    }
    if (editingMenu.price === '' || !Number.isFinite(priceNum) || priceNum < 0) {
      showToast('กรุณากรอกราคาที่ถูกต้อง (0 บาทขึ้นไป)', 'error');
      return;
    }
    setSavingEditMenu(true);
    try {
      await api.updateMenuItem(editingMenu.id, {
        name: cleanName,
        category_id: Number(editingMenu.category_id),
        price: priceNum,
        description: editingMenu.description.trim(),
        image_url: editingMenu.image_url.trim(),
        is_popular: Boolean(editingMenu.is_popular),
        is_spicy: Boolean(editingMenu.is_spicy),
      });
      showToast(`บันทึกการแก้ไข "${cleanName}" แล้ว`);
      setEditingMenu(null);
      loadAll({ force: true });
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingEditMenu(false);
    }
  };

  const triggerReceiptPrint = (receiptData) => {
    setPrintTable(null);
    setPrintReceipt({
      ...receiptData,
      printedAt: new Date().toLocaleString('th-TH', {
        timeZone: 'Asia/Bangkok',
        dateStyle: 'short',
        timeStyle: 'short',
      }),
    });
    setTimeout(() => window.print(), 150);
  };

  const handlePrintTableReceipt = (table) => {
    const tableOrders = orders.filter(
      (o) =>
        o.table_code === table.table_code &&
        o.order_status !== 'cancelled' &&
        o.payment_status !== 'refunded'
    );
    if (tableOrders.length === 0) {
      showToast(`ยังไม่มีรายการอาหารที่เปิดอยู่สำหรับโต๊ะ ${table.table_code}`, 'error');
      return;
    }
    const subtotal = Math.ceil(
      Number(tableOrders.reduce((s, o) => s + Number(o.subtotal || 0), 0).toFixed(6))
    );
    const serviceCharge = Math.ceil(
      Number(tableOrders.reduce((s, o) => s + Number(o.service_charge || 0), 0).toFixed(6))
    );
    const vatAmount = Math.ceil(
      Number(tableOrders.reduce((s, o) => s + Number(o.vat_amount || 0), 0).toFixed(6))
    );
    const totalAmount = Math.ceil(
      Number(tableOrders.reduce((s, o) => s + Number(o.total_amount || 0), 0).toFixed(6))
    );
    const allPaid = tableOrders.every((o) => o.payment_status === 'paid');
    const lastMethod = tableOrders[tableOrders.length - 1]?.payment_method || 'unpaid';

    triggerReceiptPrint({
      title: allPaid ? 'ใบเสร็จรับเงิน' : 'ใบแจ้งยอดอาหาร',
      table_code: table.table_code,
      zone: table.zone || '',
      orders: tableOrders,
      subtotal,
      service_charge: serviceCharge,
      vat_amount: vatAmount,
      total_amount: totalAmount,
      payment_status: allPaid ? 'paid' : 'pending',
      payment_method: lastMethod,
    });
  };

  const handlePrintOrderReceipt = (order) => {
    triggerReceiptPrint({
      title: order.payment_status === 'paid' ? 'ใบเสร็จรับเงิน' : 'ใบสรุปรายการออเดอร์',
      table_code: order.table_code,
      order_code: order.order_code,
      isHistorical: true,
      orders: [order],
      subtotal: Math.ceil(Number(order.subtotal || 0)),
      service_charge: Math.ceil(Number(order.service_charge || 0)),
      vat_amount: Math.ceil(Number(order.vat_amount || 0)),
      total_amount: Math.ceil(Number(order.total_amount || 0)),
      payment_status: order.payment_status,
      payment_method: order.payment_method,
    });
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    const scRate = Number(settings.service_charge_rate);
    const vatRate = Number(settings.vat_rate);
    if (
      settings.service_charge_rate === '' ||
      !Number.isFinite(scRate) ||
      scRate < 0 ||
      scRate > 100
    ) {
      showToast('ค่าบริการต้องอยู่ระหว่าง 0 ถึง 100%', 'error');
      return;
    }
    if (settings.vat_rate === '' || !Number.isFinite(vatRate) || vatRate < 0 || vatRate > 100) {
      showToast('ภาษีมูลค่าเพิ่มต้องอยู่ระหว่าง 0 ถึง 100%', 'error');
      return;
    }
    try {
      await api.updateRestaurant({
        ...settings,
        service_charge_rate: scRate,
        vat_rate: vatRate,
      });
      settingsDirtyRef.current = false;
      await loadRestaurant();
      showToast('บันทึกข้อมูลร้านแล้ว');
      loadAll({ force: true });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    const pwCheck = validatePasswordStrength(newStaff.password);
    if (!pwCheck.valid) {
      showToast(pwCheck.error, 'error');
      return;
    }
    try {
      await api.createStaffUser(newStaff);
      showToast(`เพิ่มพนักงาน "${newStaff.display_name}" แล้ว`);
      setNewStaff({ username: '', display_name: '', role: 'staff', password: '' });
      setShowNewStaffPassword(false);
      loadAll({ force: true });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleUpdateStaffPassword = async (e) => {
    e.preventDefault();
    if (!resetPasswordUser || savingPassword) return;
    const pwCheck = validatePasswordStrength(resetPasswordValue);
    if (!pwCheck.valid) {
      showToast(pwCheck.error, 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await api.updateStaffPassword(resetPasswordUser.id, { password: resetPasswordValue });
      showToast(`เปลี่ยนรหัสผ่านของ "${resetPasswordUser.display_name}" แล้ว`);
      setResetPasswordUser(null);
      setResetPasswordValue('');
      setShowResetPassword(false);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDeleteStaff = async (user) => {
    if (
      typeof window !== 'undefined' &&
      !window.confirm(`ต้องการลบบัญชีพนักงาน "${user.display_name}" (${user.username}) ใช่หรือไม่?`)
    ) {
      return;
    }
    try {
      await api.deleteStaffUser(user.id);
      showToast(`ลบบัญชี "${user.display_name}" แล้ว`);
      loadAll({ force: true });
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  if (authChecking) {
    return (
      <div className="relative min-h-screen text-white flex items-center justify-center">
        <CoastalBeachBackdrop />
        <p className="font-display font-semibold text-sm text-sky-100">กำลังตรวจสอบสิทธิ์พนักงาน...</p>
      </div>
    );
  }

  if (!staff) {
    return <StaffLoginView onLoginSuccess={(loggedInStaff) => setStaff(loggedInStaff)} />;
  }

  const isOwner = staff.role === 'owner';
  const canManageTables = staff.role === 'owner' || staff.role === 'staff';
  const roleBadge = ROLE_LABELS[staff.role] || ROLE_LABELS.staff;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';

  const activeKitchenOrders = orders.filter(
    (o) => o.order_status !== 'served' && o.order_status !== 'cancelled'
  );
  const visibleKitchenOrders = activeKitchenOrders.filter((o) =>
    kitchenFilter === 'all' ? true : o.order_status === kitchenFilter
  );

  // Build high-priority pending payment list (never dismissed until staff confirms payment)
  const pendingPaymentTables = (() => {
    if (!canManageTables) return [];
    const byTable = new Map();
    for (const o of orders) {
      if (o.order_status === 'cancelled' || o.payment_status !== 'pending') continue;
      const cur = byTable.get(o.table_code) || {
        table_code: o.table_code,
        unpaid_total: 0,
        order_count: 0,
        payment_method: 'unpaid',
        note: '',
        requested: false,
      };
      cur.unpaid_total += Number(o.total_amount || 0);
      cur.order_count += 1;
      if (o.payment_method && o.payment_method !== 'unpaid') {
        cur.payment_method = o.payment_method === 'card' ? 'credit_card' : o.payment_method;
        cur.requested = true;
      }
      byTable.set(o.table_code, cur);
    }
    for (const call of serviceCalls) {
      if (call.request_type !== 'check_bill') continue;
      const cur = byTable.get(call.table_code) || {
        table_code: call.table_code,
        unpaid_total: 0,
        order_count: 0,
        payment_method: 'promptpay',
        note: '',
        requested: true,
      };
      cur.requested = true;
      if (call.note) cur.note = call.note;
      if (cur.payment_method === 'unpaid') {
        cur.payment_method = call.note?.includes('เงินสด')
          ? 'cash'
          : call.note?.includes('บัตร')
            ? 'credit_card'
            : 'promptpay';
      }
      byTable.set(call.table_code, cur);
    }
    return Array.from(byTable.values())
      .filter((entry) => entry.requested && entry.unpaid_total > 0)
      .map((entry) => ({
        ...entry,
        unpaid_total: Math.ceil(entry.unpaid_total),
        payment_method: entry.payment_method === 'unpaid' ? 'promptpay' : entry.payment_method,
      }));
  })();

  const pendingPaymentByTable = new Map(pendingPaymentTables.map((p) => [p.table_code, p]));

  const nonBillServiceCalls = canManageTables
    ? serviceCalls.filter(
        (c) => c.request_type !== 'check_bill' || !pendingPaymentByTable.has(c.table_code)
      )
    : serviceCalls.filter((c) => c.request_type !== 'check_bill');

  const tabs = [
    {
      id: 'kitchen',
      label: 'กระดานครัว',
      icon: ChefHat,
      badge:
        activeKitchenOrders.length +
        (canManageTables ? serviceCalls.length : nonBillServiceCalls.length),
      show: true,
    },
    {
      id: 'history',
      label: 'ประวัติออเดอร์',
      icon: History,
      badge: loadedTabs.history ? allOrders.length : null,
      show: canManageTables,
    },
    {
      id: 'analytics',
      label: 'สรุปยอดขาย',
      icon: BarChart3,
      badge: null,
      show: canManageTables,
    },
    {
      id: 'tables',
      label: 'ผังโต๊ะและป้ายโต๊ะ',
      icon: QrCode,
      badge: loadedTabs.tables ? tables.length : (stats?.total_tables ?? null),
      show: canManageTables,
    },
    {
      id: 'menu',
      label: isOwner ? 'เมนูและตั้งค่าร้าน' : 'สถานะเมนูหมด',
      icon: Utensils,
      badge: loadedTabs.menu ? menuItems.length : null,
      show: true,
    },
    {
      id: 'staff',
      label: 'พนักงานและสิทธิ์',
      icon: UserCog,
      badge: loadedTabs.staff ? staffUsers.length : null,
      show: isOwner,
    },
  ].filter((t) => t.show);

  return (
    <div className="admin-glass-scope relative min-h-screen text-white pb-16 print:min-h-0 print:pb-0">
      <CoastalBeachBackdrop />
      <header className="bg-[#0B2259]/30 backdrop-blur-md sticky top-0 z-30 no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => router.push('/')}
              aria-label="กลับหน้าร้าน"
              className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/22 text-white flex items-center justify-center transition shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <img
              src="/sailom-sign-logo.webp"
              alt="สายลม บางปู"
              className="h-7 sm:h-8 w-auto rounded-[5px] shadow-[0_3px_12px_rgba(6,17,38,0.45)] ring-1 ring-white/20 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-display font-bold text-xs sm:text-sm text-white/95 truncate">
                  ระบบหลังบ้าน
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${roleBadge.cls}`}>
                  {staff.display_name} ({roleBadge.label})
                </span>
              </div>
              <p className="text-[11px] text-sky-100/80 tabular-nums">
                อัปเดตอัตโนมัติทุก 5 วินาที
                {lastSyncedAt ? ` · ซิงก์ล่าสุด ${formatThaiTime(lastSyncedAt, { seconds: true })}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {isOwner && settings && (
              <button
                type="button"
                onClick={handleToggleStoreOpen}
                className={`h-9 px-3.5 rounded-full text-xs font-display font-bold flex items-center gap-1.5 transition cursor-pointer ${
                  settings.is_open
                    ? 'bg-emerald-500/20 text-emerald-100 border border-emerald-400/40 hover:bg-emerald-500/30'
                    : 'bg-amber-400 text-[#061126] hover:bg-amber-300'
                }`}
              >
                {settings.is_open ? (
                  <>
                    <PauseCircle className="w-3.5 h-3.5" />
                    <span>เปิดรับออเดอร์</span>
                  </>
                ) : (
                  <>
                    <PlayCircle className="w-3.5 h-3.5" />
                    <span>ปิดรับชั่วคราว (กดเปิด)</span>
                  </>
                )}
              </button>
            )}

            {wakeLockSupported && (
              <button
                type="button"
                onClick={() => setKeepAwake((prev) => !prev)}
                title={keepAwake ? 'ปิดโหมดกันหน้าจอดับ' : 'เปิดโหมดกันหน้าจอดับ'}
                className={`h-9 px-3 rounded-full text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                  keepAwake && wakeLockActive
                    ? 'bg-emerald-500/25 text-emerald-100 border border-emerald-400/40 hover:bg-emerald-500/35'
                    : 'bg-white/5 text-sky-200/65 hover:bg-white/15'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span className="hidden md:inline">
                  {keepAwake && wakeLockActive ? 'กันจอดับ' : 'จอดับปกติ'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playKitchenChime();
              }}
              title={soundEnabled ? 'ปิดเสียงเตือนออเดอร์' : 'เปิดเสียงเตือนออเดอร์'}
              className={`h-9 px-3 rounded-full text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                soundEnabled
                  ? 'bg-white/15 text-white hover:bg-white/25'
                  : 'bg-white/5 text-sky-200/60 hover:bg-white/15'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span className="hidden sm:inline">{soundEnabled ? 'เปิดเสียงเตือน' : 'ปิดเสียง'}</span>
            </button>

            <button
              type="button"
              onClick={() => loadAll({ force: true })}
              className="h-9 px-3.5 rounded-full bg-white text-[#0D1B36] hover:bg-[#FAF8EC] text-xs font-display font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#1D4ED8] ${syncing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">รีเฟรช</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="h-9 px-3 rounded-full bg-white/12 hover:bg-rose-600 text-white text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>ออก</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6 no-print">
        {/* KPI Strip — iPhone Liquid Glass cards matching storefront */}
        <div className={`grid grid-cols-2 ${canManageTables ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-3.5`}>
          {canManageTables && (
            <div className="card-liquid-glass rounded-[22px] p-4 sm:p-5">
              <div className="flex items-center justify-between text-sky-100/85 text-xs font-medium">
                <span>ยอดขายวันนี้</span>
                <TrendingUp className="w-4 h-4 text-[#7DD3FC]" />
              </div>
              <p className="font-numeral font-semibold text-2xl sm:text-[28px] text-[#7DD3FC] mt-1.5 leading-none [text-shadow:0_1px_4px_rgba(3,10,28,0.6)]">
                <span className="font-sans text-sm font-semibold text-[#BAE6FD]/85 mr-0.5 align-[0.14em]">
                  ฿
                </span>
                {(stats?.today_revenue || 0).toLocaleString()}
              </p>
              <p className="text-[11px] text-sky-100/80 mt-2 tabular-nums">
                {stats?.today_orders || 0} ออเดอร์ เฉลี่ย ฿{(stats?.avg_order_value || 0).toLocaleString()}
              </p>
            </div>
          )}
          <div className="card-liquid-glass rounded-[22px] p-4 sm:p-5">
            <div className="flex items-center justify-between text-sky-100/85 text-xs font-medium">
              <span>ออเดอร์ค้างในครัว</span>
              <ChefHat className="w-4 h-4 text-[#FDE68A]" />
            </div>
            <p className="font-numeral font-semibold text-2xl sm:text-[28px] text-white mt-1.5 leading-none [text-shadow:0_1px_4px_rgba(3,10,28,0.6)]">
              {stats?.active_kitchen_orders || 0}{' '}
              <span className="font-sans text-xs font-medium text-sky-100/80">รอบ</span>
            </p>
          </div>
          <div className="card-liquid-glass rounded-[22px] p-4 sm:p-5">
            <div className="flex items-center justify-between text-sky-100/85 text-xs font-medium">
              <span>โต๊ะที่มีลูกค้า</span>
              <Users className="w-4 h-4 text-emerald-300" />
            </div>
            <p className="font-numeral font-semibold text-2xl sm:text-[28px] text-white mt-1.5 leading-none [text-shadow:0_1px_4px_rgba(3,10,28,0.6)]">
              {stats?.occupied_tables || 0}{' '}
              <span className="font-numeral text-base font-medium text-sky-100/75">
                / {stats?.total_tables || 0}
              </span>
            </p>
          </div>
          <div className="card-liquid-glass rounded-[22px] p-4 sm:p-5">
            <div className="flex items-center justify-between text-sky-100/85 text-xs font-medium">
              <span>เรียกพนักงานค้างรับ</span>
              <BellRing className="w-4 h-4 text-amber-300" />
            </div>
            <p className="font-numeral font-semibold text-2xl sm:text-[28px] text-white mt-1.5 leading-none [text-shadow:0_1px_4px_rgba(3,10,28,0.6)]">
              {stats?.pending_service_calls || 0}{' '}
              <span className="font-sans text-xs font-medium text-sky-100/80">รายการ</span>
            </p>
          </div>
        </div>

        {/* High-Priority Payment Confirmation Banner (pinned above all tabs until confirmed) */}
        {canManageTables && pendingPaymentTables.length > 0 && (
          <section
            aria-label="รอยืนยันรับชำระเงิน"
            className="rounded-[20px] bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-300 text-[#061126] p-4 sm:p-5 shadow-[0_18px_40px_-12px_rgba(251,191,36,0.55)] ring-2 ring-white/85 space-y-3"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 font-display font-black text-base sm:text-lg text-[#061126]">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping shrink-0" />
                <span>รอยืนยันรับชำระเงิน ({pendingPaymentTables.length} โต๊ะ)</span>
              </div>
              <span className="text-xs font-bold text-[#061126]/80">
                กรุณาตรวจสอบยอดโอน/เงินสด แล้วกดยืนยันเพื่อปิดบิล
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {pendingPaymentTables.map((item) => {
                const chosenMethod = confirmMethods[item.table_code] || item.payment_method;
                return (
                  <div
                    key={item.table_code}
                    className="bg-white rounded-[14px] p-4 border-2 border-[#0D1F4D]/15 shadow-md flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2.5 py-0.5 rounded-[6px] bg-[#0D1F4D] text-white font-display font-extrabold text-sm tabular-nums">
                            โต๊ะ {item.table_code}
                          </span>
                          <span className="font-numeral font-black text-lg text-[#0D1B36] tabular-nums">
                            ฿{item.unpaid_total.toLocaleString()}
                          </span>
                        </div>
                        <p className="text-xs text-[#4B5870] font-medium">
                          {item.note || `${item.order_count} รอบออเดอร์ค้างชำระ`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <select
                        aria-label={`ช่องทางรับชำระโต๊ะ ${item.table_code}`}
                        value={chosenMethod}
                        onChange={(e) =>
                          setConfirmMethods((prev) => ({
                            ...prev,
                            [item.table_code]: e.target.value,
                          }))
                        }
                        className="px-2.5 py-2 rounded-[8px] bg-[#FAF8EC] border border-[#D4CEB6] text-xs font-bold text-[#0D1B36] outline-none focus:border-[#1D4ED8]"
                      >
                        <option value="promptpay">PromptPay QR</option>
                        <option value="cash">เงินสด</option>
                        <option value="credit_card">บัตรเครดิต/เดบิต</option>
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          handleConfirmPayment(item.table_code, chosenMethod, item.unpaid_total)
                        }
                        className="flex-1 sm:flex-initial px-4 py-2 rounded-[10px] bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white font-display font-extrabold text-sm shadow-lg shadow-emerald-600/30 inline-flex items-center justify-center gap-1.5 cursor-pointer transition shrink-0"
                      >
                        <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                        <span>ยืนยันชำระเงินแล้ว</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Liquid Glass Navigation Dock (fixed outer rim + scrollable inner track) */}
        <div className="flex justify-start">
          <div className="pill-liquid-glass max-w-full rounded-full bg-[#061533]/48 overflow-hidden">
            <div className="flex items-center gap-5 sm:gap-6 overflow-x-auto no-scrollbar px-5 py-2.5">
              {tabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`shrink-0 pb-1 text-xs sm:text-sm font-display flex items-center gap-1.5 whitespace-nowrap border-b-2 transition cursor-pointer ${
                      active
                        ? 'border-white text-white font-bold'
                        : 'border-transparent text-sky-100/75 hover:text-white font-medium'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{tab.label}</span>
                    {tab.badge !== null && (
                      <span className="text-xs text-[#7DD3FC] font-numeral">({tab.badge})</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* TAB 1: KITCHEN DISPLAY (KDS) */}
        {activeTab === 'kitchen' && (
          <div className="space-y-5">
            {nonBillServiceCalls.length > 0 && (
              <div className="bg-amber-50 border border-amber-300 rounded-[14px] p-4 sm:p-5 space-y-3 text-[#0D1B36]">
                <div className="flex items-center gap-2 text-amber-900 font-display font-extrabold text-sm">
                  <BellRing className="w-4 h-4 text-amber-700" />
                  แจ้งเตือนเรียกพนักงาน ({nonBillServiceCalls.length} รายการ)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {nonBillServiceCalls.map((call) => (
                    <div
                      key={call.id}
                      className="bg-white rounded-[10px] p-3.5 border border-amber-200 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <span className="inline-block px-2 py-0.5 rounded-[5px] bg-[#0D1F4D] text-white font-display font-bold text-xs mb-1 tabular-nums">
                          โต๊ะ {call.table_code}
                        </span>
                        <p className="font-display font-bold text-sm text-[#0D1B36]">
                          {SERVICE_LABELS[call.request_type] || call.request_type}
                        </p>
                        {call.note && (
                          <p className="text-xs text-[#4B5870] mt-0.5 truncate">{call.note}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleResolveCall(call.id)}
                        className="px-3.5 py-2 rounded-[8px] bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-display font-bold shrink-0 cursor-pointer transition"
                      >
                        รับทราบ
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* KDS Status Filter */}
            <div className="flex items-center gap-2 flex-wrap">
              {[
                { key: 'all', label: `ทั้งหมด (${activeKitchenOrders.length})` },
                {
                  key: 'received',
                  label: `ออเดอร์ใหม่ (${activeKitchenOrders.filter((o) => o.order_status === 'received').length})`,
                },
                {
                  key: 'preparing',
                  label: `กำลังปรุง (${activeKitchenOrders.filter((o) => o.order_status === 'preparing').length})`,
                },
                {
                  key: 'ready',
                  label: `พร้อมเสิร์ฟ (${activeKitchenOrders.filter((o) => o.order_status === 'ready').length})`,
                },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setKitchenFilter(f.key)}
                  className={`px-3.5 py-1.5 rounded-[8px] text-xs font-display font-bold transition cursor-pointer tabular-nums ${
                    kitchenFilter === f.key
                      ? 'bg-[#FAF8EC] text-[#0D1B36]'
                      : 'bg-white/12 text-white hover:bg-white/22'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            {visibleKitchenOrders.length === 0 ? (
              <div className="card-shell rounded-[16px] p-14 text-center">
                <ChefHat className="w-10 h-10 text-[#4B5870] mx-auto mb-3" />
                <h3 className="font-display font-extrabold text-lg text-[#0D1B36]">
                  ยังไม่มีออเดอร์ในหมวดนี้
                </h3>
                <p className="text-sm text-[#4B5870] mt-1">
                  เมื่อลูกค้ากดส่งอาหารจากโต๊ะ ออเดอร์จะเด้งขึ้นที่นี่พร้อมเสียงแจ้งเตือนอัตโนมัติ
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {visibleKitchenOrders.map((order) => {
                  const meta = ORDER_STATUS_META[order.order_status] || ORDER_STATUS_META.received;
                  const elapsedMin = getElapsedMinutes(order.created_at);
                  const isActiveTicket =
                    order.order_status === 'received' || order.order_status === 'preparing';
                  const waitColor =
                    !isActiveTicket
                      ? 'text-[#4B5870]'
                      : elapsedMin >= 15
                      ? 'text-rose-700 font-bold'
                      : elapsedMin >= 10
                      ? 'text-amber-700 font-bold'
                      : 'text-[#4B5870]';

                  return (
                    <div
                      key={order.id}
                      className="card-shell rounded-[14px] p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="px-2.5 py-1 rounded-[6px] bg-[#0D1F4D] text-white font-display font-bold text-sm tabular-nums shrink-0">
                              โต๊ะ {order.table_code}
                            </span>
                            <span className="text-xs font-medium text-[#4B5870] truncate tabular-nums">
                              รอบ {order.round_number} ({order.order_code})
                            </span>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-[6px] text-xs font-bold shrink-0 ${meta.cls}`}
                          >
                            {meta.label}
                          </span>
                        </div>

                        <div className="divide-y divide-[#EAE6D1] border-y border-[#EAE6D1] py-1">
                          {order.items.map((it) => (
                            <div key={it.id} className="py-2 text-sm">
                              <div className="flex justify-between gap-2">
                                <span className="font-bold text-[#0D1B36]">
                                  <span className="text-[#1D4ED8] mr-1.5 tabular-nums">
                                    {it.quantity}×
                                  </span>
                                  {it.item_name}
                                </span>
                                <span className="text-[#4B5870] text-xs tabular-nums shrink-0">
                                  ฿{(it.unit_price * it.quantity).toLocaleString()}
                                </span>
                              </div>
                              {it.selected_options?.length > 0 && (
                                <p className="text-xs text-[#4B5870] mt-0.5">
                                  {it.selected_options.map((o) => o.label).join(', ')}
                                </p>
                              )}
                              {it.item_note && (
                                <p className="text-xs text-rose-700 font-semibold mt-0.5">
                                  หมายเหตุ: {it.item_note}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>

                        {order.customer_note && (
                          <p className="text-xs bg-sky-100 text-blue-900 font-medium px-3 py-2 rounded-[8px]">
                            โน้ตโต๊ะ: {order.customer_note}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-xs tabular-nums">
                          <span className={`flex items-center gap-1 ${waitColor}`}>
                            <Clock className="w-3.5 h-3.5" />
                            {formatThaiTime(order.created_at)}
                            {isActiveTicket && ` (รอ ${elapsedMin} นาที)`}
                          </span>
                          <span
                            className={`font-bold ${
                              order.payment_status === 'paid' ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {order.payment_status === 'paid' ? 'ชำระแล้ว' : 'รอชำระเงิน'} ฿
                            {Number(order.total_amount).toLocaleString()}
                          </span>
                        </div>

                        {meta.next && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleAdvanceStatus(order.id, meta.next)}
                              className="flex-1 btn-sailom py-2.5 rounded-[10px] font-display font-bold text-xs cursor-pointer"
                            >
                              {meta.nextLabel}
                            </button>
                            {order.order_status === 'received' && (
                              <button
                                type="button"
                                onClick={() => handleAdvanceStatus(order.id, 'cancelled')}
                                className="px-3.5 py-2.5 rounded-[10px] border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-display font-bold cursor-pointer transition"
                              >
                                ยกเลิก
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ORDER HISTORY & TRACKING */}
        {activeTab === 'history' && canManageTables && (
          <div className="space-y-4">
            <div className="card-shell rounded-[14px] p-4 flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-[#4B5870] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="ค้นหารหัสออเดอร์ (ORD-0001) หรือเลขโต๊ะ (A01)"
                  className="w-full pl-10 pr-3.5 py-2 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36]"
                />
              </div>
              <select
                value={historyStatus}
                onChange={(e) => setHistoryStatus(e.target.value)}
                className="px-3.5 py-2 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36]"
              >
                <option value="all">ทุกสถานะ</option>
                <option value="received">รับออเดอร์ใหม่</option>
                <option value="preparing">กำลังปรุง</option>
                <option value="ready">พร้อมเสิร์ฟ</option>
                <option value="served">เสิร์ฟแล้ว</option>
                <option value="cancelled">ยกเลิกแล้ว</option>
              </select>
            </div>

            {allOrders.length === 0 ? (
              <div className="card-shell rounded-[14px] p-12 text-center text-sm text-[#4B5870]">
                ยังไม่พบประวัติออเดอร์ที่ตรงกับเงื่อนไข
              </div>
            ) : (
              <div className="card-shell rounded-[14px] overflow-hidden">
                <div className="divide-y divide-[#EAE6D1]">
                  {allOrders.map((order) => {
                    const meta = ORDER_STATUS_META[order.order_status] || ORDER_STATUS_META.received;
                    return (
                      <div
                        key={order.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-display font-extrabold text-sm text-[#0D1B36] tabular-nums">
                              {order.order_code}
                            </span>
                            <span className="px-2 py-0.5 rounded-[5px] bg-[#0D1F4D] text-white text-xs font-bold tabular-nums">
                              โต๊ะ {order.table_code} รอบ {order.round_number}
                            </span>
                            <span className={`px-2 py-0.5 rounded-[5px] text-xs font-bold ${meta.cls}`}>
                              {meta.label}
                            </span>
                            <span className="text-xs text-[#4B5870] tabular-nums">
                              {formatThaiDateTime(order.created_at)}
                            </span>
                          </div>
                          <p className="text-xs text-[#4B5870] truncate">
                            {order.items.map((it) => `${it.quantity}× ${it.item_name}`).join(', ')}
                          </p>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 tabular-nums">
                          <div className="text-right">
                            <p className="font-display font-extrabold text-base text-[#0D1B36]">
                              ฿{Math.ceil(Number(order.total_amount)).toLocaleString()}
                            </p>
                            <p className="text-[11px] text-[#4B5870]">
                              {order.order_status === 'cancelled'
                                ? 'ยกเลิกแล้ว'
                                : `${PAYMENT_METHOD_LABELS[order.payment_method] || order.payment_method} (${
                                    order.payment_status === 'paid'
                                      ? 'ชำระแล้ว'
                                      : order.payment_status === 'refunded'
                                        ? 'คืนเงินแล้ว'
                                        : 'รอชำระ'
                                  })`}
                            </p>
                          </div>
                          {order.order_status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => handlePrintOrderReceipt(order)}
                              title="พิมพ์ใบเสร็จออเดอร์นี้"
                              aria-label={`พิมพ์ใบเสร็จ ${order.order_code}`}
                              className="p-2 rounded-[8px] bg-[#EFECE0] hover:bg-[#E4E0CC] text-[#0D1B36] transition cursor-pointer"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: SALES ANALYTICS & AUDIT LOG */}
        {activeTab === 'analytics' && canManageTables && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Top Selling Dishes */}
            <div className="card-shell rounded-[14px] p-5 space-y-4">
              <h3 className="font-display font-extrabold text-base text-[#0D1B36]">
                เมนูขายดีที่สุด
              </h3>
              {!analytics?.top_dishes?.length ? (
                <p className="text-sm text-[#4B5870] py-6 text-center">
                  ยังไม่มีข้อมูลการสั่งซื้อ
                </p>
              ) : (
                <div className="space-y-3">
                  {analytics.top_dishes.map((dish, idx) => {
                    const maxQty = analytics.top_dishes[0]?.total_qty || 1;
                    const pct = Math.max(8, Math.round((dish.total_qty / maxQty) * 100));
                    return (
                      <div key={dish.item_name} className="space-y-1">
                        <div className="flex items-center justify-between text-sm gap-2">
                          <span className="font-semibold text-[#0D1B36] truncate">
                            {idx + 1}. {dish.item_name}
                          </span>
                          <span className="text-xs font-bold text-[#1D4ED8] shrink-0 tabular-nums">
                            {dish.total_qty} จาน (฿{dish.total_revenue.toLocaleString()})
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[#E4E0CC] overflow-hidden">
                          <div
                            className="h-full bg-[#1D4ED8] rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Payment Method Breakdown */}
            <div className="card-shell rounded-[14px] p-5 space-y-4">
              <h3 className="font-display font-extrabold text-base text-[#0D1B36]">
                สรุปตามช่องทางชำระเงิน
              </h3>
              {!analytics?.payment_breakdown?.length ? (
                <p className="text-sm text-[#4B5870] py-6 text-center">
                  ยังไม่มีข้อมูลการชำระเงิน
                </p>
              ) : (
                <div className="divide-y divide-[#EAE6D1]">
                  {analytics.payment_breakdown.map((row) => (
                    <div
                      key={row.method}
                      className="py-3 flex items-center justify-between text-sm tabular-nums"
                    >
                      <div>
                        <p className="font-bold text-[#0D1B36]">
                          {PAYMENT_METHOD_LABELS[row.method] || row.method}
                        </p>
                        <p className="text-xs text-[#4B5870]">{row.order_count} ออเดอร์</p>
                      </div>
                      <span className="font-display font-extrabold text-base text-[#0D1B36]">
                        ฿{Math.ceil(row.total_amount).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Staff Audit Trail */}
            <div className="card-shell rounded-[14px] p-5 space-y-3 lg:col-span-2">
              <h3 className="font-display font-extrabold text-base text-[#0D1B36]">
                บันทึกการอัปเดตสถานะโดยพนักงาน (Audit Log)
              </h3>
              {!analytics?.audit_logs?.length ? (
                <p className="text-sm text-[#4B5870] py-6 text-center">
                  ยังไม่มีบันทึกการเปลี่ยนสถานะ
                </p>
              ) : (
                <div className="divide-y divide-[#EAE6D1] max-h-72 overflow-y-auto">
                  {analytics.audit_logs.map((log) => (
                    <div
                      key={log.id}
                      className="py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-[#0D1B36]">{log.staff_name}</span>{' '}
                        <span className="text-[#4B5870]">{formatAuditLogMessage(log)}</span>
                      </div>
                      <span className="text-xs text-[#4B5870] shrink-0 tabular-nums">
                        {formatThaiDateTime(log.created_at)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: TABLES */}
        {activeTab === 'tables' && canManageTables && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateTable}
              className="card-shell rounded-[14px] p-5 flex flex-wrap items-end gap-3"
            >
              <div className="flex-1 min-w-[140px]">
                <label className="block text-xs font-bold text-[#0D1B36] mb-1">รหัสโต๊ะใหม่</label>
                <input
                  type="text"
                  required
                  value={newTable.table_code}
                  onChange={(e) =>
                    setNewTable({ ...newTable, table_code: e.target.value.toUpperCase() })
                  }
                  placeholder="เช่น A05, C01"
                  className="w-full px-3.5 py-2.5 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm uppercase text-[#0D1B36]"
                />
              </div>
              <div className="flex-1 min-w-[160px]">
                <label className="block text-xs font-bold text-[#0D1B36] mb-1">โซนที่นั่ง</label>
                <input
                  type="text"
                  value={newTable.zone}
                  onChange={(e) => setNewTable({ ...newTable, zone: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36]"
                />
              </div>
              <div className="w-28">
                <label className="block text-xs font-bold text-[#0D1B36] mb-1">ที่นั่ง</label>
                <input
                  type="number"
                  min="1"
                  max="99"
                  required
                  value={newTable.seats}
                  onChange={(e) => setNewTable({ ...newTable, seats: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm tabular-nums text-[#0D1B36]"
                />
              </div>
              <button
                type="submit"
                className="btn-sailom px-5 py-2.5 rounded-[10px] font-display font-bold text-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> เพิ่มโต๊ะ
              </button>
            </form>

            <div className="flex items-center justify-between px-1 text-xs font-semibold text-white [text-shadow:0_1px_4px_rgba(3,10,28,0.85)]">
              <span>ผังโต๊ะทั้งหมด ({tables.length} โต๊ะ)</span>
              <span className="text-sky-100">QR เปลี่ยนใหม่อัตโนมัติทันทีที่เช็คบิล</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {tables.map((t) => {
                const qrUrl = `${origin}/?table=${encodeURIComponent(t.table_code)}&token=${encodeURIComponent(t.qr_token || '')}`;
                const statusBadge =
                  t.status === 'occupied'
                    ? { label: 'มีลูกค้า', cls: 'bg-sky-500 text-white shadow-sm' }
                    : t.status === 'billing'
                    ? { label: 'รอเช็กบิล', cls: 'bg-amber-400 text-[#061126] shadow-sm' }
                    : { label: 'ว่าง', cls: 'bg-emerald-500 text-white shadow-sm' };

                return (
                  <div
                    key={t.id}
                    className="card-liquid-glass rounded-[20px] p-3.5 flex items-center gap-3.5 text-left"
                  >
                    <div className="p-2 bg-white rounded-[12px] shadow-[0_6px_16px_-6px_rgba(3,10,28,0.5)] shrink-0">
                      <QRCodeSVG value={qrUrl} size={76} fgColor="#0D1B36" />
                    </div>

                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display font-extrabold text-base sm:text-lg text-white tabular-nums truncate [text-shadow:0_1px_2px_rgba(3,10,28,0.92),0_2px_8px_rgba(3,10,28,0.75)]">
                          โต๊ะ {t.table_code}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${statusBadge.cls}`}
                        >
                          {statusBadge.label}
                        </span>
                      </div>

                      <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs font-semibold text-white tabular-nums [text-shadow:0_1px_2px_rgba(3,10,28,0.92),0_2px_6px_rgba(3,10,28,0.72)]">
                        <span>
                          {t.zone} · {t.seats} ที่นั่ง
                        </span>
                        <span className="font-mono font-bold text-[#E0F7FF]">
                          #{(t.qr_token || '------').slice(0, 6)}
                        </span>
                      </div>

                      {t.status === 'occupied' && t.order_count === 0 && (
                        <p className="text-xs font-semibold text-[#E0F7FF] leading-tight [text-shadow:0_1px_2px_rgba(3,10,28,0.92),0_2px_6px_rgba(3,10,28,0.72)]">
                          สแกน QR เข้าโต๊ะแล้ว (กำลังเลือกเมนู)
                        </p>
                      )}
                      {t.active_total > 0 && (
                        <p className="text-xs font-numeral font-bold text-[#FDE68A] [text-shadow:0_1px_2px_rgba(3,10,28,0.92),0_2px_6px_rgba(3,10,28,0.75)]">
                          บิลปัจจุบัน ฿{t.active_total.toLocaleString()}
                        </p>
                      )}

                      <div className="flex items-center flex-wrap gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setPrintReceipt(null);
                            setPrintTable({
                              ...t,
                              qrUrl,
                              printedAt: new Date().toLocaleString('th-TH', {
                                timeZone: 'Asia/Bangkok',
                                dateStyle: 'short',
                                timeStyle: 'short',
                              }),
                            });
                            setTimeout(() => window.print(), 150);
                          }}
                          className="px-2.5 py-1.5 rounded-[10px] bg-white hover:bg-sky-50 text-[#061533] text-[11px] font-display font-extrabold inline-flex items-center gap-1 shadow-sm cursor-pointer transition"
                        >
                          <Printer className="w-3 h-3" /> พิมพ์ใบ QR
                        </button>

                        {t.active_total > 0 && (
                          <button
                            type="button"
                            onClick={() => handlePrintTableReceipt(t)}
                            className="px-2.5 py-1.5 rounded-[10px] bg-[#FDE68A] hover:bg-[#FEF08A] text-[#061126] text-[11px] font-display font-extrabold inline-flex items-center gap-1 shadow-sm cursor-pointer transition"
                          >
                            <Receipt className="w-3 h-3" /> พิมพ์บิล
                          </button>
                        )}

                        {t.unpaid_total > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              const pending = pendingPaymentByTable.get(t.table_code);
                              const method =
                                confirmMethods[t.table_code] ||
                                pending?.payment_method ||
                                'promptpay';
                              handleConfirmPayment(t.table_code, method, t.unpaid_total);
                            }}
                            className="px-2.5 py-1.5 rounded-[10px] bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-[11px] font-display font-bold inline-flex items-center gap-1 shadow-sm cursor-pointer transition"
                          >
                            <CheckCircle2 className="w-3 h-3" /> ยืนยันชำระเงิน
                          </button>
                        )}

                        {t.status !== 'available' && (
                          <button
                            type="button"
                            onClick={() => {
                              const pending = pendingPaymentByTable.get(t.table_code);
                              const method =
                                confirmMethods[t.table_code] || pending?.payment_method || 'cash';
                              handleClearTable(t.table_code, t.unpaid_total, method);
                            }}
                            className="px-2.5 py-1.5 rounded-[10px] bg-emerald-500 hover:bg-emerald-400 text-white text-[11px] font-display font-bold inline-flex items-center gap-1 shadow-sm cursor-pointer transition"
                          >
                            <RotateCcw className="w-3 h-3" /> เช็คบิล & QR ใหม่
                          </button>
                        )}

                        <a
                          href={qrUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="ทดสอบหน้าลูกค้า (แท็บใหม่)"
                          className="px-2.5 py-1.5 rounded-[10px] bg-[#061533]/55 hover:bg-[#061533]/75 border border-white/30 text-white font-semibold text-[11px] inline-flex items-center gap-1 transition"
                        >
                          <ExternalLink className="w-3 h-3" /> ทดสอบ
                        </a>

                        {t.status === 'available' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteTable(t.table_code)}
                            aria-label={`ลบโต๊ะ ${t.table_code}`}
                            title={`ลบโต๊ะ ${t.table_code}`}
                            className="px-2.5 py-1.5 rounded-[10px] bg-rose-600/85 hover:bg-rose-500 text-white font-semibold text-[11px] inline-flex items-center gap-1 cursor-pointer transition"
                          >
                            <Trash2 className="w-3 h-3" /> ลบ
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 5: MENU & SETTINGS */}
        {activeTab === 'menu' && (
          <div className="space-y-6">
            {isOwner && settings && (
              <form onSubmit={handleSaveSettings} className="card-shell rounded-[14px] p-5 space-y-4">
                <div className="flex items-center gap-2 font-display font-extrabold text-[#0D1B36]">
                  <Store className="w-5 h-5 text-[#1D4ED8]" /> ตั้งค่าข้อมูลร้านอาหาร
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="lg:col-span-2">
                    <label className="block text-xs font-bold text-[#0D1B36] mb-1">ชื่อร้าน</label>
                    <input
                      type="text"
                      value={settings.name}
                      onChange={(e) => {
                        settingsDirtyRef.current = true;
                        setSettings({ ...settings, name: e.target.value });
                      }}
                      className="w-full px-3.5 py-2.5 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0D1B36] mb-1">
                      ค่าบริการ (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      required
                      value={settings.service_charge_rate}
                      onChange={(e) => {
                        settingsDirtyRef.current = true;
                        setSettings({
                          ...settings,
                          service_charge_rate: e.target.value,
                        });
                      }}
                      className="w-full px-3.5 py-2.5 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm tabular-nums text-[#0D1B36]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0D1B36] mb-1">
                      ภาษีมูลค่าเพิ่ม (%)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      required
                      value={settings.vat_rate}
                      onChange={(e) => {
                        settingsDirtyRef.current = true;
                        setSettings({
                          ...settings,
                          vat_rate: e.target.value,
                        });
                      }}
                      className="w-full px-3.5 py-2.5 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm tabular-nums text-[#0D1B36]"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="btn-sailom px-5 py-2.5 rounded-[10px] font-display font-bold text-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" /> บันทึกข้อมูลร้าน
                  </button>
                </div>
              </form>
            )}

            {isOwner && (
              <form onSubmit={handleCreateMenu} className="card-shell rounded-[14px] p-5 space-y-4">
                <div className="flex items-center gap-2 font-display font-extrabold text-[#0D1B36]">
                  <Plus className="w-5 h-5 text-[#1D4ED8]" /> เพิ่มเมนูอาหารใหม่
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="ชื่อเมนูอาหาร *"
                    value={newMenu.name}
                    onChange={(e) => setNewMenu({ ...newMenu, name: e.target.value })}
                    className="px-3.5 py-2.5 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36]"
                  />
                  <select
                    value={newMenu.category_id}
                    onChange={(e) => setNewMenu({ ...newMenu, category_id: e.target.value })}
                    className="px-3.5 py-2.5 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36]"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    required
                    min="0"
                    placeholder="ราคา (บาท) *"
                    value={newMenu.price}
                    onChange={(e) => setNewMenu({ ...newMenu, price: e.target.value })}
                    className="px-3.5 py-2.5 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm tabular-nums text-[#0D1B36]"
                  />
                  <input
                    type="text"
                    placeholder="คำอธิบายเมนู"
                    value={newMenu.description}
                    onChange={(e) => setNewMenu({ ...newMenu, description: e.target.value })}
                    className="md:col-span-2 px-3.5 py-2.5 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36]"
                  />
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="URL หรือพาธรูปอาหาร เช่น /menu/dish.webp"
                      value={newMenu.image_url}
                      onChange={(e) => setNewMenu({ ...newMenu, image_url: e.target.value })}
                      className="flex-1 min-w-0 px-3.5 py-2.5 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36]"
                    />
                    <label
                      className={`inline-flex items-center gap-1.5 px-3 py-2.5 rounded-[10px] border border-[#D4CEB6] bg-[#F7F4E8] hover:bg-[#EFEAD4] text-xs font-medium text-[#0D1B36] shrink-0 transition ${
                        uploadingImage ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                      }`}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      {uploadingImage ? 'กำลังอัปโหลด...' : 'อัปโหลดรูป'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/avif"
                        onChange={handleUploadMenuImage}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-4 text-sm text-[#4B5870]">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newMenu.is_popular}
                        onChange={(e) => setNewMenu({ ...newMenu, is_popular: e.target.checked })}
                      />
                      เมนูแนะนำ
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newMenu.is_spicy}
                        onChange={(e) => setNewMenu({ ...newMenu, is_spicy: e.target.checked })}
                      />
                      รสเผ็ด
                    </label>
                  </div>
                  <button
                    type="submit"
                    className="btn-sailom px-5 py-2.5 rounded-[10px] font-display font-bold text-sm cursor-pointer"
                  >
                    เพิ่มเมนูลงหน้าร้าน
                  </button>
                </div>
              </form>
            )}

            <div className="card-shell rounded-[14px] overflow-hidden">
              <div className="divide-y divide-[#EAE6D1]">
                {menuItems.map((item) => {
                  const isEditing = editingMenu?.id === item.id;
                  return (
                    <div key={item.id} className="p-4 space-y-3 hover:bg-white/60 transition">
                      <div className="flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                          {item.image_url ? (
                            <img
                              src={item.image_url}
                              alt={item.name}
                              className="w-14 h-14 rounded-[10px] object-cover bg-[#EFECE0] shrink-0"
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-[10px] bg-[#EFECE0] text-[#94A3B8] flex items-center justify-center shrink-0">
                              <Utensils className="w-5 h-5 opacity-60" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <span className="text-[11px] font-medium text-[#4B5870]">
                              {item.category_name}
                            </span>
                            <h4 className="font-display font-bold text-sm text-[#0D1B36] truncate">
                              {item.name}
                            </h4>
                            <p className="font-display font-extrabold text-sm text-[#0D1B36] tabular-nums">
                              ฿{Number(item.price).toLocaleString()}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleToggleAvailability(item)}
                            className={`px-3.5 py-1.5 rounded-[8px] text-xs font-display font-bold transition cursor-pointer ${
                              item.is_available
                                ? 'bg-emerald-100 text-emerald-900 hover:bg-emerald-200'
                                : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                            }`}
                          >
                            {item.is_available ? 'พร้อมขาย' : 'หมดชั่วคราว'}
                          </button>
                          {isOwner && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleStartEditMenu(item)}
                                className={`p-2 rounded-[8px] transition cursor-pointer ${
                                  isEditing
                                    ? 'bg-[#0D1F4D] text-white'
                                    : 'text-[#4B5870] hover:text-[#1D4ED8] hover:bg-sky-50'
                                }`}
                                title="แก้ไขเมนู"
                                aria-label={`แก้ไข ${item.name}`}
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteMenu(item)}
                                className="p-2 rounded-[8px] text-[#94A3B8] hover:text-rose-700 hover:bg-rose-100 transition cursor-pointer"
                                title="ลบเมนู"
                                aria-label={`ลบ ${item.name}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      {isOwner && isEditing && (
                        <form
                          onSubmit={handleUpdateMenu}
                          className="p-4 rounded-[12px] bg-[#FAF8F0] border border-[#D4CEB6] space-y-3"
                        >
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <input
                              type="text"
                              required
                              placeholder="ชื่อเมนูอาหาร *"
                              value={editingMenu.name}
                              onChange={(e) =>
                                setEditingMenu((prev) => ({ ...prev, name: e.target.value }))
                              }
                              className="px-3 py-2 rounded-[8px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36]"
                            />
                            <select
                              value={editingMenu.category_id}
                              onChange={(e) =>
                                setEditingMenu((prev) => ({
                                  ...prev,
                                  category_id: e.target.value,
                                }))
                              }
                              className="px-3 py-2 rounded-[8px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36]"
                            >
                              {categories.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                            <input
                              type="number"
                              required
                              min="0"
                              placeholder="ราคา (บาท) *"
                              value={editingMenu.price}
                              onChange={(e) =>
                                setEditingMenu((prev) => ({ ...prev, price: e.target.value }))
                              }
                              className="px-3 py-2 rounded-[8px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm tabular-nums text-[#0D1B36]"
                            />
                            <input
                              type="text"
                              placeholder="คำอธิบายเมนู"
                              value={editingMenu.description}
                              onChange={(e) =>
                                setEditingMenu((prev) => ({
                                  ...prev,
                                  description: e.target.value,
                                }))
                              }
                              className="md:col-span-2 px-3 py-2 rounded-[8px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36]"
                            />
                            <div className="flex gap-2">
                              <input
                                type="text"
                                placeholder="URL หรือพาธรูปอาหาร"
                                value={editingMenu.image_url}
                                onChange={(e) =>
                                  setEditingMenu((prev) => ({
                                    ...prev,
                                    image_url: e.target.value,
                                  }))
                                }
                                className="flex-1 min-w-0 px-3 py-2 rounded-[8px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36]"
                              />
                              <label
                                className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-[8px] border border-[#D4CEB6] bg-white hover:bg-[#EFEAD4] text-xs font-medium text-[#0D1B36] shrink-0 transition ${
                                  uploadingEditImage
                                    ? 'opacity-60 pointer-events-none'
                                    : 'cursor-pointer'
                                }`}
                              >
                                <Upload className="w-3.5 h-3.5" />
                                {uploadingEditImage ? 'อัปโหลด...' : 'รูป'}
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp,image/avif"
                                  onChange={handleUploadEditMenuImage}
                                  className="hidden"
                                />
                              </label>
                            </div>
                          </div>
                          <div className="flex items-center justify-between flex-wrap gap-3">
                            <div className="flex items-center gap-4 text-xs sm:text-sm text-[#4B5870]">
                              <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={editingMenu.is_popular}
                                  onChange={(e) =>
                                    setEditingMenu((prev) => ({
                                      ...prev,
                                      is_popular: e.target.checked,
                                    }))
                                  }
                                />
                                เมนูแนะนำ
                              </label>
                              <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={editingMenu.is_spicy}
                                  onChange={(e) =>
                                    setEditingMenu((prev) => ({
                                      ...prev,
                                      is_spicy: e.target.checked,
                                    }))
                                  }
                                />
                                รสเผ็ด
                              </label>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setEditingMenu(null)}
                                className="px-3.5 py-2 rounded-[8px] border border-[#D4CEB6] bg-white hover:bg-[#EFECE0] text-xs font-display font-bold text-[#4B5870] cursor-pointer transition"
                              >
                                ยกเลิก
                              </button>
                              <button
                                type="submit"
                                disabled={savingEditMenu}
                                className="btn-sailom px-4 py-2 rounded-[8px] font-display font-bold text-xs cursor-pointer disabled:opacity-50"
                              >
                                {savingEditMenu ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
                              </button>
                            </div>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: STAFF ACCOUNTS & ROLES (Owner only) */}
        {activeTab === 'staff' && isOwner && (
          <div className="space-y-6">
            <form onSubmit={handleCreateStaff} className="card-shell rounded-[14px] p-5 space-y-4">
              <div className="flex items-center gap-2 font-display font-extrabold text-[#0D1B36]">
                <UserCog className="w-5 h-5 text-[#1D4ED8]" /> เพิ่มบัญชีพนักงานใหม่
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0D1B36] mb-1">
                    ชื่อผู้ใช้ (อังกฤษ)
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น somchai"
                    value={newStaff.username}
                    onChange={(e) => setNewStaff({ ...newStaff, username: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0D1B36] mb-1">ชื่อแสดงผล</label>
                  <input
                    type="text"
                    required
                    placeholder="เช่น พี่สมชาย (ครัวร้อน)"
                    value={newStaff.display_name}
                    onChange={(e) => setNewStaff({ ...newStaff, display_name: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0D1B36] mb-1">ตำแหน่งสิทธิ์</label>
                  <select
                    value={newStaff.role}
                    onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36]"
                  >
                    <option value="staff">พนักงานหน้าร้าน / แคชเชียร์</option>
                    <option value="kitchen">หัวหน้าครัว / พนักงานครัว</option>
                    <option value="owner">ผู้จัดการร้าน (สิทธิ์เต็ม)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0D1B36] mb-1">
                    รหัสผ่าน (อย่างน้อย 8 ตัว)
                  </label>
                  <div className="relative">
                    <input
                      type={showNewStaffPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      placeholder="เช่น Somchai1"
                      value={newStaff.password}
                      onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
                      className="w-full pl-3.5 pr-10 py-2.5 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewStaffPassword((prev) => !prev)}
                      aria-label={showNewStaffPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-[#64748B] hover:text-[#0D1B36] transition cursor-pointer"
                    >
                      {showNewStaffPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
              {(() => {
                const checks = getPasswordChecks(newStaff.password);
                const items = [
                  { ok: checks.minLength, label: 'อย่างน้อย 8 ตัวอักษร' },
                  { ok: checks.hasUpper, label: 'ตัวพิมพ์ใหญ่ (A-Z)' },
                  { ok: checks.hasLower, label: 'ตัวพิมพ์เล็ก (a-z)' },
                  { ok: checks.hasNumber, label: 'ตัวเลข (0-9)' },
                  { ok: checks.noSpaces, label: 'ไม่มีช่องว่าง' },
                ];
                return (
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="font-semibold text-[#4B5870]">เงื่อนไขรหัสผ่าน:</span>
                    {items.map((item) => (
                      <span
                        key={item.label}
                        className={`px-2 py-0.5 rounded-full font-semibold border transition ${
                          item.ok
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-50 text-[#64748B] border-[#E2DFD0]'
                        }`}
                      >
                        {item.ok ? '✓ ' : ''}
                        {item.label}
                      </span>
                    ))}
                  </div>
                );
              })()}
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="btn-sailom px-5 py-2.5 rounded-[10px] font-display font-bold text-sm flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> เพิ่มพนักงาน
                </button>
              </div>
            </form>

            <div className="card-shell rounded-[14px] overflow-hidden">
              <div className="divide-y divide-[#EAE6D1]">
                {staffUsers.map((u) => {
                  const badge = ROLE_LABELS[u.role] || ROLE_LABELS.staff;
                  const isResetting = resetPasswordUser?.id === u.id;
                  const resetChecks = isResetting ? getPasswordChecks(resetPasswordValue) : null;
                  return (
                    <div key={u.id} className="p-4 space-y-3">
                      <div className="flex items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-display font-bold text-sm text-[#0D1B36]">
                              {u.display_name}
                            </span>
                            <span className={`px-2 py-0.5 rounded-[5px] text-[11px] font-bold ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </div>
                          <p className="text-xs text-[#4B5870] mt-0.5">
                            ชื่อผู้ใช้: {u.username}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              if (isResetting) {
                                setResetPasswordUser(null);
                                setResetPasswordValue('');
                                setShowResetPassword(false);
                              } else {
                                setResetPasswordUser(u);
                                setResetPasswordValue('');
                                setShowResetPassword(false);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[8px] text-xs font-semibold text-[#1D4ED8] bg-sky-50 hover:bg-sky-100 border border-sky-200 transition cursor-pointer"
                            title="เปลี่ยนรหัสผ่าน"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>เปลี่ยนรหัสผ่าน</span>
                          </button>
                          {u.id !== staff.id && (
                            <button
                              type="button"
                              onClick={() => handleDeleteStaff(u)}
                              className="p-2 rounded-[8px] text-[#94A3B8] hover:text-rose-700 hover:bg-rose-100 transition cursor-pointer"
                              title="ลบบัญชีพนักงาน"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isResetting && (
                        <form
                          onSubmit={handleUpdateStaffPassword}
                          className="p-3.5 rounded-[10px] bg-[#FAF8F0] border border-[#E2DFD0] space-y-2.5"
                        >
                          <div className="flex flex-col sm:flex-row gap-2">
                            <div className="relative flex-1">
                              <input
                                type={showResetPassword ? 'text' : 'password'}
                                required
                                autoComplete="new-password"
                                placeholder="กรอกรหัสผ่านใหม่ (8+ ตัว, A-Z, a-z, 0-9)"
                                value={resetPasswordValue}
                                onChange={(e) => setResetPasswordValue(e.target.value)}
                                className="w-full pl-3.5 pr-10 py-2 rounded-[8px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36]"
                              />
                              <button
                                type="button"
                                onClick={() => setShowResetPassword((prev) => !prev)}
                                aria-label={showResetPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-[#64748B] hover:text-[#0D1B36] cursor-pointer"
                              >
                                {showResetPassword ? (
                                  <EyeOff className="w-4 h-4" />
                                ) : (
                                  <Eye className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="submit"
                                disabled={savingPassword}
                                className="btn-sailom px-4 py-2 rounded-[8px] font-display font-bold text-xs cursor-pointer disabled:opacity-50"
                              >
                                {savingPassword ? 'กำลังบันทึก...' : 'บันทึกรหัสผ่าน'}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setResetPasswordUser(null);
                                  setResetPasswordValue('');
                                  setShowResetPassword(false);
                                }}
                                className="p-2 rounded-[8px] text-[#64748B] hover:bg-slate-200/70 transition cursor-pointer"
                                aria-label="ยกเลิก"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            {[
                              { ok: resetChecks.minLength, label: '8+ ตัว' },
                              { ok: resetChecks.hasUpper, label: 'A-Z' },
                              { ok: resetChecks.hasLower, label: 'a-z' },
                              { ok: resetChecks.hasNumber, label: '0-9' },
                              { ok: resetChecks.noSpaces, label: 'ไม่มีช่องว่าง' },
                            ].map((item) => (
                              <span
                                key={item.label}
                                className={`px-2 py-0.5 rounded-full font-semibold border ${
                                  item.ok
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-white text-[#64748B] border-[#E2DFD0]'
                                }`}
                              >
                                {item.ok ? '✓ ' : ''}
                                {item.label}
                              </span>
                            ))}
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </main>

      {printTable && (
        <div className="hidden print:flex flex-col items-center justify-start min-h-0 p-4 text-center bg-white text-[#0D1B36]">
          <div className="border border-dashed border-[#0D1B36] rounded-[10px] p-6 max-w-[300px] w-full space-y-3 font-sans">
            <div className="border-b border-dashed border-[#94A3B8] pb-3">
              <h2 className="font-display font-extrabold text-xl text-[#0D1B36]">
                {settings?.name || 'สายลม บางปู'}
              </h2>
              <p className="text-[11px] text-[#4B5870] mt-0.5">
                ใบคิวอาร์โค้ดสำหรับสั่งอาหารที่โต๊ะ
              </p>
            </div>

            <div className="py-1">
              <p className="font-display font-black text-3xl text-[#0D1F4D] tabular-nums">
                โต๊ะ {printTable.table_code}
              </p>
              <p className="text-xs text-[#4B5870] mt-0.5">
                {printTable.zone} • {printTable.seats} ที่นั่ง
              </p>
            </div>

            <div className="inline-block p-3 border border-[#CBD5E1] rounded-[10px] bg-white">
              <QRCodeSVG value={printTable.qrUrl} size={196} fgColor="#0D1B36" />
            </div>

            <div className="text-[11px] text-[#4B5870] space-y-1 pt-1 border-t border-dashed border-[#94A3B8]">
              <p className="font-mono font-bold text-[#0D1B36]">
                รหัสรอบโต๊ะ: {(printTable.qr_token || '').slice(0, 8)}
              </p>
              {printTable.printedAt && <p>เวลาออกใบ: {printTable.printedAt} น.</p>}
              <p className="pt-1 text-[10px] leading-relaxed">
                สแกนด้วยกล้องมือถือเพื่อสั่งอาหารและดูบิล
                <br />
                คิวอาร์โค้ดนี้ใช้ได้เฉพาะรอบบิลปัจจุบันเท่านั้น
              </p>
            </div>
          </div>
        </div>
      )}

      {printReceipt && (
        <div className="hidden print:flex flex-col items-center justify-start min-h-0 p-4 bg-white text-[#0D1B36]">
          <div className="border border-dashed border-[#0D1B36] rounded-[10px] p-5 max-w-[300px] w-full space-y-3 font-sans text-xs">
            <div className="text-center border-b border-dashed border-[#94A3B8] pb-2.5">
              <h2 className="font-display font-extrabold text-lg text-[#0D1B36]">
                {settings?.name || 'สายลม บางปู'}
              </h2>
              <p className="text-[11px] font-bold text-[#0D1B36] mt-0.5">{printReceipt.title}</p>
              <p className="text-[11px] text-[#4B5870] tabular-nums mt-0.5">
                โต๊ะ {printReceipt.table_code}
                {printReceipt.order_code ? ` • ${printReceipt.order_code}` : ''}
              </p>
              {printReceipt.printedAt && (
                <p className="text-[10px] text-[#4B5870] tabular-nums">
                  {printReceipt.printedAt} น.
                </p>
              )}
            </div>

            <div className="divide-y divide-[#E2E8F0] space-y-1">
              {printReceipt.orders.flatMap((o) => o.items || []).map((it, idx) => (
                <div key={`${it.id || idx}-${idx}`} className="py-1.5 flex justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#0D1B36]">
                      {it.quantity}× {it.item_name}
                    </p>
                    {it.selected_options?.length > 0 && (
                      <p className="text-[10px] text-[#4B5870]">
                        {it.selected_options.map((o) => o.label).join(', ')}
                      </p>
                    )}
                  </div>
                  <span className="font-semibold tabular-nums shrink-0">
                    ฿{(Number(it.unit_price) * Number(it.quantity)).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-dashed border-[#94A3B8] pt-2.5 space-y-1 tabular-nums">
              <div className="flex justify-between text-[#4B5870]">
                <span>รวมค่าอาหาร</span>
                <span>฿{printReceipt.subtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[#4B5870]">
                <span>
                  ค่าบริการ
                  {!printReceipt.isHistorical ? ` (${settings?.service_charge_rate ?? 10}%)` : ''}
                </span>
                <span>฿{printReceipt.service_charge.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[#4B5870]">
                <span>
                  ภาษีมูลค่าเพิ่ม
                  {!printReceipt.isHistorical ? ` (${settings?.vat_rate ?? 7}%)` : ''}
                </span>
                <span>฿{printReceipt.vat_amount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between font-display font-black text-base text-[#0D1B36] pt-1.5 border-t border-[#CBD5E1]">
                <span>ยอดสุทธิ</span>
                <span>฿{printReceipt.total_amount.toLocaleString()}</span>
              </div>
            </div>

            <div className="text-center text-[10px] text-[#4B5870] border-t border-dashed border-[#94A3B8] pt-2 space-y-0.5">
              <p className="font-semibold text-[#0D1B36]">
                สถานะ:{' '}
                {printReceipt.payment_status === 'paid'
                  ? `ชำระแล้ว (${PAYMENT_METHOD_LABELS[printReceipt.payment_method] || printReceipt.payment_method})`
                  : 'รอชำระเงิน'}
              </p>
              <p>ขอบคุณที่ใช้บริการร้านสายลม บางปู ครับ</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
