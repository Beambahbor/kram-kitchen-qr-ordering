import React, { useEffect, useState, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Search,
  BellRing,
  Receipt,
  Plus,
  Minus,
  Flame,
  ChevronDown,
  ChevronRight,
  UtensilsCrossed,
  X,
  ShoppingBag,
  ArrowUpRight,
  MapPin,
} from 'lucide-react';

const SAILOM_MAPS_URL =
  'https://www.google.com/maps/place/%E0%B8%AA%E0%B8%B2%E0%B8%A2%E0%B8%A5%E0%B8%A1+%E0%B8%9A%E0%B8%B2%E0%B8%87%E0%B8%9B%E0%B8%B9/@13.5383587,95.734959,7z/data=!4m10!1m2!2m1!1z4LmC4Lil4LmA4LiE4LiK4Lix4LmI4LiZIOC4o-C5ieC4suC4meC4quC4suC4ouC4peC4oQ!3m6!1s0x30e2a74fea35dd8b:0xb7146605b32b9914!8m2!3d13.5383587!4d100.6128887!15sCjTguYLguKXguYDguITguIrguLHguYjguJkg4Lij4LmJ4Liy4LiZ4Liq4Liy4Lii4Lil4LihWjciNeC5guC4peC5gOC4hOC4iuC4seC5iOC4mSDguKPguYnguLLguJkg4Liq4Liy4Lii4Lil4LihkgESc2VhZm9vZF9yZXN0YXVyYW50mgEkQ2hkRFNVaE5NRzluUzBWSlEwRm5TVU5VTTNaZk5HbDNSUkFC4AEA-gEECHsQSQ!16s%2Fg%2F1pzw399w2?entry=ttu&g_ep=EgoyMDI2MTIwOS4wIKXMDSoASAFQAw%3D%3D';
const SAILOM_MAPS_EMBED =
  'https://maps.google.com/maps?q=13.5383587,100.6128887&hl=th&z=15&output=embed';
import { api } from '../api/client';
import { useTableSession } from '../context/TableSessionContext';
import ItemCustomizeModal from '../components/ItemCustomizeModal';
import CartDrawer from '../components/CartDrawer';
import CallStaffModal from '../components/CallStaffModal';
import TablePickerModal from '../components/TablePickerModal';

function DishImage({ src, alt, className, eager = true }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#EFECE0] text-[#94A3B8]">
        <UtensilsCrossed className="w-7 h-7 opacity-60" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}

