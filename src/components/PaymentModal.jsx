'use client';

import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { X, QrCode, CreditCard, Banknote, CheckCircle2, ShieldCheck, Clock, Star, ExternalLink } from 'lucide-react';
import { api } from '@/lib/client';
import { SAILOM_GOOGLE_REVIEW_URL } from '@/lib/links';
import { generatePromptPayPayload } from '@/lib/promptpay';
import { useTableSession } from '@/context/TableSessionContext';
import { useBodyScrollLock } from '@/lib/useBodyScrollLock';

export default function PaymentModal({
  isOpen,
  onClose,
  unpaidTotal,
  onSuccess,
  tableCodeOverride,
  qrTokenOverride,
}) {
  const { tableCode, qrToken, markSessionCheckedOut, showToast } = useTableSession();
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
      return undefined;
    }
    if (receipt || countdown === 0) return undefined;
    const timer = setInterval(() => {
      setCountdown((c) => (c > 1 ? c - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, receipt, countdown === 0]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !processing) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, processing, onClose]);

  useBodyScrollLock(isOpen);

  if (!isOpen) return null;

  const activeTable = (tableCodeOverride || tableCode || '').trim().toUpperCase();
  const activeToken = (qrTokenOverride || qrToken || '').trim().toUpperCase();
  const promptPayId = (process.env.NEXT_PUBLIC_PROMPTPAY_ID || '').trim();
  const promptPayPayload = generatePromptPayPayload(promptPayId, Math.ceil(Number(unpaidTotal || 0)));
  const isRealPromptPay = Boolean(promptPayPayload);
  const mins = String(Math.floor(countdown / 60)).padStart(2, '0');
  const secs = String(countdown % 60).padStart(2, '0');

  const handlePay = async () => {
    if (!activeTable || !activeToken) {
      showToast('คิวอาร์โค้ดไม่ถูกต้อง กรุณาสแกนใหม่จากพนักงานครับ', 'error');
      return;
    }
    setProcessing(true);
    try {
      const res = await api.payTableBill(activeTable, method, activeToken);
      setReceipt(res);
      markSessionCheckedOut(method, Boolean(res.qr_rotated));
      showToast(
        res.payment_status === 'paid'
          ? 'ชำระเงินสำเร็จแล้ว ขอบคุณที่ใช้บริการครับ'
          : 'แจ้งชำระเงินเรียบร้อยแล้ว พนักงานกำลังตรวจสอบและปิดบิลให้ครับ'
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
      role="dialog"
      aria-modal="true"
      aria-label={`ชำระเงินโต๊ะ ${activeTable}`}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#061126]/70 sm:p-4"
      onClick={() => {
        if (!processing) onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-open w-full sm:max-w-md bg-[#FAF8EC] text-[#0D1B36] rounded-t-[20px] sm:rounded-[18px] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
      >
        <div className="px-5 py-4 border-b border-[#E4E0CC] bg-white flex items-center justify-between shrink-0">
          <div>
            <h3 className="font-display font-extrabold text-lg text-[#0D1B36] tabular-nums">
              ชำระเงินโต๊ะ {activeTable}
            </h3>
            <p className="text-xs text-[#4B5870] mt-0.5">
              {isRealPromptPay
                ? 'สแกน PromptPay หรือแจ้งพนักงานที่โต๊ะ'
                : 'แจ้งช่องทางชำระเงินให้พนักงานตรวจสอบที่โต๊ะ'}
            </p>
          </div>
          <button
            type="button"
            disabled={processing}
            onClick={() => {
              if (!processing) onClose();
            }}
            aria-label="ปิดหน้าต่าง"
            className="w-9 h-9 rounded-full hover:bg-[#F2EFE0] text-[#4B5870] flex items-center justify-center cursor-pointer disabled:opacity-40"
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
                <h4 className="font-display font-extrabold text-xl text-[#0D1B36]">
                  {receipt.payment_status === 'paid'
                    ? 'ชำระเงินสำเร็จ'
                    : 'แจ้งพนักงานเช็กบิลแล้ว'}
                </h4>
                <p className="text-xs text-[#4B5870] mt-1 tabular-nums">
                  เลขอ้างอิง <span className="font-bold text-[#0D1B36]">{receipt.reference_code}</span>
                </p>
              </div>
              <div className="p-4 rounded-[12px] bg-white border border-[#E4E0CC] text-sm space-y-2 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[#4B5870]">โต๊ะ</span>
                  <span className="font-bold text-[#0D1B36]">{receipt.table_code}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4B5870]">ช่องทาง</span>
                  <span className="font-bold text-[#0D1B36]">
                    {receipt.payment_method === 'promptpay'
                      ? 'PromptPay QR'
                      : receipt.payment_method === 'credit_card'
                      ? 'บัตรเครดิตหรือเดบิต'
                      : 'เงินสด'}
                  </span>
                </div>
                <div className="flex justify-between pt-2.5 border-t border-[#EFECE0] font-display font-extrabold text-base">
                  <span>ยอดชำระ</span>
                  <span>฿{Math.ceil(Number(receipt.total_amount)).toLocaleString()}</span>
                </div>
              </div>
              <a
                href={SAILOM_GOOGLE_REVIEW_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-3 rounded-[10px] bg-[#FDE68A] hover:bg-[#FEF08A] text-[#061126] font-display font-extrabold text-sm inline-flex items-center justify-center gap-2 transition"
              >
                <Star className="w-4 h-4 fill-[#061126] text-[#061126]" />
                <span>ประเมินร้านบน Google Maps</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={onClose}
                className="w-full btn-sailom py-3 rounded-[10px] font-display font-bold text-sm cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-[12px] bg-white border border-[#E4E0CC] flex items-center justify-between">
                <span className="text-sm font-semibold text-[#4B5870]">ยอดที่ต้องชำระ</span>
                <span className="font-display font-extrabold text-2xl text-[#0D1B36] tabular-nums">
                  ฿{Math.ceil(Number(unpaidTotal)).toLocaleString()}
                </span>
              </div>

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
                      className={`p-3 rounded-[12px] border flex flex-col items-center gap-1.5 text-xs font-display font-bold transition cursor-pointer ${
                        active
                          ? 'bg-[#0D1F4D] text-white border-[#0D1F4D]'
                          : 'bg-white text-[#4B5870] border-[#E4E0CC] hover:border-[#94A3B8]'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {method === 'promptpay' && (
                <div className="p-5 rounded-[12px] border border-[#E4E0CC] bg-white text-center space-y-3">
                  <div className="inline-flex items-center gap-1.5 text-[#4B5870] text-xs font-medium tabular-nums">
                    <Clock className="w-3.5 h-3.5" />{' '}
                    {countdown > 0 ? `หมดอายุใน ${mins}:${secs}` : 'QR หมดอายุแล้ว'}
                  </div>
                  <div className="p-3 bg-white border border-[#E4E0CC] rounded-[12px] inline-block">
                    <QRCodeSVG
                      value={
                        promptPayPayload ||
                        `PROMPTPAY|SAILOM-BANGPU|TABLE:${activeTable}|AMOUNT:${Math.ceil(Number(unpaidTotal || 0))}`
                      }
                      size={168}
                      fgColor="#0D1B36"
                    />
                  </div>
                  <p className="text-[11px] text-[#4B5870]">
                    {isRealPromptPay
                      ? 'สแกนด้วยแอปธนาคารไทยได้ทุกธนาคาร ยอดเงินจะกรอกให้อัตโนมัติ'
                      : 'QR ตัวอย่าง — กดยืนยันด้านล่างเพื่อให้พนักงานนำ QR ร้านมาชำระที่โต๊ะ'}
                  </p>
                  {countdown === 0 ? (
                    <div>
                      <button
                        type="button"
                        onClick={() => setCountdown(300)}
                        className="text-xs font-bold text-[#1D4ED8] underline cursor-pointer"
                      >
                        สร้างคิวอาร์โค้ดใหม่
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs text-[#4B5870]">
                      สแกนด้วยแอปธนาคาร แล้วกดปุ่มด้านล่างเพื่อให้พนักงานตรวจสอบยอดโอน
                    </p>
                  )}
                </div>
              )}

              {method === 'credit_card' && (
                <div className="space-y-3 p-4 rounded-[12px] border border-[#E4E0CC] bg-white">
                  <div>
                    <label
                      htmlFor="pay-card-number"
                      className="block text-xs font-semibold text-[#4B5870] mb-1"
                    >
                      หมายเลขบัตร (จำลอง)
                    </label>
                    <input
                      id="pay-card-number"
                      type="text"
                      value={cardNumber}
                      onChange={(e) => setCardNumber(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-[10px] border border-[#D4CEB6] bg-[#FAF8EC] text-sm font-medium tabular-nums outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="pay-card-name"
                        className="block text-xs font-semibold text-[#4B5870] mb-1"
                      >
                        ชื่อบนบัตร
                      </label>
                      <input
                        id="pay-card-name"
                        type="text"
                        value={cardName}
                        onChange={(e) => setCardName(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-[10px] border border-[#D4CEB6] bg-[#FAF8EC] text-sm font-medium outline-none focus:border-[#1D4ED8]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="pay-card-exp"
                        className="block text-xs font-semibold text-[#4B5870] mb-1"
                      >
                        วันหมดอายุ
                      </label>
                      <input
                        id="pay-card-exp"
                        type="text"
                        value={cardExp}
                        onChange={(e) => setCardExp(e.target.value)}
                        className="w-full px-3.5 py-2 rounded-[10px] border border-[#D4CEB6] bg-[#FAF8EC] text-sm font-medium tabular-nums outline-none focus:border-[#1D4ED8]"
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
                <div className="p-4 rounded-[12px] border border-[#E4E0CC] bg-white text-sm text-[#4B5870] leading-relaxed">
                  ระบบจะแจ้งพนักงานเตรียมบิลเงินสดสำหรับ{' '}
                  <strong className="text-[#0D1B36]">โต๊ะ {activeTable}</strong> ทันที
                </div>
              )}

              <button
                type="button"
                onClick={handlePay}
                disabled={processing || (method === 'promptpay' && countdown === 0)}
                className="w-full btn-sailom py-3.5 rounded-[10px] font-display font-bold text-sm cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {processing
                  ? 'กำลังดำเนินการ...'
                  : method === 'promptpay'
                  ? 'จำลองชำระผ่าน PromptPay'
                  : method === 'credit_card'
                  ? 'ยืนยันชำระผ่านบัตร'
                  : 'แจ้งพนักงานชำระเงินสด'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
