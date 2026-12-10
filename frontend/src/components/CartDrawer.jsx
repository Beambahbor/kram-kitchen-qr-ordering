import React, { useState } from 'react';
import { X, Plus, Minus, ShoppingBag, ChefHat, Trash2 } from 'lucide-react';
import { useTableSession } from '../context/TableSessionContext';
import { api } from '../api/client';

export default function CartDrawer({ isOpen, onClose, onOrderSuccess }) {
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
        table_code: tableCode,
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
      await refreshTableSession(tableCode);
      showToast(`ส่งออเดอร์รอบที่ ${order.round_number} เข้าครัวเรียบร้อย!`);
      onClose();
      if (onOrderSuccess) onOrderSuccess(order);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl">
        {/* Header */}
        <div className="bg-blue-hero px-6 py-5 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-lg">ตะกร้าอาหารของโต๊ะ {tableCode}</h3>
              <p className="text-xs text-sky-100">ตรวจสอบรายการก่อนกดส่งเข้าครัว</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/15 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-white">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <div className="w-16 h-16 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center mb-4">
                <ShoppingBag className="w-8 h-8" />
              </div>
              <p className="font-display font-semibold text-slate-800">ยังไม่มีรายการในตะกร้า</p>
              <p className="text-sm text-slate-500 mt-1">เลือกเมนูอร่อยจากหน้าหลักได้เลยครับ</p>
            </div>
          ) : (
            <>
              <div className="flex justify-end">
                <button
                  onClick={clearCart}
                  className="text-xs text-slate-400 hover:text-rose-500 flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> ล้างตะกร้า
                </button>
              </div>
              {cart.map((item) => (
                <div
                  key={item.key}
                  className="p-3.5 rounded-2xl border border-slate-100 bg-slate-50/70 flex gap-3.5"
                >
                  <img
                    src={item.image_url}
                    alt={item.name}
                    className="w-16 h-16 rounded-xl object-cover bg-slate-200 shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <h4 className="font-display font-semibold text-sm text-slate-900 truncate">
                      {item.name}
                    </h4>
                    {item.selected_options?.length > 0 && (
                      <p className="text-xs text-slate-500 mt-0.5">
                        {item.selected_options.map((o) => o.label).join(' • ')}
                      </p>
                    )}
                    {item.item_note && (
                      <p className="text-xs text-blue-700 mt-0.5">โน้ต: {item.item_note}</p>
                    )}
                    <div className="flex items-center justify-between mt-2.5">
                      <span className="font-display font-bold text-sm text-blue-700">
                        ฿{(item.unit_price * item.quantity).toLocaleString()}
                      </span>
                      <div className="flex items-center bg-white border border-slate-200 rounded-lg">
                        <button
                          onClick={() => updateCartQty(item.key, -1)}
                          className="p-1.5 text-slate-600 hover:text-blue-700 cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-bold">{item.quantity}</span>
                        <button
                          onClick={() => updateCartQty(item.key, 1)}
                          className="p-1.5 text-slate-600 hover:text-blue-700 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              <div className="pt-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                  หมายเหตุถึงครัวสำหรับออเดอร์รอบนี้
                </label>
                <input
                  type="text"
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  placeholder="เช่น ขอเสิร์ฟเครื่องดื่มก่อน, ขอจานแบ่ง 2 ใบ"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-blue-600 outline-none text-sm"
                />
              </div>
            </>
          )}
        </div>

        {/* Summary Footer */}
        {cart.length > 0 && (
          <div className="p-5 border-t border-slate-100 bg-white space-y-3 shrink-0">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>ค่าอาหารรอบนี้</span>
                <span>฿{cartSubtotal.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between text-slate-500 text-xs">
                <span>Service Charge ({scRate}%)</span>
                <span>฿{serviceCharge.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between text-slate-500 text-xs">
                <span>VAT ({vatRate}%)</span>
                <span>฿{vatAmount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
              </div>
              <div className="flex justify-between font-display font-bold text-base text-slate-900 pt-2 border-t border-slate-100">
                <span>ยอดรวมรอบนี้</span>
                <span className="text-blue-700">
                  ฿{total.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <button
              onClick={handleSubmitOrder}
              disabled={submitting}
              className="w-full btn-blue-gradient py-3.5 rounded-2xl font-display font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <ChefHat className="w-5 h-5" />
              {submitting ? 'กำลังส่งออเดอร์เข้าครัว...' : 'ยืนยันส่งออเดอร์เข้าครัว'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
