'use client';

import React, { useState, useEffect } from 'react';
import { X, Droplets, Utensils, Receipt, UserCheck, ChevronRight } from 'lucide-react';
import { api } from '@/lib/client';
import { useTableSession } from '@/context/TableSessionContext';
import { useBodyScrollLock } from '@/lib/useBodyScrollLock';

const QUICK_REQUESTS = [
  { type: 'refill_water', label: 'เติมน้ำดื่มและน้ำแข็ง', icon: Droplets },
  { type: 'utensils', label: 'ขอช้อนส้อม จานแบ่ง หรือทิชชู่', icon: Utensils },
  { type: 'call_staff', label: 'เรียกพนักงานมาที่โต๊ะ', icon: UserCheck },
  { type: 'check_bill', label: 'ขอเช็กบิลที่โต๊ะ', icon: Receipt },
];

export default function CallStaffModal({ isOpen, onClose, tableCodeOverride, qrTokenOverride }) {
  const { tableCode, qrToken, showToast, refreshTableSession, invalidateTableSession } =
    useTableSession();
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);

  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !sending) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, sending, onClose]);

  if (!isOpen) return null;

  const activeTable = (tableCodeOverride || tableCode || '').trim().toUpperCase();
  const activeToken = (qrTokenOverride || qrToken || '').trim().toUpperCase();

  const sendRequest = async (requestType, label) => {
    if (sending || !activeTable || !activeToken) return;
    setSending(true);
    try {
      await api.createServiceCall({
        table_code: activeTable,
        qr_token: activeToken,
        request_type: requestType,
        note,
      });
      showToast(`แจ้งพนักงานแล้ว (${label})`);
      setNote('');
      await refreshTableSession(activeTable, activeToken);
      onClose();
    } catch (err) {
      if (err?.status === 403) {
        invalidateTableSession(err.message);
        onClose();
      }
      showToast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`เรียกพนักงานโต๊ะ ${activeTable}`}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#061126]/70 sm:p-4"
      onClick={() => {
        if (!sending) onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-open w-full sm:max-w-md bg-[#FAF8EC] text-[#0D1B36] rounded-t-[20px] sm:rounded-[18px] shadow-2xl overflow-hidden max-h-[88dvh] flex flex-col"
      >
        <div className="px-5 py-4 border-b border-[#E4E0CC] bg-white flex items-center justify-between shrink-0">
          <div>
            <h3 className="font-display font-extrabold text-lg text-[#0D1B36] tabular-nums">
              เรียกพนักงานโต๊ะ {activeTable}
            </h3>
            <p className="text-xs text-[#4B5870] mt-0.5">
              แตะเลือกสิ่งที่ต้องการได้เลย
            </p>
          </div>
          <button
            type="button"
            disabled={sending}
            onClick={() => {
              if (!sending) onClose();
            }}
            aria-label="ปิดหน้าต่าง"
            className="w-9 h-9 rounded-full hover:bg-[#F2EFE0] text-[#4B5870] flex items-center justify-center cursor-pointer disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto overscroll-contain">
          <div className="divide-y divide-[#EFECE0] border border-[#E4E0CC] rounded-[12px] overflow-hidden bg-white">
            {QUICK_REQUESTS.map((req) => {
              const Icon = req.icon;
              return (
                <button
                  key={req.type}
                  type="button"
                  disabled={sending}
                  onClick={() => sendRequest(req.type, req.label)}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3.5 bg-white hover:bg-[#EEF5FF] transition text-left cursor-pointer group disabled:opacity-50"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-[10px] bg-[#EEF5FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="font-display font-semibold text-sm text-[#0D1B36]">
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
              className="block text-xs font-semibold text-[#4B5870] mb-1.5"
            >
              ข้อความเพิ่มเติม
            </label>
            <input
              id="staff-call-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น ขอเก้าอี้เด็ก 1 ตัว"
              className="w-full px-3.5 py-2.5 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36] placeholder:text-[#94A3B8]"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
