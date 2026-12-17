'use client';

import React, { useState, useEffect } from 'react';
import { X, Plus, Minus, ShoppingBag, ChefHat, Trash2, UtensilsCrossed } from 'lucide-react';
import { useTableSession } from '@/context/TableSessionContext';
import { api } from '@/lib/client';
import { useBodyScrollLock } from '@/lib/useBodyScrollLock';

export default function CartDrawer({
  isOpen,
  onClose,
  onOrderSuccess,
  tableCodeOverride,
  qrTokenOverride,
}) {
  const {
    restaurant,
    tableCode,
    qrToken,
    isTableVerified,
    cart,
    cartSubtotal,
    updateCartQty,
    clearCart,
    refreshTableSession,
    invalidateTableSession,
    loadRestaurant,
    appendCreatedOrder,
    showToast,
  } = useTableSession();

  const [customerNote, setCustomerNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [failedImages, setFailedImages] = useState({});

  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, submitting, onClose]);

  if (!isOpen) return null;

  const activeTable = (tableCodeOverride || tableCode || '').trim().toUpperCase();
  const activeToken = (qrTokenOverride || qrToken || '').trim().toUpperCase();
  const canOrder = Boolean(isTableVerified && activeTable && activeToken);
  const isStoreClosed = restaurant && restaurant.is_open === false;
  const scRate = restaurant?.service_charge_rate ?? 10;
  const vatRate = restaurant?.vat_rate ?? 7;
  const cleanSubtotal = Math.ceil(cartSubtotal);
  const serviceCharge = Math.ceil((cleanSubtotal * scRate) / 100);
  const vatAmount = Math.ceil(((cleanSubtotal + serviceCharge) * vatRate) / 100);
  const total = cleanSubtotal + serviceCharge + vatAmount;

  const handleSubmitOrder = async () => {
    if (cart.length === 0 || submitting || isStoreClosed) return;
    if (!canOrder) {
      showToast('กรุณาสแกนคิวอาร์โค้ดประจำโต๊ะที่พนักงานพิมพ์ให้ก่อนสั่งอาหารครับ', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const order = await api.createOrder({
        table_code: activeTable,
        qr_token: activeToken,
        customer_note: customerNote,
        items: cart.map((item) => ({
          menu_item_id: item.menu_item_id,
          quantity: item.quantity,
          selected_options: item.selected_options,
          item_note: item.item_note,
        })),
      });
      appendCreatedOrder(order);
      clearCart();
      setCustomerNote('');
      await refreshTableSession(activeTable, activeToken);
      showToast(`ส่งออเดอร์รอบที่ ${order.round_number} (${order.order_code}) เข้าครัวแล้ว`);
      onClose();
      if (onOrderSuccess) onOrderSuccess(order);
    } catch (err) {
      if (err.status === 403) {
        invalidateTableSession(err.message);
      } else if (err.status === 400) {
        loadRestaurant();
      }
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ตะกร้าอาหาร"
      className="fixed inset-0 z-50 flex justify-end bg-[#061126]/70"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#FAF8EC] text-[#0D1B36] h-full flex flex-col shadow-2xl"
      >
        <div className="px-5 py-4 border-b border-[#E4E0CC] bg-white flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className="font-display font-extrabold text-lg text-[#0D1B36] tabular-nums">
                {canOrder ? `ตะกร้าโต๊ะ ${activeTable}` : 'ตะกร้าอาหาร'}
              </h3>
            </div>
            <p className="text-xs text-[#4B5870] mt-0.5">ตรวจสอบรายการก่อนส่งเข้าครัว</p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={() => {
              if (!submitting) onClose();
            }}
            aria-label="ปิดตะกร้า"
            className="w-9 h-9 rounded-full hover:bg-[#F2EFE0] text-[#4B5870] flex items-center justify-center transition cursor-pointer disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 space-y-4">
          {isStoreClosed && (
            <div className="p-3 rounded-[10px] bg-amber-100 border border-amber-300 text-amber-950 text-xs font-semibold">
              ขณะนี้ร้านปิดรับออเดอร์ชั่วคราว กรุณาสอบถามพนักงานที่โต๊ะครับ
            </div>
          )}

          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <div className="w-14 h-14 rounded-[14px] bg-[#EFECE0] text-[#4B5870] flex items-center justify-center mb-3.5">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <p className="font-display font-bold text-base text-[#0D1B36]">
                ยังไม่มีอาหารในตะกร้า
              </p>
              <p className="text-sm text-[#4B5870] mt-1">
                เลือกเมนูที่ต้องการจากหน้าร้านได้เลย
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#4B5870] tabular-nums">
                  {cart.length} รายการ
                </span>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={clearCart}
                  className="text-xs text-[#64748B] hover:text-rose-700 flex items-center gap-1 cursor-pointer transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-3.5 h-3.5" /> ล้างทั้งหมด
                </button>
              </div>

              <div className="space-y-3">
                {cart.map((item) => (
                  <div
                    key={item.key}
                    className="p-3.5 rounded-[12px] bg-white border border-[#E4E0CC] flex gap-3"
                  >
                    {item.image_url && !failedImages[item.key] ? (
                      <img
                        src={item.image_url}
                        alt={item.name}
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [item.key]: true }))
                        }
                        className="w-16 h-16 rounded-[8px] object-cover bg-[#EFECE0] shrink-0"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-[8px] bg-[#EFECE0] text-[#94A3B8] flex items-center justify-center shrink-0">
                        <UtensilsCrossed className="w-5 h-5 opacity-60" />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <h4 className="font-display font-bold text-sm text-[#0D1B36] leading-snug">
                        {item.name}
                      </h4>
                      {item.selected_options?.length > 0 && (
                        <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                          {item.selected_options.map((o) => o.label).join(', ')}
                        </p>
                      )}
                      {item.item_note && (
                        <p className="text-xs text-[#1D4ED8] mt-0.5">หมายเหตุ: {item.item_note}</p>
                      )}
                      <div className="flex items-center justify-between mt-2.5">
                        <span className="font-display font-extrabold text-sm text-[#0D1B36] tabular-nums">
                          ฿{(item.unit_price * item.quantity).toLocaleString()}
                        </span>
                        <div className="flex items-center bg-[#FAF8EC] border border-[#D4CEB6] rounded-full p-0.5">
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() => updateCartQty(item.key, -1)}
                            aria-label={`ลด ${item.name}`}
                            className="w-7 h-7 rounded-full flex items-center justify-center text-[#334155] hover:bg-white cursor-pointer disabled:opacity-40"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-extrabold text-[#0D1B36] tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            disabled={submitting || item.quantity >= 99}
                            onClick={() => updateCartQty(item.key, 1)}
                            aria-label={`เพิ่ม ${item.name}`}
                            className="w-7 h-7 rounded-full bg-[#0D1F4D] text-white hover:bg-[#1D4ED8] flex items-center justify-center cursor-pointer disabled:opacity-40"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-1">
                <label
                  htmlFor="cart-order-note"
                  className="block text-xs font-bold text-[#0D1B36] mb-1.5"
                >
                  หมายเหตุถึงครัวสำหรับออเดอร์รอบนี้
                </label>
                <input
                  id="cart-order-note"
                  type="text"
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  placeholder="เช่น ขอเสิร์ฟเครื่องดื่มก่อน ขอจานแบ่ง 2 ใบ"
                  className="w-full px-3.5 py-2.5 rounded-[10px] bg-white border border-[#D4CEB6] focus:border-[#1D4ED8] outline-none text-sm text-[#0D1B36] placeholder:text-[#94A3B8]"
                />
              </div>
            </>
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-5 border-t border-[#E4E0CC] bg-white space-y-3.5 shrink-0">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#4B5870]">
                <span>ค่าอาหารรอบนี้</span>
                <span className="font-numeral">฿{cleanSubtotal.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[#64748B] text-xs">
                <span>ค่าบริการ ({scRate}%)</span>
                <span className="font-numeral">฿{serviceCharge.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-[#64748B] text-xs">
                <span>ภาษีมูลค่าเพิ่ม ({vatRate}%)</span>
                <span className="font-numeral">฿{vatAmount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between font-display font-extrabold text-base text-[#0D1B36] pt-2.5 border-t border-[#EFECE0]">
                <span>ยอดรวมรอบนี้</span>
                <span className="font-numeral font-semibold text-lg">
                  ฿{total.toLocaleString()}
                </span>
              </div>
            </div>

            {!canOrder && (
              <div className="p-3 rounded-[10px] bg-sky-50 border border-sky-200 text-[#0D1F4D] text-xs font-semibold leading-relaxed">
                กรุณาสแกนคิวอาร์โค้ดประจำโต๊ะที่ได้รับจากพนักงาน เพื่อยืนยันโต๊ะก่อนส่งออเดอร์เข้าครัวครับ
              </div>
            )}

            <button
              type="button"
              onClick={handleSubmitOrder}
              disabled={submitting || isStoreClosed || !canOrder}
              className="w-full btn-sailom py-3.5 rounded-[10px] font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <ChefHat className="w-4 h-4" />
              {isStoreClosed
                ? 'ร้านปิดรับออเดอร์ชั่วคราว'
                : !canOrder
                ? 'สแกนคิวอาร์โค้ดที่โต๊ะเพื่อสั่งอาหาร'
                : submitting
                ? 'กำลังส่งเข้าครัว...'
                : `ส่งออเดอร์เข้าครัว (โต๊ะ ${activeTable})`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
