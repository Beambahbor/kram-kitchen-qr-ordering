'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Clock,
  ChefHat,
  BellRing,
  CheckCircle2,
  CreditCard,
  Plus,
  QrCode,
  RefreshCw,
  Star,
  ExternalLink,
  Printer,
} from 'lucide-react';
import { useTableSession } from '@/context/TableSessionContext';
import { SAILOM_GOOGLE_REVIEW_URL } from '@/lib/links';
import { formatThaiTime } from '@/lib/time';
import PaymentModal from '@/components/PaymentModal';
import CallStaffModal from '@/components/CallStaffModal';
import CoastalBeachBackdrop from '@/components/CoastalBeachBackdrop';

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
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    restaurant,
    tableCode,
    qrToken,
    isTableVerified,
    hydrated,
    tableSession,
    sessionLoading,
    tableError,
    sessionCompleted,
    bindTableFromQr,
    refreshTableSession,
  } = useTableSession();
  const [payOpen, setPayOpen] = useState(false);
  const [callOpen, setCallOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const urlTable = searchParams.get('table')?.trim().toUpperCase() || '';
  const urlToken = searchParams.get('token')?.trim().toUpperCase() || '';
  const activeTable = urlTable || tableCode || '';
  const activeToken = urlToken || qrToken || '';
  const verifiedTable = Boolean(
    isTableVerified && activeTable && activeToken && activeTable === tableCode
  );

  useEffect(() => {
    if (urlTable && urlToken && (urlTable !== tableCode || urlToken !== qrToken)) {
      bindTableFromQr(urlTable, urlToken);
    }
  }, [urlTable, urlToken, tableCode, qrToken, bindTableFromQr]);

  useEffect(() => {
    if (!activeTable || !activeToken || !isTableVerified) return;
    let active = true;
    let lastRefresh = 0;
    const triggerRefresh = () => {
      const now = Date.now();
      if (!active || document.hidden || now - lastRefresh < 3000) return;
      lastRefresh = now;
      refreshTableSession(activeTable, activeToken);
    };

    const interval = setInterval(triggerRefresh, 6000);
    document.addEventListener('visibilitychange', triggerRefresh);
    window.addEventListener('focus', triggerRefresh);

    return () => {
      active = false;
      clearInterval(interval);
      document.removeEventListener('visibilitychange', triggerRefresh);
      window.removeEventListener('focus', triggerRefresh);
    };
  }, [activeTable, activeToken, isTableVerified, refreshTableSession]);

  const handleManualRefresh = async () => {
    if (!activeTable || !activeToken) return;
    setRefreshing(true);
    try {
      await refreshTableSession(activeTable, activeToken);
    } finally {
      setRefreshing(false);
    }
  };

  const sessionMatchesTable =
    verifiedTable && tableSession?.table?.table_code === activeTable;
  const pendingQrBind = Boolean(
    urlTable && urlToken && (urlTable !== tableCode || urlToken !== qrToken)
  );
  const isInitialLoading =
    !hydrated ||
    (Boolean(activeTable && activeToken) &&
      !sessionMatchesTable &&
      !tableError &&
      (sessionLoading || pendingQrBind));
  const orders = sessionMatchesTable ? tableSession.orders || [] : [];
  const isWaitingPaymentConfirm =
    sessionMatchesTable && tableSession?.table?.status === 'billing';
  const summary = sessionMatchesTable
    ? tableSession.summary
    : {
        subtotal: 0,
        service_charge: 0,
        vat_amount: 0,
        total_amount: 0,
        unpaid_total: 0,
        is_fully_paid: false,
      };

  return (
    <div className="relative min-h-screen text-white pb-28 print:min-h-0 print:pb-0">
      <CoastalBeachBackdrop />
      <header className="sticky top-0 z-30 bg-[#0B2259]/35 backdrop-blur-md">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() =>
                router.push(verifiedTable ? `/?table=${encodeURIComponent(activeTable)}` : '/')
              }
              aria-label="กลับหน้าเมนู"
              className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/22 text-white flex items-center justify-center transition shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display font-extrabold text-base sm:text-lg text-white truncate tabular-nums">
                {verifiedTable ? `ออเดอร์และบิลโต๊ะ ${activeTable}` : 'ออเดอร์และบิลของโต๊ะ'}
              </h1>
              <p className="text-xs text-sky-100/80">อัปเดตสถานะครัวอัตโนมัติ</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {verifiedTable && (
              <>
                <button
                  type="button"
                  onClick={handleManualRefresh}
                  aria-label="รีเฟรชสถานะออเดอร์"
                  className="w-9 h-9 rounded-full bg-white/12 hover:bg-white/22 text-white flex items-center justify-center transition cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setCallOpen(true)}
                  className="h-9 px-3 rounded-full bg-white/12 hover:bg-white/22 text-white text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">เรียกพนักงาน</span>
                </button>
              </>
            )}
            <span className="h-9 px-3.5 rounded-full bg-white text-[#0D1B36] text-xs font-display font-bold flex items-center gap-1.5 tabular-nums">
              <QrCode className="w-3.5 h-3.5 text-[#1D4ED8]" />
              <span>{verifiedTable ? `โต๊ะ ${activeTable}` : 'สแกน QR ที่โต๊ะ'}</span>
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-5">
        {!verifiedTable && !isInitialLoading ? (
          sessionCompleted ? (
            <div className="card-shell rounded-[16px] p-10 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div>
                <h2 className="font-display font-extrabold text-xl text-[#0D1B36]">
                  ชำระเงินและปิดบิลเรียบร้อย
                </h2>
                <p className="text-sm text-[#4B5870] mt-1.5 max-w-md mx-auto leading-relaxed">
                  ขอบคุณที่ใช้บริการร้านสายลม บางปู ครับ หากต้องการสั่งอาหารเพิ่มเติม กรุณาขอใบคิวอาร์โค้ดใหม่จากพนักงาน
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
                <a
                  href={SAILOM_GOOGLE_REVIEW_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto px-5 py-2.5 rounded-[10px] bg-[#FDE68A] hover:bg-[#FEF08A] text-[#061126] font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 transition"
                >
                  <Star className="w-4 h-4 fill-[#061126] text-[#061126]" />
                  <span>ประเมินร้านบน Google Maps</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  type="button"
                  onClick={() => router.push('/')}
                  className="w-full sm:w-auto btn-sailom px-6 py-2.5 rounded-[10px] font-display font-bold text-sm cursor-pointer"
                >
                  กลับหน้าดูเมนูอาหาร
                </button>
              </div>
            </div>
          ) : (
            <div className="card-shell rounded-[16px] p-10 text-center space-y-4">
              <div className="w-14 h-14 rounded-[14px] bg-[#EFECE0] text-[#0D1B36] flex items-center justify-center mx-auto">
                <QrCode className="w-7 h-7" />
              </div>
              <div>
                <h2 className="font-display font-extrabold text-xl text-[#0D1B36]">
                  {tableError ? 'คิวอาร์โค้ดหมดอายุหรือไม่ถูกต้อง' : 'กรุณาสแกนคิวอาร์โค้ดประจำโต๊ะ'}
                </h2>
                <p className="text-sm text-[#4B5870] mt-1.5 max-w-md mx-auto leading-relaxed">
                  {tableError ||
                    'เพื่อความปลอดภัยและป้องกันการสั่งอาหารผิดโต๊ะ กรุณาสแกนใบคิวอาร์โค้ดที่พนักงานพิมพ์ให้ที่โต๊ะของคุณครับ'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => router.push('/')}
                className="btn-sailom px-6 py-2.5 rounded-[10px] font-display font-bold text-sm cursor-pointer"
              >
                กลับหน้าดูเมนูอาหาร
              </button>
            </div>
          )
        ) : isInitialLoading ? (
          <div className="space-y-4">
            {[1, 2].map((n) => (
              <div key={n} className="card-shell rounded-[14px] p-5 space-y-3 animate-pulse">
                <div className="h-5 w-40 rounded bg-[#E4E0CC]" />
                <div className="grid grid-cols-4 gap-2">
                  {[1, 2, 3, 4].map((s) => (
                    <div key={s} className="h-2 rounded-full bg-[#E4E0CC]" />
                  ))}
                </div>
                <div className="h-14 rounded bg-[#EFECE0]" />
              </div>
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="card-shell rounded-[16px] p-10 text-center space-y-4">
            <div className="w-14 h-14 rounded-[14px] bg-[#EFECE0] text-[#0D1B36] flex items-center justify-center mx-auto">
              <ChefHat className="w-7 h-7" />
            </div>
            <div>
              <h2 className="font-display font-extrabold text-xl text-[#0D1B36]">
                ยังไม่มีออเดอร์สำหรับโต๊ะ {activeTable}
              </h2>
              <p className="text-sm text-[#4B5870] mt-1">
                เลือกเมนูอาหารจากหน้าร้านแล้วส่งเข้าครัวได้เลย
              </p>
            </div>
            <button
              type="button"
              onClick={() => router.push(`/?table=${encodeURIComponent(activeTable)}`)}
              className="btn-sailom px-6 py-3 rounded-[10px] font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              เลือกเมนูอาหาร
            </button>
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {orders.map((order) => {
                const currentIdx = getStepIndex(order.order_status);
                return (
                  <div key={order.id} className="card-shell rounded-[14px] p-5 space-y-4">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="px-2.5 py-1 rounded-[6px] bg-[#0D1F4D] text-white font-display font-bold text-xs tabular-nums">
                          รอบที่ {order.round_number}
                        </span>
                        <span className="font-display font-bold text-sm text-[#0D1B36] tabular-nums">
                          {order.order_code}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        <span
                          className={`px-2.5 py-0.5 rounded-[6px] font-semibold ${
                            order.payment_status === 'paid'
                              ? 'bg-emerald-100 text-emerald-900'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {order.payment_status === 'paid' ? 'ชำระแล้ว' : 'รอชำระเงิน'}
                        </span>
                        <span className="text-[#4B5870] flex items-center gap-1 tabular-nums">
                          <Clock className="w-3.5 h-3.5" />
                          {formatThaiTime(order.created_at)}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2 pt-1">
                      {STATUS_STEPS.map((step, idx) => {
                        const done = idx <= currentIdx;
                        return (
                          <div key={step.key} className="text-center">
                            <div
                              className={`h-1.5 rounded-full mb-1.5 ${
                                done ? 'bg-[#1D4ED8]' : 'bg-[#E4E0CC]'
                              }`}
                            />
                            <span
                              className={`text-[11px] font-display ${
                                done ? 'font-bold text-[#0D1B36]' : 'font-normal text-[#94A3B8]'
                              }`}
                            >
                              {step.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="divide-y divide-[#EAE6D1] border-t border-[#EAE6D1] pt-1">
                      {(order.items || []).map((it) => (
                        <div key={it.id} className="py-2.5 flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#0D1B36]">
                              <span className="font-display font-extrabold text-[#1D4ED8] mr-1.5 tabular-nums">
                                {it.quantity}×
                              </span>
                              {it.item_name}
                            </p>
                            {it.selected_options?.length > 0 && (
                              <p className="text-xs text-[#4B5870] mt-0.5">
                                {it.selected_options.map((o) => o.label).join(', ')}
                              </p>
                            )}
                            {it.item_note && (
                              <p className="text-xs text-[#1D4ED8] mt-0.5">
                                หมายเหตุ: {it.item_note}
                              </p>
                            )}
                          </div>
                          <span className="font-display font-bold text-sm text-[#0D1B36] shrink-0 tabular-nums">
                            ฿{(it.unit_price * it.quantity).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>

                    {order.customer_note && (
                      <p className="text-xs bg-sky-50 text-blue-900 font-medium px-3 py-2 rounded-[8px]">
                        โน้ตถึงครัว: {order.customer_note}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="card-shell rounded-[14px] p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display font-extrabold text-lg text-[#0D1B36]">
                  สรุปบิลรวมโต๊ะ {activeTable}
                </h3>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="print:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#EFECE0] hover:bg-[#E4E0CC] text-[#0D1B36] font-display font-bold text-xs transition cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>พิมพ์ใบเสร็จ</span>
                </button>
              </div>
              <div className="space-y-1.5 text-sm tabular-nums">
                <div className="flex justify-between text-[#0D1B36]">
                  <span>รวมค่าอาหาร ({orders.length} รอบ)</span>
                  <span>฿{Math.ceil(summary.subtotal).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-[#4B5870] text-xs">
                  <span>ค่าบริการ ({restaurant?.service_charge_rate ?? 10}%)</span>
                  <span>฿{Math.ceil(summary.service_charge).toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-[#4B5870] text-xs">
                  <span>ภาษีมูลค่าเพิ่ม ({restaurant?.vat_rate ?? 7}%)</span>
                  <span>฿{Math.ceil(summary.vat_amount).toLocaleString()}</span>
                </div>
                <div className="flex justify-between font-display font-extrabold text-xl text-[#0D1B36] pt-3 border-t border-[#E4E0CC]">
                  <span>ยอดสุทธิทั้งหมด</span>
                  <span>฿{Math.ceil(summary.total_amount).toLocaleString()}</span>
                </div>
              </div>

              {isWaitingPaymentConfirm && summary.unpaid_total > 0 && (
                <div className="p-3.5 rounded-[10px] bg-amber-100 border border-amber-300 text-amber-950 text-sm font-semibold flex items-center gap-2">
                  <Clock className="w-5 h-5 text-amber-700 shrink-0" />
                  แจ้งชำระเงินแล้ว — กำลังรอพนักงานตรวจสอบยอดและปิดบิลให้ครับ
                </div>
              )}

              {summary.is_fully_paid && (
                <div className="p-3.5 rounded-[10px] bg-emerald-100 border border-emerald-300 text-emerald-900 text-sm font-semibold flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
                  ชำระเงินครบเรียบร้อยแล้ว ขอบคุณที่ใช้บริการครับ
                </div>
              )}
            </div>

            <div className="print:hidden card-liquid-glass rounded-[24px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-white font-display font-extrabold text-sm drop-shadow-[0_1px_2px_rgba(3,10,28,0.45)]">
                  <Star className="w-4 h-4 fill-[#FDE68A] text-[#FDE68A]" />
                  <span>ประทับใจอาหารและบรรยากาศไหมครับ?</span>
                </div>
                <p className="text-xs font-medium text-white/85">
                  ฝากให้คะแนนและรีวิวร้านสายลม บางปู บน Google Maps เพื่อเป็นกำลังใจให้ทีมงาน
                </p>
              </div>
              <a
                href={SAILOM_GOOGLE_REVIEW_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-2.5 rounded-full bg-white hover:bg-sky-50 text-[#061533] font-display font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shrink-0 shadow-md transition"
              >
                <Star className="w-4 h-4 fill-[#061533] text-[#061533]" />
                <span>ประเมินร้านบน Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </>
        )}
      </main>

      {verifiedTable && orders.length > 0 && (
        <div className="print:hidden fixed bottom-0 inset-x-0 z-30 bg-[#061126]/95 border-t border-white/10 px-4 py-3">
          <div className="max-w-3xl mx-auto flex gap-2.5">
            <button
              type="button"
              onClick={() => router.push(`/?table=${encodeURIComponent(activeTable)}`)}
              className="px-4 py-3 rounded-[10px] bg-white text-[#0D1B36] font-display font-bold text-sm hover:bg-[#FAF8EC] flex items-center gap-1.5 transition cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              สั่งเพิ่ม
            </button>
            {summary.unpaid_total > 0 && (
              <button
                type="button"
                onClick={() => setPayOpen(true)}
                className="flex-1 bg-[#FDE68A] hover:bg-[#FEF08A] text-[#061126] px-5 py-3 rounded-[10px] font-display font-extrabold text-sm flex items-center justify-between transition cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4" />
                  ชำระเงิน
                </span>
                <span className="tabular-nums">
                  ฿{Math.ceil(summary.unpaid_total).toLocaleString()}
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
        onSuccess={() => refreshTableSession(activeTable, activeToken)}
        tableCodeOverride={activeTable}
        qrTokenOverride={activeToken}
      />

      <CallStaffModal
        isOpen={callOpen}
        onClose={() => setCallOpen(false)}
        tableCodeOverride={activeTable}
        qrTokenOverride={activeToken}
      />
    </div>
  );
}
