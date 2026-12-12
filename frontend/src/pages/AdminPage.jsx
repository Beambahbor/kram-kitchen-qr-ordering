import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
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
} from 'lucide-react';
import { api } from '../api/client';
import { useTableSession } from '../context/TableSessionContext';

const SERVICE_LABELS = {
  refill_water: 'ขอเติมน้ำดื่ม / น้ำแข็ง',
  utensils: 'ขอช้อนส้อม / จานแบ่ง / ทิชชู่',
  call_staff: 'เรียกพนักงานมาที่โต๊ะ',
  check_bill: 'ขอเช็กบิล / ชำระเงิน',
};

const ORDER_STATUS_META = {
  received: {
    label: 'รับออเดอร์ใหม่',
    cls: 'bg-amber-100 text-amber-900 border-amber-300',
    next: 'preparing',
    nextLabel: 'เริ่มปรุงอาหาร',
  },
  preparing: {
    label: 'กำลังปรุง',
    cls: 'bg-sky-100 text-blue-900 border-sky-300',
    next: 'ready',
    nextLabel: 'ปรุงเสร็จ พร้อมเสิร์ฟ',
  },
  ready: {
    label: 'พร้อมเสิร์ฟ',
    cls: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    next: 'served',
    nextLabel: 'เสิร์ฟเรียบร้อย',
  },
  served: {
    label: 'เสิร์ฟแล้ว',
    cls: 'bg-slate-100 text-slate-700 border-slate-200',
    next: null,
    nextLabel: '',
  },
  cancelled: {
    label: 'ยกเลิกแล้ว',
    cls: 'bg-rose-100 text-rose-800 border-rose-300',
    next: null,
    nextLabel: '',
  },
};

