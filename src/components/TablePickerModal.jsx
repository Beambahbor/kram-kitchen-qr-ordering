'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { X, ArrowRight } from 'lucide-react';
import { api } from '@/lib/client';
import { useTableSession } from '@/context/TableSessionContext';

const STATUS_META = {
  available: {
    label: 'ว่าง',
    dot: 'bg-emerald-600',
    text: 'text-emerald-900',
  },
  occupied: {
    label: 'มีลูกค้า',
    dot: 'bg-[#1D4ED8]',
    text: 'text-[#1E3A8A]',
  },
  billing: {
    label: 'รอเช็กบิล',
    dot: 'bg-amber-600',
    text: 'text-amber-900',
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#061126]/42 backdrop-blur-[6px] sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-open sheet-liquid-glass w-full sm:max-w-[540px] rounded-t-[24px] sm:rounded-[22px] max-h-[88vh] flex flex-col"
      >
        {/* Header */}
        <div className="px-6 pt-5 pb-4 border-b border-white/45 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h3
              id="table-picker-title"
              className="font-display font-extrabold text-[22px] leading-tight tracking-[-0.015em] text-[#051229]"
            >
              เลือกโต๊ะที่นั่ง
            </h3>
            <p className="text-[13px] font-medium text-[#1E3557] mt-1 leading-snug">
              {currentTableObj
                ? `กำลังสั่งอาหารในนามโต๊ะ ${currentTableObj.table_code} (${currentTableObj.zone})`
                : 'แตะเลือกเลขโต๊ะตามป้ายบนโต๊ะเพื่อรวมบิลเดียวกัน'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างเลือกโต๊ะ"
            className="w-9 h-9 -mr-1.5 -mt-0.5 rounded-full bg-white/40 hover:bg-white/75 text-[#0F2447] flex items-center justify-center transition cursor-pointer shrink-0 ring-1 ring-white/55"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Floor zones */}
        <div className="px-6 py-5 overflow-y-auto space-y-6 flex-1">
          {loading ? (
            <div className="space-y-5">
              {[4, 2].map((count, gIdx) => (
                <div key={gIdx} className="space-y-2.5">
                  <div className="h-3.5 w-24 rounded bg-white/45 animate-pulse" />
                  <div
                    className={`grid gap-2.5 ${
                      count === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'
                    }`}
                  >
                    {Array.from({ length: count }).map((_, idx) => (
                      <div
                        key={idx}
                        className="h-[78px] rounded-[14px] bg-white/40 border border-white/50 animate-pulse"
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            groupedZones.map(({ zone, items, isSpacious }) => (
              <section key={zone} className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h4 className="text-[13px] font-bold text-[#0F264B]">{zone}</h4>
                  <span className="text-[11px] font-semibold text-[#2C466E] tabular-nums">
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
                        className={`group relative rounded-[14px] text-left transition-all duration-150 cursor-pointer disabled:cursor-wait focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-1 ${
                          isSpacious
                            ? 'px-4 py-3.5 sm:flex sm:items-center sm:justify-between sm:gap-3'
                            : 'px-3.5 py-3'
                        } ${
                          isSelected
                            ? 'bg-[#0B1F4B]/92 backdrop-blur-md text-white border border-white/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_10px_24px_-10px_rgba(4,14,38,0.55)]'
                            : t.status === 'available'
                            ? 'bg-white/62 hover:bg-white/84 text-[#051229] border border-white/75 hover:border-[#0B1F4B]/65 shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]'
                            : 'bg-sky-100/58 hover:bg-sky-100/80 text-[#051229] border border-white/75 hover:border-[#1D4ED8]/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]'
                        } ${isPending ? 'opacity-70 scale-[0.98]' : 'active:scale-[0.98]'}`}
                      >
                        <div
                          className={`flex items-baseline justify-between gap-2 ${
                            isSpacious ? 'sm:flex-col sm:items-start sm:gap-1' : ''
                          }`}
                        >
                          <span
                            className={`font-display font-extrabold tracking-[-0.02em] leading-none tabular-nums ${
                              isSpacious ? 'text-[22px]' : 'text-[20px]'
                            } ${isSelected ? 'text-white' : 'text-[#051229]'}`}
                          >
                            {t.table_code}
                          </span>
                          <span
                            className={`text-[11px] font-medium tabular-nums ${
                              isSelected ? 'text-sky-200/95' : 'text-[#284066]'
                            }`}
                          >
                            {t.seats} ที่นั่ง
                          </span>
                        </div>

                        <div
                          className={`flex items-center justify-between gap-2 ${
                            isSpacious ? 'mt-2.5 sm:mt-0 sm:flex-col sm:items-end sm:gap-0.5' : 'mt-3'
                          }`}
                        >
                          {isSelected ? (
                            <span className="text-[11px] font-semibold text-[#FDE68A]">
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
                            <span className="text-[10px] font-semibold text-[#1E3557] tabular-nums">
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

        {/* Direct code input footer */}
        <form
          onSubmit={handleManualSubmit}
          className="px-6 py-4 border-t border-white/45 bg-white/25 shrink-0 space-y-2"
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
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-[12px] bg-white/75 focus:bg-white/95 border border-white/80 focus:border-[#0B1F4B] outline-none text-[13px] font-semibold uppercase tracking-wide text-[#051229] placeholder:normal-case placeholder:tracking-normal placeholder:font-normal placeholder:text-[#3A5278] shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition"
            />
            <button
              type="submit"
              disabled={!manualCode.trim() || Boolean(selectingCode)}
              className={`h-[42px] px-4 rounded-[12px] font-display font-bold text-[13px] inline-flex items-center gap-1.5 transition shrink-0 ${
                manualCode.trim() && !selectingCode
                  ? 'bg-[#0B1F4B] hover:bg-[#1D4ED8] text-white cursor-pointer shadow-md'
                  : 'bg-white/45 text-[#2C466E] border border-white/60 cursor-not-allowed'
              }`}
            >
              <span>ไปที่โต๊ะ</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {manualError && (
            <p role="alert" className="text-xs font-semibold text-rose-800">
              {manualError}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}
