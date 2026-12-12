import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { X, QrCode, CreditCard, Banknote, CheckCircle2, ShieldCheck, Clock } from 'lucide-react';
import { api } from '../api/client';
import { useTableSession } from '../context/TableSessionContext';

export default function PaymentModal({ isOpen, onClose, unpaidTotal, onSuccess }) {
  const { tableCode, refreshTableSession, showToast } = useTableSession();
  const [method, setMethod] = useState('promptpay');
  const [processing, setProcessing] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [countdown, setCountdown] = useState(300);

  const [cardNumber, setCardNumber] = useState('4532 •••• •••• 8891');
  const [cardName, setCardName] = useState('SAILOM GUEST');
  const [cardExp, setCardExp] = useState('12/28');

  useEffect(() => {
    if (!isOpen) {
      setReceipt(null);
      setCountdown(300);
      return;
    }
    const timer = setInterval(() => {
      setCountdown((c) => (c > 0 ? c - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const activeTable = tableCode || 'A01';
  const mins = String(Math.floor(countdown / 60)).padStart(2, '0');
  const secs = String(countdown % 60).padStart(2, '0');

  const handlePay = async () => {
    setProcessing(true);
    try {
      const res = await api.payTableBill(activeTable, method);
      setReceipt(res);
      await refreshTableSession(activeTable);
      showToast(
        method === 'cash'
          ? 'แจ้งพนักงานรับชำระเงินสดแล้ว'
          : 'ชำระเงินสำเร็จ ขอบคุณที่ใช้บริการครับ'
      );
      if (onSuccess) onSuccess(res);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#040E1F]/70 backdrop-blur-xs sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up w-full sm:max-w-md bg-[#FDFCEB] text-[#0F172A] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        <div className="bg-kram-flow px-5 py-4 text-white flex items-center justify-between shrink-0">
          <div>
            <h3 className="font-display font-bold text-lg tabular-nums">
              ชำระเงิน · โต๊ะ {activeTable}
            </h3>
            <p className="text-xs text-sky-100 mt-0.5">ระบบจำลองการชำระเงิน (Demo Checkout)</p>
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

        <div className="p-5 overflow-y-auto">
          {receipt ? (
            <div className="text-center py-3 space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h4 className="font-display font-extrabold text-xl text-[#0F172A]">
                  {receipt.payment_method === 'cash'
                    ? 'แจ้งพนักงานเช็กบิลเรียบร้อย'
                    : 'ชำระเงินสำเร็จ!'}
                </h4>
                <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                  เลขอ้างอิง: <span className="font-bold text-[#0F172A]">{receipt.reference_code}</span>
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-white border border-[#E7E4D0] text-sm space-y-2 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[#64748B]">โต๊ะ</span>
                  <span className="font-bold text-[#0F172A]">{receipt.table_code}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#64748B]">ช่องทาง</span>
                  <span className="font-bold text-[#0F172A]">
                    {receipt.payment_method === 'promptpay'
                      ? 'PromptPay QR'
                      : receipt.payment_method === 'credit_card'
                      ? 'บัตรเครดิต/เดบิต'
                      : 'เงินสดที่เคาน์เตอร์'}
                  </span>
                </div>
                <div className="flex justify-between pt-2.5 border-t border-[#EFECE0] font-display font-extrabold text-base">
                  <span>ยอดชำระ</span>
                  <span className="text-[#1D4ED8]">
                    ฿{Number(receipt.total_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full btn-kram-flow py-3 rounded-full font-display font-bold text-sm cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Total Box */}
              <div className="p-4 rounded-2xl bg-white border border-[#E2DEC8] flex items-center justify-between">
                <span className="text-sm font-semibold text-[#475569]">ยอดที่ต้องชำระ</span>
                <span className="font-display font-extrabold text-2xl text-[#1D4ED8] tabular-nums">
                  ฿{Number(unpaidTotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>

              {/* Method Tabs */}
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'promptpay', label: 'PromptPay', icon: QrCode },
                  { id: 'credit_card', label: 'บัตรเครดิต', icon: CreditCard },
                  { id: 'cash', label: 'เงินสด', icon: Banknote },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = method === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setMethod(tab.id)}
                      className={`p-3 rounded-2xl border flex flex-col items-center gap-1.5 text-xs font-display font-bold transition cursor-pointer ${
                        active
                          ? 'btn-kram-flow border-transparent text-white shadow-md'
                          : 'bg-white text-[#475569] border-[#E2DEC8] hover:border-sky-400'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Method Details */}
              {method === 'promptpay' && (
                <div className="p-5 rounded-2xl border border-[#E2DEC8] bg-white text-center space-y-3">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 text-[#1D4ED8] text-xs font-semibold tabular-nums">
                    <Clock className="w-3.5 h-3.5" /> หมดอายุใน {mins}:{secs}
                  </div>
                  <div className="p-3 bg-white border-2 border-[#1D4ED8] rounded-2xl inline-block">
                    <QRCodeSVG
                      value={`PROMPTPAY|SAILOM-BANGPU|TABLE:${activeTable}|AMOUNT:${unpaidTotal}`}
                      size={168}
                      fgColor="#0F172A"
                    />
                  </div>
                  <p className="text-xs text-[#64748B]">
                    สแกนด้วยแอปธนาคาร หรือกดปุ่มด้านล่างเพื่อจำลองการชำระเงินสำเร็จ
                  </p>
                </div>
              )}

              {method === 'credit_card' && (
                <div className="space-y-3 p-4 rounded-2xl border border-[#E2DEC8] bg-white">
                  <div>
                    <label className="block text-xs font-semibold text-[#475569] mb-1">
                      หมายเลขบัตร (จำลอง)
                    </label>
                    <input
                      type="text"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-[#D8D4BC] bg-[#FDFCEB] text-sm font-medium tabular-nums outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#475569] mb-1">
                        ชื่อบนบัตร
                      </label>
                      <input
                        type="text"
                        value={cardName}
                        onChange={(e) => setCardName(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#D8D4BC] bg-[#FDFCEB] text-sm font-medium outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#475569] mb-1">
                        วันหมดอายุ
                      </label>
                      <input
                        type="text"
                        value={cardExp}
                        onChange={(e) => setCardExp(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-[#D8D4BC] bg-[#FDFCEB] text-sm font-medium tabular-nums outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-[#64748B] flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#1D4ED8]" />
                    โหมดจำลอง ไม่มีการตัดเงินจริง
                  </p>
                </div>
              )}

              {method === 'cash' && (
                <div className="p-4 rounded-2xl border border-[#E2DEC8] bg-white text-sm text-[#475569] leading-relaxed">
                  ระบบจะแจ้งเตือนพนักงานและเคาน์เตอร์แคชเชียร์ให้เตรียมบิลสำหรับ{' '}
                  <strong className="text-[#0F172A]">โต๊ะ {activeTable}</strong> ทันทีครับ
                </div>
              )}

              <button
                type="button"
                onClick={handlePay}
                disabled={processing}
                className="w-full btn-kram-flow py-3.5 rounded-full font-display font-bold text-sm cursor-pointer disabled:opacity-60"
              >
                {processing
                  ? 'กำลังดำเนินการ...'
                  : method === 'promptpay'
                  ? 'จำลองสแกนจ่าย PromptPay สำเร็จ'
                  : method === 'credit_card'
                  ? 'ยืนยันชำระผ่านบัตรเครดิต (จำลอง)'
                  : 'แจ้งพนักงานขอชำระเงินสด'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
