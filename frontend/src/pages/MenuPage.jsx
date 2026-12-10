import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  BellRing,
  Receipt,
  ShoppingBag,
  Plus,
  Flame,
  Star,
  QrCode,
  ShieldCheck,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useTableSession } from '../context/TableSessionContext';
import ItemCustomizeModal from '../components/ItemCustomizeModal';
import CartDrawer from '../components/CartDrawer';
import CallStaffModal from '../components/CallStaffModal';
import QrScannerModal from '../components/QrScannerModal';

export default function MenuPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    restaurant,
    tableCode,
    tableSession,
    selectTable,
    cartCount,
    cartSubtotal,
    addToCart,
    showToast,
  } = useTableSession();

  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [activeCat, setActiveCat] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [selectedItem, setSelectedItem] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [callStaffOpen, setCallStaffOpen] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  // Sync URL ?table= param
  useEffect(() => {
    const fromUrl = searchParams.get('table');
    if (fromUrl && fromUrl.toUpperCase() !== tableCode) {
      selectTable(fromUrl);
    } else if (!fromUrl && !tableCode) {
      navigate('/', { replace: true });
    }
  }, [searchParams, tableCode, selectTable, navigate]);

  const fetchMenu = async () => {
    setLoading(true);
    try {
      const data = await api.getMenu();
      setCategories(data.categories || []);
      setItems(data.items || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMenu();
  }, []);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesCat = activeCat === 'all' || item.category_slug === activeCat;
      const kw = search.trim().toLowerCase();
      const matchesSearch =
        !kw ||
        item.name.toLowerCase().includes(kw) ||
        item.description.toLowerCase().includes(kw);
      return matchesCat && matchesSearch;
    });
  }, [items, activeCat, search]);

  const activeOrderCount = tableSession?.orders?.length || 0;

  return (
    <div className="min-h-screen bg-white pb-28">
      {/* Top Deep-Blue Gradient Header */}
      <header className="bg-blue-hero text-white shadow-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-5 space-y-3">
          {/* Row 1: Full-width Brand Name + Compact Icon Actions */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl sm:rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                <UtensilsCrossed className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="font-display font-bold text-base sm:text-xl leading-snug text-white break-words">
                  {restaurant?.name || 'คราม โภชนา (KRAM Kitchen)'}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                onClick={() => setCallStaffOpen(true)}
                className="p-2 sm:px-3 sm:py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-display font-semibold flex items-center gap-1.5 transition cursor-pointer"
                title="เรียกพนักงาน"
              >
                <BellRing className="w-4 h-4" />
                <span className="hidden sm:inline">เรียกพนักงาน</span>
              </button>

              <button
                onClick={() => navigate('/admin')}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-sky-100 transition cursor-pointer"
                title="ระบบหลังบ้านร้าน"
              >
                <ShieldCheck className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Row 2: Active Table Pill + Order/Bill Button */}
          <div className="flex items-center justify-between gap-2">
            <button
              onClick={() => setScannerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-display font-semibold text-xs transition cursor-pointer truncate"
            >
              <QrCode className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                โต๊ะ {tableCode}
                {tableSession?.table?.zone ? ` • ${tableSession.table.zone}` : ''}
              </span>
            </button>

            <button
              onClick={() => navigate(`/bill?table=${tableCode}`)}
              className="relative px-3.5 py-1.5 rounded-xl bg-white text-blue-800 hover:bg-sky-50 text-xs font-display font-bold flex items-center gap-1.5 shadow-sm transition shrink-0 cursor-pointer"
            >
              <Receipt className="w-4 h-4" />
              <span>ออเดอร์ / บิล</span>
              {activeOrderCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-blue-700 text-white text-[10px]">
                  {activeOrderCount}
                </span>
              )}
            </button>
          </div>

          {/* Row 3: Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาเมนูอร่อย เช่น ผัดไทย, วากิว, ยำแซลมอน, ชาไทย..."
              aria-label="ค้นหาเมนูอาหาร"
              className="w-full pl-11 pr-10 py-2.5 rounded-xl bg-white text-slate-900 placeholder:text-slate-500 text-sm shadow-sm outline-none focus:ring-2 focus:ring-sky-300"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="ล้างคำค้นหา"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Sticky White Category Tabs */}
      <div className="bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setActiveCat('all')}
            className={`shrink-0 px-4 py-2 rounded-full text-xs sm:text-sm font-display font-semibold whitespace-nowrap transition cursor-pointer ${
              activeCat === 'all'
                ? 'bg-blue-hero text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-800'
            }`}
          >
            ทั้งหมด ({items.length})
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCat(cat.slug)}
              className={`shrink-0 px-4 py-2 rounded-full text-xs sm:text-sm font-display font-semibold whitespace-nowrap transition cursor-pointer ${
                activeCat === cat.slug
                  ? 'bg-blue-hero text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-blue-50 hover:text-blue-800'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Main White Menu Grid */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 bg-white">
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-36 sm:h-72 rounded-2xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="text-center py-20 space-y-2">
            <p className="font-display font-semibold text-slate-800">ไม่พบเมนูที่ค้นหา</p>
            <p className="text-sm text-slate-600">ลองพิมพ์คำค้นหาอื่นหรือเลือกหมวดหมู่ทั้งหมด</p>
            {(search || activeCat !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setActiveCat('all');
                }}
                className="mt-3 px-4 py-2 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-display font-semibold cursor-pointer"
              >
                แสดงเมนูทั้งหมด
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {filteredItems.map((item, idx) => {
              const unavailable = !item.is_available;
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={unavailable ? -1 : 0}
                  aria-disabled={unavailable}
                  onClick={() => !unavailable && setSelectedItem(item)}
                  onKeyDown={(e) => {
                    if (!unavailable && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      setSelectedItem(item);
                    }
                  }}
                  className={`card-white rounded-2xl overflow-hidden flex items-stretch sm:flex-col ${
                    unavailable
                      ? 'opacity-60 grayscale-[40%] cursor-not-allowed'
                      : 'card-white-interactive cursor-pointer group'
                  }`}
                >
                  {/* Food Image */}
                  <div className="relative w-32 min-h-[136px] sm:w-full sm:h-48 bg-slate-100 shrink-0 overflow-hidden">
                    {item.image_url && (
                      <img
                        src={item.image_url}
                        alt={item.name}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition duration-300 ease-out"
                        loading={idx < 6 ? 'eager' : 'lazy'}
                        decoding="async"
                      />
                    )}
                    <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                      {item.is_popular && (
                        <span className="px-2 py-0.5 rounded-full bg-blue-800/90 backdrop-blur-xs text-white text-[11px] font-display font-semibold flex items-center gap-1">
                          <Star className="w-3 h-3 fill-amber-300 text-amber-300" /> ขายดี
                        </span>
                      )}
                      {item.is_spicy && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-600/90 backdrop-blur-xs text-white text-[11px] font-display font-semibold flex items-center gap-0.5">
                          <Flame className="w-3 h-3" /> เผ็ด
                        </span>
                      )}
                    </div>
                    {unavailable && (
                      <div className="absolute inset-0 bg-slate-900/55 flex items-center justify-center">
                        <span className="px-3 py-1 rounded-full bg-white text-slate-900 font-display font-bold text-xs">
                          หมดชั่วคราว
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Details */}
                  <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between bg-white min-w-0">
                    <div>
                      <h3 className="font-display font-bold text-sm sm:text-base text-slate-900 leading-snug line-clamp-2">
                        {item.name}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1.5 line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-slate-100">
                      <span className="font-display font-bold text-base text-blue-700 tabular-nums">
                        ฿{Number(item.price).toLocaleString()}
                      </span>
                      <button
                        type="button"
                        disabled={unavailable}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!unavailable) setSelectedItem(item);
                        }}
                        className="w-9 h-9 rounded-xl btn-blue-gradient flex items-center justify-center disabled:opacity-40 cursor-pointer"
                        aria-label={`เพิ่ม ${item.name}`}
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Floating Bottom Cart Bar */}
      {cartCount > 0 && (
        <div className="fixed bottom-4 inset-x-0 z-30 px-4">
          <div className="max-w-xl mx-auto">
            <button
              onClick={() => setCartOpen(true)}
              className="w-full btn-blue-gradient px-5 py-4 rounded-2xl flex items-center justify-between shadow-2xl cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center font-display font-bold text-sm">
                  {cartCount}
                </div>
                <div className="text-left">
                  <span className="font-display font-bold text-sm block">ดูตะกร้าและส่งเข้าครัว</span>
                  <span className="text-[11px] text-sky-100">โต๊ะ {tableCode}</span>
                </div>
              </div>
              <div className="flex items-center gap-2 font-display font-bold text-base">
                <span>฿{cartSubtotal.toLocaleString()}</span>
                <ShoppingBag className="w-5 h-5" />
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Modals & Drawers */}
      <ItemCustomizeModal
        item={selectedItem}
        isOpen={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        onAdd={addToCart}
      />

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        onOrderSuccess={() => navigate(`/bill?table=${tableCode}`)}
      />

      <CallStaffModal isOpen={callStaffOpen} onClose={() => setCallStaffOpen(false)} />

      <QrScannerModal
        isOpen={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetectedTable={async (code) => {
          const s = await selectTable(code);
          if (s) {
            showToast(`เปลี่ยนเป็นโต๊ะ ${s.table.table_code} แล้ว`);
            navigate(`/menu?table=${s.table.table_code}`);
          } else {
            showToast(`ไม่พบโต๊ะ ${code}`, 'error');
          }
        }}
      />
    </div>
  );
}
