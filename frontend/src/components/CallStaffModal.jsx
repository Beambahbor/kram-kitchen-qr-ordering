import React, { useState } from 'react';
import { X, BellRing, Droplets, Utensils, Receipt, UserCheck } from 'lucide-react';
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

  const sendRequest = async (requestType, label) => {
    if (sending) return;
    setSending(true);
    try {
      await api.createServiceCall({
        table_code: tableCode,
        request_type: requestType,
        note,
      });
      showToast(`ส่งคำขอ "${label}" ถึงพนักงานเรียบร้อยแล้ว`);
      setNote('');
      await refreshTableSession(tableCode);
      onClose();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-xs p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden">
        <div className="bg-blue-hero px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <BellRing className="w-5 h-5" />
            <div>
              <h3 className="font-display font-semibold text-base">เรียกพนักงาน • โต๊ะ {tableCode}</h3>
              <p className="text-xs text-sky-100">เลือกบริการที่ต้องการ พนักงานจะรีบไปดูแลครับ</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 gap-2.5">
            {QUICK_REQUESTS.map((req) => {
              const Icon = req.icon;
              return (
                <button
                  key={req.type}
                  disabled={sending}
                  onClick={() => sendRequest(req.type, req.label)}
                  className="flex items-center gap-3.5 p-3.5 rounded-2xl border border-slate-200 hover:border-blue-600 hover:bg-blue-50/60 transition text-left cursor-pointer group"
                >
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 group-hover:bg-blue-600 group-hover:text-white flex items-center justify-center transition">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="font-display font-medium text-sm text-slate-800">
                    {req.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1.5">
              ข้อความเพิ่มเติม (ถ้ามี)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น ขอเก้าอี้เด็ก 1 ตัว"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-blue-600 outline-none text-sm"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
