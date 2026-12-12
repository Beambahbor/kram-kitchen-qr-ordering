import React, { useEffect, useState } from 'react';
import { X, Users, Check, Hash } from 'lucide-react';
import { api } from '../api/client';
import { useTableSession } from '../context/TableSessionContext';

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
      showToast(`เลือกโต๊ะ ${session.table.table_code} (${session.table.zone}) แล้ว`);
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#040E1F]/70 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up w-full sm:max-w-lg bg-[#FDFCEB] text-[#0F172A] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        {/* Flowing Blue Header */}
        <div className="bg-kram-flow px-5 py-4 text-white flex items-center justify-between shrink-0">
          <div>
            <h3 className="font-display font-bold text-lg leading-tight">
              เลือกโต๊ะที่นั่งของคุณ
            </h3>
            <p className="text-xs text-sky-100 mt-0.5">
              แตะเลือกหมายเลขโต๊ะเพื่อสั่งอาหารและรวมบิลในโต๊ะเดียวกัน
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tables Grid */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div key={n} className="h-24 rounded-2xl bg-[#E8E6D5] animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {tables.map((t) => {
                const isSelected = tableCode === t.table_code;
                const statusMeta =
                  t.status === 'occupied'
                    ? { label: 'กำลังทาน', cls: 'bg-sky-100 text-blue-800' }
                    : t.status === 'billing'
                    ? { label: 'รอเช็กบิล', cls: 'bg-amber-100 text-amber-800' }
                    : { label: 'ว่าง', cls: 'bg-emerald-100 text-emerald-800' };

                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleChoose(t.table_code)}
                    className={`p-3 rounded-2xl text-left border-2 transition cursor-pointer flex flex-col justify-between min-h-[96px] ${
                      isSelected
                        ? 'border-[#1D4ED8] bg-[#EFF6FF] shadow-md'
                        : 'border-[#E7E4D0] bg-white hover:border-[#38BDF8]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display font-extrabold text-lg text-[#0F172A] tabular-nums">
                        {t.table_code}
                      </span>
                      {isSelected ? (
                        <span className="w-5 h-5 rounded-full bg-[#1D4ED8] text-white flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      ) : (
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full ${statusMeta.cls}`}
                        >
                          {statusMeta.label}
                        </span>
                      )}
                    </div>
                    <div className="mt-2">
                      <p className="text-[11px] text-[#475569] truncate">{t.zone}</p>
                      <p className="text-[11px] text-[#64748B] flex items-center gap-1 mt-0.5 tabular-nums">
                        <Users className="w-3 h-3" /> {t.seats} ที่นั่ง
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Quick Manual Entry */}
          <form onSubmit={handleManualSubmit} className="pt-4 border-t border-[#E7E4D0] space-y-2">
            <label
              htmlFor="table-manual-input"
              className="block text-xs font-semibold text-[#334155]"
            >
              หรือพิมพ์หมายเลขโต๊ะ (เช่น A01, B02, VIP1)
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Hash className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="table-manual-input"
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value.toUpperCase())}
                  placeholder="กรอกเลขโต๊ะ..."
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-white border border-[#D8D4BC] focus:border-[#1D4ED8] outline-none text-sm font-semibold uppercase text-[#0F172A]"
                />
              </div>
              <button
                type="submit"
                className="btn-kram-flow px-5 py-2.5 rounded-xl font-display font-bold text-sm cursor-pointer shrink-0"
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
