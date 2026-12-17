'use client';

import React, { useEffect, useState, useMemo, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Search,
  BellRing,
  Receipt,
  Plus,
  Minus,
  QrCode,
  UtensilsCrossed,
  X,
  ShoppingBag,
  MapPin,
  Star,
  ExternalLink,
  Flame,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { api } from '@/lib/client';
import { SAILOM_MAPS_URL, SAILOM_MAPS_EMBED, SAILOM_GOOGLE_REVIEW_URL } from '@/lib/links';
import { useTableSession } from '@/context/TableSessionContext';
import ItemCustomizeModal from '@/components/ItemCustomizeModal';
import CartDrawer from '@/components/CartDrawer';
import CallStaffModal from '@/components/CallStaffModal';
import CoastalBeachBackdrop from '@/components/CoastalBeachBackdrop';

function DishImage({ src, alt, className, eager = false }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#EFECE0] text-[#94A3B8]">
        <UtensilsCrossed className="w-6 h-6 opacity-50" />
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

export default function MenuPage({ initialMenu = null, initialRestaurant = null }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const searchInputRef = useRef(null);
  const catTrackRef = useRef(null);
  const [catScroll, setCatScroll] = useState({ visible: false, thumbPct: 40, leftPct: 0 });
  const {
    restaurant: contextRestaurant,
    tableCode,
    qrToken,
    isTableVerified,
    tableSession,
    tableError,
    bindTableFromQr,
    refreshTableSession,
    cart,
    cartCount,
    cartSubtotal,
    addToCart,
    updateCartQty,
    showToast,
  } = useTableSession();

  const restaurant = contextRestaurant || initialRestaurant;
  const [categories, setCategories] = useState(() => initialMenu?.categories || []);
  const [items, setItems] = useState(() => initialMenu?.items || []);
  const [activeCat, setActiveCat] = useState('all');
  const [search, setSearch] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [showAllMenu, setShowAllMenu] = useState(false);
  const [loading, setLoading] = useState(() => !initialMenu);

  const [selectedItem, setSelectedItem] = useState(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [callStaffOpen, setCallStaffOpen] = useState(false);

  const urlTable = searchParams.get('table')?.trim().toUpperCase() || '';
  const urlToken = searchParams.get('token')?.trim().toUpperCase() || '';
  const activeTable = urlTable || tableCode || '';
  const activeToken = urlToken || qrToken || '';
  const verifiedTable = Boolean(isTableVerified && activeTable && activeToken);

  useEffect(() => {
    if (urlTable && urlToken && (urlTable !== tableCode || urlToken !== qrToken)) {
      bindTableFromQr(urlTable, urlToken);
    }
  }, [urlTable, urlToken, tableCode, qrToken, bindTableFromQr]);

  useEffect(() => {
    if (!activeTable || !activeToken || !isTableVerified) return;
    let lastFocusRefresh = 0;
    const onFocus = () => {
      const now = Date.now();
      if (document.hidden || now - lastFocusRefresh < 3000) return;
      lastFocusRefresh = now;
      refreshTableSession(activeTable, activeToken);
    };
    document.addEventListener('visibilitychange', onFocus);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onFocus);
      window.removeEventListener('focus', onFocus);
    };
  }, [activeTable, activeToken, isTableVerified, refreshTableSession]);

  useEffect(() => {
    let active = true;
    if (!initialMenu) {
      setLoading(true);
    }
    api
      .getMenu()
      .then((data) => {
        if (!active) return;
        setCategories(data.categories || []);
        setItems(data.items || []);
      })
      .catch((err) => {
        if (active && !initialMenu) showToast(err.message, 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialMenu, showToast]);

  useEffect(() => {
    if (searchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchOpen]);

  useEffect(() => {
    const el = catTrackRef.current;
    if (!el) return undefined;

    const syncScroll = () => {
      const { scrollLeft, scrollWidth, clientWidth } = el;
      const maxScroll = scrollWidth - clientWidth;
      if (maxScroll <= 4) {
        setCatScroll((prev) => (prev.visible ? { visible: false, thumbPct: 100, leftPct: 0 } : prev));
        return;
      }
      const thumbPct = Math.max(24, Math.min(82, (clientWidth / scrollWidth) * 100));
      const progress = Math.max(0, Math.min(1, scrollLeft / maxScroll));
      const leftPct = progress * (100 - thumbPct);
      setCatScroll({ visible: true, thumbPct, leftPct });
    };

    syncScroll();
    el.addEventListener('scroll', syncScroll, { passive: true });
    window.addEventListener('resize', syncScroll, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncScroll) : null;
    if (ro) ro.observe(el);

    return () => {
      el.removeEventListener('scroll', syncScroll);
      window.removeEventListener('resize', syncScroll);
      if (ro) ro.disconnect();
    };
  }, [categories.length]);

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

  const displayedItems = useMemo(() => {
    if (activeCat === 'all' && !search.trim() && !showAllMenu) {
      return filteredItems.slice(0, 6);
    }
    return filteredItems;
  }, [filteredItems, activeCat, search, showAllMenu]);

  const heroSignatureItem = useMemo(() => {
    return items.find((i) => i.name.includes('ปลากะพงทอดน้ำปลา')) || items[0] || null;
  }, [items]);

  const editorialPicks = useMemo(() => {
    if (items.length < 2) return items;
    const tomYum = items.find((i) => i.name.includes('หม้อไฟ')) || items[2] || items[0];
    const crabCurry =
      items.find((i) => i.name.includes('ผัดผงกะหรี่')) ||
      items.find((i) => i.name.includes('เครปกล้วย')) ||
      items[1];
    return [tomYum, crabCurry].filter(Boolean);
  }, [items]);

  const groupedAllItems = useMemo(() => {
    if (activeCat !== 'all' || search.trim() || !showAllMenu) return null;
    const bySlug = new Map();
    for (const item of filteredItems) {
      const key = item.category_slug || 'other';
      if (!bySlug.has(key)) bySlug.set(key, []);
      bySlug.get(key).push(item);
    }
    const sections = [];
    for (const cat of categories) {
      const list = bySlug.get(cat.slug);
      if (list && list.length > 0) {
        sections.push({ slug: cat.slug, name: cat.name, items: list });
        bySlug.delete(cat.slug);
      }
    }
    for (const [slug, list] of bySlug.entries()) {
      sections.push({ slug, name: list[0]?.category_name || 'เมนูอื่นๆ', items: list });
    }
    return sections;
  }, [activeCat, search, showAllMenu, filteredItems, categories]);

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

  const handleOpenBill = () => {
    if (!verifiedTable) {
      showToast('กรุณาสแกนคิวอาร์โค้ดประจำโต๊ะที่พนักงานพิมพ์ให้ก่อนดูบิลครับ', 'error');
      return;
    }
    router.push(`/bill?table=${encodeURIComponent(activeTable)}`);
  };

  const handleOpenCallStaff = () => {
    if (!verifiedTable) {
      showToast('กรุณาสแกนคิวอาร์โค้ดประจำโต๊ะที่พนักงานพิมพ์ให้ก่อนเรียกพนักงานครับ', 'error');
      return;
    }
    setCallStaffOpen(true);
  };

  const activeOrderCount =
    verifiedTable && tableSession?.table?.table_code === activeTable
      ? tableSession?.orders?.length || 0
      : 0;
  const brandName = restaurant?.name?.split('(')[0]?.trim() || 'สายลม';

  return (
    <div className="relative min-h-screen text-white flex flex-col">
      <CoastalBeachBackdrop />
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 bg-[#0B2259]/30 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-3 md:gap-7 min-w-0">
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label={`${brandName} บางปู กลับด้านบน`}
              className="min-w-0 cursor-pointer rounded-[6px] transition-transform duration-200 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
            >
              <img
                src="/sailom-sign-logo.webp"
                alt="สายลม บางปู"
                className="h-6 min-[390px]:h-7 sm:h-9 w-auto max-w-[104px] min-[390px]:max-w-[124px] sm:max-w-none object-contain block rounded-[5px] shadow-[0_3px_12px_rgba(6,17,38,0.45)] ring-1 ring-white/20"
                loading="eager"
                decoding="async"
              />
            </button>

            <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-white/85">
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
                  const el = document.getElementById('featured-menu');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}
                className="hover:text-white transition cursor-pointer"
              >
                จานเด็ด
              </button>
              <button
                type="button"
                onClick={handleOpenBill}
                className="hover:text-white transition flex items-center gap-1.5 cursor-pointer"
              >
                <span>บิลของโต๊ะ</span>
                {activeOrderCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-white text-[#061126] text-[10px] font-bold tabular-nums">
                    {activeOrderCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={handleOpenCallStaff}
                className="hover:text-white transition cursor-pointer"
              >
                เรียกพนักงาน
              </button>
              <a
                href={SAILOM_GOOGLE_REVIEW_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white transition inline-flex items-center gap-1"
              >
                <Star className="w-3.5 h-3.5 fill-[#FDE68A] text-[#FDE68A]" />
                <span>ประเมินร้าน</span>
              </a>
            </nav>
          </div>

          <div className="flex items-center gap-1.5 min-[390px]:gap-2 sm:gap-5 shrink-0">
            <a
              href={SAILOM_MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden lg:block text-[11px] leading-snug text-right text-sky-100/85 hover:text-white transition"
            >
              <span className="block font-semibold text-white">สายลม บางปู</span>
              <span className="block text-[10px] text-sky-100/75">บางปู สมุทรปราการ</span>
            </a>

            <button
              type="button"
              onClick={handleOpenCallStaff}
              aria-label="เรียกพนักงาน"
              className="md:hidden w-8 h-8 rounded-full bg-white/12 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              <BellRing className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleOpenBill}
              aria-label="ดูบิลของโต๊ะ"
              className="md:hidden relative w-8 h-8 rounded-full bg-white/12 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer shrink-0"
            >
              <Receipt className="w-4 h-4" />
              {activeOrderCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-white text-[#061126] text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {activeOrderCount}
                </span>
              )}
            </button>

            {verifiedTable ? (
              <span className="px-2.5 sm:px-4 py-1 sm:py-1.5 rounded-full bg-white text-[#0D1B36] font-display font-bold text-[11px] sm:text-xs flex items-center gap-1 sm:gap-1.5 tabular-nums shadow-sm whitespace-nowrap shrink-0">
                <QrCode className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
                <span>โต๊ะ {activeTable}</span>
              </span>
            ) : (
              <span className="px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-full bg-white/14 border border-white/25 text-white font-display font-semibold text-[11px] sm:text-xs flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0">
                <QrCode className="w-3.5 h-3.5 text-sky-200 shrink-0" />
                <span>
                  สแกน QR<span className="hidden min-[400px]:inline"> ที่โต๊ะ</span>
                </span>
              </span>
            )}
          </div>
        </div>
      </header>

      {restaurant && restaurant.is_open === false && (
        <div className="bg-amber-400 text-[#061126] text-xs sm:text-sm font-display font-bold text-center px-4 py-2.5">
          ขณะนี้ร้านปิดรับออเดอร์ชั่วคราว หากต้องการสอบถามสามารถกดเรียกพนักงานที่โต๊ะได้ครับ
        </div>
      )}

      {tableError && !verifiedTable && (
        <div className="bg-rose-600/95 text-white text-xs sm:text-sm font-display font-semibold text-center px-4 py-2.5 shadow-md">
          {tableError}
        </div>
      )}

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pb-24">
        {/* Hero: Pure Stacked Editorial Typography Left + Frameless Transparent Culinary Cutout Right */}
        <section className="pt-8 pb-10 sm:pt-12 sm:pb-14 grid grid-cols-1 md:grid-cols-12 items-center gap-6 md:gap-4">
          <div className="md:col-span-6 text-left">
            <h1 className="font-hero-display font-black text-white leading-[0.95] tracking-[-0.025em] text-[56px] sm:text-[72px] md:text-[68px] lg:text-[88px] whitespace-nowrap">
              ลมทะเล
              <br />
              รสจัดจ้าน
              <br />
              ถึงโต๊ะ
            </h1>
          </div>

          <div className="md:col-span-6 flex justify-center md:justify-end">
            <button
              type="button"
              disabled={!heroSignatureItem?.is_available}
              onClick={() => heroSignatureItem?.is_available && setSelectedItem(heroSignatureItem)}
              aria-label="สั่งปลากะพงทอดน้ำปลาพริกมะม่วง"
              className="w-full max-w-[380px] sm:max-w-[460px] lg:max-w-[540px] cursor-pointer disabled:cursor-not-allowed disabled:opacity-75 block bg-transparent border-0 p-0 transition-transform duration-300 hover:scale-[1.03] active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 rounded-3xl"
            >
              <img
                src="/hero-sailom.webp?v=3"
                alt="ปลากะพงทอดน้ำปลาพริกมะม่วง จานซิกเนเจอร์ร้านสายลม บางปู"
                className="w-full h-auto object-contain drop-shadow-[0_14px_20px_rgba(4,12,30,0.52)] sm:drop-shadow-[0_26px_34px_rgba(4,12,30,0.62)]"
                loading="eager"
                fetchPriority="high"
                decoding="async"
              />
            </button>
          </div>
        </section>

        {/* Centered Statement + Quiet Liquid Glass Category Navigation */}
        <section id="menu-grid" className="scroll-mt-20 pt-2">
          <h2 className="text-center font-hero-display font-black text-white text-3xl sm:text-4xl lg:text-[44px] leading-[1.06] tracking-[-0.02em] [text-shadow:0_2px_12px_rgba(5,16,44,0.55)]">
            สดจากทะเลบางปู
            <br />
            ปรุงร้อนทุกจาน
          </h2>

          {/* Sticky Liquid Glass Category Filter Dock (outer rim fixed, inner track scrolls cleanly) */}
          <div className="sticky top-[68px] z-20 mt-6 mb-6 py-2 flex flex-col items-center gap-2">
            <div className="pill-liquid-glass max-w-full rounded-full bg-[#061533]/48 overflow-hidden">
              <div
                ref={catTrackRef}
                className="flex items-center justify-start sm:justify-center gap-4 sm:gap-5 overflow-x-auto no-scrollbar px-5 py-2.5"
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveCat('all');
                    setShowAllMenu(false);
                  }}
                  className={`shrink-0 pb-1 text-xs sm:text-sm font-medium whitespace-nowrap border-b-2 transition cursor-pointer ${
                    activeCat === 'all'
                      ? 'border-white text-white font-semibold'
                      : 'border-transparent text-sky-100/75 hover:text-white'
                  }`}
                >
                  ทั้งหมด
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setActiveCat(cat.slug);
                      setShowAllMenu(true);
                    }}
                    className={`shrink-0 pb-1 text-xs sm:text-sm font-medium whitespace-nowrap border-b-2 transition cursor-pointer ${
                      activeCat === cat.slug
                        ? 'border-white text-white font-semibold'
                        : 'border-transparent text-sky-100/75 hover:text-white'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen((prev) => !prev);
                    if (searchOpen) setSearch('');
                  }}
                  aria-label="ค้นหาเมนู"
                  className="shrink-0 pb-1 text-sky-100/80 hover:text-white transition cursor-pointer flex items-center gap-1 text-xs sm:text-sm"
                >
                  {searchOpen ? <X className="w-4 h-4" /> : <Search className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {catScroll.visible && (
              <div
                aria-hidden="true"
                className="w-28 sm:w-36 h-[4px] rounded-full bg-white/18 backdrop-blur-sm ring-1 ring-white/15 overflow-hidden relative"
              >
                <div
                  className="absolute top-0 bottom-0 rounded-full bg-white/65 shadow-[0_0_6px_rgba(255,255,255,0.4)]"
                  style={{
                    width: `${catScroll.thumbPct}%`,
                    left: `${catScroll.leftPct}%`,
                  }}
                />
              </div>
            )}

            {searchOpen && (
              <div className="w-full max-w-sm relative animate-sheet-open">
                <Search className="w-4 h-4 text-sky-200/80 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="พิมพ์ชื่อเมนู เช่น ผัดไทย, ต้มยำ, ชาไทย"
                  aria-label="ค้นหาเมนูอาหาร"
                  className="w-full pl-10 pr-9 py-2 rounded-[10px] bg-[#061126]/50 border border-white/20 focus:border-white text-sm text-white placeholder:text-sky-100/60 outline-none"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="ล้างคำค้นหา"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-sky-200 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Signature 3-Column Crisp White Dish Cards */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-72 rounded-[26px] bg-white/85 shadow-lg animate-pulse" />
              ))}
            </div>
          ) : displayedItems.length === 0 ? (
            <div className="rounded-[26px] bg-white text-[#0D1B36] p-10 text-center space-y-3 shadow-[0_18px_40px_-16px_rgba(3,10,28,0.42)]">
              <p className="font-display font-bold text-lg text-[#0D1B36]">
                ไม่พบเมนูที่ตรงกับคำค้นหา
              </p>
              <p className="text-sm text-[#4B5870]">
                ลองเปลี่ยนคำค้นหาหรือกลับไปดูเมนูทั้งหมดของร้าน
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setActiveCat('all');
                }}
                className="px-5 py-2.5 rounded-full btn-sailom text-xs font-display font-bold cursor-pointer shadow-md transition"
              >
                แสดงเมนูทั้งหมด
              </button>
            </div>
          ) : (
            <>
              {(() => {
                const renderDishCard = (item, idx) => {
                  const unavailable = !item.is_available;
                  const inCartQty = cartByItemId[item.id]?.totalQty || 0;

                  return (
                    <article
                      key={item.id}
                      aria-disabled={unavailable || undefined}
                      className={`rounded-[26px] bg-white text-[#0D1B36] border border-white/80 shadow-[0_18px_40px_-16px_rgba(3,10,28,0.42),0_4px_12px_rgba(3,10,28,0.14)] p-4 sm:p-5 pb-5 sm:pb-6 flex flex-col items-center text-center transition duration-200 ${
                        unavailable
                          ? 'opacity-65 cursor-not-allowed'
                          : 'group hover:-translate-y-1 hover:shadow-[0_24px_48px_-16px_rgba(3,10,28,0.5)]'
                      }`}
                    >
                      <div className="relative w-full aspect-[4/3] rounded-[18px] overflow-hidden bg-[#EFECE0] ring-1 ring-[#E4E0CC]/80 shadow-[0_6px_16px_-8px_rgba(6,17,38,0.22)] mb-4">
                        <button
                          type="button"
                          disabled={unavailable}
                          onClick={() => !unavailable && setSelectedItem(item)}
                          aria-label={`ดูรายละเอียดและสั่ง ${item.name}`}
                          className="w-full h-full block p-0 border-0 bg-transparent cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7]"
                        >
                          <DishImage
                            src={item.image_url}
                            alt={item.name}
                            className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${unavailable ? 'grayscale' : ''}`}
                            eager={idx < 2}
                          />
                        </button>

                        {!unavailable && (item.is_popular || item.is_spicy) && (
                          <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1 pointer-events-none">
                            {item.is_popular && (
                              <span className="px-2 py-0.5 rounded-full bg-[#FDE68A]/95 text-[#061126] font-display font-extrabold text-[10px] tracking-wide shadow-sm">
                                ขายดี
                              </span>
                            )}
                            {item.is_spicy && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-600/92 text-white font-display font-bold text-[10px] inline-flex items-center gap-0.5 shadow-sm">
                                <Flame className="w-2.5 h-2.5 fill-current" />
                                เผ็ด
                              </span>
                            )}
                          </div>
                        )}

                        {unavailable ? (
                          <div className="absolute inset-0 bg-[#061126]/65 flex items-center justify-center pointer-events-none">
                            <span className="px-3.5 py-1 rounded-full bg-white/95 text-[#051229] font-display font-bold text-xs shadow">
                              หมดชั่วคราว
                            </span>
                          </div>
                        ) : (
                          <div className="absolute bottom-2.5 right-2.5 z-10">
                            {inCartQty > 0 ? (
                              <div className="inline-flex items-center rounded-full bg-[#061126]/88 ring-1 ring-white/40 text-white p-0.5 shadow-lg">
                                <button
                                  type="button"
                                  onClick={(e) => handleQuickMinus(e, item)}
                                  aria-label={`ลด ${item.name}`}
                                  className="w-7 h-7 rounded-full hover:bg-white/20 flex items-center justify-center cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="min-w-[22px] text-center text-xs font-display font-bold tabular-nums">
                                  {inCartQty}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => handleQuickPlus(e, item)}
                                  aria-label={`เพิ่ม ${item.name}`}
                                  className="w-7 h-7 rounded-full bg-white text-[#061533] hover:bg-sky-50 flex items-center justify-center cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => handleQuickPlus(e, item)}
                                aria-label={`เพิ่ม ${item.name} ลงตะกร้า`}
                                className="w-8 h-8 rounded-full bg-[#061126]/85 hover:bg-[#1D4ED8] ring-1 ring-white/45 text-white flex items-center justify-center shadow-lg transition cursor-pointer"
                              >
                                <Plus className="w-4 h-4 stroke-[2.5]" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={unavailable}
                        onClick={() => !unavailable && setSelectedItem(item)}
                        className="w-full flex flex-col items-center text-center bg-transparent border-0 p-0 cursor-pointer disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0284C7] rounded-[12px]"
                      >
                        <h3 className="font-display font-bold text-[17px] sm:text-[18px] text-[#0D1B36] leading-snug tracking-[-0.01em] line-clamp-1">
                          {item.name}
                        </h3>

                        <p className="mt-1.5 font-numeral font-bold text-[19px] text-[#0369A1] leading-none tracking-[-0.015em]">
                          <span className="font-sans text-[12px] font-bold text-[#0369A1]/80 mr-0.5 align-[0.16em]">
                            ฿
                          </span>
                          {Number(item.price).toLocaleString()}
                        </p>

                        <p className="text-[13px] font-normal text-[#4B5870] mt-2.5 leading-relaxed line-clamp-2 max-w-[28ch]">
                          {item.description}
                        </p>
                      </button>
                    </article>
                  );
                };

                if (groupedAllItems) {
                  return (
                    <div className="space-y-9">
                      {groupedAllItems.map((section, sIdx) => (
                        <div key={section.slug} className="space-y-4">
                          <div className="flex items-baseline justify-between border-b border-white/20 pb-2">
                            <h3 className="font-display font-extrabold text-lg sm:text-xl text-white [text-shadow:0_2px_8px_rgba(5,16,44,0.55)]">
                              {section.name}
                            </h3>
                            <span className="text-xs font-display font-semibold text-sky-100/85 tabular-nums">
                              {section.items.length} เมนู
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                            {section.items.map((item, idx) =>
                              renderDishCard(item, sIdx === 0 ? idx : 99)
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                    {displayedItems.map((item, idx) => renderDishCard(item, idx))}
                  </div>
                );
              })()}

              {activeCat === 'all' && !search.trim() && filteredItems.length > 6 && (
                <div className="mt-7 text-center">
                  <button
                    type="button"
                    onClick={() => setShowAllMenu((prev) => !prev)}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-white/16 hover:bg-white/26 border border-white/35 backdrop-blur-md text-white font-display font-bold text-xs sm:text-sm shadow-[0_10px_28px_-10px_rgba(3,10,28,0.55)] transition cursor-pointer tabular-nums"
                  >
                    {showAllMenu ? (
                      <>
                        <span>ย่อกลับไปแสดงเฉพาะจานแนะนำ</span>
                        <ChevronUp className="w-4 h-4" />
                      </>
                    ) : (
                      <>
                        <span>ดูเมนูทั้งหมด {filteredItems.length} รายการ (แยกตามหมวด)</span>
                        <ChevronDown className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {/* Editorial Highlight Section: Title Left + Total Count Right */}
        <section id="featured-menu" className="mt-14 sm:mt-16 scroll-mt-20 cv-auto">
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="font-display font-black text-xl sm:text-2xl text-white tracking-tight [text-shadow:0_2px_10px_rgba(5,16,44,0.65)]">
              จานเด็ดประจำร้าน
            </h2>
            <span className="font-numeral font-semibold text-2xl sm:text-[28px] text-white [text-shadow:0_2px_10px_rgba(5,16,44,0.65)]">
              {items.length}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {editorialPicks.map((item) => {
              const unavailable = !item.is_available;
              return (
              <button
                key={item.id}
                type="button"
                disabled={unavailable}
                onClick={() => !unavailable && setSelectedItem(item)}
                className={`relative aspect-[4/3.6] rounded-[26px] overflow-hidden bg-[#061126] ring-1 ring-white/30 shadow-[0_20px_44px_-16px_rgba(3,10,28,0.58)] text-left border-0 p-0 ${
                  unavailable ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer group'
                }`}
              >
                <DishImage
                  src={item.image_url}
                  alt={item.name}
                  className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${unavailable ? 'grayscale' : ''}`}
                />
                <div className="pill-liquid-glass absolute bottom-4 left-4 right-4 sm:right-auto sm:min-w-[250px] sm:max-w-[82%] bg-[#051229]/74 rounded-[18px] px-4 py-3.5 text-left">
                  <div className="flex items-baseline justify-between gap-4">
                    <h3 className="font-display font-bold text-sm sm:text-base text-white leading-snug">
                      {item.name}
                    </h3>
                    <span className="font-numeral font-semibold text-base sm:text-lg text-[#7DD3FC] shrink-0">
                      <span className="font-sans text-[11px] font-semibold text-[#BAE6FD]/85 mr-0.5 align-[0.14em]">
                        ฿
                      </span>
                      {Number(item.price).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-xs font-normal text-sky-100/80 mt-1">
                    {unavailable ? 'หมดชั่วคราว' : 'แตะเพื่อปรับแต่งและสั่งจานนี้'}
                  </p>
                </div>
              </button>
              );
            })}
          </div>
        </section>

        {/* Bright Coastal Sky Callout Banner + Sharp Rectangular CTA + 5-Photo Strip */}
        <section className="mt-8 sm:mt-10 rounded-[16px] bg-sailom-banner p-7 sm:p-10 text-center cv-auto">
          <h2 className="font-display font-black text-2xl sm:text-4xl text-[#FAF8EC] leading-[1.08] tracking-[-0.02em] max-w-2xl mx-auto">
            สั่งเพิ่มได้ตลอดมื้อ
            <br />
            รวมบิลเดียวที่โต๊ะของคุณ
          </h2>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleOpenBill}
              className="px-6 py-2.5 rounded-[8px] bg-[#FDE68A] hover:bg-[#FEF08A] text-[#061126] font-display font-extrabold text-xs sm:text-sm tracking-wide transition cursor-pointer tabular-nums shadow-md"
            >
              {verifiedTable
                ? `ดูออเดอร์และบิลโต๊ะ ${activeTable}`
                : 'สแกนคิวอาร์โค้ดที่โต๊ะเพื่อดูบิล'}
            </button>
            <a
              href={SAILOM_GOOGLE_REVIEW_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-2.5 rounded-[8px] bg-[#061126]/80 hover:bg-[#061126] backdrop-blur-md border border-white/30 text-white font-display font-bold text-xs sm:text-sm tracking-wide transition inline-flex items-center gap-2 shadow-md"
            >
              <Star className="w-4 h-4 fill-[#FDE68A] text-[#FDE68A]" />
              <span>ประเมินร้านบน Google Maps</span>
              <ExternalLink className="w-3.5 h-3.5 opacity-80" />
            </a>
          </div>

          {bannerStripItems.length > 0 && (
            <div className="grid grid-cols-5 gap-2 sm:gap-3 mt-8">
              {bannerStripItems.map((dish) => (
                <button
                  key={dish.id}
                  type="button"
                  disabled={!dish.is_available}
                  onClick={() => dish.is_available && setSelectedItem(dish)}
                  title={dish.is_available ? dish.name : `${dish.name} (หมดชั่วคราว)`}
                  className="aspect-[4/3] rounded-[10px] overflow-hidden bg-[#061126]/20 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <DishImage
                    src={dish.image_url}
                    alt={dish.name}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Deep-Pier Midnight Footer */}
      <footer className="bg-[#061126] text-sky-100/75 cv-auto">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 text-xs">
            <div className="space-y-2.5">
              <h4 className="font-display font-bold text-white text-sm">หมวดอาหาร</h4>
              <ul className="space-y-1.5">
                {categories.map((cat) => (
                  <li key={cat.id}>
                    <button
                      type="button"
                      onClick={() => scrollToMenu(cat.slug)}
                      className="hover:text-white transition cursor-pointer"
                    >
                      {cat.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-display font-bold text-white text-sm">บริการที่โต๊ะ</h4>
              <ul className="space-y-1.5">
                <li>
                  <button
                    type="button"
                    onClick={handleOpenBill}
                    className="hover:text-white transition cursor-pointer"
                  >
                    ติดตามสถานะอาหารและบิล
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={handleOpenCallStaff}
                    className="hover:text-white transition cursor-pointer"
                  >
                    เรียกพนักงาน
                  </button>
                </li>
                <li>
                  <a
                    href={SAILOM_GOOGLE_REVIEW_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#FDE68A] hover:text-white transition inline-flex items-center gap-1 font-medium"
                  >
                    <Star className="w-3 h-3 fill-[#FDE68A] text-[#FDE68A]" />
                    <span>ประเมินร้านบน Google Maps</span>
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-display font-bold text-white text-sm">ข้อมูลบริการ</h4>
              <ul className="space-y-1.5 text-sky-100/70">
                <li>ปรุงสดใหม่ทุกจานตามออเดอร์</li>
                <li>สั่งเพิ่มได้หลายรอบในบิลเดียว</li>
                <li>รองรับ PromptPay บัตร และเงินสด</li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-display font-bold text-white text-sm">{brandName} บางปู</h4>
              <p className="leading-relaxed text-sky-100/70 flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-sky-300 shrink-0 mt-0.5" />
                <span>บางปู สมุทรปราการ เปิดทุกวัน 11:00–22:00 น.</span>
              </p>
              <div className="flex flex-col items-start gap-2">
                <a
                  href={SAILOM_GOOGLE_REVIEW_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#FDE68A] hover:bg-[#FEF08A] text-[#061126] font-display font-bold text-xs transition"
                >
                  <Star className="w-3.5 h-3.5 fill-[#061126] text-[#061126]" />
                  <span>เขียนรีวิวให้คะแนนร้าน</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href={SAILOM_MAPS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-sky-300 hover:text-white underline underline-offset-4 font-medium"
                >
                  เปิดแผนที่ใน Google Maps
                </a>
              </div>
              <div className="mt-2 rounded-[10px] overflow-hidden border border-white/10 bg-[#0A1940]">
                <iframe
                  title="แผนที่ร้าน สายลม บางปู"
                  src={SAILOM_MAPS_EMBED}
                  className="w-full h-24 border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            </div>
          </div>

          <div className="mt-10 pt-5 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-sky-100/50">
            <a
              href={SAILOM_MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-sky-200 transition"
            >
              เส้นทางไปสายลม บางปู
            </a>
            <span className="font-display font-bold text-white/80">{brandName} © 2026</span>
            <span className="tabular-nums">
              ค่าบริการ {restaurant?.service_charge_rate ?? 10}% และภาษีมูลค่าเพิ่ม{' '}
              {restaurant?.vat_rate ?? 7}%
            </span>
          </div>
        </div>
      </footer>

      {/* Floating Bottom Cart Bar */}
      {cartCount > 0 && (
        <div className="fixed bottom-4 inset-x-0 z-40 px-4">
          <div className="max-w-lg mx-auto">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="w-full bg-[#061126] hover:bg-[#0D1F4D] text-white px-4 py-3.5 rounded-[14px] flex items-center justify-between shadow-2xl border border-sky-400/30 transition cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="min-w-[30px] h-7 px-2 rounded-[8px] bg-[#FDE68A] text-[#061126] flex items-center justify-center font-display font-extrabold text-sm tabular-nums">
                  {cartCount}
                </span>
                <div className="text-left">
                  <span className="font-display font-bold text-sm block leading-tight">
                    ตรวจสอบตะกร้าและสั่งอาหาร
                  </span>
                  <span className="text-[11px] text-sky-200 tabular-nums">
                    {verifiedTable ? `โต๊ะ ${activeTable}` : 'สแกน QR ที่โต๊ะก่อนส่งออเดอร์'}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 font-numeral font-semibold text-lg">
                <ShoppingBag className="w-4 h-4 text-sky-300" />
                <span>฿{cartSubtotal.toLocaleString()}</span>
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
        tableCodeOverride={activeTable}
        qrTokenOverride={activeToken}
        onOrderSuccess={(order) =>
          router.push(`/bill?table=${encodeURIComponent(order?.table_code || activeTable)}`)
        }
      />

      <CallStaffModal
        isOpen={callStaffOpen}
        onClose={() => setCallStaffOpen(false)}
        tableCodeOverride={activeTable}
        qrTokenOverride={activeToken}
      />
    </div>
  );
}
