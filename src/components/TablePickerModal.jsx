'use client';

import React, { useEffect, useState } from 'react';
import { X, Users, Check, Hash } from 'lucide-react';
import { api } from '@/lib/client';
import { useTableSession } from '@/context/TableSessionContext';

export default function TablePickerModal({ isOpen, onClose, onSelected }) {
  const { tableCode, selectTable, showToast } = useTableSession();
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(false);
  const [manualCode, setManualCode] = useState('');

  useEffect(() => {
    if (!isOpen) return;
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
    return () => {
      active = false;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleChoose = async (code) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    const session = await selectTable(clean);
    if (session) {
      showToast(`เลือกโต๊ะ ${session.table.table_code} แล้ว`);
      setManualCode('');
      if (onSelected) onSelected(session.table.table_code);
      onClose();
    } else {
      showToast(`ไม่พบโต๊ะหมายเลข ${clean}`, 'error');
    }
  };

  const handleManualSubmit = (e) => {
    e.preventDefault();
    handleChoose(manualCode);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#061126]/70 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-open w-full sm:max-w-lg bg-[#FAF8EC] text-[#0D1B36] rounded-t-[20px] sm:rounded-[18px] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="px-5 py-4 border-b border-[#E4E0CC] flex items-center justify-between shrink-0 bg-white">
          <div>
            <h3 className="font-display font-extrabold text-lg leading-tight text-[#0D1B36]">
              เลือกโต๊ะที่นั่ง
            </h3>
            <p className="text-xs text-[#4B5870] mt-0.5">
              ออเดอร์ทุกจานจะถูกรวมเข้าบิลของโต๊ะที่เลือก
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="w-9 h-9 rounded-full hover:bg-[#F2EFE0] text-[#4B5870] flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div key={n} className="h-24 rounded-[12px] bg-[#E8E4D2] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {tables.map((t) => {
                const isSelected = tableCode === t.table_code;
                const statusMeta =
                  t.status === 'occupied'
                    ? { label: 'มีลูกค้า', cls: 'bg-sky-100 text-blue-900' }
                    : t.status === 'billing'
                    ? { label: 'รอเช็กบิล', cls: 'bg-amber-100 text-amber-900' }
                    : { label: 'ว่าง', cls: 'bg-emerald-100 text-emerald-900' };

                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleChoose(t.table_code)}
                    className={`p-3 rounded-[12px] text-left border transition cursor-pointer flex flex-col justify-between min-h-[92px] ${
                      isSelected
                        ? 'border-[#1D4ED8] bg-[#EEF5FF] ring-1 ring-[#1D4ED8]'
                        : 'border-[#E4E0CC] bg-white hover:border-[#94A3B8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display font-extrabold text-lg text-[#0D1B36] tabular-nums">
                        {t.table_code}
                      </span>
                      {isSelected ? (
                        <span className="w-5 h-5 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      ) : (
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-[5px] ${statusMeta.cls}`}
                        >
                          {statusMeta.label}
                        </span>
                      )}
                    </div>
                    <div className="mt-2">
                      <p className="text-[11px] text-[#4B5870] truncate">{t.zone}</p>
                      <p className="text-[11px] text-[#64748B] flex items-center gap-1 mt-0.5 tabular-nums">
                        <Users className="w-3 h-3" /> {t.seats} ที่นั่ง
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          <form onSubmit={handleManualSubmit} className="pt-4 border-t border-[#E4E0CC] space-y-2">
            <label
              htmlFor="table-manual-input"
              className="block text-xs font-semibold text-[#0D1B36]"
            >
              พิมพ์หมายเลขโต๊ะ
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Hash className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="table-manual-input"
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                  placeholder="เช่น A01, B02, VIP1"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm font-semibold uppercase text-[#0D1B36]"
                />
              </div>
              <button
                type="submit"
                className="btn-sailom px-5 py-2.5 rounded-[10px] font-display font-bold text-sm cursor-pointer shrink-0"
              >
                ยืนยันโต๊ะ
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
