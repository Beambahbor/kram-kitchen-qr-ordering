import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  ChefHat,
  BellRing,
  CheckCircle2,
  CreditCard,
  PlusCircle,
  RefreshCw,
} from 'lucide-react';
import { useTableSession } from '../context/TableSessionContext';
import PaymentModal from '../components/PaymentModal';
import CallStaffModal from '../components/CallStaffModal';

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

  useEffect(() => {
    const fromUrl = searchParams.get('table');
    if (fromUrl && fromUrl.toUpperCase() !== tableCode) {
      selectTable(fromUrl);
    } else if (!fromUrl && !tableCode) {
      navigate('/', { replace: true });
    }
  }, [searchParams, tableCode, selectTable, navigate]);

  // Auto-poll every 5 seconds for live kitchen status
  useEffect(() => {
    if (!tableCode) return;
    refreshTableSession(tableCode);
    const interval = setInterval(() => {
      refreshTableSession(tableCode);
    }, 5000);
    return () => clearInterval(interval);
  }, [tableCode, refreshTableSession]);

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
    <div className="min-h-screen bg-slate-50 pb-28">
      {/* Header */}
      <header className="bg-blue-hero text-white sticky top-0 z-30 shadow-md">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(`/menu?table=${tableCode}`)}
              className="p-2 rounded-xl bg-white/15 hover:bg-white/25 transition cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="font-display font-bold text-lg">สถานะออเดอร์ & บิลโต๊ะ {tableCode}</h1>
              <p className="text-xs text-sky-100 flex items-center gap-1">
                <RefreshCw className="w-3 h-3" /> อัปเดตสถานะครัวอัตโนมัติทุก 5 วินาที
              </p>
            </div>
          </div>

          <button
            onClick={() => setCallOpen(true)}
            className="px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-xs font-display font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <BellRing className="w-4 h-4" />
            เรียกพนักงาน
          </button>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {orders.length === 0 ? (
          <div className="card-white rounded-2xl p-10 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
              <ChefHat className="w-8 h-8" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg text-slate-900">
                ยังไม่มีออเดอร์สำหรับโต๊ะ {tableCode}
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                กลับไปเลือกเมนูอร่อยๆ จากหน้าเมนูแล้วส่งเข้าครัวได้เลยครับ
              </p>
            </div>
            <button
              onClick={() => navigate(`/menu?table=${tableCode}`)}
              className="btn-blue-gradient px-6 py-3 rounded-xl font-display font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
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
                  <div key={order.id} className="card-white rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="px-3 py-1 rounded-full bg-blue-hero text-white font-display font-bold text-xs">
                          รอบที่ {order.round_number}
                        </span>
                        <span className="font-display font-semibold text-sm text-slate-800">
                          {order.order_code}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-semibold ${
                            order.payment_status === 'paid'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {order.payment_status === 'paid' ? 'ชำระแล้ว' : 'รอชำระเงิน'}
                        </span>
                        <span className="text-slate-400 flex items-center gap-1">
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
                                done ? 'bg-blue-hero' : 'bg-slate-200'
                              }`}
                            />
                            <span
                              className={`text-[11px] font-display font-semibold ${
                                done ? 'text-blue-700' : 'text-slate-400'
                              }`}
                            >
                              {step.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Items list */}
                    <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2">
                      {order.items.map((it) => (
                        <div key={it.id} className="py-2.5 flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-800">
                              <span className="font-display font-bold text-blue-700 mr-1.5">
                                {it.quantity}x
                              </span>
                              {it.item_name}
                            </p>
                            {it.selected_options?.length > 0 && (
                              <p className="text-xs text-slate-400 mt-0.5">
                                {it.selected_options.map((o) => o.label).join(' • ')}
                              </p>
                            )}
                            {it.item_note && (
                              <p className="text-xs text-blue-600 mt-0.5">โน้ต: {it.item_note}</p>
                            )}
                          </div>
                          <span className="font-display font-semibold text-sm text-slate-700 shrink-0">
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
            <div className="card-white rounded-2xl p-5 space-y-3">
              <h3 className="font-display font-bold text-base text-slate-900">
                สรุปบิลรวมทั้งหมด • โต๊ะ {tableCode}
              </h3>
              <div className="space-y-1.5 text-sm tabular-nums">
                <div className="flex justify-between text-slate-700">
                  <span>รวมค่าอาหาร ({orders.length} รอบ)</span>
                  <span>฿{summary.subtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between text-slate-600 text-xs">
                  <span>Service Charge ({restaurant?.service_charge_rate ?? 10}%)</span>
                  <span>
                    ฿{summary.service_charge.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600 text-xs">
                  <span>VAT ({restaurant?.vat_rate ?? 7}%)</span>
                  <span>
                    ฿{summary.vat_amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between font-display font-bold text-lg text-slate-900 pt-3 border-t border-slate-100">
                  <span>ยอดสุทธิทั้งหมด</span>
                  <span className="text-blue-700">
                    ฿{summary.total_amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {summary.is_fully_paid && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  ชำระเงินครบเรียบร้อยแล้ว ขอบคุณที่ใช้บริการครับ! (สามารถสั่งเพิ่มได้หากต้องการ)
                </div>
              )}
            </div>
          </>
        )}
      </main>

      {/* Bottom Sticky Action Bar */}
      {orders.length > 0 && (
        <div className="fixed bottom-4 inset-x-0 z-30 px-4">
          <div className="max-w-3xl mx-auto flex gap-3">
            <button
              onClick={() => navigate(`/menu?table=${tableCode}`)}
              className="px-5 py-3.5 rounded-2xl bg-white border border-blue-200 text-blue-800 font-display font-semibold text-sm shadow-lg hover:bg-blue-50 flex items-center gap-2 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              สั่งอาหารเพิ่ม
            </button>
            {summary.unpaid_total > 0 && (
              <button
                onClick={() => setPayOpen(true)}
                className="flex-1 btn-blue-gradient px-5 py-3.5 rounded-2xl font-display font-bold text-sm flex items-center justify-between shadow-xl cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <CreditCard className="w-5 h-5" />
                  เช็กบิล / ชำระเงิน
                </span>
                <span>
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
    </div>
  );
}
