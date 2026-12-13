'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { X, ArrowRight } from 'lucide-react';
import { api } from '@/lib/client';
import { useTableSession } from '@/context/TableSessionContext';

const STATUS_META = {
  available: {
    label: 'ว่าง',
    dot: 'bg-[#4ADE80] shadow-[0_0_8px_rgba(74,222,128,0.75)]',
    text: 'text-emerald-200',
  },
  occupied: {
    label: 'มีลูกค้า',
    dot: 'bg-[#38BDF8] shadow-[0_0_8px_rgba(56,189,248,0.75)]',
    text: 'text-sky-200',
  },
  billing: {
    label: 'รอเช็กบิล',
    dot: 'bg-[#FDE68A] shadow-[0_0_8px_rgba(253,230,138,0.75)]',
    text: 'text-amber-200',
  },
};

export default function TablePickerModal({ isOpen, onClose, onSelected }) {
  const { tableCode, selectTable, showToast } = useTableSession();
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectingCode, setSelectingCode] = useState('');
  const [manualCode, setManualCode] = useState('');
  const [manualError, setManualError] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setManualError('');
      setSelectingCode('');
      return;
    }
    let active = true;
    setLoading(true);
    api
      .getTables()
      .then((data) => {
        if (active) setTables(data || []);
      })
      .catch(console.error)
      .finally(() => {
        if (active) setLoading(false);
      });

    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      active = false;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const groupedZones = useMemo(() => {
    const map = new Map();
    for (const t of tables) {
      const zoneName = (t.zone || 'โซนหลัก').trim();
      if (!map.has(zoneName)) map.set(zoneName, []);
      map.get(zoneName).push(t);
    }
    return Array.from(map.entries()).map(([zone, items]) => ({
      zone,
      items,
      isSpacious: items.length <= 2 || items.every((t) => Number(t.seats) >= 6),
    }));
  }, [tables]);

  if (!isOpen) return null;

  const handleChoose = async (code, fromManual = false) => {
    const clean = code.trim().toUpperCase();
    if (!clean || selectingCode) return;
    setManualError('');
    setSelectingCode(clean);
    try {
      const session = await selectTable(clean);
      if (session) {
        showToast(`เปลี่ยนเป็นโต๊ะ ${session.table.table_code} แล้ว`);
        setManualCode('');
        if (onSelected) onSelected(session.table.table_code);
        onClose();
      } else {
        const msg = `ไม่พบโต๊ะหมายเลข ${clean} ลองตรวจสอบป้ายเลขโต๊ะอีกครั้ง`;
        if (fromManual) setManualError(msg);
        showToast(`ไม่พบโต๊ะหมายเลข ${clean}`, 'error');
      }
    } finally {
      setSelectingCode('');
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    handleChoose(manualCode, true);
  };

  const currentTableObj = tables.find((t) => t.table_code === tableCode);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="table-picker-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#040D22]/34 backdrop-blur-[5px] sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-open sheet-liquid-glass w-full sm:max-w-[540px] rounded-t-[32px] sm:rounded-[30px] max-h-[88vh] flex flex-col"
      >
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-white/18 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h3
              id="table-picker-title"
              className="font-display font-extrabold text-[22px] leading-tight tracking-[-0.015em] text-white drop-shadow-[0_1px_3px_rgba(3,10,28,0.45)]"
            >
              เลือกโต๊ะที่นั่ง
            </h3>
            <p className="text-[13px] font-medium text-white/80 mt-1 leading-snug drop-shadow-[0_1px_2px_rgba(3,10,28,0.35)]">
              {currentTableObj
                ? `กำลังสั่งอาหารในนามโต๊ะ ${currentTableObj.table_code} (${currentTableObj.zone})`
                : 'แตะเลือกเลขโต๊ะตามป้ายบนโต๊ะเพื่อรวมบิลเดียวกัน'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างเลือกโต๊ะ"
            className="pill-liquid-glass w-9 h-9 -mr-1 -mt-0.5 rounded-full text-white hover:bg-white/30 flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <X className="w-4 h-4 stroke-[2.25]" />
          </button>
        </div>

        {/* Floor zones */}
        <div className="px-6 py-5 overflow-y-auto space-y-6 flex-1">
          {loading ? (
            <div className="space-y-5">
              {[4, 2].map((count, gIdx) => (
                <div key={gIdx} className="space-y-2.5">
                  <div className="h-3.5 w-24 rounded-full bg-white/20 animate-pulse" />
                  <div
                    className={`grid gap-2.5 ${
                      count === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
                    }`}
                  >
                    {Array.from({ length: count }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-[78px] rounded-[18px] tile-liquid-glass opacity-65 animate-pulse"
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            groupedZones.map(({ zone, items, isSpacious }) => (
              <section key={zone} className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2 px-0.5">
                  <h4 className="text-[13px] font-bold text-white/95 drop-shadow-[0_1px_2px_rgba(3,10,28,0.4)]">
                    {zone}
                  </h4>
                  <span className="text-[11px] font-medium text-white/70 tabular-nums">
                    {items.length} โต๊ะ
                  </span>
                </div>

                <div
                  className={`grid gap-2.5 ${
                    isSpacious ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
                  }`}
                >
                  {items.map((t) => {
                    const isSelected = tableCode === t.table_code;
                    const isPending = selectingCode === t.table_code;
                    const meta = STATUS_META[t.status] || STATUS_META.available;

                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={Boolean(selectingCode)}
                        onClick={() => handleChoose(t.table_code)}
                        aria-pressed={isSelected}
                        className={`group rounded-[18px] text-left cursor-pointer disabled:cursor-wait focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 ${
                          isSpacious
                            ? 'px-4 py-3.5 sm:flex sm:items-center sm:justify-between sm:gap-3'
                            : 'px-3.5 py-3'
                        } ${isSelected ? 'tile-liquid-glass-active' : 'tile-liquid-glass'} ${
                          isPending ? 'opacity-70 scale-[0.97]' : ''
                        }`}
                      >
                        <div
                          className={`relative z-10 flex items-baseline justify-between gap-2 ${
                            isSpacious ? 'sm:flex-col sm:items-start sm:gap-1' : ''
                          }`}
                        >
                          <span
                            className={`font-display font-extrabold tracking-[-0.02em] leading-none tabular-nums ${
                              isSpacious ? 'text-[22px]' : 'text-[20px]'
                            } ${
                              isSelected
                                ? 'text-[#061533]'
                                : 'text-white drop-shadow-[0_1px_2px_rgba(3,10,28,0.45)]'
                            }`}
                          >
                            {t.table_code}
                          </span>
                          <span
                            className={`text-[11px] font-medium tabular-nums ${
                              isSelected ? 'text-[#2C466E]' : 'text-white/75'
                            }`}
                          >
                            {t.seats} ที่นั่ง
                          </span>
                        </div>

                        <div
                          className={`relative z-10 flex items-center justify-between gap-2 ${
                            isSpacious ? 'mt-2.5 sm:mt-0 sm:flex-col sm:items-end sm:gap-0.5' : 'mt-3'
                          }`}
                        >
                          {isSelected ? (
                            <span className="text-[11px] font-bold text-[#1D4ED8]">
                              โต๊ะที่เลือกอยู่
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${meta.text}`}
                            >
                              <span
                                aria-hidden="true"
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`}
                              />
                              {meta.label}
                            </span>
                          )}

                          {!isSelected && t.order_count > 0 && (
                            <span className="text-[10px] font-semibold text-white/80 tabular-nums">
                              {t.order_count} รอบ
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))
          )}
        </div>

        {/* Direct code input glass bar */}
        <form
          onSubmit={handleManualSubmit}
          className="px-6 py-4 border-t border-white/18 bg-[#051229]/18 shrink-0 space-y-2"
        >
          <div className="flex items-center gap-2">
            <label htmlFor="table-manual-input" className="sr-only">
              พิมพ์หมายเลขโต๊ะโดยตรง
            </label>
            <input
              id="table-manual-input"
              type="text"
              value={manualCode}
              onChange={(e) => {
                setManualCode(e.target.value.toUpperCase());
                if (manualError) setManualError('');
              }}
              placeholder="หรือพิมพ์เลขโต๊ะโดยตรง เช่น A01, VIP1"
              className="flex-1 min-w-0 px-4 py-2.5 rounded-full bg-white/15 focus:bg-white/24 border border-white/30 focus:border-white/75 outline-none text-[13px] font-semibold uppercase tracking-wide text-white placeholder:normal-case placeholder:tracking-normal placeholder:font-normal placeholder:text-white/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] transition"
            />
            <button
              type="submit"
              disabled={!manualCode.trim() || Boolean(selectingCode)}
              className={`h-[42px] px-4 rounded-full font-display font-bold text-[13px] inline-flex items-center gap-1.5 transition shrink-0 ${
                manualCode.trim() && !selectingCode
                  ? 'bg-white text-[#061533] hover:bg-sky-50 cursor-pointer shadow-[0_6px_18px_-4px_rgba(3,10,28,0.45)]'
                  : 'pill-liquid-glass text-white/70 cursor-not-allowed'
              }`}
            >
              <span>ไปที่โต๊ะ</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {manualError && (
            <p role="alert" className="text-xs font-semibold text-amber-200 px-1">
              {manualError}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
