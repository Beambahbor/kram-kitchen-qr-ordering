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
  received: { label: 'รับออเดอร์ใหม่', cls: 'bg-sky-50 text-sky-700 border-sky-200', next: 'preparing', nextLabel: 'เริ่มปรุงอาหาร' },
  preparing: { label: 'กำลังปรุง', cls: 'bg-blue-50 text-blue-700 border-blue-200', next: 'ready', nextLabel: 'ปรุงเสร็จ พร้อมเสิร์ฟ' },
  ready: { label: 'พร้อมเสิร์ฟ', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200', next: 'served', nextLabel: 'เสิร์ฟเรียบร้อย' },
  served: { label: 'เสิร์ฟแล้ว', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200', next: null, nextLabel: '' },
  cancelled: { label: 'ยกเลิกแล้ว', cls: 'bg-rose-50 text-rose-700 border-rose-200', next: null, nextLabel: '' },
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

  // Forms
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
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Top Deep-Blue Gradient Header */}
      <header className="bg-blue-hero text-white no-print shadow-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => navigate('/')}
                className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition cursor-pointer"
                title="กลับหน้าหลัก"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div>
                <h1 className="font-display font-bold text-xl">
                  ระบบหลังบ้าน & ครัว • {settings?.name || 'คราม โภชนา'}
                </h1>
                <p className="text-xs text-sky-100">
                  Kitchen Display System • Table QR Generator • Menu Management
                </p>
              </div>
            </div>

            <button
              onClick={loadAll}
              className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-display font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              รีเฟรชข้อมูล
            </button>
          </div>

          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
            <div className="bg-white/12 backdrop-blur-xs border border-white/20 rounded-2xl p-3.5">
              <div className="flex items-center justify-between text-sky-100 text-xs">
                <span>ยอดขายวันนี้</span>
                <TrendingUp className="w-4 h-4" />
              </div>
              <p className="font-display font-bold text-2xl mt-1">
                ฿{(stats?.today_revenue || 0).toLocaleString()}
              </p>
            </div>
            <div className="bg-white/12 backdrop-blur-xs border border-white/20 rounded-2xl p-3.5">
              <div className="flex items-center justify-between text-sky-100 text-xs">
                <span>ออเดอร์ค้างในครัว</span>
                <ChefHat className="w-4 h-4" />
              </div>
              <p className="font-display font-bold text-2xl mt-1">
                {stats?.active_kitchen_orders || 0} รอบ
              </p>
            </div>
            <div className="bg-white/12 backdrop-blur-xs border border-white/20 rounded-2xl p-3.5">
              <div className="flex items-center justify-between text-sky-100 text-xs">
                <span>โต๊ะที่มีลูกค้า</span>
                <Users className="w-4 h-4" />
              </div>
              <p className="font-display font-bold text-2xl mt-1">
                {stats?.occupied_tables || 0} / {stats?.total_tables || 0}
              </p>
            </div>
            <div className="bg-white/12 backdrop-blur-xs border border-white/20 rounded-2xl p-3.5">
              <div className="flex items-center justify-between text-sky-100 text-xs">
                <span>เรียกพนักงานค้างรับ</span>
                <BellRing className="w-4 h-4" />
              </div>
              <p className="font-display font-bold text-2xl mt-1">
                {stats?.pending_service_calls || 0} รายการ
              </p>
            </div>
          </div>
        </div>
      </header>

      {/* Navigation Tabs */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-20 no-print">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex gap-2 py-3 overflow-x-auto no-scrollbar">
          {[
            { id: 'kitchen', label: 'กระดานครัว & เรียกพนักงาน', icon: ChefHat, badge: orders.filter((o) => o.order_status !== 'served' && o.order_status !== 'cancelled').length + serviceCalls.length },
            { id: 'tables', label: 'ผังโต๊ะ & QR Code ประจำโต๊ะ', icon: QrCode, badge: tables.length },
            { id: 'menu', label: 'จัดการเมนู & ตั้งค่าร้าน', icon: Utensils, badge: menuItems.length },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 rounded-xl font-display font-semibold text-sm flex items-center gap-2 whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-blue-hero text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-blue-700'
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
                <span
                  className={`px-2 py-0.5 rounded-full text-xs ${
                    active ? 'bg-white/20 text-white' : 'bg-white text-slate-600'
                  }`}
                >
                  {tab.badge}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 no-print">
        {/* TAB 1: KITCHEN & SERVICE CALLS */}
        {activeTab === 'kitchen' && (
          <div className="space-y-6">
            {/* Service Calls Alert Section */}
            {serviceCalls.length > 0 && (
              <div className="bg-amber-50 border border-amber-200 rounded-3xl p-5 space-y-3">
                <div className="flex items-center gap-2 text-amber-800 font-display font-bold">
                  <BellRing className="w-5 h-5 animate-bounce" />
                  แจ้งเตือนเรียกพนักงาน ({serviceCalls.length} รายการ)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {serviceCalls.map((call) => (
                    <div
                      key={call.id}
                      className="bg-white rounded-2xl p-4 border border-amber-200 flex items-center justify-between gap-3 shadow-xs"
                    >
                      <div>
                        <span className="inline-block px-2.5 py-0.5 rounded-full bg-blue-hero text-white font-display font-bold text-xs mb-1">
                          โต๊ะ {call.table_code}
                        </span>
                        <p className="font-display font-semibold text-sm text-slate-900">
                          {SERVICE_LABELS[call.request_type] || call.request_type}
                        </p>
                        {call.note && <p className="text-xs text-slate-500 mt-0.5">{call.note}</p>}
                      </div>
                      <button
                        onClick={() => handleResolveCall(call.id)}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-display font-semibold shrink-0 cursor-pointer"
                      >
                        รับทราบ
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Active Kitchen Orders */}
            {orders.length === 0 ? (
              <div className="card-white rounded-3xl p-14 text-center">
                <ChefHat className="w-12 h-12 text-blue-300 mx-auto mb-3" />
                <h3 className="font-display font-bold text-slate-700">ยังไม่มีออเดอร์เข้าครัวในขณะนี้</h3>
                <p className="text-sm text-slate-400 mt-1">
                  เมื่อลูกค้าสแกน QR โต๊ะแล้วกดสั่งอาหาร ออเดอร์จะแสดงที่นี่อัตโนมัติ
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {orders.map((order) => {
                  const meta = ORDER_STATUS_META[order.order_status] || ORDER_STATUS_META.received;
                  return (
                    <div
                      key={order.id}
                      className="card-white rounded-3xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="px-3 py-1 rounded-xl bg-blue-hero text-white font-display font-bold text-sm">
                              โต๊ะ {order.table_code}
                            </span>
                            <span className="text-xs font-display font-semibold text-slate-500">
                              รอบ {order.round_number} • {order.order_code}
                            </span>
                          </div>
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${meta.cls}`}>
                            {meta.label}
                          </span>
                        </div>

                        <div className="divide-y divide-slate-100 border-y border-slate-100 py-1">
                          {order.items.map((it) => (
                            <div key={it.id} className="py-2 text-sm">
                              <div className="flex justify-between gap-2">
                                <span className="font-semibold text-slate-900">
                                  <span className="text-blue-700 mr-1.5">{it.quantity}x</span>
                                  {it.item_name}
                                </span>
                                <span className="text-slate-500 text-xs">
                                  ฿{(it.unit_price * it.quantity).toLocaleString()}
                                </span>
                              </div>
                              {it.selected_options?.length > 0 && (
                                <p className="text-xs text-slate-500 mt-0.5">
                                  {it.selected_options.map((o) => o.label).join(' • ')}
                                </p>
                              )}
                              {it.item_note && (
                                <p className="text-xs text-rose-600 font-medium mt-0.5">
                                  หมายเหตุ: {it.item_note}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>

                        {order.customer_note && (
                          <p className="text-xs bg-blue-50 text-blue-800 px-3 py-2 rounded-xl">
                            โน้ตโต๊ะ: {order.customer_note}
                          </p>
                        )}
                      </div>

                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" /> {order.created_at?.slice(11, 16)}
                          </span>
                          <span
                            className={`font-semibold ${
                              order.payment_status === 'paid' ? 'text-emerald-600' : 'text-amber-600'
                            }`}
                          >
                            {order.payment_status === 'paid' ? 'ชำระเงินแล้ว' : 'รอชำระเงิน'} • ฿
                            {Number(order.total_amount).toLocaleString()}
                          </span>
                        </div>

                        {meta.next && (
                          <div className="flex gap-2">
                            <button
                              onClick={() => handleAdvanceStatus(order.id, meta.next)}
                              className="flex-1 btn-blue-gradient py-2.5 rounded-xl font-display font-semibold text-xs cursor-pointer"
                            >
                              {meta.nextLabel}
                            </button>
                            {order.order_status === 'received' && (
                              <button
                                onClick={() => handleAdvanceStatus(order.id, 'cancelled')}
                                className="px-3 py-2.5 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-xs font-display font-semibold cursor-pointer"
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

        {/* TAB 2: TABLES & QR CODE GENERATOR */}
        {activeTab === 'tables' && (
          <div className="space-y-6">
            {/* Add Table Form */}
            <form
              onSubmit={handleCreateTable}
              className="card-white rounded-3xl p-5 flex flex-wrap items-end gap-3"
            >
              <div className="flex-1 min-w-[140px]">
                <label className="block text-xs font-semibold text-slate-600 mb-1">รหัสโต๊ะใหม่</label>
                <input
                  type="text"
                  required
                  value={newTable.table_code}
                  onChange={(e) => setNewTable({ ...newTable, table_code: e.target.value.toUpperCase() })}
                  placeholder="เช่น A05, C01"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm uppercase"
                />
              </div>
              <div className="flex-1 min-w-[160px]">
                <label className="block text-xs font-semibold text-slate-600 mb-1">โซนที่นั่ง</label>
                <input
                  type="text"
                  value={newTable.zone}
                  onChange={(e) => setNewTable({ ...newTable, zone: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="w-28">
                <label className="block text-xs font-semibold text-slate-600 mb-1">ที่นั่ง</label>
                <input
                  type="number"
                  min="1"
                  value={newTable.seats}
                  onChange={(e) => setNewTable({ ...newTable, seats: Number(e.target.value) })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <button
                type="submit"
                className="btn-blue-gradient px-5 py-2.5 rounded-xl font-display font-semibold text-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> เพิ่มโต๊ะ
              </button>
            </form>

            {/* Tables Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {tables.map((t) => {
                const qrUrl = `${origin}/menu?table=${t.table_code}`;
                const statusBadge =
                  t.status === 'occupied'
                    ? { label: 'กำลังทาน', cls: 'bg-blue-50 text-blue-700' }
                    : t.status === 'billing'
                    ? { label: 'รอเช็กบิล', cls: 'bg-amber-50 text-amber-700' }
                    : { label: 'ว่าง', cls: 'bg-emerald-50 text-emerald-700' };

                return (
                  <div key={t.id} className="card-white rounded-3xl p-5 flex flex-col items-center text-center">
                    <div className="w-full flex items-center justify-between mb-3">
                      <span className="font-display font-bold text-xl text-slate-900">
                        โต๊ะ {t.table_code}
                      </span>
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${statusBadge.cls}`}>
                        {statusBadge.label}
                      </span>
                    </div>

                    <div className="p-3 bg-white border-2 border-blue-100 rounded-2xl mb-3">
                      <QRCodeSVG value={qrUrl} size={132} fgColor="#1E3A8A" />
                    </div>

                    <p className="text-xs text-slate-500">
                      {t.zone} • {t.seats} ที่นั่ง
                    </p>
                    {t.active_total > 0 && (
                      <p className="text-xs font-display font-bold text-blue-700 mt-1">
                        บิลปัจจุบัน: ฿{t.active_total.toLocaleString()}
                      </p>
                    )}

                    <div className="w-full grid grid-cols-2 gap-2 mt-4">
                      <button
                        onClick={() => navigate(`/menu?table=${t.table_code}`)}
                        className="px-3 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-display font-semibold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> ทดสอบสแกน
                      </button>
                      <button
                        onClick={() => {
                          setPrintTable({ ...t, qrUrl });
                          setTimeout(() => window.print(), 150);
                        }}
                        className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-display font-semibold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" /> พิมพ์ QR
                      </button>
                    </div>

                    {t.status !== 'available' && (
                      <button
                        onClick={() => handleClearTable(t.table_code)}
                        className="w-full mt-2 px-3 py-2 rounded-xl border border-emerald-200 text-emerald-700 hover:bg-emerald-50 text-xs font-display font-semibold flex items-center justify-center gap-1 cursor-pointer"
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
            {/* Restaurant Settings */}
            {settings && (
              <form onSubmit={handleSaveSettings} className="card-white rounded-3xl p-5 space-y-4">
                <div className="flex items-center gap-2 font-display font-bold text-slate-900">
                  <Store className="w-5 h-5 text-blue-700" /> ตั้งค่าข้อมูลร้านอาหาร
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="lg:col-span-2">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">ชื่อร้าน</label>
                    <input
                      type="text"
                      value={settings.name}
                      onChange={(e) => setSettings({ ...settings, name: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Service Charge (%)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={settings.service_charge_rate}
                      onChange={(e) =>
                        setSettings({ ...settings, service_charge_rate: Number(e.target.value) })
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">VAT (%)</label>
                    <input
                      type="number"
                      step="0.5"
                      value={settings.vat_rate}
                      onChange={(e) => setSettings({ ...settings, vat_rate: Number(e.target.value) })}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="btn-blue-gradient px-5 py-2.5 rounded-xl font-display font-semibold text-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" /> บันทึกข้อมูลร้าน
                  </button>
                </div>
              </form>
            )}

            {/* Add Menu Form */}
            <form onSubmit={handleCreateMenu} className="card-white rounded-3xl p-5 space-y-4">
              <div className="flex items-center gap-2 font-display font-bold text-slate-900">
                <Plus className="w-5 h-5 text-blue-700" /> เพิ่มเมนูอาหารใหม่
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  placeholder="ชื่อเมนูอาหาร *"
                  value={newMenu.name}
                  onChange={(e) => setNewMenu({ ...newMenu, name: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
                <select
                  value={newMenu.category_id}
                  onChange={(e) => setNewMenu({ ...newMenu, category_id: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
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
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
                <input
                  type="text"
                  placeholder="คำอธิบายเมนู"
                  value={newMenu.description}
                  onChange={(e) => setNewMenu({ ...newMenu, description: e.target.value })}
                  className="md:col-span-2 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
                <input
                  type="url"
                  placeholder="URL รูปอาหาร (ถ้ามี)"
                  value={newMenu.image_url}
                  onChange={(e) => setNewMenu({ ...newMenu, image_url: e.target.value })}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-4 text-sm text-slate-600">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newMenu.is_popular}
                      onChange={(e) => setNewMenu({ ...newMenu, is_popular: e.target.checked })}
                    />
                    เมนูขายดี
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
                  className="btn-blue-gradient px-5 py-2.5 rounded-xl font-display font-semibold text-sm cursor-pointer"
                >
                  เพิ่มเมนูลงหน้าร้าน
                </button>
              </div>
            </form>

            {/* Menu List */}
            <div className="card-white rounded-3xl overflow-hidden">
              <div className="divide-y divide-slate-100">
                {menuItems.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 flex items-center justify-between gap-4 hover:bg-slate-50/70 transition"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <img
                        src={item.image_url}
                        alt={item.name}
                        className="w-14 h-14 rounded-xl object-cover bg-slate-100 shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="text-[11px] font-semibold text-blue-600">
                          {item.category_name}
                        </span>
                        <h4 className="font-display font-semibold text-sm text-slate-900 truncate">
                          {item.name}
                        </h4>
                        <p className="font-display font-bold text-sm text-blue-700">
                          ฿{Number(item.price).toLocaleString()}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => handleToggleAvailability(item)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-display font-semibold transition cursor-pointer ${
                          item.is_available
                            ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                            : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                        }`}
                      >
                        {item.is_available ? 'พร้อมขาย' : 'หมดชั่วคราว'}
                      </button>
                      <button
                        onClick={() => handleDeleteMenu(item)}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
                        title="ลบเมนู"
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

      {/* Printable Table QR Card (visible when printing) */}
      {printTable && (
        <div className="hidden print:flex flex-col items-center justify-center min-h-screen p-10 text-center bg-white">
          <div className="border-4 border-blue-800 rounded-3xl p-10 max-w-md w-full space-y-5">
            <h2 className="font-display font-bold text-2xl text-blue-900">
              {settings?.name || 'คราม โภชนา (KRAM Kitchen)'}
            </h2>
            <p className="text-sm text-slate-600">สแกน QR Code เพื่อสั่งอาหารจากมือถือ</p>
            <div className="inline-block p-4 border-2 border-blue-200 rounded-2xl">
              <QRCodeSVG value={printTable.qrUrl} size={240} fgColor="#1E3A8A" />
            </div>
            <div className="pt-2">
              <p className="font-display font-bold text-4xl text-blue-900">
                โต๊ะ {printTable.table_code}
              </p>
              <p className="text-sm text-slate-500 mt-1">{printTable.zone}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
