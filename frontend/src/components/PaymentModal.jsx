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

  // Mock card inputs
  const [cardNumber, setCardNumber] = useState('4532 •••• •••• 8891');
  const [cardName, setCardName] = useState('KRAM GUEST');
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

  const mins = String(Math.floor(countdown / 60)).padStart(2, '0');
  const secs = String(countdown % 60).padStart(2, '0');

  const handlePay = async () => {
    setProcessing(true);
    try {
      const res = await api.payTableBill(tableCode, method);
      setReceipt(res);
      await refreshTableSession(tableCode);
      showToast(
        method === 'cash'
          ? 'แจ้งพนักงานรับชำระเงินสดเรียบร้อย'
          : 'ชำระเงินสำเร็จ! ขอบคุณที่ใช้บริการครับ'
      );
      if (onSuccess) onSuccess(res);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden">
        <div className="bg-blue-hero px-6 py-4 text-white flex items-center justify-between">
          <div>
            <h3 className="font-display font-bold text-lg">ชำระเงิน • โต๊ะ {tableCode}</h3>
            <p className="text-xs text-sky-100">ระบบจำลองการชำระเงิน (Demo Checkout)</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-full hover:bg-white/15 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          {receipt ? (
            <div className="text-center py-4 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <div>
                <h4 className="font-display font-bold text-xl text-slate-900">
                  {receipt.payment_method === 'cash'
                    ? 'แจ้งพนักงานเช็กบิลเรียบร้อย'
                    : 'ชำระเงินสำเร็จ!'}
                </h4>
                <p className="text-sm text-slate-500 mt-1">
                  เลขอ้างอิง: <span className="font-semibold text-slate-800">{receipt.reference_code}</span>
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 text-sm space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">โต๊ะ</span>
                  <span className="font-semibold text-slate-900">{receipt.table_code}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">ช่องทาง</span>
                  <span className="font-semibold text-slate-900 uppercase">
                    {receipt.payment_method === 'promptpay'
                      ? 'PromptPay QR'
                      : receipt.payment_method === 'credit_card'
                      ? 'บัตรเครดิต/เดบิต'
                      : 'เงินสดที่เคาน์เตอร์'}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200 font-display font-bold text-base">
                  <span>ยอดชำระ</span>
                  <span className="text-blue-700">
                    ฿{Number(receipt.total_amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
              <button
                onClick={onClose}
                className="w-full btn-blue-gradient py-3 rounded-xl font-display font-semibold text-sm cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Total Box */}
              <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-100 flex items-center justify-between">
                <span className="text-sm font-medium text-blue-900">ยอดที่ต้องชำระทั้งหมด</span>
                <span className="font-display font-bold text-2xl text-blue-700">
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
                      onClick={() => setMethod(tab.id)}
                      className={`p-3 rounded-2xl border flex flex-col items-center gap-1.5 text-xs font-display font-semibold transition cursor-pointer ${
                        active
                          ? 'bg-blue-hero text-white border-transparent shadow-md'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-blue-300'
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
                <div className="p-5 rounded-2xl border border-slate-200 bg-white text-center space-y-3">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">
                    <Clock className="w-3.5 h-3.5" /> หมดอายุใน {mins}:{secs}
                  </div>
                  <div className="p-3 bg-white border-2 border-blue-600 rounded-2xl inline-block shadow-sm">
                    <QRCodeSVG
                      value={`PROMPTPAY|KRAM-KITCHEN|TABLE:${tableCode}|AMOUNT:${unpaidTotal}`}
                      size={170}
                      fgColor="#1E3A8A"
                    />
                  </div>
                  <p className="text-xs text-slate-500">
                    สแกนด้วยแอปธนาคาร หรือกดปุ่มด้านล่างเพื่อจำลองการโอนเงินสำเร็จ
                  </p>
                </div>
              )}

              {method === 'credit_card' && (
                <div className="space-y-3 p-4 rounded-2xl border border-slate-200 bg-slate-50/50">
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">หมายเลขบัตร (จำลอง)</label>
                    <input
                      type="text"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">ชื่อบนบัตร</label>
                      <input
                        type="text"
                        value={cardName}
                        onChange={(e) => setCardName(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">วันหมดอายุ</label>
                      <input
                        type="text"
                        value={cardExp}
                        onChange={(e) => setCardExp(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium"
                      />
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-400 flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                    โหมดจำลอง ไม่มีการตัดเงินจริง
                  </p>
                </div>
              )}

              {method === 'cash' && (
                <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 text-sm text-slate-600 leading-relaxed">
                  ระบบจะส่งแจ้งเตือนไปยังพนักงานและเคาน์เตอร์แคชเชียร์ให้เตรียมบิลสำหรับ{' '}
                  <strong className="text-slate-900">โต๊ะ {tableCode}</strong> ทันทีครับ
                </div>
              )}

              <button
                onClick={handlePay}
                disabled={processing}
                className="w-full btn-blue-gradient py-3.5 rounded-2xl font-display font-semibold text-sm cursor-pointer disabled:opacity-60"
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
