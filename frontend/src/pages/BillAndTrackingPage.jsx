import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  ChefHat,
  BellRing,
  CheckCircle2,
  CreditCard,
  Plus,
  ChevronDown,
} from 'lucide-react';
import { useTableSession } from '../context/TableSessionContext';
import PaymentModal from '../components/PaymentModal';
import CallStaffModal from '../components/CallStaffModal';
import TablePickerModal from '../components/TablePickerModal';

const STATUS_STEPS = [
  { key: 'received', label: 'รับออเดอร์' },
  { key: 'preparing', label: 'กำลังปรุง' },
  { key: 'ready', label: 'พร้อมเสิร์ฟ' },
  { key: 'served', label: 'เสิร์ฟแล้ว' },
];

function getStepIndex(status) {
  const idx = STATUS_STEPS.findIndex((s) => s.key === status);
  return idx === -1 ? 0 : idx;
}

export default function BillAndTrackingPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { restaurant, tableCode, tableSession, selectTable, refreshTableSession } = useTableSession();
  const [payOpen, setPayOpen] = useState(false);
  const [callOpen, setCallOpen] = useState(false);
  const [tablePickerOpen, setTablePickerOpen] = useState(false);

  const activeTable = tableCode || 'A01';

  useEffect(() => {
    const fromUrl = searchParams.get('table');
    if (fromUrl && fromUrl.toUpperCase() !== tableCode) {
      selectTable(fromUrl);
    }
  }, [searchParams, tableCode, selectTable]);

  useEffect(() => {
    refreshTableSession(activeTable);
    const interval = setInterval(() => {
      refreshTableSession(activeTable);
    }, 5000);
    return () => clearInterval(interval);
  }, [activeTable, refreshTableSession]);

  const orders = tableSession?.orders || [];
  const summary = tableSession?.summary || {
    subtotal: 0,
    service_charge: 0,
    vat_amount: 0,
    total_amount: 0,
    unpaid_total: 0,
    is_fully_paid: false,
  };

  return (
    <div className="min-h-screen bg-kram-flow text-white pb-28">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0B2259]/80 backdrop-blur-md border-b border-white/10">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate(`/?table=${activeTable}`)}
              aria-label="กลับหน้าเมนู"
              className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display font-extrabold text-base sm:text-lg text-white truncate">
                ออเดอร์ & บิล · โต๊ะ {activeTable}
              </h1>
              <p className="text-xs text-sky-200 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                อัปเดตสถานะครัวอัตโนมัติทุก 5 วินาที
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCallOpen(true)}
              className="h-9 px-3 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-display font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">เรียกพนักงาน</span>
            </button>
            <button
              type="button"
              onClick={() => setTablePickerOpen(true)}
              className="h-9 px-3.5 rounded-full bg-white text-[#0F172A] hover:bg-sky-50 text-xs font-display font-bold flex items-center gap-1 transition cursor-pointer tabular-nums"
            >
              <span>โต๊ะ {activeTable}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#1D4ED8]" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {orders.length === 0 ? (
          <div className="card-cream rounded-3xl p-10 text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-sky-100 text-[#1D4ED8] flex items-center justify-center mx-auto">
              <ChefHat className="w-8 h-8" />
            </div>
            <div>
              <h2 className="font-display font-extrabold text-xl text-[#0F172A]">
                ยังไม่มีออเดอร์สำหรับโต๊ะ {activeTable}
              </h2>
              <p className="text-sm text-[#475569] mt-1">
                กลับไปเลือกเมนูอร่อยๆ จากหน้าเมนูแล้วส่งเข้าครัวได้เลยครับ
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate(`/?table=${activeTable}`)}
              className="btn-kram-flow px-6 py-3 rounded-full font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              กลับไปสั่งอาหาร
            </button>
          </div>
        ) : (
          <>
            {/* Order Rounds */}
            <div className="space-y-4">
              {orders.map((order) => {
                const currentIdx = getStepIndex(order.order_status);
                return (
                  <div key={order.id} className="card-cream rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-3 py-1 rounded-full btn-kram-flow font-display font-bold text-xs tabular-nums">
                          รอบที่ {order.round_number}
                        </span>
                        <span className="font-display font-bold text-sm text-[#0F172A] tabular-nums">
                          {order.order_code}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 text-xs">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-bold ${
                            order.payment_status === 'paid'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {order.payment_status === 'paid' ? 'ชำระแล้ว' : 'รอชำระเงิน'}
                        </span>
                        <span className="text-[#64748B] flex items-center gap-1 tabular-nums">
                          <Clock className="w-3.5 h-3.5" />
                          {order.created_at?.slice(11, 16)}
                        </span>
                      </div>
                    </div>

                    {/* Progress Stepper */}
                    <div className="grid grid-cols-4 gap-2 pt-1">
                      {STATUS_STEPS.map((step, idx) => {
                        const done = idx <= currentIdx;
                        return (
                          <div key={step.key} className="text-center">
                            <div
                              className={`h-2 rounded-full mb-1.5 transition-all ${
                                done ? 'bg-kram-flow-bright' : 'bg-[#E2DEC8]'
                              }`}
                            />
                            <span
                              className={`text-[11px] font-display ${
                                done ? 'font-bold text-[#1D4ED8]' : 'font-medium text-[#94A3B8]'
                              }`}
                            >
                              {step.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Items list */}
                    <div className="divide-y divide-[#EAE6D1] border-t border-[#EAE6D1] pt-1">
                      {order.items.map((it) => (
                        <div key={it.id} className="py-2.5 flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#0F172A]">
                              <span className="font-display font-extrabold text-[#1D4ED8] mr-1.5 tabular-nums">
                                {it.quantity}×
                              </span>
                              {it.item_name}
                            </p>
                            {it.selected_options?.length > 0 && (
                              <p className="text-xs text-[#64748B] mt-0.5">
                                {it.selected_options.map((o) => o.label).join(' · ')}
                              </p>
                            )}
                            {it.item_note && (
                              <p className="text-xs text-[#1D4ED8] mt-0.5">
                                หมายเหตุ: {it.item_note}
                              </p>
                            )}
                          </div>
                          <span className="font-display font-bold text-sm text-[#0F172A] shrink-0 tabular-nums">
                            ฿{(it.unit_price * it.quantity).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Consolidated Table Bill Card */}
            <div className="card-cream rounded-2xl p-5 space-y-3.5">
              <h3 className="font-display font-extrabold text-lg text-[#0F172A]">
                สรุปบิลรวม · โต๊ะ {activeTable}
              </h3>
              <div className="space-y-1.5 text-sm tabular-nums">
                <div className="flex justify-between text-[#334155]">
                  <span>รวมค่าอาหาร ({orders.length} รอบ)</span>
                  <span>
                    ฿{summary.subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between text-[#64748B] text-xs">
                  <span>Service Charge ({restaurant?.service_charge_rate ?? 10}%)</span>
                  <span>
                    ฿{summary.service_charge.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between text-[#64748B] text-xs">
                  <span>VAT ({restaurant?.vat_rate ?? 7}%)</span>
                  <span>
                    ฿{summary.vat_amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between font-display font-extrabold text-xl text-[#0F172A] pt-3 border-t border-[#E2DEC8]">
                  <span>ยอดสุทธิทั้งหมด</span>
                  <span className="text-[#1D4ED8]">
                    ฿{summary.total_amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {summary.is_fully_paid && (
                <div className="p-3.5 rounded-2xl bg-emerald-100 border border-emerald-300 text-emerald-900 text-sm font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                  ชำระเงินครบเรียบร้อยแล้ว ขอบคุณที่ใช้บริการครับ! (สามารถสั่งเพิ่มได้หากต้องการ)
                </div>
              )}
            </div>
          </>
        )}
      </main>

      {/* Bottom Sticky Action Bar */}
      {orders.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 z-30 bg-[#040E1F]/92 backdrop-blur-md border-t border-white/15 px-4 py-3">
          <div className="max-w-3xl mx-auto flex gap-2.5">
            <button
              type="button"
              onClick={() => navigate(`/?table=${activeTable}`)}
              className="px-4 py-3 rounded-full bg-white text-[#0F172A] font-display font-bold text-sm hover:bg-sky-50 flex items-center gap-1.5 transition cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              สั่งเพิ่ม
            </button>
            {summary.unpaid_total > 0 && (
              <button
                type="button"
                onClick={() => setPayOpen(true)}
                className="flex-1 btn-kram-flow px-5 py-3 rounded-full font-display font-bold text-sm flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4" />
                  เช็กบิล / ชำระเงิน
                </span>
                <span className="tabular-nums font-extrabold">
                  ฿{summary.unpaid_total.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      <PaymentModal
        isOpen={payOpen}
        onClose={() => setPayOpen(false)}
        unpaidTotal={summary.unpaid_total}
      />

      <CallStaffModal isOpen={callOpen} onClose={() => setCallOpen(false)} />

      <TablePickerModal
        isOpen={tablePickerOpen}
        onClose={() => setTablePickerOpen(false)}
        onSelected={(code) => navigate(`/bill?table=${code}`, { replace: true })}
      />
    </div>
  );
}