export default function MenuPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const {
    restaurant,
    tableCode,
    tableSession,
    selectTable,
    cart,
    cartCount,
    cartSubtotal,
    addToCart,
    updateCartQty,
    showToast,
  } = useTableSession();

  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [activeCat, setActiveCat] = useState('all');
  const [search, setSearch] = useState('');
  const [showAllMenu, setShowAllMenu] = useState(false);
  const [loading, setLoading] = useState(true);
  const [heroSlide, setHeroSlide] = useState(0);

  const [selectedItem, setSelectedItem] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [callStaffOpen, setCallStaffOpen] = useState(false);
  const [tablePickerOpen, setTablePickerOpen] = useState(false);

  // Sync URL ?table= param
  useEffect(() => {
    const fromUrl = searchParams.get('table');
    if (fromUrl && fromUrl.toUpperCase() !== tableCode) {
      selectTable(fromUrl);
    }
  }, [searchParams, tableCode, selectTable]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getMenu()
      .then((data) => {
        if (!active) return;
        setCategories(data.categories || []);
        setItems(data.items || []);
      })
      .catch((err) => {
        if (active) showToast(err.message, 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showToast]);

  const cartByItemId = useMemo(() => {
    const map = {};
    for (const entry of cart) {
      if (!map[entry.menu_item_id]) {
        map[entry.menu_item_id] = { totalQty: 0, entries: [] };
      }
      map[entry.menu_item_id].totalQty += entry.quantity;
      map[entry.menu_item_id].entries.push(entry);
    }
    return map;
  }, [cart]);

  const filteredItems = useMemo(() => {
    const kw = search.trim().toLowerCase();
    return items.filter((item) => {
      const matchesCat = activeCat === 'all' || item.category_slug === activeCat;
      const matchesSearch =
        !kw ||
        item.name.toLowerCase().includes(kw) ||
        (item.description || '').toLowerCase().includes(kw);
      return matchesCat && matchesSearch;
    });
  }, [items, activeCat, search]);

  // Show exact 6-card LITE BITE showcase grid by default when viewing "ทั้งหมด" with no search,
  // expandable to all 20 items in 1 click (or immediately shows all items of a selected category).
  const displayedItems = useMemo(() => {
    if (activeCat === 'all' && !search.trim() && !showAllMenu) {
      return filteredItems.slice(0, 6);
    }
    return filteredItems;
  }, [filteredItems, activeCat, search, showAllMenu]);

  // Hero signature dishes (3 round/plated dishes)
  const heroDishes = useMemo(() => {
    const picks = items.filter((i) => i.is_popular).slice(0, 3);
    return picks.length > 0 ? picks : items.slice(0, 3);
  }, [items]);

  const activeHeroDish = heroDishes[heroSlide % Math.max(1, heroDishes.length)] || null;

  // 2 large editorial feature cards under "Look Menu"
  const editorialPicks = useMemo(() => {
    if (items.length < 2) return items;
    const tomYum = items.find((i) => i.name.includes('หม้อไฟ')) || items[2] || items[0];
    const steak = items.find((i) => i.name.includes('สเต็ก')) || items[7] || items[1];
    return [tomYum, steak].filter(Boolean);
  }, [items]);

  // 5 strip thumbnails inside the bright callout banner
  const bannerStripItems = useMemo(() => {
    if (items.length <= 5) return items;
    const desiredIndices = [1, 4, 8, 11, 18];
    const picked = desiredIndices.map((idx) => items[idx]).filter(Boolean);
    return picked.length === 5 ? picked : items.slice(0, 5);
  }, [items]);

  const handleQuickPlus = (e, item) => {
    e.stopPropagation();
    if (!item.is_available) return;
    const hasRequiredOptions = (item.options || []).some((g) => g.required);
    if (hasRequiredOptions) {
      setSelectedItem(item);
      return;
    }
    addToCart(item, [], 1, '');
  };

  const handleQuickMinus = (e, item) => {
    e.stopPropagation();
    const info = cartByItemId[item.id];
    if (!info || info.entries.length === 0) return;
    const target = info.entries[info.entries.length - 1];
    updateCartQty(target.key, -1);
  };

  const scrollToMenu = (catSlug) => {
    if (catSlug) {
      setActiveCat(catSlug);
      setShowAllMenu(true);
    }
    const el = document.getElementById('menu-grid');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const activeOrderCount = tableSession?.orders?.length || 0;

  return (
    <div className="min-h-screen bg-kram-flow text-white flex flex-col">
      {/* 1. LITE BITE Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#0A1D4D]/35 backdrop-blur-md border-b border-white/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Left: Brand Wordmark + Nav Links */}
          <div className="flex items-center gap-6 lg:gap-8 min-w-0">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="font-display font-extrabold text-base sm:text-lg tracking-tight text-white shrink-0 cursor-pointer"
            >
              {restaurant?.name?.split('(')[0]?.trim() || 'สายลม'}
            </button>

            <nav className="hidden md:flex items-center gap-5 text-[11px] font-semibold tracking-wider text-white/85">
              <button
                type="button"
                onClick={() => scrollToMenu('all')}
                className="hover:text-white transition cursor-pointer"
              >
                เมนูอาหาร
              </button>
              <button
                type="button"
                onClick={() => {
                  const el = document.getElementById('look-menu');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}
                className="hover:text-white transition cursor-pointer"
              >
                เมนูไฮไลต์
              </button>
              <button
                type="button"
                onClick={() => navigate(`/bill?table=${tableCode || 'A01'}`)}
                className="hover:text-white transition flex items-center gap-1 cursor-pointer"
              >
                <span>ออเดอร์ / บิล</span>
                {activeOrderCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-sky-400 text-[#040E1F] text-[10px] font-extrabold tabular-nums">
                    {activeOrderCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setCallStaffOpen(true)}
                className="hover:text-white transition cursor-pointer"
              >
                เรียกพนักงาน
              </button>
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="hover:text-white transition cursor-pointer"
              >
                หลังบ้าน
              </button>
            </nav>
          </div>

          {/* Right: Sailom Bangpu Location Meta + Crisp White Pill Table Button */}
          <div className="flex items-center gap-2 sm:gap-4 shrink-0">
            <a
              href={SAILOM_MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden lg:flex items-center gap-1.5 text-[10px] leading-tight text-sky-100/90 hover:text-white text-right transition group"
              title="เปิดแผนที่ร้าน สายลม บางปู บน Google Maps"
            >
              <div>
                <p className="font-bold text-white tracking-wide flex items-center justify-end gap-1">
                  <MapPin className="w-3 h-3 text-sky-300" />
                  <span>สายลม บางปู</span>
                </p>
                <p className="text-sky-200/85 group-hover:underline">
                  บางปู สมุทรปราการ · เปิดแผนที่ ↗
                </p>
              </div>
            </a>

            {/* Mobile Quick Utility Buttons */}
            <button
              type="button"
              onClick={() => setCallStaffOpen(true)}
              aria-label="เรียกพนักงาน"
              className="md:hidden w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              <BellRing className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => navigate(`/bill?table=${tableCode || 'A01'}`)}
              aria-label="ออเดอร์และบิล"
              className="md:hidden relative w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
            >
              <Receipt className="w-4 h-4" />
              {activeOrderCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-sky-300 text-[#040E1F] text-[9px] font-black flex items-center justify-center tabular-nums">
                  {activeOrderCount}
                </span>
              )}
            </button>

            {/* White Pill CTA (Exact match to LITE BITE's top-right white pill) */}
            <button
              type="button"
              onClick={() => setTablePickerOpen(true)}
              className="px-3.5 sm:px-4 py-1.5 rounded-full bg-white text-[#0F172A] hover:bg-sky-50 font-display font-bold text-xs flex items-center gap-1.5 shadow-md transition cursor-pointer tabular-nums"
            >
              <span>{tableCode ? `โต๊ะ ${tableCode}` : 'เลือกโต๊ะ'}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#1D4ED8]" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pb-28">
        {/* 2. ICONIC LITE BITE HERO: Massive 3-line Stacked Headline Left + Dramatic Floating Dish Right */}
        <section className="pt-8 pb-10 sm:pt-12 sm:pb-16 grid grid-cols-1 md:grid-cols-12 items-center gap-8 md:gap-4">
          <div className="md:col-span-7 text-left">
            <h1 className="font-display font-black text-white uppercase leading-[0.98] tracking-[-0.025em] text-[52px] sm:text-[72px] lg:text-[86px] drop-shadow-[0_10px_28px_rgba(4,14,31,0.35)]">
              รสไทยแท้
              <br />
              จัดจ้าน
              <br />
              ถึงโต๊ะ.
            </h1>

            {/* Compact Table System Controls right under hero headline */}
            <div className="mt-6 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setTablePickerOpen(true)}
                className="px-4 py-2 rounded-full bg-white text-[#0F172A] hover:bg-sky-50 font-display font-bold text-xs sm:text-sm flex items-center gap-2 shadow-lg transition cursor-pointer tabular-nums"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>
                  โต๊ะ {tableCode || 'A01'}
                  {tableSession?.table?.zone ? ` · ${tableSession.table.zone}` : ''}
                </span>
                <span className="text-[#1D4ED8] text-[11px] font-semibold">เปลี่ยนโต๊ะ</span>
              </button>

              <button
                type="button"
                onClick={() => navigate(`/bill?table=${tableCode || 'A01'}`)}
                className="px-4 py-2 rounded-full bg-white/14 hover:bg-white/24 border border-white/25 text-white font-display font-semibold text-xs sm:text-sm flex items-center gap-1.5 backdrop-blur-xs transition cursor-pointer"
              >
                <Receipt className="w-3.5 h-3.5" />
                <span>ออเดอร์ & บิล</span>
                {activeOrderCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-sky-300 text-[#040E1F] text-[10px] font-black tabular-nums">
                    {activeOrderCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Right: Dramatic Floating Signature Dish */}
          <div className="md:col-span-5 flex flex-col items-center md:items-end">
            {activeHeroDish ? (
              <div className="relative group">
                <button
                  type="button"
                  onClick={() => setSelectedItem(activeHeroDish)}
                  aria-label={`สั่ง ${activeHeroDish.name}`}
                  className="animate-hero-float relative w-64 h-64 sm:w-80 sm:h-80 lg:w-[356px] lg:h-[356px] rounded-full overflow-hidden ring-4 ring-white/20 shadow-[0_32px_64px_-12px_rgba(4,14,31,0.75)] cursor-pointer block"
                >
                  <DishImage
                    src={activeHeroDish.image_url}
                    alt={activeHeroDish.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                    eager
                  />
                </button>

                {/* Floating Compact Dish Caption Chip */}
                <button
                  type="button"
                  onClick={() => setSelectedItem(activeHeroDish)}
                  className="absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap px-4 py-1.5 rounded-full bg-[#071530]/92 border border-sky-300/35 text-white text-xs font-display font-semibold shadow-xl flex items-center gap-2 hover:bg-[#0B2259] transition cursor-pointer"
                >
                  <span className="max-w-[170px] truncate">{activeHeroDish.name}</span>
                  <span className="text-sky-300 font-bold tabular-nums">
                    ฿{Number(activeHeroDish.price).toLocaleString()}
                  </span>
                </button>
              </div>
            ) : (
              <div className="w-64 h-64 sm:w-80 sm:h-80 rounded-full bg-white/10 animate-pulse" />
            )}

            {/* Subtle Dish Switcher Dots */}
            {heroDishes.length > 1 && (
              <div className="mt-7 flex items-center gap-2">
                {heroDishes.map((dish, idx) => (
                  <button
                    key={dish.id}
                    type="button"
                    onClick={() => setHeroSlide(idx)}
                    aria-label={`ดูเมนูแนะนำ ${dish.name}`}
                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                      heroSlide % heroDishes.length === idx
                        ? 'w-7 bg-white'
                        : 'w-2 bg-white/35 hover:bg-white/60'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 3. CENTERED STATEMENT HEADING (Exact match to "WHERE EVERY BITE / HITS DIFFERENT") */}
        <section id="menu-grid" className="scroll-mt-20 pt-2">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="font-display font-black text-white text-2xl sm:text-4xl lg:text-[42px] leading-[1.05] tracking-[-0.02em] drop-shadow-[0_4px_16px_rgba(4,14,31,0.28)]">
              ทุกจานปรุงสดใหม่
              <br />
              พร้อมเสิร์ฟถึงโต๊ะ
            </h2>
          </div>

          {/* Clean Category Filter Strip + Compact Search */}
          <div className="mt-6 mb-7 space-y-3">
            <div className="flex items-center justify-start sm:justify-center gap-2 overflow-x-auto no-scrollbar pb-1">
              <button
                type="button"
                onClick={() => {
                  setActiveCat('all');
                  setShowAllMenu(false);
                }}
                className={`shrink-0 px-4 py-2 rounded-full text-xs font-display font-bold whitespace-nowrap transition cursor-pointer ${
                  activeCat === 'all'
                    ? 'bg-[#FDFCEB] text-[#0F172A] shadow-md'
                    : 'bg-white/12 text-white hover:bg-white/22 border border-white/15'
                }`}
              >
                เมนูแนะนำ ({items.length})
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setActiveCat(cat.slug);
                    setShowAllMenu(true);
                  }}
                  className={`shrink-0 px-4 py-2 rounded-full text-xs font-display font-bold whitespace-nowrap transition cursor-pointer ${
                    activeCat === cat.slug
                      ? 'bg-[#FDFCEB] text-[#0F172A] shadow-md'
                      : 'bg-white/12 text-white hover:bg-white/22 border border-white/15'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            {/* Subtle Search Bar */}
            <div className="max-w-md mx-auto relative">
              <Search className="w-4 h-4 text-sky-200 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาเมนู เช่น ผัดไทย, วากิว, ต้มยำ, ชาไทย..."
                aria-label="ค้นหาเมนูอาหาร"
                className="w-full pl-10 pr-10 py-2.5 rounded-full bg-[#071530]/45 border border-white/20 focus:border-sky-300 focus:bg-[#071530]/70 text-xs sm:text-sm text-white placeholder:text-sky-100/70 outline-none transition"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="ล้างคำค้นหา"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-sky-200 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* 4. SIGNATURE 3-COLUMN CREAM-IVORY CARDS GRID (Exact LITE BITE Anatomy) */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-80 rounded-2xl bg-[#FDFCEB]/20 animate-pulse" />
              ))}
            </div>
          ) : displayedItems.length === 0 ? (
            <div className="card-cream rounded-2xl p-10 text-center space-y-3">
              <p className="font-display font-bold text-lg text-[#0F172A]">ไม่พบเมนูที่ค้นหา</p>
              <p className="text-sm text-[#475569]">ลองพิมพ์ชื่อเมนูอื่น หรือเลือกดูเมนูทั้งหมดครับ</p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setActiveCat('all');
                }}
                className="btn-kram-flow px-5 py-2 rounded-full text-xs font-display font-bold cursor-pointer"
              >
                แสดงเมนูทั้งหมด
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {displayedItems.map((item) => {
                  const unavailable = !item.is_available;
                  const inCartQty = cartByItemId[item.id]?.totalQty || 0;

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
                      className={`card-cream rounded-2xl p-4 sm:p-5 flex flex-col items-center text-center justify-between ${
                        unavailable
                          ? 'opacity-60 cursor-not-allowed'
                          : 'card-cream-interactive cursor-pointer group'
                      }`}
                    >
                      <div className="w-full flex flex-col items-center">
                        {/* Centered Dish Photo */}
                        <div className="relative w-full aspect-[4/3] rounded-xl overflow-hidden bg-[#EFECE0] mb-4">
                          <DishImage
                            src={item.image_url}
                            alt={item.name}
                            className={`w-full h-full object-cover transition duration-300 ${
                              unavailable ? 'grayscale' : 'group-hover:scale-105'
                            }`}
                            eager
                          />
                          {unavailable && (
                            <div className="absolute inset-0 bg-[#0F172A]/60 flex items-center justify-center">
                              <span className="px-3 py-1 rounded-full bg-white text-[#0F172A] font-display font-bold text-xs">
                                หมดชั่วคราว
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Centered Title, Price, and Short Description (Exact LITE BITE Rhythm) */}
                        <h3 className="font-display font-extrabold text-base sm:text-[17px] text-[#0F172A] leading-snug line-clamp-1">
                          {item.name}
                        </h3>

                        <div className="mt-1 flex items-center justify-center gap-2">
                          <span className="font-display font-bold text-sm text-[#0F172A] tabular-nums">
                            ฿{Number(item.price).toLocaleString()}
                          </span>
                          {item.is_spicy && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-orange-700 bg-orange-100 px-1.5 py-0.5 rounded-full">
                              <Flame className="w-2.5 h-2.5" /> เผ็ด
                            </span>
                          )}
                        </div>

                        <p className="text-[11px] sm:text-xs text-[#475569] mt-2 leading-relaxed line-clamp-2 max-w-[26ch]">
                          {item.description}
                        </p>
                      </div>

                      {/* Clean Bottom Action / Inline Stepper */}
                      {!unavailable && (
                        <div className="mt-4 pt-3 w-full border-t border-[#EAE6D1] flex justify-center">
                          {inCartQty > 0 ? (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="inline-flex items-center gap-1 rounded-full bg-[#0F172A] p-1 text-white shadow-sm"
                            >
                              <button
                                type="button"
                                onClick={(e) => handleQuickMinus(e, item)}
                                aria-label={`ลด ${item.name}`}
                                className="w-7 h-7 rounded-full hover:bg-white/15 flex items-center justify-center cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="min-w-[26px] text-center text-xs font-display font-bold tabular-nums">
                                {inCartQty}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => handleQuickPlus(e, item)}
                                aria-label={`เพิ่ม ${item.name}`}
                                className="w-7 h-7 rounded-full btn-kram-flow flex items-center justify-center cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => handleQuickPlus(e, item)}
                              className="px-4 py-1.5 rounded-full btn-kram-flow text-xs font-display font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                              <span>เพิ่มลงตะกร้า</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Expand/Collapse Full Menu Toggle when in 6-card Showcase Mode */}
              {activeCat === 'all' && !search.trim() && filteredItems.length > 6 && (
                <div className="mt-6 text-center">
                  <button
                    type="button"
                    onClick={() => setShowAllMenu((prev) => !prev)}
                    className="px-6 py-2.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white font-display font-bold text-xs sm:text-sm inline-flex items-center gap-1.5 transition cursor-pointer tabular-nums"
                  >
                    <span>
                      {showAllMenu
                        ? 'ย่อกลับเป็นเมนูแนะนำ 6 จาน'
                        : `เปิดดูเมนูทั้งหมดครบ ${filteredItems.length} รายการ`}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${showAllMenu ? 'rotate-180' : ''}`}
                    />
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {/* 5. "Look Menu" + Live Count Bar (Exact match to LITE BITE's "Look Menu / 32") */}
        <section id="look-menu" className="mt-12 sm:mt-16 scroll-mt-20">
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="font-display font-black text-xl sm:text-2xl text-white tracking-tight">
              Look Menu
            </h2>
            <span className="font-display font-black text-xl sm:text-2xl text-white tabular-nums">
              {items.length}
            </span>
          </div>

          {/* 6. 2-COLUMN LARGE EDITORIAL PHOTO FEATURE CARDS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {editorialPicks.map((item) => (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => item.is_available && setSelectedItem(item)}
                onKeyDown={(e) => {
                  if (item.is_available && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    setSelectedItem(item);
                  }
                }}
                className="relative aspect-[4/3.6] rounded-2xl overflow-hidden group cursor-pointer shadow-[0_20px_40px_-16px_rgba(4,14,31,0.65)] bg-[#071530]"
              >
                <DishImage
                  src={item.image_url}
                  alt={item.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-500"
                  eager
                />
                {/* Bottom-Left Dark Rounded Overlay Card (Exact LITE BITE motif) */}
                <div className="absolute bottom-4 left-4 right-4 sm:right-auto sm:min-w-[250px] sm:max-w-[82%] bg-[#071124]/92 backdrop-blur-sm rounded-xl px-4 py-3.5 text-left border border-white/10">
                  <h3 className="font-display font-extrabold text-sm sm:text-base text-white leading-snug">
                    {item.name}
                  </h3>
                  <p className="text-[11px] font-semibold text-sky-300 mt-1 flex items-center gap-1 tabular-nums">
                    <span>สั่งเลยที่โต๊ะ {tableCode || 'A01'} · ฿{Number(item.price).toLocaleString()}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 7. BRIGHT FLOWING CALLOUT BANNER WITH 5-PHOTO STRIP (Exact LITE BITE Banner Anatomy) */}
        <section className="mt-8 sm:mt-10 rounded-2xl bg-kram-flow-bright p-6 sm:p-10 text-center shadow-[0_24px_48px_-18px_rgba(4,14,31,0.6)] border border-white/25">
          <h2 className="font-display font-black text-2xl sm:text-4xl text-white leading-[1.08] tracking-[-0.02em] max-w-2xl mx-auto drop-shadow-[0_2px_12px_rgba(4,14,31,0.2)]">
            สั่งเพิ่มได้หลายรอบในบิลเดียว
            <br />
            เช็กสถานะครัวได้ทันทีจากโต๊ะ
          </h2>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate(`/bill?table=${tableCode || 'A01'}`)}
              className="px-6 py-2.5 rounded-lg bg-white text-[#0F172A] hover:bg-sky-50 font-display font-extrabold text-xs sm:text-sm tracking-wide shadow-md transition cursor-pointer"
            >
              ดูออเดอร์ & เช็กบิลโต๊ะ {tableCode || 'A01'}
            </button>
            <button
              type="button"
              onClick={() => setCallStaffOpen(true)}
              className="px-5 py-2.5 rounded-lg bg-[#071530]/80 hover:bg-[#071530] text-white font-display font-bold text-xs sm:text-sm transition cursor-pointer"
            >
              เรียกพนักงานมาที่โต๊ะ
            </button>
          </div>

          {/* Exact 5-Photo Strip Inside Banner */}
          {bannerStripItems.length > 0 && (
            <div className="grid grid-cols-5 gap-2 sm:gap-3 mt-7">
              {bannerStripItems.map((dish) => (
                <button
                  key={dish.id}
                  type="button"
                  onClick={() => dish.is_available && setSelectedItem(dish)}
                  title={dish.name}
                  className="aspect-[4/3] rounded-xl overflow-hidden bg-[#071530]/30 ring-1 ring-white/30 hover:scale-[1.04] transition cursor-pointer"
                >
                  <DishImage
                    src={dish.image_url}
                    alt={dish.name}
                    className="w-full h-full object-cover"
                    eager
                  />
                </button>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* 8. DARK MIDNIGHT-NAVY FOOTER (Exact match to LITE BITE's dark footer) */}
      <footer className="bg-[#040E1F] text-sky-100/75 border-t border-white/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 text-xs">
            <div className="space-y-2.5">
              <h4 className="font-display font-bold text-white text-sm">หมวดเมนู</h4>
              <ul className="space-y-1.5">
                {categories.slice(0, 5).map((cat) => (
                  <li key={cat.id}>
                    <button
                      type="button"
                      onClick={() => scrollToMenu(cat.slug)}
                      className="hover:text-sky-300 transition cursor-pointer"
                    >
                      {cat.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-display font-bold text-white text-sm">บริการประจำโต๊ะ</h4>
              <ul className="space-y-1.5">
                <li>
                  <button
                    type="button"
                    onClick={() => setTablePickerOpen(true)}
                    className="hover:text-sky-300 transition cursor-pointer"
                  >
                    เลือก / เปลี่ยนโต๊ะที่นั่ง
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate(`/bill?table=${tableCode || 'A01'}`)}
                    className="hover:text-sky-300 transition cursor-pointer"
                  >
                    ติดตามสถานะครัว & บิลรวม
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setCallStaffOpen(true)}
                    className="hover:text-sky-300 transition cursor-pointer"
                  >
                    เรียกพนักงานด่วน
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-display font-bold text-white text-sm">จัดการร้าน</h4>
              <ul className="space-y-1.5">
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/admin')}
                    className="hover:text-sky-300 transition cursor-pointer"
                  >
                    กระดานรับออเดอร์ครัว (KDS)
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/admin')}
                    className="hover:text-sky-300 transition cursor-pointer"
                  >
                    ผังโต๊ะและจัดการเมนู
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-display font-bold text-white text-sm">
                {restaurant?.name || 'สายลม'} · โลเคชั่นร้าน
              </h4>
              <p className="leading-relaxed text-sky-100/75 flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-sky-300 shrink-0 mt-0.5" />
                <span>สายลม บางปู · สมุทรปราการ (ริมทะเลบางปู)</span>
              </p>
              <a
                href={SAILOM_MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/12 hover:bg-white/22 text-sky-200 hover:text-white font-display font-semibold text-[11px] transition"
              >
                <span>เปิดแผนที่ Google Maps</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
              <div className="mt-2 rounded-xl overflow-hidden border border-white/15 bg-[#071530]">
                <iframe
                  title="แผนที่ร้าน สายลม บางปู"
                  src={SAILOM_MAPS_EMBED}
                  className="w-full h-28 border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
              <p className="text-sky-300 font-medium tabular-nums pt-0.5">
                เปิดบริการทุกวัน 11:00 – 22:00 น.
              </p>
            </div>
          </div>

          <div className="mt-10 pt-5 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-sky-100/50">
            <a
              href={SAILOM_MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-sky-300 transition flex items-center gap-1"
            >
              <MapPin className="w-3 h-3" />
              <span>สายลม บางปู · ดูเส้นทาง Google Maps</span>
            </a>
            <span className="font-display font-bold text-white/80">
              {restaurant?.name || 'สายลม'} © 2026
            </span>
            <span>Service Charge {restaurant?.service_charge_rate ?? 10}% · VAT {restaurant?.vat_rate ?? 7}%</span>
          </div>
        </div>
      </footer>

      {/* Floating Flowing-Blue Bottom Cart Bar */}
      {cartCount > 0 && (
        <div className="fixed bottom-4 inset-x-0 z-40 px-4">
          <div className="max-w-lg mx-auto">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="w-full btn-kram-flow px-4 py-3.5 rounded-2xl flex items-center justify-between shadow-2xl border border-white/25 cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="min-w-[32px] h-8 px-2 rounded-xl bg-white text-[#0F172A] flex items-center justify-center font-display font-extrabold text-sm tabular-nums">
                  {cartCount}
                </span>
                <div className="text-left">
                  <span className="font-display font-bold text-sm block leading-tight text-white">
                    ดูตะกร้าและส่งเข้าครัว
                  </span>
                  <span className="text-[11px] text-sky-100 tabular-nums">
                    โต๊ะ {tableCode || 'A01'}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 font-display font-extrabold text-base text-white tabular-nums">
                <ShoppingBag className="w-4 h-4" />
                <span>฿{cartSubtotal.toLocaleString()}</span>
                <ChevronRight className="w-4 h-4" />
              </div>
            </button>
          </div>
        </div>
      )}

      {/* Modals & Drawers (Zero Camera Scanner!) */}
      <ItemCustomizeModal
        item={selectedItem}
        isOpen={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        onAdd={addToCart}
      />

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        onOrderSuccess={() => navigate(`/bill?table=${tableCode || 'A01'}`)}
        onChangeTable={() => {
          setCartOpen(false);
          setTablePickerOpen(true);
        }}
      />

      <CallStaffModal isOpen={callStaffOpen} onClose={() => setCallStaffOpen(false)} />

      <TablePickerModal
        isOpen={tablePickerOpen}
        onClose={() => setTablePickerOpen(false)}
      />
    </div>
  );
}