export default function AdminPage() {
  const navigate = useNavigate();
  const { showToast, loadRestaurant } = useTableSession();

  const [activeTab, setActiveTab] = useState('kitchen');
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [serviceCalls, setServiceCalls] = useState([]);
  const [tables, setTables] = useState([]);
  const [categories, setCategories] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [settings, setSettings] = useState(null);
  const [printTable, setPrintTable] = useState(null);

  const [newTable, setNewTable] = useState({ table_code: '', zone: 'โซนหลัก', seats: 4 });
  const [newMenu, setNewMenu] = useState({
    name: '',
    category_id: '',
    price: '',
    description: '',
    image_url: '',
    is_popular: false,
    is_spicy: false,
  });

  const loadAll = useCallback(async () => {
    try {
      const [s, o, sc, t, m, r] = await Promise.all([
        api.getAdminStats(),
        api.getOrders({ activeOnly: 'true' }),
        api.getServiceCalls('pending'),
        api.getTables(),
        api.getMenu(),
        api.getRestaurant(),
      ]);
      setStats(s);
      setOrders(o);
      setServiceCalls(sc);
      setTables(t);
      setCategories(m.categories || []);
      setMenuItems(m.items || []);
      setSettings(r);
      setNewMenu((prev) => ({
        ...prev,
        category_id: prev.category_id || (m.categories?.[0]?.id ? String(m.categories[0].id) : ''),
      }));
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    loadAll();
    const timer = setInterval(loadAll, 5000);
    return () => clearInterval(timer);
  }, [loadAll]);

  const handleAdvanceStatus = async (orderId, nextStatus) => {
    try {
      await api.updateOrderStatus(orderId, { order_status: nextStatus });
      showToast('อัปเดตสถานะออเดอร์แล้ว');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleResolveCall = async (id) => {
    try {
      await api.resolveServiceCall(id);
      showToast('รับทราบคำขอเรียกพนักงานแล้ว');
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleCreateTable = async (e) => {
    e.preventDefault();
    if (!newTable.table_code.trim()) return;
    try {
      await api.createTable(newTable);
      showToast(`เพิ่มโต๊ะ ${newTable.table_code.toUpperCase()} เรียบร้อย`);
      setNewTable({ table_code: '', zone: 'โซนหลัก', seats: 4 });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleClearTable = async (code) => {
    try {
      await api.clearTable(code);
      showToast(`เคลียร์โต๊ะ ${code} พร้อมรับลูกค้าใหม่แล้ว`);
      loadAll();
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
      loadAll();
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
      showToast(`เพิ่มเมนู "${newMenu.name}" เรียบร้อย`);
      setNewMenu({
        name: '',
        category_id: categories[0]?.id ? String(categories[0].id) : '',
        price: '',
        description: '',
        image_url: '',
        is_popular: false,
        is_spicy: false,
      });
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDeleteMenu = async (item) => {
    try {
      await api.deleteMenuItem(item.id);
      showToast(`ลบเมนู "${item.name}" แล้ว`);
      loadAll();
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await api.updateRestaurant(settings);
      await loadRestaurant();
      showToast('บันทึกการตั้งค่าร้านเรียบร้อย');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const origin = window.location.origin;

  return (
    <div className="min-h-screen bg-kram-flow text-white pb-16">
      {/* Flowing Blue Operational Header */}
      <header className="bg-[#0B2259]/75 backdrop-blur-md border-b border-white/10 sticky top-0 z-30 no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/')}
              aria-label="กลับหน้าร้าน"
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display font-extrabold text-lg text-white truncate">
                หลังบ้าน & ครัว · {settings?.name || 'คราม โภชนา'}
              </h1>
              <p className="text-xs text-sky-200 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                ซิงค์ออเดอร์และโต๊ะอัตโนมัติทุก 5 วินาที
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadAll}
            className="h-9 px-4 rounded-full bg-white text-[#0F172A] hover:bg-sky-50 text-xs font-display font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-[#1D4ED8]" />
            รีเฟรช
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6 no-print">
        {/* Operational KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums">
          <div className="card-cream rounded-2xl p-4">
            <div className="flex items-center justify-between text-[#475569] text-xs font-semibold">
              <span>ยอดขายวันนี้</span>
              <TrendingUp className="w-4 h-4 text-[#1D4ED8]" />
            </div>
            <p className="font-display font-extrabold text-2xl text-[#0F172A] mt-1.5">
              ฿{(stats?.today_revenue || 0).toLocaleString()}
            </p>
          </div>
          <div className="card-cream rounded-2xl p-4">
            <div className="flex items-center justify-between text-[#475569] text-xs font-semibold">
              <span>ออเดอร์ค้างในครัว</span>
              <ChefHat className="w-4 h-4 text-orange-600" />
            </div>
            <p className="font-display font-extrabold text-2xl text-[#0F172A] mt-1.5">
              {stats?.active_kitchen_orders || 0}{' '}
              <span className="text-sm font-semibold text-[#64748B]">รอบ</span>
            </p>
          </div>
          <div className="card-cream rounded-2xl p-4">
            <div className="flex items-center justify-between text-[#475569] text-xs font-semibold">
              <span>โต๊ะที่มีลูกค้า</span>
              <Users className="w-4 h-4 text-emerald-700" />
            </div>
            <p className="font-display font-extrabold text-2xl text-[#0F172A] mt-1.5">
              {stats?.occupied_tables || 0}{' '}
              <span className="text-sm font-semibold text-[#64748B]">
                / {stats?.total_tables || 0}
              </span>
            </p>
          </div>
          <div className="card-cream rounded-2xl p-4">
            <div className="flex items-center justify-between text-[#475569] text-xs font-semibold">
              <span>เรียกพนักงานค้างรับ</span>
              <BellRing className="w-4 h-4 text-orange-600" />
            </div>
            <p className="font-display font-extrabold text-2xl text-[#0F172A] mt-1.5">
              {stats?.pending_service_calls || 0}{' '}
              <span className="text-sm font-semibold text-[#64748B]">รายการ</span>
            </p>
          </div>
        </div>

        {/* Navigation Pill Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {[
            {
              id: 'kitchen',
              label: 'กระดานครัว & เรียกพนักงาน',
              icon: ChefHat,
              badge:
                orders.filter((o) => o.order_status !== 'served' && o.order_status !== 'cancelled')
                  .length + serviceCalls.length,
            },
            { id: 'tables', label: 'ผังโต๊ะ & พิมพ์ป้ายโต๊ะ', icon: QrCode, badge: tables.length },
            { id: 'menu', label: 'จัดการเมนู & ร้าน', icon: Utensils, badge: menuItems.length },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 px-4 py-2.5 rounded-full text-xs sm:text-sm font-display font-bold flex items-center gap-2 whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-[#FDFCEB] text-[#0F172A] shadow-md'
                    : 'bg-white/14 text-white hover:bg-white/24 border border-white/15'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-xs tabular-nums ${
                    active ? 'bg-[#1D4ED8] text-white' : 'bg-white/20 text-white'
                  }`}
                >
                  {tab.badge}
                </span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: KITCHEN & SERVICE CALLS */}
        {activeTab === 'kitchen' && (
          <div className="space-y-6">
            {serviceCalls.length > 0 && (
              <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 sm:p-5 space-y-3 text-[#0F172A]">
                <div className="flex items-center gap-2 text-amber-900 font-display font-extrabold text-sm">
                  <BellRing className="w-4 h-4 text-amber-700" />
                  แจ้งเตือนเรียกพนักงาน ({serviceCalls.length} รายการ)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {serviceCalls.map((call) => (
                    <div
                      key={call.id}
                      className="bg-white rounded-xl p-3.5 border border-amber-200 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#1D4ED8] text-white font-display font-bold text-xs mb-1 tabular-nums">
                          โต๊ะ {call.table_code}
                        </span>
                        <p className="font-display font-bold text-sm text-[#0F172A]">
                          {SERVICE_LABELS[call.request_type] || call.request_type}
                        </p>
                        {call.note && (
                          <p className="text-xs text-[#64748B] mt-0.5 truncate">{call.note}</p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleResolveCall(call.id)}
                        className="px-3.5 py-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-display font-bold shrink-0 cursor-pointer transition"
                      >
                        รับทราบ
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {orders.length === 0 ? (
              <div className="card-cream rounded-3xl p-14 text-center">
                <ChefHat className="w-10 h-10 text-[#64748B] mx-auto mb-3" />
                <h3 className="font-display font-extrabold text-lg text-[#0F172A]">
                  ยังไม่มีออเดอร์เข้าครัวในขณะนี้
                </h3>
                <p className="text-sm text-[#475569] mt-1">
                  เมื่อลูกค้าเลือกโต๊ะแล้วกดสั่งอาหาร ออเดอร์จะแสดงที่นี่อัตโนมัติ
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {orders.map((order) => {
                  const meta = ORDER_STATUS_META[order.order_status] || ORDER_STATUS_META.received;
                  return (
                    <div
                      key={order.id}
                      className="card-cream rounded-2xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="px-3 py-1 rounded-full bg-[#0F172A] text-white font-display font-bold text-sm tabular-nums shrink-0">
                              โต๊ะ {order.table_code}
                            </span>
                            <span className="text-xs font-semibold text-[#64748B] truncate tabular-nums">
                              รอบ {order.round_number} · {order.order_code}
                            </span>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold border shrink-0 ${meta.cls}`}
                          >
                            {meta.label}
                          </span>
                        </div>

                        <div className="divide-y divide-[#EAE6D1] border-y border-[#EAE6D1] py-1">
                          {order.items.map((it) => (
                            <div key={it.id} className="py-2 text-sm">
                              <div className="flex justify-between gap-2">
                                <span className="font-bold text-[#0F172A]">
                                  <span className="text-[#1D4ED8] mr-1.5 tabular-nums">
                                    {it.quantity}×
                                  </span>
                                  {it.item_name}
                                </span>
                                <span className="text-[#64748B] text-xs tabular-nums shrink-0">
                                  ฿{(it.unit_price * it.quantity).toLocaleString()}
                                </span>
                              </div>
                              {it.selected_options?.length > 0 && (
                                <p className="text-xs text-[#64748B] mt-0.5">
                                  {it.selected_options.map((o) => o.label).join(' · ')}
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
                          <p className="text-xs bg-sky-100 text-blue-900 font-medium px-3 py-2 rounded-xl">
                            โน้ตโต๊ะ: {order.customer_note}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-xs text-[#64748B] tabular-nums">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" /> {order.created_at?.slice(11, 16)}
                          </span>
                          <span
                            className={`font-bold ${
                              order.payment_status === 'paid' ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {order.payment_status === 'paid' ? 'ชำระแล้ว' : 'รอชำระเงิน'} · ฿
                            {Number(order.total_amount).toLocaleString()}
                          </span>
                        </div>

                        {meta.next && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleAdvanceStatus(order.id, meta.next)}
                              className="flex-1 btn-kram-flow py-2.5 rounded-full font-display font-bold text-xs cursor-pointer"
                            >
                              {meta.nextLabel}
                            </button>
                            {order.order_status === 'received' && (
                              <button
                                type="button"
                                onClick={() => handleAdvanceStatus(order.id, 'cancelled')}
                                className="px-3.5 py-2.5 rounded-full border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-display font-bold cursor-pointer transition"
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

        {/* TAB 2: TABLES & PRINTABLE TABLE STANDS */}
        {activeTab === 'tables' && (
          <div className="space-y-6">
            <form
              onSubmit={handleCreateTable}
              className="card-cream rounded-2xl p-5 flex flex-wrap items-end gap-3"
            >
              <div className="flex-1 min-w-[140px]">
                <label className="block text-xs font-bold text-[#334155] mb-1">รหัสโต๊ะใหม่</label>
                <input
                  type="text"
                  required
                  value={newTable.table_code}
                  onChange={(e) =>
                    setNewTable({ ...newTable, table_code: e.target.value.toUpperCase() })
                  }
                  placeholder="เช่น A05, C01"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D8D4BC] focus:border-[#1D4ED8] outline-none text-sm uppercase text-[#0F172A]"
                />
              </div>
              <div className="flex-1 min-w-[160px]">
                <label className="block text-xs font-bold text-[#334155] mb-1">โซนที่นั่ง</label>
                <input
                  type="text"
                  value={newTable.zone}
                  onChange={(e) => setNewTable({ ...newTable, zone: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D8D4BC] focus:border-[#1D4ED8] outline-none text-sm text-[#0F172A]"
                />
              </div>
              <div className="w-28">
                <label className="block text-xs font-bold text-[#334155] mb-1">ที่นั่ง</label>
                <input
                  type="number"
                  min="1"
                  value={newTable.seats}
                  onChange={(e) => setNewTable({ ...newTable, seats: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D8D4BC] focus:border-[#1D4ED8] outline-none text-sm tabular-nums text-[#0F172A]"
                />
              </div>
              <button
                type="submit"
                className="btn-kram-flow px-5 py-2.5 rounded-full font-display font-bold text-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> เพิ่มโต๊ะ
              </button>
            </form>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {tables.map((t) => {
                const qrUrl = `${origin}/?table=${t.table_code}`;
                const statusBadge =
                  t.status === 'occupied'
                    ? { label: 'กำลังทาน', cls: 'bg-sky-100 text-blue-800' }
                    : t.status === 'billing'
                    ? { label: 'รอเช็กบิล', cls: 'bg-amber-100 text-amber-800' }
                    : { label: 'ว่าง', cls: 'bg-emerald-100 text-emerald-800' };

                return (
                  <div
                    key={t.id}
                    className="card-cream rounded-2xl p-5 flex flex-col items-center text-center"
                  >
                    <div className="w-full flex items-center justify-between mb-3">
                      <span className="font-display font-extrabold text-xl text-[#0F172A] tabular-nums">
                        โต๊ะ {t.table_code}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${statusBadge.cls}`}
                      >
                        {statusBadge.label}
                      </span>
                    </div>

                    <div className="p-3 bg-white border border-[#E2DEC8] rounded-2xl mb-3">
                      <QRCodeSVG value={qrUrl} size={132} fgColor="#0F172A" />
                    </div>

                    <p className="text-xs text-[#475569] tabular-nums">
                      {t.zone} · {t.seats} ที่นั่ง
                    </p>
                    {t.active_total > 0 && (
                      <p className="text-xs font-display font-extrabold text-[#1D4ED8] mt-1 tabular-nums">
                        บิลปัจจุบัน: ฿{t.active_total.toLocaleString()}
                      </p>
                    )}

                    <div className="w-full grid grid-cols-2 gap-2 mt-4">
                      <button
                        type="button"
                        onClick={() => navigate(`/?table=${t.table_code}`)}
                        className="px-3 py-2 rounded-full bg-sky-100 hover:bg-sky-200 text-[#1D4ED8] text-xs font-display font-bold flex items-center justify-center gap-1 cursor-pointer transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> เปิดหน้าโต๊ะ
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPrintTable({ ...t, qrUrl });
                          setTimeout(() => window.print(), 150);
                        }}
                        className="px-3 py-2 rounded-full bg-white border border-[#D8D4BC] hover:bg-[#FAF9F0] text-[#0F172A] text-xs font-display font-bold flex items-center justify-center gap-1 cursor-pointer transition"
                      >
                        <Printer className="w-3.5 h-3.5" /> พิมพ์ป้าย
                      </button>
                    </div>

                    {t.status !== 'available' && (
                      <button
                        type="button"
                        onClick={() => handleClearTable(t.table_code)}
                        className="w-full mt-2 px-3 py-2 rounded-full border border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 text-xs font-display font-bold flex items-center justify-center gap-1 cursor-pointer transition"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> ปิดบิล / เคลียร์โต๊ะ
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: MENU & RESTAURANT SETTINGS */}
        {activeTab === 'menu' && (
          <div className="space-y-6">
            {settings && (
              <form onSubmit={handleSaveSettings} className="card-cream rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-2 font-display font-extrabold text-[#0F172A]">
                  <Store className="w-5 h-5 text-[#1D4ED8]" /> ตั้งค่าข้อมูลร้านอาหาร
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="lg:col-span-2">
                    <label className="block text-xs font-bold text-[#334155] mb-1">ชื่อร้าน</label>
                    <input
                      type="text"
                      value={settings.name}
                      onChange={(e) => setSettings({ ...settings, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D8D4BC] focus:border-[#1D4ED8] outline-none text-sm text-[#0F172A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">
                      Service Charge (%)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={settings.service_charge_rate}
                      onChange={(e) =>
                        setSettings({ ...settings, service_charge_rate: Number(e.target.value) })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D8D4BC] focus:border-[#1D4ED8] outline-none text-sm tabular-nums text-[#0F172A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">VAT (%)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={settings.vat_rate}
                      onChange={(e) => setSettings({ ...settings, vat_rate: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D8D4BC] focus:border-[#1D4ED8] outline-none text-sm tabular-nums text-[#0F172A]"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="btn-kram-flow px-5 py-2.5 rounded-full font-display font-bold text-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" /> บันทึกข้อมูลร้าน
                  </button>
                </div>
              </form>
            )}

            <form onSubmit={handleCreateMenu} className="card-cream rounded-2xl p-5 space-y-4">
              <div className="flex items-center gap-2 font-display font-extrabold text-[#0F172A]">
                <Plus className="w-5 h-5 text-[#1D4ED8]" /> เพิ่มเมนูอาหารใหม่
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="ชื่อเมนูอาหาร *"
                  value={newMenu.name}
                  onChange={(e) => setNewMenu({ ...newMenu, name: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl bg-white border border-[#D8D4BC] focus:border-[#1D4ED8] outline-none text-sm text-[#0F172A]"
                />
                <select
                  value={newMenu.category_id}
                  onChange={(e) => setNewMenu({ ...newMenu, category_id: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl bg-white border border-[#D8D4BC] focus:border-[#1D4ED8] outline-none text-sm text-[#0F172A]"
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
                  className="px-3.5 py-2.5 rounded-xl bg-white border border-[#D8D4BC] focus:border-[#1D4ED8] outline-none text-sm tabular-nums text-[#0F172A]"
                />
                <input
                  type="text"
                  placeholder="คำอธิบายเมนู"
                  value={newMenu.description}
                  onChange={(e) => setNewMenu({ ...newMenu, description: e.target.value })}
                  className="md:col-span-2 px-3.5 py-2.5 rounded-xl bg-white border border-[#D8D4BC] focus:border-[#1D4ED8] outline-none text-sm text-[#0F172A]"
                />
                <input
                  type="url"
                  placeholder="URL รูปอาหาร (ถ้ามี)"
                  value={newMenu.image_url}
                  onChange={(e) => setNewMenu({ ...newMenu, image_url: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl bg-white border border-[#D8D4BC] focus:border-[#1D4ED8] outline-none text-sm text-[#0F172A]"
                />
              </div>
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-4 text-sm text-[#334155]">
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
                  className="btn-kram-flow px-5 py-2.5 rounded-full font-display font-bold text-sm cursor-pointer"
                >
                  เพิ่มเมนูลงหน้าร้าน
                </button>
              </div>
            </form>

            <div className="card-cream rounded-2xl overflow-hidden">
              <div className="divide-y divide-[#EAE6D1]">
                {menuItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 flex items-center justify-between gap-4 hover:bg-white/60 transition"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <img
                        src={item.image_url}
                        alt={item.name}
                        className="w-14 h-14 rounded-xl object-cover bg-[#EFECE0] shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="text-[11px] font-semibold text-[#64748B]">
                          {item.category_name}
                        </span>
                        <h4 className="font-display font-bold text-sm text-[#0F172A] truncate">
                          {item.name}
                        </h4>
                        <p className="font-display font-extrabold text-sm text-[#1D4ED8] tabular-nums">
                          ฿{Number(item.price).toLocaleString()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleAvailability(item)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-display font-bold transition cursor-pointer ${
                          item.is_available
                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                            : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                        }`}
                      >
                        {item.is_available ? 'พร้อมขาย' : 'หมดชั่วคราว'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMenu(item)}
                        className="p-2 rounded-full text-[#94A3B8] hover:text-rose-700 hover:bg-rose-100 transition cursor-pointer"
                        title="ลบเมนู"
                        aria-label={`ลบ ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Printable Table QR Stand (for printing physical table cards) */}
      {printTable && (
        <div className="hidden print:flex flex-col items-center justify-center min-h-screen p-10 text-center bg-white text-[#0F172A]">
          <div className="border-4 border-[#1D4ED8] rounded-3xl p-10 max-w-md w-full space-y-5">
            <h2 className="font-display font-extrabold text-2xl text-[#0F172A]">
              {settings?.name || 'คราม โภชนา (KRAM Kitchen)'}
            </h2>
            <p className="text-sm text-[#475569]">สแกน QR Code เพื่อเปิดหน้าเมนูประจำโต๊ะ</p>
            <div className="inline-block p-4 border-2 border-sky-200 rounded-2xl">
              <QRCodeSVG value={printTable.qrUrl} size={240} fgColor="#0F172A" />
            </div>
            <div className="pt-2">
              <p className="font-display font-black text-4xl text-[#1D4ED8] tabular-nums">
                โต๊ะ {printTable.table_code}
              </p>
              <p className="text-sm text-[#64748B] mt-1">{printTable.zone}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
