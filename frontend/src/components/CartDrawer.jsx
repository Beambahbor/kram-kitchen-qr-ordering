import React, { useState } from 'react';
import { X, Plus, Minus, ShoppingBag, ChefHat, Trash2 } from 'lucide-react';
import { useTableSession } from '../context/TableSessionContext';
import { api } from '../api/client';

export default function CartDrawer({ isOpen, onClose, onOrderSuccess, onChangeTable }) {
  const {
    restaurant,
    tableCode,
    cart,
    cartSubtotal,
    updateCartQty,
    clearCart,
    refreshTableSession,
    showToast,
  } = useTableSession();

  const [customerNote, setCustomerNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const activeTable = tableCode || 'A01';
  const scRate = restaurant?.service_charge_rate ?? 10;
  const vatRate = restaurant?.vat_rate ?? 7;
  const serviceCharge = Number(((cartSubtotal * scRate) / 100).toFixed(2));
  const vatAmount = Number((((cartSubtotal + serviceCharge) * vatRate) / 100).toFixed(2));
  const total = Number((cartSubtotal + serviceCharge + vatAmount).toFixed(2));

  const handleSubmitOrder = async () => {
    if (cart.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      const order = await api.createOrder({
        table_code: activeTable,
        customer_note: customerNote,
        items: cart.map((item) => ({
          menu_item_id: item.menu_item_id,
          quantity: item.quantity,
          selected_options: item.selected_options,
          item_note: item.item_note,
        })),
      });
      clearCart();
      setCustomerNote('');
      await refreshTableSession(activeTable);
      showToast(`ส่งออเดอร์รอบที่ ${order.round_number} โต๊ะ ${activeTable} เข้าครัวแล้ว`);
      onClose();
      if (onOrderSuccess) onOrderSuccess(order);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#040E1F]/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#FDFCEB] text-[#0F172A] h-full flex flex-col shadow-2xl"
      >
        {/* Flowing Blue Header */}
        <div className="bg-kram-flow px-5 py-4 text-white flex items-center justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display font-bold text-lg tabular-nums">
                ตะกร้า · โต๊ะ {activeTable}
              </h3>
              {onChangeTable && (
                <button
                  type="button"
                  onClick={onChangeTable}
                  className="px-2.5 py-0.5 rounded-full bg-white/20 hover:bg-white/30 text-[11px] font-semibold transition cursor-pointer"
                >
                  เปลี่ยนโต๊ะ
                </button>
              )}
            </div>
            <p className="text-xs text-sky-100 mt-0.5">ตรวจสอบรายการก่อนกดส่งเข้าครัว</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดตะกร้า"
            className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <div className="w-14 h-14 rounded-2xl bg-[#EFECE0] text-[#475569] flex items-center justify-center mb-3.5">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <p className="font-display font-bold text-base text-[#0F172A]">
                ยังไม่มีรายการในตะกร้า
              </p>
              <p className="text-sm text-[#475569] mt-1">
                เลือกเมนูอร่อยจากหน้าร้านได้เลยครับ
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#475569] tabular-nums">
                  {cart.length} รายการ
                </span>
                <button
                  type="button"
                  onClick={clearCart}
                  className="text-xs text-[#64748B] hover:text-rose-600 flex items-center gap-1 cursor-pointer transition"
                >
                  <Trash2 className="w-3.5 h-3.5" /> ล้างตะกร้า
                </button>
              </div>

              <div className="space-y-3">
                {cart.map((item) => (
                  <div
                    key={item.key}
                    className="p-3.5 rounded-2xl bg-white border border-[#E7E4D0] flex gap-3"
                  >
                    <img
                      src={item.image_url}
                      alt={item.name}
                      className="w-16 h-16 rounded-xl object-cover bg-[#EFECE0] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <h4 className="font-display font-bold text-sm text-[#0F172A] leading-snug">
                        {item.name}
                      </h4>
                      {item.selected_options?.length > 0 && (
                        <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                          {item.selected_options.map((o) => o.label).join(' · ')}
                        </p>
                      )}
                      {item.item_note && (
                        <p className="text-xs text-[#1D4ED8] mt-0.5">หมายเหตุ: {item.item_note}</p>
                      )}
                      <div className="flex items-center justify-between mt-2.5">
                        <span className="font-display font-extrabold text-sm text-[#1D4ED8] tabular-nums">
                          ฿{(item.unit_price * item.quantity).toLocaleString()}
                        </span>
                        <div className="flex items-center bg-[#FDFCEB] border border-[#D8D4BC] rounded-full p-0.5">
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.key, -1)}
                            aria-label={`ลด ${item.name}`}
                            className="w-7 h-7 rounded-full flex items-center justify-center text-[#334155] hover:bg-white cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-extrabold text-[#0F172A] tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(item.key, 1)}
                            aria-label={`เพิ่ม ${item.name}`}
                            className="w-7 h-7 rounded-full btn-kram-flow flex items-center justify-center cursor-pointer"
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
                  className="block text-xs font-bold text-[#334155] mb-1.5"
                >
                  หมายเหตุถึงครัวสำหรับออเดอร์รอบนี้
                </label>
                <input
                  id="cart-order-note"
                  type="text"
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  placeholder="เช่น ขอเสิร์ฟเครื่องดื่มก่อน, ขอจานแบ่ง 2 ใบ"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D8D4BC] focus:border-[#1D4ED8] outline-none text-sm text-[#0F172A] placeholder:text-[#94A3B8] transition"
                />
              </div>
            </>
          )}
        </div>

        {/* Summary Footer */}
        {cart.length > 0 && (
          <div className="p-5 border-t border-[#E7E4D0] bg-white space-y-3.5 shrink-0">
            <div className="space-y-1.5 text-sm tabular-nums">
              <div className="flex justify-between text-[#475569]">
                <span>ค่าอาหารรอบนี้</span>
                <span>฿{cartSubtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between text-[#64748B] text-xs">
                <span>Service Charge ({scRate}%)</span>
                <span>฿{serviceCharge.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between text-[#64748B] text-xs">
                <span>VAT ({vatRate}%)</span>
                <span>฿{vatAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between font-display font-extrabold text-base text-[#0F172A] pt-2.5 border-t border-[#EFECE0]">
                <span>ยอดรวมรอบนี้</span>
                <span className="text-[#1D4ED8]">
                  ฿{total.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSubmitOrder}
              disabled={submitting}
              className="w-full btn-kram-flow py-3.5 rounded-full font-display font-bold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <ChefHat className="w-4 h-4" />
              {submitting ? 'กำลังส่งออเดอร์เข้าครัว...' : `ยืนยันส่งเข้าครัว (โต๊ะ ${activeTable})`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
