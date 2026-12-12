import React, { useState } from 'react';
import { X, Droplets, Utensils, Receipt, UserCheck, ChevronRight } from 'lucide-react';
import { api } from '../api/client';
import { useTableSession } from '../context/TableSessionContext';

const QUICK_REQUESTS = [
  { type: 'refill_water', label: 'ขอเติมน้ำดื่ม / น้ำแข็ง', icon: Droplets },
  { type: 'utensils', label: 'ขอช้อนส้อม / จานแบ่ง / ทิชชู่', icon: Utensils },
  { type: 'call_staff', label: 'เรียกพนักงานมาที่โต๊ะ', icon: UserCheck },
  { type: 'check_bill', label: 'เรียกพนักงานเช็กบิล', icon: Receipt },
];

export default function CallStaffModal({ isOpen, onClose }) {
  const { tableCode, showToast, refreshTableSession } = useTableSession();
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);

  if (!isOpen) return null;

  const activeTable = tableCode || 'A01';

  const sendRequest = async (requestType, label) => {
    if (sending) return;
    setSending(true);
    try {
      await api.createServiceCall({
        table_code: activeTable,
        request_type: requestType,
        note,
      });
      showToast(`ส่งคำขอ "${label}" โต๊ะ ${activeTable} แล้ว`);
      setNote('');
      await refreshTableSession(activeTable);
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#040E1F]/70 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up w-full sm:max-w-md bg-[#FDFCEB] text-[#0F172A] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden"
      >
        <div className="bg-kram-flow px-5 py-4 text-white flex items-center justify-between">
          <div>
            <h3 className="font-display font-bold text-lg tabular-nums">
              เรียกพนักงาน · โต๊ะ {activeTable}
            </h3>
            <p className="text-xs text-sky-100 mt-0.5">
              แตะเลือกบริการที่ต้องการ พนักงานจะรีบไปดูแลครับ
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="divide-y divide-[#EFECE0] border border-[#E2DEC8] rounded-2xl overflow-hidden bg-white">
            {QUICK_REQUESTS.map((req) => {
              const Icon = req.icon;
              return (
                <button
                  key={req.type}
                  type="button"
                  disabled={sending}
                  onClick={() => sendRequest(req.type, req.label)}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3.5 bg-white hover:bg-sky-50 transition text-left cursor-pointer group disabled:opacity-50"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-sky-100 text-[#1D4ED8] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="font-display font-semibold text-sm text-[#0F172A]">
                      {req.label}
                    </span>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#1D4ED8] transition" />
                </button>
              );
            })}
          </div>

          <div>
            <label
              htmlFor="staff-call-note"
              className="block text-xs font-semibold text-[#475569] mb-1.5"
            >
              ข้อความเพิ่มเติม (ถ้ามี)
            </label>
            <input
              id="staff-call-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น ขอเก้าอี้เด็ก 1 ตัว"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D8D4BC] focus:border-[#1D4ED8] outline-none text-sm text-[#0F172A] placeholder:text-[#94A3B8] transition"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
